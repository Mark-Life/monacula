// bun tools/readmes.ts [--write] [PACKAGE...]: the program in the README of each package is built, run and weighed.
// Each `blood` block with a `namespace` line is a program, there and in docs/. The first one of a README is the smallest use of its package:
// what it prints is the `text` block behind it, its size stands in docs/choose.md, and its package.blood at the end of the README.
// --write puts sizes, costs and package.blood files into the texts. A size may differ by 4%: compilers differ. Sizes are those of Linux x86-64, other systems only build and run.
// Needs `blood` in the PATH, and on Linux the headers for a window: docs/demo.md#linux.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MARGIN = 0.04
const SAME = 0.01
const URL = 'https://github.com/Mark-Life/monacula.git'
const PAGE = 'docs/choose.md'
const out = join(process.cwd(), '.deps/readmes')
const read = (f: string) => readFileSync(f, 'utf8')
const git = (...a: string[]) => Bun.spawnSync(['git', ...a]).stdout.toString().trim().split('\n').filter(Boolean)
const nameOf = (p: string) => p.replaceAll('-', '_')

const args = process.argv.slice(2)
const writes = args.includes('--write')
const members = [...read('workspace.blood').matchAll(/"([^"]+)"/g)].map((m) => m[1]!)
const packages = members.filter((p) => !p.includes('/') && !['app', 'demo'].includes(p))
const chosen = args.filter((a) => a !== '--write')
const specs = members.map((p) => read(`${p}/package.blood`)).join('\n')

type Block = { kind: string; text: string }
// `blood built-here`: site/check/names.ts knows no namespace such as `gen` in a package, so it leaves this block to the build.
const blocksOf = (md: string): Block[] => [...md.matchAll(/^```(\w*)[^\n]*\n([\s\S]*?)^```$/gm)].map((m) => ({ kind: m[1]!, text: m[2]! }))
const isProgram = (b: Block) => b.kind === 'blood' && /^namespace \w+$/m.test(b.text)
const sizeText = (n: number) => `${(n / 1e6).toFixed(2)} MB`

/** Our own packages that come with this one. */
const withAll = (p: string, seen = new Set<string>()): Set<string> => {
  if (seen.has(p)) return seen
  seen.add(p)
  for (const m of read(`${p}/package.blood`).split('test_deps')[0]!.matchAll(/"monacula\.(\w+)"/g)) withAll(m[1]!.replaceAll('_', '-'), seen)
  return seen
}
const brings = (p: string, dep: string) => [...withAll(p)].some((q) => read(`${q}/package.blood`).includes(`name: "${dep}"`))
/** What `package.blood` has to allow, as our own packages and Blood 0.0.28 want it. */
// More than another package of ours gives it is a mistake for Blood, as less is.
const mentions = (p: string) => [...specs.matchAll(new RegExp(`Dep \\{ name: "monacula\\.${nameOf(p)}"(, allow_ffi: true)?`, 'g'))]
const hasCode = (p: string) => (mentions(p).length > 0 ? mentions(p).some((m) => m[1]) : brings(p, 'ui.app'))
const rightsOf = (p: string) => [
  ...(hasCode(p) ? ['allow_ffi: true'] : []),
  ...(read(`${p}/package.blood`).match(/^ {4}caps: \[\..*\]/m) ?? []).map((c) => c.trim()),
]
const usedBy = (code: string) => packages.filter((p) => new RegExp(`\\bmonacula\\.${nameOf(p)}\\.`).test(code))
/** Those that the code names, and those that come along and need a right: Blood wants to hear of each from the program itself. */
const neededBy = (code: string) => {
  const [used, all] = [usedBy(code), new Set(usedBy(code).flatMap((p) => [...withAll(p)]))]
  return packages.filter((p) => used.includes(p) || (all.has(p) && rightsOf(p).length > 0))
}
const depsOf = (code: string, git: boolean) => [
  ...neededBy(code).map((p) => {
    const source = git ? [`source: .Git {\n            url: "${URL}"\n            branch: "main", path: "${p}"\n        }`] : []
    return `Dep { ${[`name: "monacula.${nameOf(p)}"`, ...source, ...rightsOf(p)].join(', ')} }`
  }),
  ...(/\bui\./.test(code) || neededBy(code).some((p) => brings(p, 'ui') && rightsOf(p).length > 0) ? ['Dep {\n            name: "ui", source: .Blood, allow_ffi: true\n            allow_callbacks: ["blood_ui_live_relayout_cb"]\n        }'] : []),
  ...(/\bui\.app\./.test(code) || neededBy(code).some((p) => brings(p, 'ui.app')) ? ['Dep { name: "ui.app", source: .Blood, allow_ffi: true }'] : []),
]
const spec = (name: string, entry: string, deps: string[]) => `Package {\n    name: "${name}"\n    entry: "${entry}.main"\n    deps: [\n${deps.map((d) => `        ${d}\n`).join('')}    ]\n}\n`

