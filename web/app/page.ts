// The page of the app: what it asks a system for on a desktop, it asks here. All else is the page of the demo.
import { drafts } from '../../files/web/drafts.ts'
import { memory } from '../../files/web/memory.ts'
import { mac } from '../keys.ts'
import { wearIt, type Menu } from '../menu.ts'
import { start, type Own } from '../page.ts'
import type { Program } from '../program.ts'
import { files, reaches, type Answer } from './files.ts'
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

    const disk = files({
      heard(job, { how, size = 0, modified = 0, bytes: body = new Uint8Array() }: Answer) { bytes.lend([body], (at, n) => exports().web_told(program.handle, job, how, size, modified, Date.now(), at, n)); hands.step() },
      listed: paths => { call('web_recent', encoder.encode(paths.join('\n'))) },
    })
    const recall = () => { if (reaches) void disk.tell() }
    const refused = (x: unknown) => { if ((x as Error).name !== 'AbortError') hands.tell(`The browser does not show its dialog for files: ${(x as Error).message}`) }

    /** Copies: what a browser gives that reaches no files. */
    const copy = async (files: Iterable<File>) => {
      for (const f of files) {
        if (f.size > LARGEST) { hands.tell(`${f.name} is too large for the browser: ${Math.round(f.size / 1e6)} MB. It can be ${LARGEST / 1e6} MB.`); continue }
        try { call('web_file', encoder.encode(f.name), new Uint8Array(await f.arrayBuffer())) } catch (x) { if (x instanceof DOMException) { hands.tell(`The browser cannot read ${f.name}.`); continue }; throw x }
        hands.step()
      }
    }
    const picker = document.createElement('input')
    picker.type = 'file'
    picker.multiple = true
    picker.addEventListener('change', () => { void copy([...picker.files ?? []]); picker.value = '' })
    const reach = async (handle: FileSystemFileHandle) => { call('web_reached', encoder.encode(await disk.add(handle))); hands.step() }
    const pick = async () => {
      if (!reaches) return picker.click()
      const all = await (globalThis as any).showOpenFilePicker({ multiple: true }).catch(refused)
      for (const handle of all ?? []) await reach(handle)
    }
    /** The browser empties a file that is picked here, so the app writes it in any case. */
    const pickFor = async (doc: number, name: string) => {
      const ask = (x: object): Promise<FileSystemFileHandle> => (globalThis as any).showSaveFilePicker(x)
      const handle = await ask({ suggestedName: name }).catch(x => x instanceof TypeError ? ask({}) : Promise.reject(x)).catch(refused)
      const path = handle ? await disk.add(handle) : ''
      bytes.lend([encoder.encode(path)], (at, n) => exports().web_picked(program.handle, doc, at, n))
      hands.step()
    }
    /** All handles at once: behind the event the browser gives none. A link gives none either, and then the file is a copy. */
    const drop = async (items: DataTransferItem[]) => {
      const all = items.filter(x => x.kind === 'file').map(x => ({ file: x.getAsFile(), folder: !!x.webkitGetAsEntry?.()?.isDirectory, handle: reaches && (x as any).getAsFileSystemHandle().catch(() => null) as false | Promise<FileSystemHandle | null> }))
      for (const { file, folder, handle } of all) {
        const h = await handle
        if (folder || h?.kind === 'directory') hands.tell('This is a folder. Here you can open only files.')
        else if (h && await (h as FileSystemFileHandle).getFile().then(() => true, () => false)) await reach(h as FileSystemFileHandle)
        else if (file) await copy([file])
      }
    }
    const hasFiles = (ev: DragEvent) => !!ev.dataTransfer?.types.includes('Files')
    addEventListener('dragover', ev => { if (hasFiles(ev)) ev.preventDefault() })
    addEventListener('drop', ev => { if (!hasFiles(ev)) return; ev.preventDefault(); void drop([...ev.dataTransfer!.items]) })
    document.addEventListener('visibilitychange', () => { hands.step(); if (!document.hidden) recall() })
    for (const m of [light, contrast]) m.addEventListener('change', hands.step)

    const grant = (wish: string) => {
      if (wish[0] === 'o') void pick()
      else if (wish[0] === 'w') void pickFor(parseInt(wish.slice(1)), wish.slice(wish.indexOf(' ') + 1))
      else if (wish[0] === 'x') void disk.forget()
      else if (wish[0] === 'p') hands.paste()
      else if (wish[0] === 't') document.title = `${wish.slice(1)} | Monacula`
      else hands.grant(wish)
    }
    const own: Own = {
      imports(of) {
        exports = of
        return {
          web_now: () => performance.now() * 1e6,
          web_wants: () => (mac ? 1 : 0) | (light.matches ? 2 : 0) | (contrast.matches ? 4 : 0) | (promised ? 8 : 0) | (reaches ? 16 : 0) | (document.hidden ? 32 : 0),
          web_copy: (at, n) => hands.copy(bytes.text(at, n)) ? 1 : 0,
          web_ask: (kind, at, n) => { wishes.push(String.fromCharCode(kind) + bytes.text(at, n)) },
          web_random: (at, n) => { crypto.getRandomValues(bytes.at(at, n)) },
          web_deed: (job, deed, a, an, b, bn) => { void disk.deed(job, deed, bytes.text(a, an), bytes.at(b, bn).slice()) },
          web_post: (a, an, b, bn) => post({ head: bytes.at(a, an).slice(), body: bytes.at(b, bn).slice() }),
        }
      },
      key: (p, ev) => keyOfApp(ev, ({ code, mods }) => !!p.exports().web_takes(p.handle, code, mods)),
      closes: p => !!p.exports().web_closes(p.handle),
      focused: (p, yes) => { p.exports().web_focus(p.handle, yes ? 1 : 0) },
      started(p) { program = p; ({ post } = keep()); recall() },
      after() { const all = wishes; wishes = []; all.forEach(grant) },
    }
    return own
  },
})
