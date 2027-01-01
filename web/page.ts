// The page around the demo: brings events in, asks for frames, and draws at most once for each refresh of the screen.
import { EV, FLAG_ANIMATING, FLAG_HAS_DEADLINE } from './ui/abi.js'
import { fieldOf } from './field.ts'
import { keyOf, mac } from './keys.ts'
import { paint } from './paint.ts'
import { program, type Name, type Program } from './program.ts'
import { showWords } from './speech.ts'
import { touch } from './touch.ts'
import { menu } from './menu.ts'

const get = <T extends Element>(what: string) => document.querySelector<T>(what)!
const canvas = get<HTMLCanvasElement>('canvas'), typed = get<HTMLTextAreaElement>('textarea'), draft = get<HTMLElement>('#draft')
const words = get<HTMLElement>('#words'), live = get<HTMLElement>('#live'), message = get<HTMLElement>('#message')

/** Instead of an empty page. */
function stop(what: string) { message.textContent = what; message.hidden = false }
const LOST = 'The browser has taken the picture away. It comes back by itself, or load the page again.'
addEventListener('error', ev => stop(`The demo has stopped: ${ev.message}. Load the page again.`))
addEventListener('unhandledrejection', ev => stop(`The demo has stopped: ${ev.reason?.message ?? ev.reason}. Load the page again.`))

const ink = canvas.getContext('2d', { alpha: false })
if (!ink) stop('This browser gives the page nothing to draw on (a 2D canvas), so the demo cannot show anything.')
else if (typeof WebAssembly !== 'object') stop('This browser does not run WebAssembly, so the demo cannot start.')
else run(ink)

