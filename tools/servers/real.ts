// The demo with real language servers, each step compared with what the server says when it is asked directly.
// node tools/servers/real.ts [--check PROGRAM] [NAME ...]   after get.sh and build.sh. Servers that are not there are left out, but not those that are named.
import { execFileSync, spawn } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { type Plan, plans } from "./plans.ts";
import { type Json, plain, Talk } from "./talk.ts";

type Line = { step: string; ms: number; ok: boolean; text: string; line: number; unit: number; got: string[] };

const root = resolve(import.meta.dirname, "../..");
const dir = process.env.SERVERS ?? join(root, ".deps/servers");
const windows = process.platform === "win32";
const args = process.argv.slice(2);
const program = args[0] === "--check" ? resolve(args.splice(0, 2)[1]) : join(root, `.deps/servers-check${windows ? ".exe" : ""}`);

const where = (name: string) => {
  try { return execFileSync(windows ? "where" : "which", [name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split(/\r?\n/)[0] || undefined; } catch { return undefined; }
};
const sep = windows ? ";" : ":";
const env = { ...process.env, PATH: `${join(dir, "go/bin")}${sep}${process.env.PATH}`, GOTOOLCHAIN: "local", GOFLAGS: "-mod=mod", GOPROXY: "off", GOCACHE: join(dir, "gocache"), PYTHONDONTWRITEBYTECODE: "1",
  // What they want to keep for the next time stays here too.
  HOME: join(dir, "home"), XDG_CACHE_HOME: join(dir, "home/.cache"), RUSTUP_HOME: process.env.RUSTUP_HOME ?? join(homedir(), ".rustup"), CARGO_HOME: process.env.CARGO_HOME ?? join(homedir(), ".cargo"),
  // A wrapper in the cargo settings of the user may leave a process behind.
  RUSTC_WRAPPER: "",
} as Record<string, string>;

const CAN = {
  general: { positionEncodings: ["utf-8", "utf-16"] }, workspace: { configuration: true },
  textDocument: {
    publishDiagnostics: { versionSupport: true }, hover: { contentFormat: ["plaintext", "markdown"] }, definition: { linkSupport: true }, rename: {}, references: {}, formatting: {},
    completion: { completionItem: { snippetSupport: true, resolveSupport: { properties: ["documentation", "detail", "additionalTextEdits"] } }, contextSupport: true },
    signatureHelp: { signatureInformation: { parameterInformation: { labelOffsetSupport: true }, activeParameterSupport: true } },
    semanticTokens: { requests: { range: true, full: { delta: true } }, tokenTypes: ["namespace", "type", "class", "enum", "interface", "struct", "typeParameter", "parameter", "variable", "property", "enumMember", "event", "function", "method", "macro", "decorator"], tokenModifiers: [], formats: ["relative"] },
  },
};

// Written here once more on purpose: the same mistake in both would not be seen.
const ROLES: Record<string, string> = {
  namespace: "namespace", module: "namespace", type: "type", class: "type", enum: "type", interface: "type", struct: "type", typeParameter: "type", typeAlias: "type", union: "type", concept: "type",
  enumMember: "constant", const: "constant", static: "constant", parameter: "variable.parameter", constParameter: "variable.parameter", variable: "variable", property: "property", event: "property",
  function: "function", macro: "function", method: "function.method", member: "function.method", decorator: "attribute", attribute: "attribute", derive: "attribute",
};

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const letters = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, "");
const same = (a: string[], b: string[]) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

class Direct {
  private talk: Talk;
  private uri: string;
  private plan: Plan;
  constructor(talk: Talk, uri: string, plan: Plan) { this.talk = talk; this.uri = uri; this.plan = plan; }

  private at(l: Line) { return { textDocument: { uri: this.uri }, position: { line: l.line, character: l.unit } }; }

  /** A server may keep a place for a while that is behind the end of its line by now: the demo shows its end. */
  private shown(d: Json, text: string): string {
    const lines = text.split("\n");
    const unit = (p: Json) => Math.min(p.character, this.talk.can.positionEncoding === "utf-8" ? Buffer.byteLength(lines[p.line] ?? "") : (lines[p.line] ?? "").length);
    return `${d.range.start.line}:${unit(d.range.start)}-${d.range.end.line}:${unit(d.range.end)} ${d.message}`;
  }

  private async problems(text: string): Promise<string[]> {
    for (let i = 0; i < 300; i++) {
      await sleep(100);
      if (this.talk.can.diagnosticProvider && i === 15 && !this.talk.problems.has(plain(this.uri))) {
        const { result } = await this.talk.ask("textDocument/diagnostic", { textDocument: { uri: this.uri } });
        return result.items.map((d: Json) => this.shown(d, text));
      }
      const p = this.talk.problems.get(plain(this.uri));
      if (p && Date.now() - p.at > 1500) return p.list.map((d) => this.shown(d, text));
    }
    return [];
  }

  private async names(): Promise<string[]> {
    const provider = this.talk.can.semanticTokensProvider, out: string[] = [];
    const { result } = await this.talk.ask("textDocument/semanticTokens/full", { textDocument: { uri: this.uri } });
    let line = 0, unit = 0;
    for (let i = 0; i < (result?.data.length ?? 0); i += 5) {
      const [dl, du, len, type] = result.data.slice(i, i + 4);
      unit = dl ? du : unit + du;
      line += dl;
      const role = ROLES[provider.legend.tokenTypes[type]];
      if (role) out.push(`${line}:${unit}-${unit + len} ${role}`);
    }
    return out;
  }

  /** What the server says itself about the step, and what the demo made of it. None: nothing to compare. */
  async compare(l: Line): Promise<{ mine: string[]; theirs: string[] } | undefined> {
    const ask = async (method: string, more: Json = {}) => (await this.talk.ask(`textDocument/${method}`, { ...this.at(l), ...more })).result;
    switch (l.step) {
      case "problems": return { mine: l.got, theirs: await this.problems(l.text) };
      case "names": return { mine: l.got, theirs: await this.names() };
      case "hover": {
        const c = (await ask("hover"))?.contents;
        const text = (Array.isArray(c) ? c : [c]).map((x: Json) => (typeof x === "string" ? x : x?.value ?? "")).join("\n");
        const theirs = letters(text.replace(/```\w*/g, "").replace(/\]\([^)]*\)/g, "]")), mine = letters(l.got.join(""));
        // The demo shows the errors at this place above it.
        return { mine: [theirs && mine.endsWith(theirs) ? theirs : mine], theirs: [theirs] };
      }
      case "define": case "away": {
        const r = await ask("definition");
        const t = (Array.isArray(r) ? r : [r])[0];
        const range = t?.targetSelectionRange ?? t?.range, uri = t?.targetUri ?? t?.uri ?? "";
        const here = plain(uri) === plain(this.uri);
        const mine = l.got[0].replace(/^defined in .*[\\/]/, "");
        return { mine: [mine], theirs: [here ? `${range.start.line}:${range.start.character}` : uri.split("/").pop()!] };
      }
      case "complete": {
        const r = await ask("completion", { context: { triggerKind: 1 } });
        return { mine: l.got, theirs: (Array.isArray(r) ? r : r?.items ?? []).map((x: Json) => x.label) };
      }
      case "call": {
        const r = await ask("signatureHelp", { context: { triggerKind: 1, isRetrigger: false } });
        const s = r?.signatures[r.activeSignature ?? 0];
        return { mine: [l.got.join("").split("  :  ")[0]], theirs: [s?.label ?? ""] };
      }
      case "rename": {
        const r = await ask("rename", { newName: this.plan.to });
        const files = r?.documentChanges ?? Object.entries(r?.changes ?? {}).map(([uri, edits]) => ({ textDocument: { uri }, edits }));
        const theirs = files.flatMap((f: Json) => f.edits.map((e: Json) => `${f.textDocument.uri.split("/").pop()}:${e.range.start.line + 1}`));
        return { mine: (l.got[1] ?? "").split("\n").map((x) => x.split("  ")[0]), theirs };
      }
      default: return undefined;
    }
  }

  /** The text after all edits of the format. */
  async formatted(text: string, units8: boolean): Promise<string> {
    const { result } = await this.talk.ask("textDocument/formatting", { textDocument: { uri: this.uri }, options: { tabSize: 4, insertSpaces: true } });
    const lines = text.split("\n").map((x) => Buffer.from(x, units8 ? "utf8" : "utf16le"));
    const size = units8 ? 1 : 2, starts = [0];
    for (const x of lines) starts.push(starts.at(-1)! + x.length + size);
    const all = Buffer.from(text, units8 ? "utf8" : "utf16le");
    const place = (p: Json) => (p.line >= lines.length ? all.length : Math.min(starts[p.line] + p.character * size, all.length));
    const edits = (result ?? []).map((e: Json) => ({ from: place(e.range.start), to: place(e.range.end), text: Buffer.from(e.newText, units8 ? "utf8" : "utf16le") })).sort((a: Json, b: Json) => a.from - b.from);
    let at = 0;
    const out: Buffer[] = [];
    for (const e of edits) { out.push(all.subarray(at, e.from), e.text); at = e.to; }
    out.push(all.subarray(at));
    return Buffer.concat(out).toString(units8 ? "utf8" : "utf16le");
  }
}

/** The server of the program, with all that it started itself. */
function children(pid: number): number[] {
  const command = windows
    ? ["powershell", "-NoProfile", "-Command", `Get-CimInstance Win32_Process -Filter "ParentProcessId=${pid}" | ForEach-Object ProcessId`]
    : ["pgrep", "-P", String(pid)];
  try { return execFileSync(command[0], command.slice(1), { encoding: "utf8" }).split(/\s+/).filter(Boolean).map(Number); } catch { return []; }
}

const kill = (pid: number) => { try { process.kill(pid, "SIGKILL"); } catch {} };

async function check(plan: Plan): Promise<string[]> {
  const folder = join(dir, "work", plan.name), file = join(folder, plan.file), faults: string[] = [];
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(join(root, "tools/servers/samples", plan.sample), folder, { recursive: true });
  const empty = { hover: "", define: "", away: "", at: "", typed: "", item: "", call: "", wrong: "", fix: "", title: "", rename: "", to: "", format: false, marks: false, names: false };
  const job = join(folder, "..", `${plan.name}.json`);
  const { name: _, command, sample: __, language: ___, settings, ...steps } = plan;
  writeFileSync(job, JSON.stringify({ ...empty, ...steps, program: command[0], args: command.slice(1), folder, file, settings: JSON.stringify(settings ?? null) }));

  const text = readFileSync(file, "utf8");
  const talk = new Talk(command, folder, env);
  const uri = pathToFileURL(file).href;
  await talk.start(CAN, settings ?? null);
  const units8 = talk.can.positionEncoding === "utf-8";
  talk.open(uri, plan.language, text);
  const direct = new Direct(talk, uri, plan);

  const child = spawn(program, [job], { env, stdio: ["ignore", "pipe", "pipe"] });
  const gone = new Promise<number | null>((done, fail) => child.once("exit", done).once("error", fail));
  const lines: Line[] = [];
  let held = "", said = "", over = false, servers: number[] = [];
  child.stderr.on("data", (b) => { said += b; });
  child.stdout.on("data", (b) => {
    held += b;
    for (let at = held.indexOf("\n"); at >= 0; at = held.indexOf("\n")) {
      const l = JSON.parse(held.slice(0, at)) as Line;
      held = held.slice(at + 1);
      if (l.step === "kill") for (const pid of children(child.pid!)) kill(pid);
      if (l.step === "back") servers = children(child.pid!);
      lines.push(l);
    }
  });
  gone.then(() => { over = true; });
  const timer = setTimeout(() => { faults.push("the program took more than two minutes"); child.kill("SIGKILL"); }, 120_000);

  let now = text, compared = 0;
  const fault = (l: Line, words: string) => faults.push(`${l.step}: ${words}`);
  for (let i = 0; !over || i < lines.length; ) {
    if (i >= lines.length) { await sleep(20); continue; }
    const l = lines[i++];
    if (process.env.VERBOSE) console.log(`   ${l.step} ${l.ms} ms ${l.ok} ${l.line}:${l.unit} ${JSON.stringify(l.got).slice(0, 500)}`);
    if (!l.ok) fault(l, `failed: ${l.got.join(" | ").slice(0, 300)}`);
    if (l.step === "killed" && plan.names && l.got.length === 0) fault(l, "the names went away with the server");
    if (l.step === "format") {
      if (now !== text) { talk.change(uri, text); now = text; }
      compared++;
      if ((await direct.formatted(text, units8)) !== l.text) fault(l, "another text than from the server");
      continue;
    }
    if (!["problems", "names", "hover", "define", "away", "complete", "call", "rename"].includes(l.step)) continue;
    if (l.text !== now) { talk.change(uri, l.text); now = l.text; }
    let r = await direct.compare(l);
    // A server that has just started may not have read all files yet.
    for (let k = 0; k < 5 && r && !same(r.mine, r.theirs); k++) { await sleep(1000); r = await direct.compare(l); }
    compared++;
    if (r && !same(r.mine, r.theirs)) fault(l, `demo ${JSON.stringify(r.mine.filter((x) => !r!.theirs.includes(x))).slice(0, 400)}, server ${JSON.stringify(r.theirs.filter((x) => !r!.mine.includes(x))).slice(0, 400)}`);
  }
  clearTimeout(timer);
  const code = await gone;
  if (code !== 0) faults.push(`the program ended with ${code}: ${said.slice(-500)}`);
  for (const pid of servers) { try { process.kill(pid, 0); faults.push(`process ${pid} of the server is left`); } catch {} }
  await talk.stop();
  const ms = (step: string) => lines.find((l) => l.step === step)?.ms ?? "-";
  console.log(`${faults.length ? "FAILED" : "ok"}  ${plan.name}: ${lines[0]?.got.join(", ")}; ${lines.length} steps, ${compared} compared; ready ${ms("ready")} ms, hover ${ms("hover")}, error comes ${ms("error comes")}; ${said.trim().split("\n").pop()}`);
  for (const x of faults) console.log(`      ${x}`);
  if (process.env.VERBOSE) console.log(said);
  return faults;
}

mkdirSync(join(dir, "home"), { recursive: true });
const all = plans(dir, { node: where("node") ?? process.execPath, clangd: where("clangd"), blood: where("blood") });
const missing = args.filter((a) => !all.some((p) => p.name === a));
if (missing.length) { console.error(`not there: ${missing.join(", ")}`); process.exit(2); }
let bad = 0;
for (const plan of args.length ? all.filter((p) => args.includes(p.name)) : all) bad += (await check(plan)).length;
process.exit(bad ? 1 : 0);
