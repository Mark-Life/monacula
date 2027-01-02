// The page of the app: what it asks a system for on a desktop, it asks here. All else is the page of the demo.
import { drafts } from '../../files/web/drafts.ts'
import { memory } from '../../files/web/memory.ts'
import { mac } from '../keys.ts'
import { wearIt, type Menu } from '../menu.ts'
import { start, type Own } from '../page.ts'
import type { Program } from '../program.ts'
import { keyOfApp } from './keys.ts'

/** A copy of a file takes some times its size in memory. */
const LARGEST = 200_000_000
const light = matchMedia('(prefers-color-scheme: light)'), contrast = matchMedia('(prefers-contrast: more)')
const encoder = new TextEncoder()

const menu: Menu = ({ worn, show }) => {
  let last = ''
  const look = () => { const w = worn(); if (w && JSON.stringify(w) !== last) { last = JSON.stringify(w); wearIt(w) } }
  return { start: () => show('app'), look, dress: look, is: name => name === 'app' }
}

start({
  place: document.querySelector('main')!, menu, inside: false, files: { app: { program: 'app', texts: [] } },
  app: hands => {
    let program: Program, promised = false, wishes: string[] = [], exports: () => any, post: ReturnType<typeof drafts>['post']
    const bytes = memory(() => exports())
    /** Calls the program, then draws. */
    const call = (name: string, ...parts: Uint8Array[]) => bytes.lend(parts, (...places) => exports()[name](program.handle, ...places) as number)
    const keep = () => drafts({
      keep: () => { call('web_keep') },
      heard(letters) { for (const l of letters) call('web_heard', l.head, l.body); hands.step() },
      unheard() { call('web_unheard'); hands.step() },
      isOpen: () => !!call('web_is_open'),
      promised(yes) { promised = yes; hands.step() },
    }, new URL('drafts.js', import.meta.url))

    const open = async (files: Iterable<File>) => {
      for (const f of files) {
        if (f.size > LARGEST) { hands.tell(`${f.name} is too large for the browser: ${Math.round(f.size / 1e6)} MB. It can be ${LARGEST / 1e6} MB.`); continue }
        try { call('web_file', encoder.encode(f.name), new Uint8Array(await f.arrayBuffer())) } catch (x) { if (x instanceof DOMException) { hands.tell(`The browser cannot read ${f.name}.`); continue }; throw x }
        hands.step()
      }
    }
    const picker = document.createElement('input')
    picker.type = 'file'
    picker.multiple = true
    picker.addEventListener('change', () => { void open([...picker.files ?? []]); picker.value = '' })
    const hasFiles = (ev: DragEvent) => !!ev.dataTransfer?.types.includes('Files')
    addEventListener('dragover', ev => { if (hasFiles(ev)) ev.preventDefault() })
    addEventListener('drop', ev => { if (!hasFiles(ev)) return; ev.preventDefault(); void open([...ev.dataTransfer!.files]) })
    for (const m of [light, contrast]) m.addEventListener('change', hands.step)

    const grant = (wish: string) => {
      if (wish[0] === 'o') picker.click()
      else if (wish[0] === 'p') hands.paste()
      else if (wish[0] === 't') document.title = `${wish.slice(1)} | Monacula`
      else hands.grant(wish)
    }
    const own: Own = {
      imports(of) {
        exports = of
        return {
          web_now: () => performance.now() * 1e6,
          web_wants: () => (mac ? 1 : 0) | (light.matches ? 2 : 0) | (contrast.matches ? 4 : 0) | (promised ? 8 : 0),
          web_copy: (at, n) => hands.copy(bytes.text(at, n)) ? 1 : 0,
          web_ask: (kind, at, n) => { wishes.push(String.fromCharCode(kind) + bytes.text(at, n)) },
          web_random: (at, n) => { crypto.getRandomValues(bytes.at(at, n)) },
          web_post: (a, an, b, bn) => post({ head: bytes.at(a, an).slice(), body: bytes.at(b, bn).slice() }),
        }
      },
      key: (p, ev) => keyOfApp(ev, ({ code, mods }) => !!p.exports().web_takes(p.handle, code, mods)),
      closes: p => !!p.exports().web_closes(p.handle),
      focused: (p, yes) => { p.exports().web_focus(p.handle, yes ? 1 : 0) },
      started(p) { program = p; ({ post } = keep()) },
      after() { const all = wishes; wishes = []; all.forEach(grant) },
    }
    return own
  },
})
