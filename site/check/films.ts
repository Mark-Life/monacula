// The films of the first page: they run, they stand when somebody wants that, and one scene follows the other.
import { wait, want, type Hands } from '../../web/check/rig.ts'

type Open = (path: string, options?: object) => Promise<Hands>
/** A number for what the first film shows. */
const shown = (h: Hands) => h.run<number>(`(() => { const c = document.querySelector('.hero canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 97) n = Math.imul(n ^ d[i], 16777619); return n })()`)
const inks = (h: Hands) => h.run<number>(`(() => { const c = document.querySelector('.hero canvas'); return new Set(new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)).size })()`)
const moves = async (h: Hands) => { const was = await shown(h); await wait(700); return was !== await shown(h) }

export async function films(open: Open) {
  const h = await open('/')
  await h.until(`document.querySelector('.hero canvas').width !== 300`)
  await wait(500)
  want('the film runs', true, await moves(h))
  want('in two inks', 2, await inks(h))
  const button = h.page.getByRole('button', { name: 'Pause or play' })
  await button.click()
  await wait(200)
  want('it can be stopped', false, await moves(h))
  want('and the button then plays it', 'Play', await button.textContent())
  await button.click()
  await h.page.waitForResponse(/ship\.mp4/, { timeout: 15_000 })
  want('the next scene comes before the first one ends', '', h.errors.join('\n'))
  await h.close()

  const calm = await open('/', { reducedMotion: 'reduce' })
  await calm.until(`document.querySelector('.hero canvas').width !== 300`)
  await wait(500)
  want('who wants less motion gets a picture', false, await moves(calm))
  want('with something on it', 2, await inks(calm))
  await calm.close()
}
