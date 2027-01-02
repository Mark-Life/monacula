// The films of a page, and the buttons that stop them.
import { films } from './film.ts'

export function run(...heard: [which: string, follow: NonNullable<Parameters<typeof films>[2]>] | []) {
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-pause]')
  const { stop } = films(matchMedia('(prefers-reduced-motion: reduce)').matches, ...heard)
  const say = (stopped: boolean) => { for (const b of buttons) b.textContent = stopped ? 'Play' : 'Pause' }
  say(stop())
  for (const b of buttons) b.addEventListener('click', () => say(stop(b.textContent === 'Pause')))
}
