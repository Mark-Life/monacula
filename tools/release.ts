// bun tools/release.ts [--write]: is each package complete for others? Whoever takes a package gets only its folder, so its license has to be in it.
// --write copies the license files into the folders, and the newest version of CHANGELOG.md into each package.
// bun tools/release.ts notes: prints the words for the release on GitHub. Nothing is published here. What the owner does: docs/release.md.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, normalize } from 'node:path'
import { changesOf } from './notes.ts'

const git = (...args: string[]) => Bun.spawnSync(['git', ...args]).stdout.toString().trim().split('\n').filter((l) => l)
const read = (file: string) => readFileSync(file, 'utf8')
const same = (a: string, b: string) => existsSync(b) && read(a) === read(b)

const NOT_FOR_OTHERS = ['app', 'demo', 'web', 'bench']
// Code or colors of others are in these.
const WITH_NOTICE = ['colors', 'languages', 'themes']
const LONGEST = 500

const packages = git('ls-files', '*/package.blood').filter((f) => f.split('/').length === 2).map(dirname).filter((p) => !NOT_FOR_OTHERS.includes(p))
const licenses = readdirSync('licenses').map((f) => `licenses/${f}`)
const copies = packages.flatMap((p) => ['LICENSE', ...(WITH_NOTICE.includes(p) ? ['NOTICE', ...licenses] : [])].map((f) => ({ from: f, to: join(p, f) })))

const nameOf = (p: string) => `monacula.${p.replaceAll('-', '_')}`
const version = read('CHANGELOG.md').match(/^## The packages, (\d+\.\d+\.\d+)$/m)?.[1] ?? ''
if (process.argv.includes('notes')) { console.log(changesOf(`The packages, ${version}`, `v${version}`)); process.exit(0) }
if (process.argv.includes('--write')) {
  for (const { from, to } of copies) { mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to) }
  for (const f of packages.map((p) => join(p, 'package.blood'))) writeFileSync(f, read(f).replace(/^    version: ".*"$/m, `    version: "${version}"`))
}
const readme = read('README.md')

const inPackage = (p: string): string[] => {
  const spec = read(join(p, 'package.blood'))
  const deps = [...spec.matchAll(/Dep \{ name: "(monacula\.[a-z_]+)"/g)].map((m) => m[1])
  return [
    !spec.startsWith('/// ') && 'no line that says what it is',
    !spec.includes(`name: "${nameOf(p)}"`) && `its name is not ${nameOf(p)}`,
    !spec.includes(`\n    version: "${version}"\n`) && `its version is not ${version}, the newest in CHANGELOG.md`,
    spec.includes('.Path') && 'a .Path dependency: nobody can fetch it',
    !readme.includes(`| [\`${p}\`](${p}/README.md) |`) && 'not in the README',
    ...deps.filter((d) => !packages.some((q) => nameOf(q) === d)).map((d) => `needs ${d}, which is not for others`),
  ].filter((x) => typeof x === 'string').map((x) => `${p}: ${x}`)
}

const isMade = (f: string) => f.includes('/gen/') || f === 'themes/data.blood'
const long = git('ls-files', '*.blood', '*.ts', '*.sh').filter((f) => !isMade(f) && read(f).split('\n').length > LONGEST + 1).map((f) => `${f}: more than ${LONGEST} lines`)

const anchorOf = (title: string) => title.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-')
const anchorsOf = (file: string) => [...read(file).replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#+ (.*)$/gm)].map((m) => anchorOf(m[1]))
const links = git('ls-files', '*.md').flatMap((file) =>
  [...read(file).replace(/^```[\s\S]*?^```/gm, '').matchAll(/\]\((?!https?:|mailto:)([^)\s]*)\)/g)].flatMap(([, link]) => {
    const [path, anchor] = link.split('#')
    const to = path ? normalize(join(dirname(file), path)) : file
    if (!existsSync(to)) return [`${file}: no file for the link ${link}`]
    if (basename(file).startsWith('NOTICE') && dirname(file) !== '.' && link.startsWith('..')) return [`${file}: others get only this folder, so not the link ${link}`]
    return anchor && to.endsWith('.md') && !anchorsOf(to).includes(anchor) ? [`${file}: no title for the link ${link}`] : []
  }))

const starts = [...readme.matchAll(/^```blood\n([\s\S]*?)^```/gm)].map((m) => m[1])
const bare = (spec: string) => spec.replace(/, source: \.Git \{[^}]*\}/g, '')
const start = [
  bare(starts[0] ?? '') !== read('examples/show/package.blood') && 'README.md: its package.blood is not that of examples/show',
  starts[1] !== read('examples/show/main.blood') && 'README.md: its main.blood is not that of examples/show',
].filter((x) => typeof x === 'string')

const wrong = [
  ...start,
  ...packages.flatMap(inPackage),
  ...copies.filter(({ from, to }) => !same(from, to)).map(({ from, to }) => `${to}: not the same as ${from}: bun tools/release.ts --write`),
  ...long,
  ...links,
]
for (const w of wrong) console.error(`WRONG ${w}`)
console.log(`${packages.length} packages, version ${version}, ${wrong.length} wrong`)
process.exit(wrong.length ? 1 : 0)
