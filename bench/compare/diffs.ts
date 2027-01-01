// bun diffs.ts texts BLOOD OUT: pairs of texts made from the sources of Blood. bun diffs.ts git FOLDER NAME...: times of `git diff` on them, as `own/main.blood` prints them.
import { mkdirSync } from 'node:fs'
const [what, folder, ...rest] = process.argv.slice(2)

/** The same numbers on each machine. */
const random = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32 }

async function texts(blood: string, out: string) {
  const files = [...new Bun.Glob('{compiler,std,pkg,examples,apps}/**/*.blood').scanSync(blood)].sort()
  const lines: string[] = []
  for (const f of files) { if (lines.length >= 1_000_000) break; for (const line of (await Bun.file(`${blood}/${f}`).text()).trimEnd().split('\n')) lines.push(line) }
  // Too few sources: the same files again, each line with a number, so that no part is there twice.
  const real = lines.length
  for (let i = 0; lines.length < 1_000_000; i++) lines.push(`${lines[i]} // ${Math.floor(i / real) + 2}`)
  const all = lines.slice(0, 1_000_000), dice = random(5)
  const write = async (name: string, old: string[], now: string[]) => { await Bun.write(`${out}/${name}.old`, old.join('\n') + '\n'); await Bun.write(`${out}/${name}.new`, now.join('\n') + '\n') }
  mkdirSync(out, { recursive: true })
  const some = all.slice(0, 100_000)
  await write('few', some, [...some.slice(0, 50_000), '    let changed = 1', '    let more = 2', '    let last = 3', ...some.slice(50_002)])
  const spots = new Set<number>()
  while (spots.size < 1000) spots.add(Math.floor(dice() * all.length))
  const many: string[] = []
  for (let i = 0; i < all.length; i++) {
    const kind = spots.has(i) ? dice() : 1
    if (kind < 0.4) many.push(`${all[i]} // edited`)
    else if (kind < 0.7) { for (let n = Math.floor(dice() * 8); n >= 0; n--) many.push(all[Math.floor(dice() * all.length)]); many.push(all[i]) }
    else if (kind < 1) i += Math.floor(dice() * 8)
    else many.push(all[i])
  }
  await write('many', all, many)
  const half = all.slice(0, 500_000)
  await write('each', half, half.map(line => `//${line}`))
  await write('empty', [''], [''])
  console.error(`${real} lines of Blood, ${all.length} in the longest text`)
}

/** From files to the count of changed lines: nothing is printed for each line. */
function git(name: string, way: string): [number, number] {
  const times: number[] = []
  let out = ''
  for (let i = 0; i < 7; i++) {
    const from = performance.now()
    out = Bun.spawnSync(['git', '-c', 'core.pager=cat', 'diff', '--no-index', '--no-ext-diff', '--no-textconv', `--diff-algorithm=${way}`, '--numstat', `${folder}/${name}.old`, `${folder}/${name}.new`], { env: { PATH: process.env.PATH!, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' } }).stdout.toString()
    times.push(performance.now() - from)
  }
  const [added = 0, gone = 0] = out.split('\t').map(Number)
  return [times.sort((a, b) => a - b)[3] * 1e6, added + gone]
}

if (what === 'texts') await texts(folder, rest[0])
else for (const way of ['histogram', 'myers']) {
  const [nothing] = git('empty', way)
  for (const name of rest) { const [ns, lines] = git(name, way); console.log(`git ${way}\t${name}\t${Math.round(ns - nothing)}\t${lines}`) }
}
