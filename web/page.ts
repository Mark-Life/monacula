// The page around the demo: brings events in, asks for frames, and draws at most once for each refresh of the screen.
import { ABI_VERSION, EV, FLAG_HAS_DEADLINE, FLAG_ANIMATING, HEADER, HEADER_BYTES, HEADER_WORDS, STRIDE } from './ui/abi.js'
import { keyOf, mac } from './keys.ts'
import { cellOf, paint, type Plane } from './paint.ts'

const canvas = document.querySelector('canvas')!
const typed = document.querySelector('textarea')!
const ink = canvas.getContext('2d', { alpha: false })!
const encoder = new TextEncoder(), decoder = new TextDecoder()
const FOCUS = 2

const load = async (path: string) => {
  const r = await fetch(path)
  if (!r.ok) throw new Error(`${path}: ${r.status}`)
  return r
}
const [{ instance }, file, stream] = await Promise.all([
  WebAssembly.instantiateStreaming(load('demo.wasm')),
  load('queue.ts.txt').then(r => r.arrayBuffer()),
  load('answer.md.txt').then(r => r.arrayBuffer()),
])
const e = instance.exports as any
const ready = performance.now()

/** Bytes of the program that both sides use. They grow, and move when they do. */
function room(stride: number) {
  let at = 0, size = 0
  const fit = (n: number) => {
    if (n > size) {
      if (at) e.blood_free(at, size * stride)
      size = Math.max(n, 2 * size, 64)
      at = e.blood_alloc(size * stride, 16) >>> 0
      if (!at) throw new Error('no memory left')
    }
    return at
  }
  const read = (give: (handle: bigint, at: number, size: number) => number): Plane => {
    let n = give(handle, fit(64), size)
    if (n > size) { fit(n); n = give(handle, at, size) }
    return { at, n }
  }
  const put = (b: Uint8Array): [number, number] => {
    fit(b.length)
    // Only now: more memory is another buffer.
    new Uint8Array(e.memory.buffer, at, b.length).set(b)
    return [at, b.length]
  }
  return { fit, read, put }
}
const input = room(1), second = room(1), head = room(HEADER_BYTES)
const planes = { quads: room(STRIDE.quad), runs: room(STRIDE.run), clips: room(STRIDE.clip), words: room(1) }

let width = innerWidth, height = innerHeight, scale = devicePixelRatio
let size = 12, due = 0, asked = false
let wheel: [number, number] = [0, 0], moved: [number, number] | undefined
/** For `check.ts`: when each picture was ready, and how long the work of its events and the drawing took. */
const log = { ready, first: 0, frames: [] as { at: number, step: number, paint: number }[], work: 0 }
;(globalThis as any).monacula = log

const handle: bigint = e.web_open(width, height, cellOf(ink, size), ...input.put(new Uint8Array(file)), ...second.put(new Uint8Array(stream)))

function step(kind: number = EV.tick, mods = 0, a = 0, b = 0) {
  const from = performance.now()
  const at = head.fit(1)
  if (!e.web_step(handle, BigInt(Math.round(from * 1e6)), kind, mods, a, b, at, HEADER_WORDS)) throw new Error('no frame')
  const d = new DataView(e.memory.buffer, at, HEADER_BYTES)
  if (d.getUint32(HEADER.abi, true) !== ABI_VERSION) throw new Error('another version of ui.web')
  const flags = d.getUint32(HEADER.flags, true)
  clearTimeout(due)
  if (!(flags & FLAG_ANIMATING) && flags & FLAG_HAS_DEADLINE) {
    due = setTimeout(step, Math.max(0, Number(d.getBigUint64(HEADER.deadlineNs, true)) / 1e6 - performance.now()))
  }
  log.work += performance.now() - from
  if (letters()) return
  again = !!(flags & FLAG_ANIMATING)
  draw()
}
let again = false

/** Another size of the letters: measures them, as the program cannot. */
function letters(): boolean {
  const now = e.web_letters(handle) / 64
  if (now === size) return false
  size = now
  e.web_cell(handle, cellOf(ink, size))
  step()
  return true
}

const point = (x: number) => Math.round(x * 16)

/** Moves and turns of the wheel wait for the next picture. */
function waiting() {
  if (moved) { const [x, y] = moved; moved = undefined; step(EV.move, 0, x, y) }
  if (wheel[0] || wheel[1]) { const [x, y] = wheel; wheel = [0, 0]; step(EV.scroll, 0, x, y) }
}
/** Any other event comes after what waits. */
const act: typeof step = (...event) => { waiting(); step(...event) }

