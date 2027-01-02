// The script of the start page of the docs: its film, and the button that stops it.
import { films } from './scripts/film.ts'

const pause = document.querySelector<HTMLButtonElement>('#pause')!
const { stop } = films(matchMedia('(prefers-reduced-motion: reduce)').matches)
const say = (stopped: boolean) => { pause.textContent = stopped ? 'Play' : 'Pause' }
say(stop())
pause.addEventListener('click', () => say(stop(pause.textContent === 'Pause')))
