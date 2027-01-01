// The bar above the demo: which part is on screen, and what it wears.
import type { Name, Worn } from './program.ts'

type Of = { themes: () => string, worn: () => Worn | undefined, wear: (theme: number, style: number) => void, show: (name: Name) => Promise<void>, toDemo: () => void }

const ABOUT: Record<Name, string> = {
  code: 'A file, a text that streams in, and an editor: type on the right.',
  changes: 'Click into the new text and write. Accept or reject a change with the buttons beside it.',
  chat: 'An answer while it arrives. Copy a block with its button.',
  page: 'Markdown, still the same text while you write. Alt and E (Mac: Control and E) shows the source.',
}
const isName = (s: string): s is Name => s in ABOUT
const here = (): Name => { const s = location.hash.slice(1); return isName(s) ? s : 'code' }
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`

export function menu({ themes, worn, wear, show, toDemo }: Of) {
  const theme = document.querySelector<HTMLSelectElement>('#theme')!, style = document.querySelector<HTMLSelectElement>('#style')!
  const about = document.querySelector<HTMLElement>('#about')!
  let chosen: [number, number] = [0, 0], last = ''

  const fill = () => {
    if (theme.options.length > 0) return
    const [all, styles] = themes().split('\n\n')
    for (const kind of ['dark', 'light']) {
      const group = document.createElement('optgroup')
      group.label = kind === 'dark' ? 'Dark' : 'Light'
      all.trim().split('\n').forEach((line, i) => { const [of, name] = line.split('\t'); if (of === kind) group.append(new Option(name, String(i))) })
      theme.append(group)
    }
    styles.trim().split('\n').forEach((name, i) => style.add(new Option(name, String(i))))
  }
  /** The bar follows the keys of the demo, which change the theme too. */
  const look = () => {
    const w = worn()
    if (!w || JSON.stringify(w) === last) return
    last = JSON.stringify(w)
    fill()
    chosen = [w.theme, w.style]
    theme.value = String(w.theme)
    style.value = String(w.style)
    const root = document.documentElement.style
    root.setProperty('--ground', hex(w.ground))
    root.setProperty('--ink', hex(w.ink))
    root.colorScheme = w.dark ? 'dark' : 'light'
  }
  let pressed = false
  for (const list of [theme, style]) {
    list.addEventListener('pointerdown', () => { pressed = true })
    list.addEventListener('keydown', () => { pressed = false })
    list.addEventListener('change', () => {
      chosen = [Number(theme.value), Number(style.value)]
      wear(...chosen)
      // With keys the next theme is one more key away.
      if (pressed) toDemo()
    })
  }

  const start = async () => {
    const name = here()
    about.textContent = ABOUT[name]
    for (const a of document.querySelectorAll<HTMLAnchorElement>('nav a')) a.ariaCurrent = a.hash === `#${name}` ? 'page' : null
    await show(name)
    const w = worn()
    if (w && here() === name && (w.theme !== chosen[0] || w.style !== chosen[1])) wear(...chosen)
  }
  addEventListener('hashchange', start)
  return { start, look, is: (name: Name) => here() === name }
}
