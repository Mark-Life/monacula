// bun table.ts RAW...: three rounds to Markdown, the middle one of the three. A number that is missing stops with an error.
const rounds = await Promise.all(process.argv.slice(2).map(async path => new Map((await Bun.file(path).text()).trim().split('\n').map(line => {
  const [who, what, ns, amount] = line.split('\t')
  return [`${who}\t${what}`, { ns: Number(ns), amount: Number(amount) }] as const
}))))
const of = (who: string, what: string) => {
  const all = rounds.map(r => r.get(`${who}\t${what}`))
  if (!all.every(x => x && x.ns > 0)) throw new Error(`no time for ${who}: ${what}`)
  return all.map(x => x!).sort((a, b) => a.ns - b.ns)[all.length >> 1]
}
const time = (ns: number) => ns >= 1e8 ? `${(ns / 1e6).toFixed(0)} ms` : ns >= 1e7 ? `${(ns / 1e6).toFixed(1)} ms` : ns >= 1e5 ? `${(ns / 1e6).toFixed(2)} ms` : `${(ns / 1e3).toFixed(2)} µs`
const row = (...cells: string[]) => console.log(`| ${cells.join(' | ')} |`)
const head = (...cells: string[]) => { row(...cells); console.log(`|---|${'---:|'.repeat(cells.length - 1)}`) }

const LANGS = ['typescript', 'json', 'css', 'html']
const NAMES: [string, string][] = [
  ['monacula, native', 'Monacula, native'], ['monacula', 'Monacula, WebAssembly in Bun'], ['pierre', 'Pierre Highlights 0.7.0, WebAssembly in Bun'], ['lezer', 'Lezer 1.5.8, of CodeMirror, in Bun'],
  ['shiki oniguruma', 'Shiki 4.8.3, Oniguruma, in Bun'], ['shiki javascript', 'Shiki 4.8.3, JavaScript, in Bun'], ['highlight.js', 'highlight.js 11.13.0, in Bun'],
]
head('Color a whole text', 'TypeScript', 'JSON', 'CSS', 'HTML', 'Cold: load and color 31 KB of TypeScript')
for (const [who, name] of NAMES) row(name, ...LANGS.map(l => time(of(who, `${l} whole`).ns)), time(of(who, 'cold').ns))
console.log('\nThe native program has its code in itself: its cold time has no loading in it.\n')

head('Tokens that came out', 'TypeScript', 'JSON', 'CSS', 'HTML')
for (const [who, name] of NAMES.filter(([who]) => !['monacula, native', 'shiki javascript', 'highlight.js'].includes(who))) row(name.split(',')[0], ...LANGS.map(l => of(who, `${l} whole`).amount.toLocaleString('en')))
console.log()

head('108,000 lines of TypeScript, for an editor', 'Open, all colors', 'A key in the middle', 'A backtick in line 3, all colors')
for (const [who, name] of NAMES.slice(0, 4)) row(name, ...['open', 'key', 'backtick'].map(what => time(of(who, what).ns)))

const TEXTS = [['few', '100,000 lines, 3 changed'], ['many', '1,000,000 lines, 1,000 changes'], ['each', '500,000 lines, each one changed']]
console.log()
head('Diff of two texts, time and lines in the answer', ...TEXTS.map(([, name]) => name))
for (const [who, name] of [['monacula', 'Monacula, native'], ['blood', 'Package `diff` of Blood 0.0.28'], ['imara histogram', 'imara-diff 0.2.0, histogram'], ['imara myers', 'imara-diff 0.2.0, Myers'], ['git histogram', 'git, histogram, with reading the files'], ['git myers', 'git, Myers, with reading the files']]) {
  row(name, ...TEXTS.map(([text]) => { const { ns, amount } = of(who, text); return `${time(ns)}, ${amount.toLocaleString('en')}` }))
}
