// Tabs whose panels are all in the page: by press, by the arrow keys, and by the two arrows beside them.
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
  for (const b of all.querySelectorAll<HTMLButtonElement>('[data-by]')) b.addEventListener('click', () => pick(at() + Number(b.dataset.by)))
}
