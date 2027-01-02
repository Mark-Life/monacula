// The script of the first page: old films in two inks, their sound, and the editor when its place comes into view.
import { ahead } from './ahead.ts'
import { run } from './pause.ts'
import { sounds } from './sound.ts'
import { arrows, tabs } from './tabs.ts'

ahead()
run('.hero canvas', sounds(['projector', 'stairs', 'ship', 'coffin', 'stare']).follow)

const versus = document.querySelector<HTMLElement>('#versus')!
tabs(versus)
arrows([document.querySelector<HTMLElement>('#try')!, versus])

const EDITOR = '/demo/stage/page.js'
const stage = document.querySelector<HTMLElement>('#stage')!
const failed = () => { const at = stage.querySelector<HTMLElement>('#message')!; at.textContent = 'The editor cannot start: its files did not come. Load the page again.'; at.hidden = false }
new IntersectionObserver((seen, all) => {
  if (!seen.some(e => e.isIntersecting)) return
  all.disconnect()
  import(EDITOR).catch(failed)
}, { threshold: 0.15 }).observe(stage)
