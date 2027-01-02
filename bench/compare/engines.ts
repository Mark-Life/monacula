// The other highlighters, and Monacula as WebAssembly, each behind the same few functions. Nothing is loaded before `start`, so a cold start can be timed.
export type Lang = 'typescript' | 'json' | 'css' | 'html'
/** `whole` gives the number of tokens; `load`, `replace` only where a program can edit. `all`: other lines get new colors too, which Lezer does not find out itself. Each takes the text in the form it likes best. */
export type Engine = {
  bytes?: true
  whole: (text: any) => number
  load?: (text: string) => number
  replace?: (line: number, column: number, drop: number, text: string, all: boolean) => number
}
const read = async (path: string) => new Uint8Array(await Bun.file(path).arrayBuffer())
const near = (path: string) => `${import.meta.dir}/${path}`

/** The fastest thing it has: records of 6 bytes, kind and end, from bytes of UTF-8. And its tokenizer for editors. */
async function pierre(lang: Lang): Promise<Engine> {
  const dist = near('node_modules/@pierre/highlights/dist')
  const [{ HighlightsHighlighter, assertWasmModule, init }, { default: LANGS }, wasm] = await Promise.all([import(`${dist}/highlighter.js`), import(`${dist}/languages.js`), read(`${dist}/highlights.wasm`)])
  init(new WebAssembly.Module(wasm))
  const raw = new HighlightsHighlighter(assertWasmModule()), id = LANGS[lang === 'json' ? 'jsonc' : lang]
  let live: any, Live: any, theme: any
  return {
    bytes: true,
    whole(text: Uint8Array) { raw.lexRecords(id, raw.writeInput(text), undefined, 5); return raw.dv.getUint32(10, true) / 6 },
    load(text) {
      Live ??= require(`${dist}/live.js`).LiveTokenizer
      theme ??= require(`${dist}/themes/pierre-dark.js`).default
      live?.dispose()
      live = new Live({ lang, theme, code: text })
      return live.lineCount
    },
    replace(line, character, drop, newText) {
      live.applyEdits([{ range: { start: { line, character }, end: { line, character: character + drop } }, newText }])
      return live.getLineRecords(line).data.length
    },
  }
}

const shiki = (kind: 'oniguruma' | 'javascript') => async (lang: Lang): Promise<Engine> => {
  const [{ createHighlighterCore }, engine, grammar, theme] = await Promise.all([
    import('shiki/core'),
    kind === 'oniguruma'
      ? import('shiki/engine/oniguruma').then(x => x.createOnigurumaEngine(import('shiki/wasm')))
      : import('shiki/engine/javascript').then(x => x.createJavaScriptRegexEngine()),
    { typescript: () => import('shiki/langs/typescript.mjs'), json: () => import('shiki/langs/jsonc.mjs'), css: () => import('shiki/langs/css.mjs'), html: () => import('shiki/langs/html.mjs') }[lang](),
    import('shiki/themes/github-dark.mjs'),
  ])
  const h = await createHighlighterCore({ engine, langs: [grammar.default], themes: [theme.default] })
  const options = { lang: lang === 'json' ? 'jsonc' : lang, theme: 'github-dark' }
  return { whole: text => h.codeToTokensBase(text, options).reduce((n, line) => n + line.length, 0) }
}

/** It gives HTML and nothing else. */
async function hljs(lang: Lang): Promise<Engine> {
  const [{ default: h }, ...all] = await Promise.all([
    import('highlight.js/lib/core'),
    import('highlight.js/lib/languages/typescript'), import('highlight.js/lib/languages/json'), import('highlight.js/lib/languages/css'),
    import('highlight.js/lib/languages/xml'), import('highlight.js/lib/languages/javascript'),
  ])
  ;['typescript', 'json', 'css', 'html', 'javascript'].forEach((name, i) => h.registerLanguage(name, all[i].default))
  return { whole: text => h.highlight(text, { language: lang, ignoreIllegals: true }).value.length }
}

