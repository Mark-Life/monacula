// Tabs whose panels are all in the page: by press and by the arrow keys.
export function tabs(all: HTMLElement) {
  const list = all.querySelector<HTMLElement>('[role=tablist]')!, buttons = [...list.querySelectorAll<HTMLButtonElement>('[role=tab]')]
  const at = () => buttons.findIndex(b => b.ariaSelected === 'true')
  const pick = (to: number) => {
    const chosen = buttons[(to + buttons.length) % buttons.length]!
    for (const b of buttons) {
      b.ariaSelected = String(b === chosen)
      b.tabIndex = b === chosen ? 0 : -1
      document.getElementById(b.getAttribute('aria-controls')!)!.classList.toggle('on', b === chosen)
    }
    list.scrollTo({ left: chosen.offsetLeft - list.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2 })
    return chosen
  }
  buttons.forEach((b, i) => b.addEventListener('click', () => pick(i)))
  list.addEventListener('keydown', ev => {
    const to = { ArrowRight: at() + 1, ArrowLeft: at() - 1, Home: 0, End: -1 }[ev.key]
    if (to === undefined) return
    ev.preventDefault()
    pick(to).focus({ preventScroll: true })
  })
}

/** The left and right keys turn the tabs that are on the screen, also when the focus is elsewhere. Of two such places the one nearer to the middle takes them. */
export function arrows(areas: HTMLElement[]) {
  const shown = (e: Element) => { const r = e.getBoundingClientRect(); return Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) }
  const onScreen = (e: Element) => shown(e) >= Math.min(e.clientHeight, innerHeight) * 0.4
  const off = (e: Element) => { const r = e.getBoundingClientRect(); return Math.abs(r.top + r.bottom - innerHeight) }
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft' || ev.ctrlKey || ev.altKey || ev.metaKey || ev.shiftKey || ev.isComposing) return
    const focus = ev.target as Element, own = focus.closest('textarea, input, select, [role=tab], [role=toolbar]')
    // What has the focus keeps its keys while it can be seen.
    if (own && shown(own.closest('.editor') ?? own) > 0) return
    const [area] = areas.filter(onScreen).sort((a, b) => off(a) - off(b))
    if (!area) return
    const all = [...area.querySelectorAll<HTMLButtonElement>('[role=tab]')], at = all.findIndex(b => b.ariaSelected === 'true')
    ev.preventDefault()
    ev.stopPropagation()
    all[(at + (ev.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length]!.click()
  }, { capture: true })
}
