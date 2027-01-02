// A finger: a move scrolls and goes on for a while, a tap is a click, a long press selects and then drags the end of the selection.
export type Act = {
  /** Gives how far the page under the finger has moved down with it. */
  scroll: (x: number, y: number, dx: number, dy: number) => number
  tap: (x: number, y: number) => void
  /** False: nothing to select there, so it stays a tap. */
  hold: (x: number, y: number) => boolean
  /** A button that no scroll moves. */
  fixed: (x: number, y: number) => boolean
  drag: (x: number, y: number) => void
  drop: (x: number, y: number) => void
}
/** Points that a finger moves in a tap. */
const STILL = 8
const HOLD = 450

export function touch(canvas: HTMLCanvasElement, { scroll, tap, hold, fixed, drag, drop }: Act) {
  let at: { x: number, y: number, time: number } | undefined, moved = false, held = false, stopped = false
  let speed = [0, 0], along = [1, 1], flight = 0, timer = 0
  const place = (ev: PointerEvent) => ({ x: ev.offsetX, y: ev.offsetY, time: ev.timeStamp })
  const fly = (x: number, y: number, last: number) => {
    flight = requestAnimationFrame(now => {
      const ms = Math.min(now - last, 50)
      speed = speed.map(v => v * 0.997 ** ms)
      if (Math.hypot(...speed) < 0.02) { flight = 0; return }
      scroll(x, y, speed[0] * ms, speed[1] * ms)
      fly(x, y, now)
    })
  }
  /** The text stands: nothing goes on. */
  const rest = () => { cancelAnimationFrame(flight); flight = 0 }
  const end = () => { clearTimeout(timer); at = undefined; held = false }
  const down = (ev: PointerEvent) => {
    // A finger that stops the text means no tap.
    stopped = flight !== 0 && !fixed(ev.offsetX, ev.offsetY)
    rest()
    end()
    ;[at, moved, speed] = [place(ev), false, [0, 0]]
    timer = window.setTimeout(() => { if (at && !moved) held = hold(at.x, at.y) }, HOLD)
  }
  const move = (ev: PointerEvent) => {
    if (!at) return
    const next = place(ev), [dx, dy] = [next.x - at.x, next.y - at.y]
    if (!moved && Math.hypot(dx, dy) < STILL) return
    if (!moved) {
      clearTimeout(timer)
      // Nobody moves a finger exactly up: the text stays at its left edge.
      along = Math.abs(dy) > 2 * Math.abs(dx) ? [0, 1] : Math.abs(dx) > 2 * Math.abs(dy) ? [1, 0] : [1, 1]
    }
    moved = true
    let gone = 0
    if (held) drag(next.x, next.y)
    else {
      const ms = Math.max(next.time - at.time, 8)
      speed = [dx, dy].map((d, i) => 0.6 * speed[i] + 0.4 * along[i] * d / ms)
      gone = scroll(next.x, next.y, along[0] * dx, along[1] * dy)
    }
    at = { ...next, y: next.y - gone }
  }
  const up = (ev: PointerEvent) => {
    const { x, y, time } = place(ev), was = at, drags = held
    end()
    if (drags) drop(x, y)
    else if (was && !moved) { if (!stopped) tap(x, y) } else if (was && time - was.time < 60) fly(x, y, performance.now())
  }
  const on = (name: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', f: (ev: PointerEvent) => void) =>
    canvas.addEventListener(name, ev => { if (ev.pointerType === 'touch' && ev.isPrimary) f(ev) })
  on('pointerdown', down); on('pointermove', move); on('pointerup', up)
  on('pointercancel', () => { const was = at, drags = held; end(); if (was && drags) drop(was.x, was.y) })
  // Two fingers make the page larger.
  canvas.addEventListener('pointerdown', ev => { if (ev.pointerType === 'touch' && !ev.isPrimary && !held) end() })
  // While the finger selects, the page around it stays.
  canvas.addEventListener('touchmove', ev => { if (held && ev.cancelable) ev.preventDefault() }, { passive: false })
  canvas.addEventListener('contextmenu', ev => { if (at) ev.preventDefault() })
  return { rest, flies: () => flight !== 0 }
}
