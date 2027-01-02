// The films of a page, and the button that stops them.
import { films } from './film.ts'

export function run(...heard: [which: string, follow: NonNullable<Parameters<typeof films>[2]>] | []) {
  const pause = document.querySelector<HTMLButtonElement>('#pause')!
  const { stop } = films(matchMedia('(prefers-reduced-motion: reduce)').matches, ...heard)
  const say = (stopped: boolean) => { pause.textContent = stopped ? 'Play' : 'Pause' }
  say(stop())
  pause.addEventListener('click', () => say(stop(pause.textContent === 'Pause')))
}
