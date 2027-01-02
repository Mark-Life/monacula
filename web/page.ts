// A part of the demo in an element of a page: brings events in, asks for frames, and draws at most once for each refresh of the screen.
import { EV, FLAG_ANIMATING, FLAG_HAS_DEADLINE } from './ui/abi.js'
import { fieldOf } from './field.ts'
import { keyOf, mac, type Key } from './keys.ts'
import { paint, traceOf } from './paint.ts'
import { program, type Imports, type Name, type Parts, type Program } from './program.ts'
import { showWords } from './speech.ts'
import { touch } from './touch.ts'
import type { Menu } from './menu.ts'
import { handOf } from './hand.ts'

/** `place` holds the elements of `demo.html` from the canvas on. `inside`: there is more on the page than the demo, as in a frame. */
export type Of = { place: HTMLElement, files: Parts, menu: Menu, inside: boolean, app?: (hands: Hands) => Own }
/** What a whole app does in its own way. */
export type Own = {
  imports: (exports: () => any) => Imports
  key: (p: Program, ev: KeyboardEvent) => Key | undefined
  /** Would Escape close something? */
  closes: (p: Program) => boolean
  /** The keys come to the page, or do not any more. */
  focused: (p: Program, yes: boolean) => void
  started: (p: Program) => void
  /** Behind each step. */
  after: () => void
}
export type Hands = {
  step: () => void
  /** As if it was typed, or pasted. */
  text: (s: string, typed: boolean) => void
  /** Into the clipboard at once. False: the browser does not let the page. */
  copy: (s: string) => boolean
  paste: () => void
  /** See `Program.wish`. */
  grant: (wish: string) => void
  /** News for some seconds. */
  tell: (words: string) => void
}