function draw() {
  if (asked) return
  asked = true
  requestAnimationFrame(() => {
    if (devicePixelRatio !== scale) resize()
    waiting()
    asked = false
    const from = performance.now()
    const all = { quads: planes.quads.read(e.web_quads), runs: planes.runs.read(e.web_runs), clips: planes.clips.read(e.web_clips), words: planes.words.read(e.web_words) }
    const caret = paint(ink, e.memory.buffer, all, width, height, scale)
    if (caret) typed.style.transform = `translate(${caret[0]}px,${caret[1]}px)`
    const at = performance.now()
    log.first ||= at
    log.frames.push({ at, step: log.work, paint: at - from })
    if (log.frames.length > 5000) log.frames.splice(0, 1000)
    log.work = 0
    if (again) step()
  })
}

function resize() {
  ;[width, height, scale] = [innerWidth, innerHeight, devicePixelRatio]
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  e.web_size(handle, width, height)
  step(EV.resize, 0, point(width), point(height))
}

function text(s: string, typed: boolean) {
  waiting()
  const from = performance.now()
  const taken = s && e.web_text(handle, ...input.put(encoder.encode(s.replaceAll('\r\n', '\n'))), typed ? 1 : 0)
  log.work += performance.now() - from
  if (taken) step()
}
function given(what: typeof e.web_selected): string {
  const { at, n } = input.read(what)
  return decoder.decode(new Uint8Array(e.memory.buffer, at, n))
}
/** The next copy takes the colors along. */
let colors = false
function clip(ev: ClipboardEvent) {
  const s = given(e.web_selected)
  if (s) ev.clipboardData!.setData('text/plain', s)
  if (s && colors) ev.clipboardData!.setData('text/html', given(e.web_html))
  ev.preventDefault()
}

typed.addEventListener('keydown', ev => {
  if (ev.isComposing || ev.keyCode === 229) return
  // Like the other keys of the demo: Alt, on a Mac Control.
  if (ev.code === 'KeyC' && ev.shiftKey && (mac ? ev.ctrlKey : ev.altKey && !ev.ctrlKey)) {
    ev.preventDefault()
    colors = true
    document.execCommand('copy')
    colors = false
    return
  }
  const key = keyOf(ev)
  if (!key) return
  ev.preventDefault()
  act(EV.key, key.mods, key.code)
})
typed.addEventListener('input', ev => {
  if ((ev as InputEvent).isComposing) return
  text(typed.value, true)
  typed.value = ''
})
typed.addEventListener('compositionstart', () => typed.classList.add('open'))
typed.addEventListener('compositionend', () => { typed.classList.remove('open'); text(typed.value, true); typed.value = '' })
typed.addEventListener('copy', clip)
typed.addEventListener('cut', ev => { clip(ev); act(EV.key, 1, 'x'.charCodeAt(0)) })
typed.addEventListener('paste', ev => { text(ev.clipboardData!.getData('text/plain'), false); ev.preventDefault() })

canvas.addEventListener('pointerdown', ev => {
  if (ev.button !== 0) return
  ev.preventDefault()
  typed.focus()
  canvas.setPointerCapture(ev.pointerId)
  act(EV.down, (ev.shiftKey ? 2 : 0) | (ev.altKey ? 4 : 0), point(ev.clientX), point(ev.clientY))
})
canvas.addEventListener('pointermove', ev => { moved = [point(ev.clientX), point(ev.clientY)]; draw() })
canvas.addEventListener('pointerup', ev => { act(EV.up, 0, point(ev.clientX), point(ev.clientY)) })
canvas.addEventListener('pointercancel', () => act(EV.blur))
canvas.addEventListener('wheel', ev => {
  if (ev.ctrlKey) return
  ev.preventDefault()
  moved = [point(ev.clientX), point(ev.clientY)]
  const unit = ev.deltaMode === 1 ? 18 : ev.deltaMode === 2 ? height : 1
  wheel = [wheel[0] - point(ev.deltaX * unit), wheel[1] - point(ev.deltaY * unit)]
  draw()
}, { passive: false })
addEventListener('resize', resize)
/** A window that goes to a screen with another scale keeps its size, so no `resize` comes. */
const scaled = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { resize(); scaled() }, { once: true })
scaled()

resize()
const id: bigint = BigInt.asUintN(64, e.web_id())
step(EV.a11yAction, FOCUS, Number(BigInt.asIntN(32, id)), Number(BigInt.asIntN(32, id >> 32n)))
typed.focus()
