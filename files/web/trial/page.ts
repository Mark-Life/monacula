// A page with texts that are kept. `trial` is for files/web/check.ts.
import { drafts } from '../drafts.ts'
import { memory, type Letter } from '../memory.ts'

const encoder = new TextEncoder(), area = document.querySelector('textarea')!, line = document.querySelector('#state')!
let e: any, said = '', h: bigint, timer = 0, broken = ''
const bytes = memory(() => e)
const now = () => BigInt(Math.round(performance.now() * 1e6)) + 1n
const env = {
  page_post: (a: number, an: number, b: number, bn: number) => post({ head: bytes.at(a, an).slice(), body: bytes.at(b, bn).slice() }),
  page_random: (at: number, n: number) => { crypto.getRandomValues(bytes.at(at, n)) },
  page_say: (at: number, n: number) => { said = bytes.text(at, n) },
}
// `std` names functions of a system too. Nothing here calls them.
const all = new Proxy(env, { get: (own, what) => own[what as keyof typeof own] ?? (() => { throw new Error(`${String(what)}: not in a browser`) }) })
e = (await WebAssembly.instantiateStreaming(fetch('trial.wasm'), { env: all })).instance.exports
h = e.page_open()

const state = () => {
  e.page_state(h)
  const [docs, ready, open, elsewhere, why] = said.split('\n')
  return { docs: Number(docs), ready: ready === 'true', open: open === 'true', elsewhere: Number(elsewhere), why }
}
const text = (i: number) => { e.page_text(h, i); return said }
/** After each call: send what it is time for, and come back when more is. */
const turn = (now_all = false) => {
  e.page_keep(h, now(), now_all ? 1 : 0)
  clearTimeout(timer)
  const due: bigint = e.page_due(h)
  if (due) timer = setTimeout(turn, Math.max(0, Number(due - now()) / 1e6)) as unknown as number
  const s = state()
  line.textContent = s.why || [s.open ? 'Not kept yet.' : 'Kept.', s.elsewhere ? `${s.elsewhere} unsaved in another tab, and it stays there.` : ''].join(' ')
}
/** With `?blind` no text is shown, for times: the field of a browser is slow with 50 MB. */
const blind = location.search === '?blind'
const show = () => { if (!blind && state().docs && area.value !== text(0)) area.value = text(0) }

const { post } = drafts({
  keep: turn,
  heard(letters: Letter[]) {
    for (const l of letters) bytes.lend([l.head, l.body], (a, an, b, bn) => e.page_heard(h, a, an, b, bn, now()))
    const s = state()
    if (s.ready && !s.docs) e.page_new(h)
    turn()
    show()
  },
  unheard(why) { broken = why; e.page_unheard(h, now()); if (!state().docs) e.page_new(h); turn() },
  isOpen: () => state().open,
}, 'drafts.js')

const edit = (doc: number, from: number, to: number, words: string) => { bytes.lend([encoder.encode(words)], (at, n) => e.page_edit(h, doc, from, to, at, n, now())); turn(); show() }
area.oninput = () => {
  const old = text(0), is = area.value
  let from = 0, back = 0
  while (from < old.length && from < is.length && old[from] === is[from]) from++
  while (back < old.length - from && back < is.length - from && old[old.length - 1 - back] === is[is.length - 1 - back]) back++
  // Never in the middle of a letter of two units.
  if (/[\ud800-\udbff]/.test(is[from - 1] ?? '')) from--
  if (/[\udc00-\udfff]/.test(is[is.length - back] ?? '')) back--
  const size = (s: string) => encoder.encode(s).length
  edit(0, size(old.slice(0, from)), size(old.slice(0, old.length - back)), is.slice(from, is.length - back))
}
Object.assign(globalThis, { trial: { state, text, edit, drop: (doc: number) => { e.page_drop(h, doc); turn() }, add: () => e.page_new(h), size: (doc: number) => encoder.encode(text(doc)).length, broken: () => broken, all: () => turn(true) } })
