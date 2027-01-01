// bun app/mac/times.ts APP FILE [ROUNDS]: how long the start takes, step by step. macOS only.
// APP is a bundle. Each round starts it once as a program and once through `open`, then opens a second file in the app that runs: as a tab and as a window, in turns.
// A window comes and goes for each: leave the Mac alone, or the numbers say nothing.
import { rmSync } from "node:fs"
import { resolve } from "node:path"

const steps = ["asked", "start", "main", "file", "appkit", "window", "device", "fonts", "drawn", "front", "seen", "text", "frame", "shown"] as const
type Step = (typeof steps)[number]
type Run = Partial<Record<Step, number>>

const [app = "", file = "", rounds = "20"] = Bun.argv.slice(2)
if (!app || !file) throw new Error("usage: bun app/mac/times.ts APP FILE [ROUNDS]")
const bundle = resolve(app)
const plist = async (key: string) => (await Bun.$`plutil -extract ${key} raw ${bundle}/Contents/Info.plist`.text()).trim()
const program = `${bundle}/Contents/MacOS/${await plist("CFBundleExecutable")}`
const log = `${bundle}.times`
const second = `${bundle}.second.ts`
// The drafts of the user stay out of it.
const state = `${bundle}.state`
await Bun.write(second, "export const second = 2\n")

const open = (as: string) => Bun.write(`${state}/settings.json`, JSON.stringify({ open: as }))

const now = () => performance.timeOrigin + performance.now()
const nap = (ms: number) => Bun.sleep(ms)
const lines = async () => ((await Bun.file(log).exists()) ? (await Bun.file(log).text()).trim().split("\n") : [])

/** All steps since line `from`, relative to `zero`. The first of each name counts. */
const read = async (from: number, zero: number, last: Step = "seen"): Promise<Run> => {
	const end = now() + 4000
	for (;;) {
		const run = Object.fromEntries((await lines()).slice(from).toReversed().map((l) => l.split("\t")).map(([k, v]) => [k, Number(v) - zero])) as Run
		if (run[last] || now() > end) return run
		await nap(20)
	}
}
const stop = async () => {
	await Bun.$`pkill -f ${`^${program}`}`.nothrow().quiet()
	while ((await Bun.$`pgrep -f ${`^${program}`}`.nothrow().quiet()).exitCode === 0) await nap(20)
}

const direct = async () => {
	rmSync(log, { force: true })
	const zero = now()
	Bun.spawn([program, file], { env: { ...process.env, MONACULA_TIMES: log, MONACULA_STATE: state }, stdout: "ignore", stderr: "ignore" })
	const run = await read(0, zero)
	await stop()
	return run
}
const opened = async (path: string, from: number, last?: Step) => {
	const zero = now()
	Bun.spawn(["open", "-a", bundle, "--env", `MONACULA_TIMES=${log}`, "--env", `MONACULA_STATE=${state}`, path])
	return read(from, zero, last)
}

const median = (all: number[]) => all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)]
const row = (name: string, runs: Run[], zero?: Step, last: Step = "seen") => {
	const cell = (s: Step) => {
		const all = runs.flatMap((r) => (r[s] === undefined ? [] : [(r[s] ?? 0) - (zero ? (r[zero] ?? 0) : 0)]))
		return all.length ? Math.round(median(all) ?? 0) : "-"
	}
	const ends = runs.flatMap((r) => (r[last] === undefined ? [] : [(r[last] ?? 0) - (zero ? (r[zero] ?? 0) : 0)]))
	console.log(`| ${name} | ${steps.map(cell).join(" | ")} | ${Math.round(Math.max(...ends))} | ${ends.length} |`)
}

const [plain, through, tab, own]: [Run[], Run[], Run[], Run[]] = [[], [], [], []]
await stop()
// macOS checks a program that it has not seen yet, so the first start of a new build takes longer. It is told apart.
const first = await direct()
for (let i = 0; i < Number(rounds); i++) {
	plain.push(await direct())
	await nap(100)
	rmSync(log, { force: true })
	const as = i % 2 ? "window" : "tab"
	await open(as)
	through.push(await opened(file, 0))
	await nap(300)
	if (as === "tab") tab.push(await opened(second, (await lines()).length, "shown"))
	else own.push(await opened(second, (await lines()).length))
	await stop()
	await nap(100)
}
rmSync(log, { force: true })
rmSync(second, { force: true })
rmSync(state, { force: true, recursive: true })
console.log(`first start: ${Math.round((first.seen ?? Number.NaN) - (first.start ?? 0))} ms\n`)
console.log(`ms, medians | ${steps.join(" | ")} | slowest | runs`)
console.log(`|---|${steps.map(() => "---:|").join("")}---:|---:|`)
row("the program, from its start", plain, "start")
row("`open`, from the call", through)
row("`open`, from the start of the program", through, "start")
row("a second file as a tab, from the call of `open`", tab, undefined, "shown")
row("a second file as a tab, from the wish of the system", tab, "asked", "shown")
row("a second file as a window, from the call of `open`", own)
row("a second file as a window, from the wish of the system", own, "asked")