type Program = { id: string; space: string; code: string; prints?: string; from: string; first?: string }
const programsOf = (file: string, folder?: string): Program[] => {
  const blocks = blocksOf(read(file))
  return blocks.flatMap((b, i) => {
    if (!isProgram(b)) return []
    const first = folder && !blocks.slice(0, i).some(isProgram) ? folder : undefined
    const next = blocks[i + 1]
    return [{ id: `${file.replace(/\W+/g, '_')}_${i}`.toLowerCase(), space: b.text.match(/^namespace (\w+)$/m)![1]!, code: b.text, from: file, ...(next?.kind === 'text' ? { prints: next.text } : {}), ...(first ? { first } : {}) }]
  })
}

const missing = packages.filter((p) => !existsSync(`${p}/README.md`))
for (const p of missing) console.error(`WRONG ${p}: no README.md`)
const all = [...packages.filter((p) => !missing.includes(p)).flatMap((p) => programsOf(`${p}/README.md`, p)), ...git('ls-files', 'docs/*.md').flatMap((f) => programsOf(f))]
const programs = all.filter((p) => chosen.length === 0 || chosen.some((c) => p.from.startsWith(`${c}/`) || p.from === c))
const wrong: string[] = [...missing]
const say = (w: string) => { wrong.push(w); console.error(`WRONG ${w}`) }

// The programs next to copies of our packages: so no build file comes into the folders of the repo.
const room = join(out, 'src')
rmSync(room, { recursive: true, force: true })
mkdirSync(room, { recursive: true })
for (const p of packages) cpSync(p, join(room, p), { recursive: true })
const put = (p: Program, id: string, deps: string[], code = p.code) => {
  mkdirSync(join(room, id), { recursive: true })
  // Each in a namespace of its own, for they are all in one workspace here.
  writeFileSync(join(room, id, 'main.blood'), code.replace(/^namespace \w+$/m, `namespace ${id}`))
  writeFileSync(join(room, id, 'package.blood'), spec(id, id, deps))
}
for (const p of programs) put(p, p.id, depsOf(p.code, false))
// The same with every package in `package.blood`: what is not used must not come along.
// Except `ui`: Blood 0.0.28 links the window libraries of the system for it, used or not.
const heavy = programs.filter((p) => p.first === 'text' || p.first === 'window').map((p) => ({ ...p, id: `${p.id}_all` }))
const every = (of: string) => packages.filter((p) => brings(of, 'ui') || !brings(p, 'ui')).map((p) => `monacula.${nameOf(p)}.`).join(' ')
for (const p of heavy) put(p, p.id, depsOf(every(p.first!), false))
const EMPTY = 'empty'
const nothing: Program = { id: EMPTY, space: EMPTY, from: 'an empty program', code: 'namespace empty\n\npub fn main() -> u8 { 0 }\n' }
put(nothing, EMPTY, [])
const bare: Program = {
  id: 'bare', space: 'bare', from: 'an empty window',
  code: `namespace bare\n\nenum Msg { No }\n\npub fn main() -> u8 {\n    provide { std.sys.Host, ui.WindowHost } {\n        ui.app.run<u8, Msg>("bare", 200.0, 200.0, 0, { _s, mut v => v.text("t", "a", ui.StyleId.none()) }, { mut _s, move _m, mut _c => () })\n    }\n}\n`,
}
put(bare, bare.id, depsOf(bare.code, false))
const built = [nothing, bare, ...programs, ...heavy]
writeFileSync(join(room, 'workspace.blood'), `Workspace { members: [${[...packages, ...built.map((p) => p.id)].map((p) => `"${p}"`).join(', ')}] }\n`)

const db = process.env.README_DB ?? join(process.env.XDG_CACHE_HOME ?? join(process.env.HOME!, '.cache'), 'monacula', `readmes-${Bun.hash(room)}`)
const blood = (...a: string[]) => Bun.spawnSync(['blood', ...a], { cwd: room, env: { ...process.env, BLOOD_DB: db }, stderr: 'pipe' })
const lock = blood('pkg', 'lock')
if (lock.exitCode !== 0) { console.error(lock.stdout.toString() + lock.stderr.toString()); process.exit(1) }

