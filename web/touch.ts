// A finger: a move scrolls and goes on for a while, a tap is a click.
type Act = { scroll: (x: number, y: number, dx: number, dy: number) => void, tap: (x: number, y: number) => void }
/** Points that a finger moves in a tap. */
const STILL = 8

export function touch(canvas: HTMLCanvasElement, { scroll, tap }: Act) {
  let at: { x: number, y: number, time: number } | undefined, moved = false, speed = [0, 0], flight = 0
  const place = (ev: PointerEvent) => ({ x: ev.offsetX, y: ev.offsetY, time: ev.timeStamp })
  const fly = (x: number, y: number, last: number) => {
    flight = requestAnimationFrame(now => {
      const ms = Math.min(now - last, 50)
      speed = speed.map(v => v * 0.997 ** ms)
      if (Math.hypot(...speed) < 0.02) return
      scroll(x, y, speed[0] * ms, speed[1] * ms)
      fly(x, y, now)
    })
  }
  const down = (ev: PointerEvent) => { cancelAnimationFrame(flight); at = place(ev); moved = false; speed = [0, 0] }
  const move = (ev: PointerEvent) => {
    if (!at) return
    const next = place(ev), [dx, dy] = [next.x - at.x, next.y - at.y]
    if (!moved && Math.hypot(dx, dy) < STILL) return
    moved = true
    const ms = Math.max(next.time - at.time, 8)
    speed = [0.6 * speed[0] + 0.4 * dx / ms, 0.6 * speed[1] + 0.4 * dy / ms]
    scroll(next.x, next.y, dx, dy)
    at = next
  }
  const up = (ev: PointerEvent) => {
    const { x, y, time } = place(ev)
    if (at && !moved) tap(x, y); else if (at && time - at.time < 60) fly(x, y, performance.now())
    at = undefined
  }
  const on = (name: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', f: (ev: PointerEvent) => void) =>
    canvas.addEventListener(name, ev => { if (ev.pointerType === 'touch' && ev.isPrimary) f(ev) })
  on('pointerdown', down); on('pointermove', move); on('pointerup', up); on('pointercancel', () => { at = undefined })
}