export function start({ place, files, menu, inside, app }: Of) {
  const name = app ? 'Monacula' : 'The demo'
  const get = <T extends Element>(what: string) => place.querySelector<T>(what)!
  const canvas = get<HTMLCanvasElement>('canvas'), typed = get<HTMLTextAreaElement>('textarea'), draft = get<HTMLElement>('#draft')
  const words = get<HTMLElement>('#words'), live = get<HTMLElement>('#live'), message = get<HTMLElement>('#message')

  /** Instead of an empty page. */
  function stop(what: string) { message.textContent = what; message.hidden = false }
  const LOST = 'The browser has taken the picture away. It comes back by itself, or load the page again.'
  addEventListener('error', ev => stop(`${name} has stopped: ${ev.message}. Load the page again.`))
  addEventListener('unhandledrejection', ev => stop(`${name} has stopped: ${ev.reason?.message ?? ev.reason}. Load the page again.`))

  const ink = canvas.getContext('2d', { alpha: false })
  if (!ink) stop('This browser gives the page nothing to draw on (a 2D canvas), so there is nothing to see.')
  else if (typeof WebAssembly !== 'object') stop('This browser does not run WebAssembly, so it cannot start.')
  else run(ink)

  function run(ink: CanvasRenderingContext2D) {
    const SIZE = 12, FOCUS = 2, PRESS = 1
    let width = canvas.clientWidth, height = canvas.clientHeight, scale = devicePixelRatio
    let asked = 0, again = false, due = 0, telling = 0
    /** A finger was the last to press. */
    let byFinger = false
    /** The last picture of a text that runs out: with the same one again it stands at its end. */
    let trace = 0
    /** The text has scrolled since the last picture. */
    let turned = false
    let wheel: [number, number] = [0, 0], moved: [number, number] | undefined
    /** The part on screen, and the size its letters were measured at. */
    let now: Program | undefined
    const parts = new Map<Name, Promise<Program>>(), ready = new Set<Name>(), sizes = new Map<Program, number>()
    /** For `check.ts`: when each picture was ready, and how long the work of its events and the drawing took. */
    const log = { ready: 0, first: 0, frames: [] as { at: number, step: number, paint: number, tell: number }[], work: 0, undrawn: 0, part: '' }
    ;(globalThis as any).monacula = log
    const timed = <T>(f: () => T): T => { const from = performance.now(); try { return f() } finally { log.work += performance.now() - from } }

    const point = (x: number) => Math.round(x * 16)
    /** In a frame, the wheel and a finger move the page around it, until somebody presses into the demo and for as long as they stay. Then the page gets what the text does not take. */
    const framed = inside || self !== top
    let scrolls = true
    const own = (yes: boolean) => { scrolls = yes || !framed; canvas.style.touchAction = scrolls ? '' : 'auto' }
    own(false)
    ;(inside ? place : document.documentElement).addEventListener('mouseleave', () => own(false))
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
      if (!again && frame.flags & FLAG_HAS_DEADLINE) due = window.setTimeout(step, Math.ceil(Math.max(0, frame.deadline - performance.now())))
      grant(p.wish())
      edge?.after()
      draw()
    }

    /** Moves and turns of the wheel wait for the next picture. */
    function waiting() {
      const scrolled = turned || !!(wheel[0] || wheel[1])
      turned = false
      if (moved) { const [x, y] = moved; moved = undefined; step(EV.move, 0, x, y) }
      if (wheel[0] || wheel[1]) { const [x, y] = wheel; wheel = [0, 0]; step(EV.scroll, 0, x, y) }
      return scrolled
    }
    /** Any other event comes after what waits. */
    const act: typeof step = (...event) => { waiting(); step(...event) }

    const draw = () => { asked ||= requestAnimationFrame(() => picture()) }

    /** `rest`: what is not part of the picture waits so long. */
    function picture(rest = 0) {
      cancelAnimationFrame(asked)
      if (devicePixelRatio !== scale) resize()
      const scrolled = waiting()
      asked = 0
      if (!now) return
      const from = performance.now()
      const planes = now.planes()
      const caret = paint(ink, now.memory(), planes, width, height, scale)
      if (scrolled && !framed) { const all = finger.flies() ? traceOf(now.memory(), planes) : 0; if (all && all === trace) finger.rest(); trace = all }
      if (caret) typed.style.transform = draft.style.transform = `translate(${caret[0]}px,${caret[1]}px)`
      if (scrolled) hand.scrolled()
      hand.at(caret)
      const at = performance.now()
      log.first ||= at
      log.frames.push({ at, step: log.work, paint: at - from, tell: 0 })
      if (log.frames.length > 5000) log.frames.splice(0, 1000)
      log.work = 0
      if (!telling) telling = window.setTimeout(tell, rest)
      if (again) step()
    }

    function resize() {
      const was = height
      ;[width, height, scale] = [canvas.clientWidth, canvas.clientHeight, devicePixelRatio]
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      now?.resize(width, height)
      step(EV.resize, 0, point(width), point(height))
      // The keyboard of a phone has come. What is selected gets selected again, and the program scrolls there.
      hand.scrolled()
      const told = byFinger && height < was ? now?.field() : undefined
      if (told && now!.select(0, told.to - told.from)) step()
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
      hand.follow()
      const last = log.frames.at(-1)
      if (last) last.tell = performance.now() - from
      clearTimeout(saying)
      saying = window.setTimeout(() => { if (now) showWords(words, now.tree(), id => to(id, PRESS)) }, 200)
    }
    const to = (id: bigint, what: number) => act(EV.a11yAction, what, Number(BigInt.asIntN(32, id)), Number(BigInt.asIntN(32, id >> 32n)))

    function text(s: string, typed: boolean) {
      hand.typing()
      waiting()
      if (now && timed(() => now!.write(s, typed))) step()
    }
    const field = fieldOf(typed, draft, {
      ready: () => !!now,
      write: s => text(s, true),
      erase: () => { hand.typing(); act(EV.key, 0, 127) },
      select(from, to) { waiting(); const did = !!now?.select(from, to); if (did) step(); return did },
    })

    /** What the program asks the page for. It comes in the click that means it, so the browser allows it. */
    let taken: string | undefined
    /** That of a copy or a cut which is under way: an app puts the text there by itself. */
    let board: DataTransfer | undefined
    function grant(wish: string) {
      const what = wish.slice(1)
      if (wish[0] === 's') live.textContent = what
      if (wish[0] === 'c') copy(what)
      if (wish[0] === 'l' && /^https?:\/\//i.test(what)) window.open(what, '_blank', 'noopener')
    }
    function copy(s: string) {
      if (board) { board.setData('text/plain', s); return true }
      taken = s
      typed.focus({ preventScroll: true })
      const done = field.lend(() => document.execCommand('copy'))
      taken = undefined
      return done
    }
    function news(words: string) { message.textContent = words; message.hidden = false; setTimeout(() => { if (message.textContent === words) message.hidden = true }, 5000) }
    const refused = () => news('The browser does not give the page its clipboard. The keyboard can paste too.')
    function paste() {
      // The browser asks the user, or shows a button of its own.
      const read = navigator.clipboard?.readText?.()
      if (read) read.then(s => text(s, false), refused); else refused()
    }
    const edge = app?.({ step, text, copy, paste, grant, tell: news })
    const clipped = (ev: ClipboardEvent, key: string) => { board = ev.clipboardData!; act(EV.key, 1, key.charCodeAt(0)); board = undefined; ev.preventDefault() }

    /** The next copy takes the colors along. */
    let colors = false
    function clip(ev: ClipboardEvent) {
      if (edge && taken === undefined) return clipped(ev, 'c')
      const s = taken ?? now?.selected()
      if (s) ev.clipboardData!.setData('text/plain', s)
      if (s && colors) ev.clipboardData!.setData('text/html', now!.html())
      ev.preventDefault()
    }

    /** Tab belongs to the editor. After Escape, and where nothing can be written, it goes on in the page. */
    let leaving = false
    typed.addEventListener('keydown', ev => {
      if (ev.isComposing || ev.keyCode === 229) return
      if (ev.key === 'Tab' && (leaving || !edge && !now?.field())) return
      if (ev.key !== 'Shift') leaving = ev.key === 'Escape' && !(edge && now && edge.closes(now))
      // Like the other keys of the demo: Alt, on a Mac Control.
      if (!edge && ev.code === 'KeyC' && ev.shiftKey && (mac ? ev.ctrlKey : ev.altKey && !ev.ctrlKey)) {
        ev.preventDefault()
        tell()
        colors = true
        document.execCommand('copy')
        colors = false
        return
      }
      const key = edge ? now && edge.key(now, ev) : keyOf(ev)
      // A copy or a cut that comes: the field needs the selection of now.
      if (!key) { if (ev.ctrlKey || ev.metaKey || ev.shiftKey && ev.key === 'Delete') tell(); return }
      ev.preventDefault()
      hand.typing()
      act(EV.key, key.mods, key.code)
    })
    if (edge) {
      // Later: a copy moves the focus while the program runs.
      let keys = true, told = true
      const tellKeys = (yes: boolean) => { keys = yes; queueMicrotask(() => { if (!now || keys === told) return; told = keys; edge.focused(now, keys); step() }) }
      typed.addEventListener('focus', () => tellKeys(true))
      typed.addEventListener('blur', () => tellKeys(false))
    }
    typed.addEventListener('copy', clip)
    typed.addEventListener('cut', ev => { if (edge) return clipped(ev, 'x'); clip(ev); act(EV.key, 1, 'x'.charCodeAt(0)) })
    typed.addEventListener('paste', ev => { text(ev.clipboardData!.getData('text/plain'), false); ev.preventDefault() })

    const press = (x: number, y: number, mods = 0, by: 'mouse' | 'finger' = 'mouse') => { byFinger = by === 'finger'; if (!byFinger) hand.hide(); leaving = false; own(true); typed.focus({ preventScroll: true }); act(EV.down, mods, point(x), point(y)) }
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
    /** Scrolls at once, and says whether the text had room for it. */
    const takes = (x: number, y: number, dx: number, dy: number) => {
      const look = () => now ? traceOf(now.memory(), now.planes()) : 0
      moved = undefined
      step(EV.move, 0, point(x), point(y))
      const was = look()
      step(EV.scroll, 0, point(dx), point(dy))
      turned = true
      return was !== look()
    }
    /** Gives how far the page around it has moved instead. */
    const scroll = (x: number, y: number, dx: number, dy: number) => {
      if (!scrolls) return 0
      if (framed) {
        if (takes(x, y, dx, dy)) return 0
        const page = inside ? window : parent, was = page.scrollY
        page.scrollBy({ top: -dy, behavior: 'instant' })
        if (page.scrollY === was) finger.rest()
        return was - page.scrollY
      }
      moved = [point(x), point(y)]
      wheel = [wheel[0] + point(dx), wheel[1] + point(dy)]
      draw()
      return 0
    }
    canvas.addEventListener('wheel', ev => {
      if (ev.ctrlKey || !scrolls) return
      const unit = ev.deltaMode === 1 ? 18 : ev.deltaMode === 2 ? height : 1
      const turn = [ev.offsetX, ev.offsetY, -ev.deltaX * unit, -ev.deltaY * unit] as const
      if (!framed) scroll(...turn)
      if (!framed || takes(...turn)) ev.preventDefault()
    }, { passive: false })

    const hand = handOf(place, {
      state: () => ({ some: !!now?.selected(), writes: !!now?.field() }),
      copy(cut) { tell(); typed.focus({ preventScroll: true }); document.execCommand(cut ? 'cut' : 'copy') },
      paste,
      all: () => act(EV.key, 1, 'a'.charCodeAt(0)),
      grab: (x, y) => press(x, y, 2, 'finger'),
      drag, drop: lift,
    })
    /** At the lower edge there is no room for a finger to go on, so the last points count more: the text comes along. */
    function drag(x: number, y: number) { moved = [point(x), point(y + 3 * Math.max(0, y - height + 24))]; draw() }
    function lift(x: number, y: number) { moved = undefined; act(EV.up, 0, point(x), point(Math.min(y, height))) }
    let last = { x: 0, y: 0, time: 0 }, lean = 0
    const click = (x: number, y: number) => { act(EV.move, 0, point(x), point(y)); press(x, y, 0, 'finger') }
    const finger = touch(canvas, {
      scroll,
      fixed: (x, y) => now?.under(x, y) === 'fixed',
      drag: (x, y) => drag(x + lean, y),
      tap(x, y) {
        // A finger hits no place twice: near the last tap is the same place.
        const near = Math.hypot(x - last.x, y - last.y) < 24, ms = performance.now() - last.time, shown = hand.shown()
        if (near) [x, y] = [last.x, last.y]
        last = { x, y, time: performance.now() }
        hand.hide()
        click(x, y)
        lift(x, y)
        if (near && ms < 400) hand.show(x, y); else if (near && !shown) hand.show(x, y, true)
      },
      hold(x, y) {
        if (now?.under(x, y) !== 'text') return false
        hand.hide()
        last.time = 0
        // Between two words: the one beside it.
        for (lean of [0, -7, 7]) if (now.under(x + lean, y) === 'text') { click(x + lean, y); lift(x + lean, y); press(x + lean, y, 0, 'finger'); if (now.selected().trim()) break }
        return true
      },
      drop(x, y) { lift(x + lean, y); hand.show(x, y, true) },
    })

    // The browser may take the picture away, for example when the computer wakes up. It gives an empty one back.
    canvas.addEventListener('contextrestored', () => { draw(); if (message.textContent === LOST) message.hidden = true })
    canvas.addEventListener('contextlost', () => { if (message.hidden) stop(LOST) })
    new ResizeObserver(() => { if (canvas.clientWidth !== width || canvas.clientHeight !== height) resize() }).observe(canvas)
    /** A window that goes to a screen with another scale keeps its size, so no event of a size comes. */
    const scaled = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { resize(); scaled() }, { once: true })
    scaled()
    /** The keyboard of a phone lies over the page. Some browsers make the page smaller, the others only tell what can still be seen. */
    const seen = visualViewport
    const fit = () => {
      if (!seen || framed || Math.abs(seen.scale - 1) > 0.01) return
      const covered = innerHeight - seen.height > 1
      document.body.style.height = covered ? `${seen.height}px` : ''
      document.body.style.transform = covered && seen.offsetTop > 0 ? `translateY(${seen.offsetTop}px)` : ''
    }
    seen?.addEventListener('resize', fit)
    seen?.addEventListener('scroll', fit)

    /** A part that still loads: the old one goes at once, so that a press shows. */
    function empty() {
      now = undefined
      log.part = ''
      again = false
      clearTimeout(due)
      hand.hide()
      finger.rest()
      field.put(undefined)
      words.replaceChildren()
      canvas.style.visibility = 'hidden'
      place.ariaBusy = 'true'
    }

    const choice = menu({
      themes: () => now?.themes() ?? '',
      worn: () => now?.worn(),
      wear(theme, style) { now?.wear(theme, style); step() },
      toDemo: () => typed.focus({ preventScroll: inside }),
      async show(name) {
        if (now && !ready.has(name)) empty()
        const made = parts.get(name) ?? program(name, files[name]!, width, height, SIZE, edge?.imports)
        parts.set(name, made)
        const p = await made.catch(e => { parts.delete(name); if (choice.is(name)) throw e })
        if (p) ready.add(name)
        if (!p || !choice.is(name)) return
        canvas.style.visibility = ''
        place.ariaBusy = null
        if (message.textContent !== LOST) message.hidden = true
        log.ready ||= p.ready
        const first = !sizes.size
        if (!sizes.has(p)) sizes.set(p, SIZE)
        hand.hide()
        finger.rest()
        now = p
        edge?.started(p)
        log.part = place.dataset.part = name
        resize()
        choice.dress()
        to(p.id, FOCUS)
        if (!inside) typed.focus()
        if (first) field.early()
        // A frame would show the bar alone first: in WebKit that costs 20 ms.
        picture(30)
      },
    })
    choice.start()
  }
}