const sizes = new Map<string, number>()
for (const p of built) {
  const file = join(out, p.id)
  const r = blood('build', `${p.id}.main`, '-o', file)
  if (r.exitCode !== 0) { say(`${p.from}: the program does not build\n${(r.stdout.toString() + r.stderr.toString()).split('\n').slice(0, 14).join('\n')}`); continue }
  sizes.set(p.id, statSync(file).size)
  if (p.prints === undefined) continue
  const ran = Bun.spawnSync([file], { cwd: out, timeout: 20_000 })
  const told = ran.stdout.toString()
  if (told !== p.prints) say(`${p.from}: prints\n${told}${ran.stderr.toString()}not\n${p.prints}`)
}
for (const p of heavy) {
  const plain = sizes.get(p.id.replace(/_all$/, ''))
  // A percent, for the names of the packages change the order of things in it.
  if (plain !== undefined && Math.abs(plain - (sizes.get(p.id) ?? 0)) > plain * SAME) say(`${p.first}: ${plain} bytes, and ${sizes.get(p.id)} with all packages in package.blood that it does not use`)
}

const check = (file: string, was: string, now: string) => {
  if (was === now) return
  if (writes) writeFileSync(file, now)
  else say(`${file} is not as tools/readmes.ts makes it: bun tools/readmes.ts --write`)
}
const isNear = (told: number, size: number) => Math.abs(told * 1e6 - size) <= Math.max(MARGIN * size, 6_000)

/** The row of a package in a table, with its size in the second group, or the row of `nothing` or `bare`. */
const rowOf = (p: string) => new RegExp(`^(\\| ${ROWS[p] ?? `.* \\| \\[\`${p}\`\\]\\([^)]*\\)`} \\| )([\\d.]+) MB( \\|)$`, 'm')
const ROWS: Record<string, string> = { empty: 'An empty program \\|', bare: 'A window of `ui` with one letter \\|' }

// Without the headers Blood builds a program that opens no window, and a far smaller one.
if (process.platform === 'linux' && !readFileSync(join(out, bare.id)).includes('libwayland-client.so')) { console.error('no headers for a window: docs/demo.md#linux'); process.exit(1) }
const weighs = process.platform === 'linux' && process.arch === 'x64'

let page = read(PAGE)
for (const p of [nothing, bare, ...programs.filter((x) => x.first)]) {
  const [size, name] = [sizes.get(p.id), p.first ?? p.id]
  if (size === undefined) continue
  const row = rowOf(name)
  const told = page.match(row)
  if (!told) say(`${PAGE}: no row with a size for ${name}`)
  else if (weighs && !isNear(Number(told[2]), size)) {
    if (writes) page = page.replace(row, (_, a, _size, c) => `${a}${sizeText(size)}${c}`)
    else say(`${PAGE}: ${name} is ${sizeText(size)} now, not ${told[2]} MB: bun tools/readmes.ts --write`)
  }
  console.log(`${name}\t${size} bytes`)
}
check(PAGE, read(PAGE), page)

const window = page.match(rowOf(bare.id))?.[2]
for (const p of programs.filter((x) => x.first)) {
  const [file, others] = [`${p.first}/README.md`, [...withAll(p.first!)].filter((q) => q !== p.first).sort()]
  const told = page.match(rowOf(p.first!))?.[2]
  const costs = `**Costs:** the program above is ${told} MB, built on Linux x86-64. An empty ${Number(told) > Number(window) ? `window is ${window}` : `one is ${page.match(rowOf(EMPTY))?.[2]}`} MB. With it come ${others.length ? others.map((q) => `\`${q}\``).join(', ') : 'no other packages of ours'}${brings(p.first!, 'ui') ? ', and `ui` of Blood' : ''}.`
  const foot = `<details><summary>The <code>package.blood</code> for it</summary>\n\n\`\`\`blood\n${spec(p.space, p.space, depsOf(p.code, true))}\`\`\`\n\n</details>\n`
  const was = read(file)
  const now = was.replace(/^\*\*Costs:\*\*.*$/m, costs).replace(/^<details>[\s\S]*$/m, foot)
  if (!/^\*\*Costs:\*\*/m.test(was) || !was.includes('<details>')) say(`${file}: no line with **Costs:**, or no <details> at its end`)
  check(file, was, now)
}
console.log(`${programs.length} programs, ${wrong.length} wrong`)
process.exit(wrong.length ? 1 : 0)
