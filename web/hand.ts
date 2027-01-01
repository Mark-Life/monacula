// What a finger has instead of keys: Copy, Cut, Paste and All beside a selection, and a grip under its moving end.

type Box = [number, number, number, number]
type Act = {
  /** Is something selected, and can it be written? */
  state: () => { some: boolean, writes: boolean }
  copy: (cut: boolean) => void
  paste: (s: string) => void
  all: () => void
  refused: () => void
  /** The grip takes the end of the selection along: the middle of the caret first, then where it goes. */
  grab: (x: number, y: number) => void
  drag: (x: number, y: number) => void
  drop: (x: number, y: number) => void
}

export function handOf(main: HTMLElement, { state, copy, paste, all, refused, grab, drag, drop }: Act) {
  const bar = main.querySelector<HTMLElement>('#picked')!, grip = main.querySelector<HTMLElement>('#grip')!
  let caret: Box | undefined, off: [number, number] | undefined, bare = false
  const buttons = Object.fromEntries([...bar.querySelectorAll('button')].map(b => [b.name, b])) as Record<'copy' | 'cut' | 'paste' | 'all', HTMLButtonElement>

  /** The text has scrolled, and the bar waits for it to rest: `quiet` is a timer. */
  let away = false, quiet = 0
  const hide = () => { clearTimeout(quiet); away = false; quiet = 0; bar.hidden = grip.hidden = true }
  const fill = () => {
    const { some, writes } = state()
    buttons.copy.hidden = !some
    buttons.cut.hidden = !some || !writes
    buttons.paste.hidden = !writes
    return some
  }
  /** Above the finger, and below it where the top of the screen is near. `empty`: also without a selection, for a paste. */
  const show = (x: number, y: number, empty = false) => {
    const some = fill()
    bare = !some
    if (bare && (!empty || buttons.paste.hidden)) { hide(); return }
    bar.hidden = false
    const { offsetWidth: w, offsetHeight: h } = bar, top = y - h - 24
    bar.style.transform = `translate(${Math.max(4, Math.min(x - w / 2, main.clientWidth - w - 4))}px,${Math.max(4, Math.min(top < 4 ? y + 44 : top, main.clientHeight - h - 4))}px)`
  }
  /** After each picture: without its selection the bar goes. */
  const follow = () => { if ((away || !bar.hidden && !bare) && !off && !fill()) hide() }
  /** A bar without a selection belongs to a caret that has just been tapped. */
  const typing = () => { if (bare) hide() }
  /** Comes back beside the end of the selection, as soon as that is in sight. */
  const back = () => { if (away && !quiet && caret) { away = false; show(caret[0], caret[1] + caret[3] / 2) } }
  /** The text has scrolled, or the page has another size. */
  const scrolled = () => {
    if (off) return
    caret = undefined
    typing()
    if (bar.hidden && !away) return
    hide()
    away = true
    quiet = window.setTimeout(() => { quiet = 0; back() }, 250)
  }
  /** A caret that is not there only blinks. */
  const at = (box: Box | undefined) => {
    if (box) caret = box
    back()
    if (!caret || !off && (bar.hidden || bare || buttons.cut.hidden)) { grip.hidden = true; return }
    grip.hidden = false
    grip.style.transform = `translate(${caret[0] + caret[2] / 2 - grip.offsetWidth / 2}px,${caret[1] + caret[3]}px)`
  }

  // The field keeps the focus, and with it the keyboard.
  for (const part of [bar, grip]) for (const name of ['pointerdown', 'mousedown']) part.addEventListener(name, ev => ev.preventDefault())
  buttons.copy.addEventListener('click', () => { copy(false); hide() })
  buttons.cut.addEventListener('click', () => { copy(true); hide() })
  buttons.all.addEventListener('click', () => { all(); bare = false; fill() })
  buttons.paste.addEventListener('click', () => {
    hide()
    // The browser asks the user, or shows a button of its own.
    const read = navigator.clipboard?.readText?.()
    if (read) read.then(paste, refused); else refused()
  })
  const point = (ev: PointerEvent): [number, number] => { const r = main.getBoundingClientRect(); return [ev.clientX - r.left - off![0], ev.clientY - r.top - off![1]] }
  grip.addEventListener('pointerdown', ev => {
    if (!caret) return
    const r = main.getBoundingClientRect(), [x, y] = [caret[0] + 1, caret[1] + caret[3] / 2]
    off = [ev.clientX - r.left - x, ev.clientY - r.top - y]
    grip.setPointerCapture(ev.pointerId)
    grab(x, y)
  })
  grip.addEventListener('pointermove', ev => { if (off) drag(...point(ev)) })
  for (const name of ['pointerup', 'pointercancel'] as const) grip.addEventListener(name, ev => {
    if (!off) return
    const [x, y] = point(ev)
    off = undefined
    drop(x, y)
    show(x, y)
  })
  return { show, hide, follow, typing, scrolled, at, shown: () => !bar.hidden }
}
