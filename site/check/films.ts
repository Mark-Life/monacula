// The films of the first page and of the docs: they run, they stand when somebody wants that, and one scene follows the other.
import { wait, want, type Hands } from '../../web/check/rig.ts'

type Open = (path: string, options?: object) => Promise<Hands>
/** A number for what the first film shows. */
const shown = (h: Hands) => h.run<number>(`(() => { const c = document.querySelector('canvas[data-films]'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 97) n = Math.imul(n ^ d[i], 16777619); return n })()`)
const inks = (h: Hands) => h.run<number>(`(() => { const c = document.querySelector('canvas[data-films]'); return new Set(new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)).size })()`)
const moves = async (h: Hands) => { const was = await shown(h); await wait(700); return was !== await shown(h) }

/** Looks at the films of the numbers for longer than each of them is, and names those that are nearly black in between. */
const DARK = `(async () => {
  const all = [...document.querySelectorAll('.facts canvas')], dark = new Set(), end = performance.now() + 6500
  while (performance.now() < end) {
    for (const c of all) { const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); let lit = 0; for (let i = 0; i < d.length; i += 7) if ((d[i] & 255) > 100) lit++; if (lit * 7 / d.length < 0.2) dark.add(c.dataset.films) }
    await new Promise(done => setTimeout(done, 30))
  }
  return [...dark].join()
})()`

export async function films(open: Open) {
  const h = await open('/')
  await h.until(`document.querySelector('canvas[data-films]').width !== 300`)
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
  await h.run(`document.documentElement.style.scrollBehavior = 'auto', document.querySelector('.facts').scrollIntoView({ block: 'center' })`)
  await h.until(`[...document.querySelectorAll('.facts canvas')].every(c => c.width !== 300)`)
  want('a film alone starts again without a dark moment', '', await h.run(DARK))
  await h.close()

  const docs = await open('/docs/')
  await docs.until(`document.querySelector('canvas[data-films]').width !== 300`)
  await wait(500)
  want('the film of the docs runs', true, await moves(docs))
  await docs.page.getByRole('button', { name: 'Pause or play' }).click()
  await wait(200)
  want('and can be stopped', false, await moves(docs))
  await docs.close()
  for (const path of ['/', '/docs/']) await still(open, path)
}

async function still(open: Open, path: string) {
  const calm = await open(path, { reducedMotion: 'reduce' })
  await calm.until(`document.querySelector('canvas[data-films]').width !== 300`)
  await wait(500)
  want(`${path}: who wants less motion gets a picture`, false, await moves(calm))
  want('with something on it', 2, await inks(calm))
  await calm.close()
}