function run(ink: CanvasRenderingContext2D) {
  const SIZE = 12, FOCUS = 2, PRESS = 1
  let width = canvas.clientWidth, height = canvas.clientHeight, scale = devicePixelRatio
  let asked = false, again = false, due = 0, telling = 0
  let wheel: [number, number] = [0, 0], moved: [number, number] | undefined
  /** The part on screen, and the size its letters were measured at. */
  let now: Program | undefined
  const parts = new Map<Name, Promise<Program>>(), sizes = new Map<Program, number>()
  /** For `check.ts`: when each picture was ready, and how long the work of its events and the drawing took. */
  const log = { ready: 0, first: 0, frames: [] as { at: number, step: number, paint: number, tell: number }[], work: 0, undrawn: 0, part: '' }
  ;(globalThis as any).monacula = log
  const timed = <T>(f: () => T): T => { const from = performance.now(); try { return f() } finally { log.work += performance.now() - from } }

  const point = (x: number) => Math.round(x * 16)
  /** In a frame, the wheel and a finger move the page around it, until somebody presses into the demo and for as long as they stay. */
  const framed = self !== top
  let scrolls = true
  const own = (yes: boolean) => { scrolls = yes || !framed; canvas.style.touchAction = scrolls ? '' : 'auto' }
  own(false)
  document.documentElement.addEventListener('mouseleave', () => own(false))
  addEventListener('blur', () => own(false))

  function step(kind: number = EV.tick, mods = 0, a = 0, b = 0) {
    const p = now
    if (!p) return
    clearTimeout(due)
    const frame = timed(() => p.step(kind, mods, a, b))
    log.undrawn += frame.undrawn
    // Another size of the letters: the program cannot measure them.
    if (p.letters() !== sizes.get(p)) { sizes.set(p, p.letters()); p.cell(p.letters()); step(); return }
    again = !!(frame.flags & FLAG_ANIMATING)
    if (!again && frame.flags & FLAG_HAS_DEADLINE) due = window.setTimeout(step, Math.max(0, frame.deadline - performance.now()))
    grant(p.wish())
    draw()
  }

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
      if (!now) return
      const from = performance.now()
      const planes = now.planes()
      const caret = paint(ink, now.memory(), planes, width, height, scale)
      if (caret) typed.style.transform = draft.style.transform = `translate(${caret[0]}px,${caret[1]}px)`
      const at = performance.now()
      log.first ||= at
      log.frames.push({ at, step: log.work, paint: at - from, tell: 0 })
      if (log.frames.length > 5000) log.frames.splice(0, 1000)
      log.work = 0
      if (!telling) telling = window.setTimeout(tell)
      if (again) step()
    })
  }

  function resize() {
    ;[width, height, scale] = [canvas.clientWidth, canvas.clientHeight, devicePixelRatio]
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    now?.resize(width, height)
    step(EV.resize, 0, point(width), point(height))
  }

  let saying = 0
  /** After the picture, so that it does not wait: the field gets the lines around the caret at once, the rest of the words when all is calm. */
  function tell() {
    telling = 0
    if (!now || field.composing()) return
    const from = performance.now()
    // The browser may have moved the caret, and its event is still to come.
    field.follow()
    field.put(now.field())
    choice.look()
    const last = log.frames.at(-1)
    if (last) last.tell = performance.now() - from
    clearTimeout(saying)
    saying = window.setTimeout(() => { if (now) showWords(words, now.tree(), id => to(id, PRESS)) }, 200)
  }
  const to = (id: bigint, what: number) => act(EV.a11yAction, what, Number(BigInt.asIntN(32, id)), Number(BigInt.asIntN(32, id >> 32n)))

  function text(s: string, typed: boolean) {
    waiting()
    if (now && timed(() => now!.write(s, typed))) step()
  }
  const field = fieldOf(typed, draft, {
    write: s => text(s, true),
    erase: () => act(EV.key, 0, 127),
    select(from, to) { waiting(); const did = !!now?.select(from, to); if (did) step(); return did },
  })

  /** What the program asks the page for. It comes in the click that means it, so the browser allows it. */
  let taken = ''
  function grant(wish: string) {
    const what = wish.slice(1)
    if (wish[0] === 's') live.textContent = what
    if (wish[0] === 'c') { taken = what; typed.focus(); document.execCommand('copy'); taken = '' }
    if (wish[0] === 'l' && /^https?:\/\//i.test(what)) window.open(what, '_blank', 'noopener')
  }
  /** The next copy takes the colors along. */
  let colors = false
  function clip(ev: ClipboardEvent) {
    const s = taken || now?.selected()
    if (s) ev.clipboardData!.setData('text/plain', s)
    if (s && colors) ev.clipboardData!.setData('text/html', now!.html())
    ev.preventDefault()
  }

  /** Tab belongs to the editor. After Escape, and where nothing can be written, it goes on in the page. */
  let leaving = false
  typed.addEventListener('keydown', ev => {
    if (ev.isComposing || ev.keyCode === 229) return
    if (ev.key === 'Tab' && (leaving || !now?.field())) return
    if (ev.key !== 'Shift') leaving = ev.key === 'Escape'
    // Like the other keys of the demo: Alt, on a Mac Control.
    if (ev.code === 'KeyC' && ev.shiftKey && (mac ? ev.ctrlKey : ev.altKey && !ev.ctrlKey)) {
      ev.preventDefault()
      tell()
      colors = true
      document.execCommand('copy')
      colors = false
      return
    }
    const key = keyOf(ev)
    // A copy or a cut that comes: the field needs the selection of now.
    if (!key) { if (ev.ctrlKey || ev.metaKey || ev.shiftKey && ev.key === 'Delete') tell(); return }
    ev.preventDefault()
    act(EV.key, key.mods, key.code)
  })
  typed.addEventListener('copy', clip)
  typed.addEventListener('cut', ev => { clip(ev); act(EV.key, 1, 'x'.charCodeAt(0)) })
  typed.addEventListener('paste', ev => { text(ev.clipboardData!.getData('text/plain'), false); ev.preventDefault() })

  const press = (x: number, y: number, mods = 0) => { leaving = false; own(true); typed.focus({ preventScroll: true }); act(EV.down, mods, point(x), point(y)) }
  const mouse = (ev: PointerEvent) => ev.pointerType !== 'touch'
  canvas.addEventListener('pointerdown', ev => {
    if (!mouse(ev) || ev.button !== 0) return
    ev.preventDefault()
    canvas.setPointerCapture(ev.pointerId)
    press(ev.offsetX, ev.offsetY, (ev.shiftKey ? 2 : 0) | (ev.altKey ? 4 : 0) | ((mac ? ev.metaKey : ev.ctrlKey) ? 1 : 0))
  })
  // A browser moves the focus after `mousedown`, and would take it away from the field.
  canvas.addEventListener('mousedown', ev => ev.preventDefault())
  canvas.addEventListener('pointermove', ev => { if (mouse(ev)) { moved = [point(ev.offsetX), point(ev.offsetY)]; draw() } })
  canvas.addEventListener('pointerup', ev => { if (mouse(ev)) act(EV.up, 0, point(ev.offsetX), point(ev.offsetY)) })
  canvas.addEventListener('pointercancel', ev => { if (mouse(ev)) act(EV.blur) })
  const scroll = (x: number, y: number, dx: number, dy: number) => {
    if (!scrolls) return
    moved = [point(x), point(y)]
    wheel = [wheel[0] + point(dx), wheel[1] + point(dy)]
    draw()
  }
  canvas.addEventListener('wheel', ev => {
    if (ev.ctrlKey || !scrolls) return
    ev.preventDefault()
    const unit = ev.deltaMode === 1 ? 18 : ev.deltaMode === 2 ? height : 1
    scroll(ev.offsetX, ev.offsetY, -ev.deltaX * unit, -ev.deltaY * unit)
  }, { passive: false })
  touch(canvas, { scroll, tap(x, y) { act(EV.move, 0, point(x), point(y)); press(x, y); act(EV.up, 0, point(x), point(y)) } })

  // The browser may take the picture away, for example when the computer wakes up. It gives an empty one back.
  canvas.addEventListener('contextrestored', () => { draw(); if (message.textContent === LOST) message.hidden = true })
  canvas.addEventListener('contextlost', () => { if (message.hidden) stop(LOST) })
  new ResizeObserver(() => { if (canvas.clientWidth !== width || canvas.clientHeight !== height) resize() }).observe(canvas)
  /** A window that goes to a screen with another scale keeps its size, so no event of a size comes. */
  const scaled = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { resize(); scaled() }, { once: true })
  scaled()

  const choice = menu({
    themes: () => now?.themes() ?? '',
    worn: () => now?.worn(),
    wear(theme, style) { now?.wear(theme, style); step() },
    toDemo: () => typed.focus(),
    async show(name) {
      const made = parts.get(name) ?? program(name, width, height, SIZE)
      parts.set(name, made)
      const p = await made.catch(e => { parts.delete(name); if (choice.is(name)) throw e })
      if (!p || !choice.is(name)) return
      if (message.textContent !== LOST) message.hidden = true
      log.ready ||= p.ready
      if (!sizes.has(p)) sizes.set(p, SIZE)
      now = p
      log.part = name
      resize()
      to(p.id, FOCUS)
      typed.focus()
    },
  })
  choice.start()
}
