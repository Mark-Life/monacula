// The script of the first page: old films in two inks, and the editor when its place comes into view.
import { films } from './film.ts'

const pause = document.querySelector<HTMLButtonElement>('#pause')!
const { stop, redraw } = films(matchMedia('(prefers-reduced-motion: reduce)').matches)
const say = (stopped: boolean) => { pause.textContent = stopped ? 'Play' : 'Pause' }
say(stop())
pause.addEventListener('click', () => say(stop(pause.textContent === 'Pause')))
new MutationObserver(redraw).observe(document.documentElement, { attributeFilter: ['data-theme'] })
matchMedia('(prefers-color-scheme: light)').addEventListener('change', redraw)

const EDITOR = '/demo/stage/page.js'
const stage = document.querySelector<HTMLElement>('#stage')!
const failed = () => { const at = stage.querySelector<HTMLElement>('#message')!; at.textContent = 'The editor cannot start: its files did not come. Load the page again.'; at.hidden = false }
new IntersectionObserver((seen, all) => {
  if (!seen.some(e => e.isIntersecting)) return
  all.disconnect()
  import(EDITOR).catch(failed)
}, { threshold: 0.15 }).observe(stage)
