// The editor on the first page. `web/build.sh` builds it beside the scripts of the demo.
import type { Menu } from '../menu.ts'
import { start } from '../page.ts'
import { fonts } from '../paint.ts'
import type { Name } from '../program.ts'

const DARK = 0, LIGHT = 1
const place = document.querySelector<HTMLElement>('#stage .editor')!
const tabs = [...document.querySelectorAll<HTMLButtonElement>('.tabs button')]
const system = matchMedia('(prefers-color-scheme: light)')
const isLight = () => (document.documentElement.dataset.theme ?? (system.matches ? 'light' : 'dark')) === 'light'

/** The tabs choose the part, and the page chooses light or dark. */
const menu: Menu = ({ worn, wear, show }) => {
  const chosen = () => tabs.find(t => t.ariaSelected === 'true') ?? tabs[0]!
  const is = (name: Name) => chosen().dataset.part === name
  const begin = () => show(chosen().dataset.part as Name)
  const dress = () => { if (worn()) wear(isLight() ? LIGHT : DARK, 0) }
  const pick = (to: HTMLButtonElement) => {
    for (const t of tabs) { t.ariaSelected = String(t === to); t.tabIndex = t === to ? 0 : -1 }
    void begin()
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t))
    t.addEventListener('keydown', ev => {
      const by = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0
      if (!by) return
      const to = tabs[(i + by + tabs.length) % tabs.length]!
      ev.preventDefault()
      to.focus()
      pick(to)
    })
  })
  new MutationObserver(dress).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  system.addEventListener('change', dress)
  return { start: begin, look: () => {}, dress, is }
}

fonts.mono = `"JetBrains Mono", ${fonts.mono}`
fonts.page = `"DM Sans", ${fonts.page}`
// Its letters are smaller than those of a bold font of the same size.
fonts.title = size => `${size * 1.25}px "Instrument Serif", serif`

// The program measures the letters once, so they have to be there.
await Promise.allSettled(['15px "JetBrains Mono"', '15px "DM Sans"', '40px "Instrument Serif"'].map(f => document.fonts.load(f)))
start({
  place, menu, inside: true,
  files: {
    code: { program: 'page', texts: ['main.blood'] },
    changes: { program: 'changes', texts: ['main.blood', 'after/main.blood', 'package.blood', 'after/package.blood'] },
    chat: { program: 'chat', texts: ['reply.md'] },
    page: { program: 'page', texts: ['page.md'] },
  },
})