/** The parser of CodeMirror: a tree, then a class for each token. After an edit it keeps the parts of the old tree that are still right. */
async function lezer(lang: Lang): Promise<Engine> {
  const [{ highlightTree, classHighlighter }, { TreeFragment }] = await Promise.all([import('@lezer/highlight'), import('@lezer/common')])
  const js = () => import('@lezer/javascript').then(x => x.parser), css = () => import('@lezer/css').then(x => x.parser)
  const html = async () => {
    const [{ parser, configureNesting }, script, style] = await Promise.all([import('@lezer/html'), js(), css()])
    return parser.configure({ wrap: configureNesting([{ tag: 'script', parser: script }, { tag: 'style', parser: style }]) })
  }
  const parser = await { typescript: () => js().then(p => p.configure({ dialect: 'ts' })), json: () => import('@lezer/json').then(x => x.parser), css, html }[lang]()
  const colors = (tree: any, from?: number, to?: number) => { let n = 0; highlightTree(tree, classHighlighter, () => { n++ }, from, to); return n }
  let tree: any, head = '', line = '', tail = '', row = -1, flat = ''
  /** The line that is edited, apart from the text before and after it: to join 5 MB after each key would cost more than the parser. */
  const open = (at: number) => {
    if (at === row) return
    flat = head + line + tail
    let from = 0
    for (let i = 0; i < at; i++) from = flat.indexOf('\n', from) + 1
    const to = flat.indexOf('\n', from)
    ;[head, line, tail, row] = [flat.slice(0, from), flat.slice(from, to), flat.slice(to), at]
  }
  const input = () => {
    const [a, b] = [head.length, head.length + line.length]
    return {
      length: b + tail.length, lineChunks: false,
      chunk: (at: number) => at < a ? head.slice(at, at + 2048) : at < b ? line.slice(at - a) : tail.slice(at - b, at - b + 2048),
      read: (from: number, to: number) => (from < a ? head.slice(from, to) : '') + (from < b && to > a ? line.slice(Math.max(from - a, 0), to - a) : '') + (to > b ? tail.slice(Math.max(from - b, 0), to - b) : ''),
    }
  }
  return {
    whole: text => colors(parser.parse(text)),
    load(text) { [head, line, tail, row] = [text, '', '', -1]; tree = parser.parse(text); return colors(tree) },
    replace(at, column, drop, text, all) {
      open(at)
      const from = head.length + column
      line = line.slice(0, column) + text + line.slice(column + drop)
      const old = TreeFragment.applyChanges(TreeFragment.addTree(tree), [{ fromA: from, toA: from + drop, fromB: from, toB: from + text.length }])
      tree = parser.parse(input(), old)
      return colors(tree, head.length, all ? tree.length : head.length + line.length)
    },
  }
}

/** The same Blood code as the program `compare`, built for the web. */
async function monacula(lang: Lang): Promise<Engine> {
  const { instance } = await WebAssembly.instantiate(await read(near('compare.wasm')))
  const e = instance.exports as any, encoder = new TextEncoder()
  let at = 0, size = 0, view = new Uint8Array()
  /** Room for so many bytes. The memory gets a new buffer when it grows. */
  const room = (bytes: number) => {
    if (bytes > size) { if (at) e.blood_free(at, size); size = bytes; at = e.blood_alloc(size, 16) >>> 0 }
    if (view.buffer !== e.memory.buffer) view = new Uint8Array(e.memory.buffer)
  }
  const put = (b: Uint8Array): [number, number] => { room(b.length); view.set(b, at); return [at, b.length] }
  const handle = e.compare_open(...put(encoder.encode(lang)))
  return {
    bytes: true,
    whole: (text: Uint8Array) => e.compare_whole(handle, ...put(text)),
    load: text => e.compare_load(handle, ...put(encoder.encode(text))),
    replace(line, column, drop, text) {
      room(3 * text.length)
      return e.compare_replace(handle, line, column, drop, at, encoder.encodeInto(text, view.subarray(at, at + size)).written)
    },
  }
}

export const ENGINES = { monacula, pierre, lezer, 'shiki oniguruma': shiki('oniguruma'), 'shiki javascript': shiki('javascript'), 'highlight.js': hljs }
export type EngineName = keyof typeof ENGINES
