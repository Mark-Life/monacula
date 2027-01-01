// The bar above the demo: which part is on screen, and what it wears.
import type { Name, Worn } from './program.ts'

export type Of = { themes: () => string, worn: () => Worn | undefined, wear: (theme: number, style: number) => void, show: (name: Name) => Promise<void>, toDemo: () => void }

/** `dress`: a part has come up. `look`: it may wear something else now. */
export type Menu = (of: Of) => { start: () => Promise<void>, look: () => void, dress: () => void, is: (name: Name) => boolean }

const ABOUT: Record<Name, string> = {
  code: 'A file, a streaming text, and an editor: type on the right.',
  changes: 'Click into the new text and type. Accept or reject each change.',
  chat: 'An answer as it arrives. Each block has a button to copy it.',
  page: 'Click and write on the page. Alt and E (Mac: Control and E) shows the source.',
}
const isName = (s: string): s is Name => s in ABOUT
const here = (): Name => { const s = location.hash.slice(1); return isName(s) ? s : 'code' }
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`

export const menu: Menu = ({ themes, worn, wear, show, toDemo }) => {
  const theme = document.querySelector<HTMLSelectElement>('#theme')!, style = document.querySelector<HTMLSelectElement>('#style')!
  const about = document.querySelector<HTMLElement>('#about')!
  let chosen: [number, number] | undefined, last = ''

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
  /** A part that comes up wears what was chosen before it. The first one: the first light theme, where the page is light. */
  const dress = () => {
    const w = worn()
    if (!w) return
    const light = document.documentElement.classList.contains('light') ? themes().split('\n').findIndex(line => line.startsWith('light\t')) : -1
    chosen ??= [light < 0 ? w.theme : light, w.style]
    if (w.theme !== chosen[0] || w.style !== chosen[1]) wear(...chosen)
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
  }
  addEventListener('hashchange', start)
  return { start, look, dress, is: (name: Name) => here() === name }
}
