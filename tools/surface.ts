// bun tools/surface.ts [all | PACKAGE...]: the public names of the packages: how many, those without a doc comment, and those that nothing outside of their package uses.
// A comment that starts with `Inner: ` marks a name that is public only for our other packages: nobody is promised anything about it, see docs/release.md.
// `all` prints each name. Fails when one has no doc comment. Needs `blood` in the PATH.
import { readFileSync } from 'node:fs'

const LIBRARY = 'text notes find diff code colors languages view editor markdown diff-view window chat diff-window markdown-window hints lsp lsp-run files rich rich-copy host letters themes zed-theme vscode-theme'.split(' ')
// Made by a program: their names say it all.
const MADE = ['colors/gen/kinds.blood', 'themes/data.blood']
type Name = { name: string; kind: string; file: string; sig?: string; doc?: string }

const run = (...args: string[]) => Bun.spawnSync(args, { stderr: 'inherit' }).stdout.toString()
const args = process.argv.slice(2)
const all = args.includes('all')
const chosen = args.filter((a) => a !== 'all')

const files = run('git', 'ls-files', '*.blood').trim().split('\n').filter((f) => !f.includes('/gen/') && !f.endsWith('package.blood'))
run('blood', 'pkg', 'fetch')
const words = new Map(files.map((f) => [f, new Set(readFileSync(f, 'utf8').match(/\w+/g))]))
const folderOf = (file: string) => LIBRARY.find((p) => file.startsWith(p + '/')) ?? ''
const isUsed = (folder: string, name: string) => [...words].some(([f, w]) => folderOf(f) !== folder && w.has(name))

const namesOf = (folder: string): Name[] => {
  const prefix = `monacula.${folder.replaceAll('-', '_')}`
  const told = run('blood', '--json', 'map', '--sig', '--docs', `${prefix}.*`)
  const list: Name[] | undefined = JSON.parse(told).sigs
  if (!list) throw new Error(`blood map ${prefix}: ${told}`)
  return list.filter((n) => n.sig?.startsWith('pub ') && !n.name.includes('.gen.') && n.kind !== 'impl' && !MADE.includes(n.file))
}

const rows = (chosen.length ? chosen : LIBRARY).map((folder) => {
  const names = namesOf(folder)
  return { folder, names, inner: names.filter((n) => n.doc?.startsWith('Inner: ')).length, bare: names.filter((n) => !n.doc), idle: names.filter((n) => !isUsed(folder, n.name.split('.').at(-1)!)) }
})
if (all) for (const n of rows.flatMap((r) => r.names)) console.log(`${n.name}\t${n.kind}\t${n.doc ?? ''}`)
else {
  console.log('package\tfor you\tinner\tno doc comment\tused nowhere else')
  for (const r of rows) console.log(`${r.folder}\t${r.names.length - r.inner}\t${r.inner}\t${r.bare.length}\t${r.idle.length}`)
}
for (const r of rows) for (const n of r.bare) console.error(`no doc comment: ${n.name} (${n.file})`)
if (process.env.IDLE) for (const r of rows) for (const n of r.idle) console.error(`used nowhere else: ${n.name} (${n.file})`)
if (rows.some((r) => r.bare.length)) process.exit(1)
