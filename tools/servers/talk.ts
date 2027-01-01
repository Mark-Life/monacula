// A plain client for one language server, without Monacula: it sends whole texts and asks nothing twice.
import { spawn, type ChildProcess } from "node:child_process";
import { pathToFileURL } from "node:url";

export type Place = { line: number; character: number };
export type Json = any;

/** Servers write the same address in several ways: `d%3A` for `D:`. */
export const plain = (uri: string) => decodeURIComponent(uri).toLowerCase();

export class Talk {
  can: Json = {};
  problems = new Map<string, { version?: number; list: Json[]; at: number }>();
  private child: ChildProcess;
  private held = Buffer.alloc(0);
  private next = 1;
  private version = 1;
  private waiting = new Map<number, (m: Json) => void>();
  private folder: string;

  constructor(command: string[], folder: string, env: Record<string, string>) {
    this.folder = folder;
    this.child = spawn(command[0], command.slice(1), { cwd: folder, env, stdio: ["pipe", "pipe", "ignore"] });
    this.child.stdout!.on("data", (b: Buffer) => this.hear(b));
    this.child.stdin!.on("error", () => {});
  }

  async start(can: Json, settings: Json) {
    const uri = pathToFileURL(this.folder).href;
    const r = await this.ask("initialize", {
      processId: process.pid, rootUri: uri, workspaceFolders: [{ uri, name: "project" }], capabilities: can, initializationOptions: settings,
    });
    if (r.error) throw new Error(r.error.message);
    this.can = r.result.capabilities;
    this.tell("initialized", {});
    return r.result;
  }

  ask(method: string, params: Json, patience = 60_000): Promise<Json> {
    const id = this.next++;
    this.send({ jsonrpc: "2.0", id, method, params });
    return new Promise((done) => {
      const timer = setTimeout(() => { this.waiting.delete(id); done({ error: { message: `no answer to ${method}` } }); }, patience);
      this.waiting.set(id, (m) => { clearTimeout(timer); done(m); });
    });
  }

  tell(method: string, params: Json) { this.send({ jsonrpc: "2.0", method, params }); }

  open(uri: string, languageId: string, text: string) { this.tell("textDocument/didOpen", { textDocument: { uri, languageId, version: this.version, text } }); }

  change(uri: string, text: string) { this.problems.delete(plain(uri)); this.tell("textDocument/didChange", { textDocument: { uri, version: ++this.version }, contentChanges: [{ text }] }); }

  async stop() {
    await this.ask("shutdown", null, 3000);
    this.tell("exit", null);
    const end = setTimeout(() => this.child.kill("SIGKILL"), 2000);
    await new Promise<void>((done) => (this.child.exitCode === null && !this.child.killed ? this.child.once("exit", () => done()) : done()));
    clearTimeout(end);
  }

  private send(m: Json) {
    const body = Buffer.from(JSON.stringify(m));
    this.child.stdin!.write(Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body]));
  }

  private hear(more: Buffer) {
    this.held = Buffer.concat([this.held, more]);
    for (;;) {
      const end = this.held.indexOf("\r\n\r\n");
      if (end < 0) return;
      const size = Number(/content-length: *(\d+)/i.exec(this.held.subarray(0, end).toString())![1]);
      if (this.held.length < end + 4 + size) return;
      const m = JSON.parse(this.held.subarray(end + 4, end + 4 + size).toString());
      this.held = this.held.subarray(end + 4 + size);
      if (m.method && m.id !== undefined) this.send({ jsonrpc: "2.0", id: m.id, result: m.method === "workspace/configuration" ? m.params.items.map(() => null) : null });
      else if (m.method === "textDocument/publishDiagnostics") this.problems.set(plain(m.params.uri), { version: m.params.version, list: m.params.diagnostics, at: Date.now() });
      else if (m.id !== undefined) { this.waiting.get(m.id)?.(m); this.waiting.delete(m.id); }
    }
  }
}
