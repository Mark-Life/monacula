// bun colors.ts ENGINE colors|cold LANG FILE, or: bun colors.ts ENGINE edits FILE. Prints a name, nanoseconds and how much came out, as `own/main.blood` does.
import { ENGINES, type EngineName, type Lang } from './engines.ts'
const [name, what, ...rest] = process.argv.slice(2) as [EngineName, string, ...string[]]
const now = () => performance.now() * 1e6
const WARM = 3e8, TIMED = 5e8
/** `job` takes its own time. */
function timed(job: () => number) {
  for (const from = now(); now() - from < WARM;) job()
  const all: number[] = []
  for (const from = now(); now() - from < TIMED || all.length < 15;) all.push(job())
  return all.sort((a, b) => a - b)[all.length >> 1]
}
const spent = (job: () => unknown) => { const from = now(); job(); return now() - from }
const say = (what: string, ns: number, amount: number) => console.log(`${what}\t${ns.toFixed(0)}\t${amount}`)

if (what === 'edits') {
  const text = await Bun.file(rest[0]).text(), e = await ENGINES[name]('typescript')
  const lines = e.load!(text), middle = lines >> 1
  say('open', timed(() => spent(() => e.load!(text))), lines)
  let turn = 0
  say('key', timed(() => { const key = ++turn % 2 ? 'y' : 'x'; return spent(() => e.replace!(middle, 0, 1, key, false)) }), lines)
  e.load!(text)
  say('backtick', timed(() => { const took = spent(() => e.replace!(2, 0, 0, '`', true)); e.replace!(2, 0, 1, '', true); return took }), lines)
} else {
  const [lang, path] = rest as [Lang, string], file = Bun.file(path)
  const text = await file.text(), bytes = new Uint8Array(await file.arrayBuffer())
  const from = now(), e = await ENGINES[name](lang), input = e.bytes ? bytes : text
  const amount = e.whole(input)
  if (what === 'cold') say('cold', now() - from, amount)
  else say('whole', timed(() => spent(() => e.whole(input))), amount)
}
