// The sounds: none before the first press, then those of the film, of the tabs and of the copy button, and the choice stays.
import { wait, want, type Hands, type Kind } from '../../web/check/rig.ts'

type Open = (path: string, options?: object) => Promise<Hands>
/** Notes the length of each sound that starts, and how many are told to end. */
const EAR = `(() => { const s = AudioScheduledSourceNode.prototype, b = AudioBufferSourceNode.prototype, start = b.start, stop = s.stop; globalThis.heard = []; globalThis.ended = 0
  b.start = function (...a) { heard.push(this.buffer.duration); return start.apply(this, a) }; s.stop = function (...a) { ended++; return stop.apply(this, a) } })()`
const near = (from: number, to: number) => `heard.some(s => s > ${from} && s < ${to})`

/** Firefox plays nothing on a machine without a place for sound, such as a server. */
const DEVICE = `Promise.race([new AudioContext().resume().then(() => true), new Promise(done => setTimeout(done, 3000, false))])`

export async function sounds(open: Open, kind: Kind) {
  const h = await open('/'), came: string[] = []
  h.page.on('request', r => { if (r.url().includes('/sounds/')) came.push(r.url()) })
  await h.page.context().addInitScript(EAR)
  await h.page.reload()
  await h.until(`document.querySelector('canvas[data-films]').width !== 300`)
  await h.page.keyboard.press('Tab')
  await wait(300)
  want('no sound loads before the first press', '', came.join())
  const button = h.page.locator('.credit [data-sound]')
  want('the button says what it does', 'Sound', await button.textContent())
  await h.page.locator('h1').click()
  const plays = await h.run<boolean>(DEVICE)
  if (kind !== 'firefox') want('this browser can play', true, plays)
  if (plays) await listen(h); else console.log('note  no place for sound here: only the start is checked')

  await h.close()
}

async function listen(h: Hands) {
  await h.until(near(7, 7.5)); await h.until(near(3.9, 8.7))
  want('a click anywhere starts the film sound', 'Mute', await h.page.locator('.credit [data-sound]').textContent())
  await h.page.getByRole('button', { name: 'Pause or play' }).click()
  await h.until('ended >= 2')
  await h.run('heard.length = 0'); await wait(400)
  want('without the film they stop', 0, await h.run('heard.length'))
  await h.page.getByRole('tab', { name: 'Memory' }).click()
  await h.until(near(0.05, 0.3))
  want('a tab is heard, once', 1, await h.run('heard.length'))

  await h.page.goto(new URL('/docs/find/', h.page.url()).href)
  // The first press of a page is heard.
  await h.page.locator('.copy').first().click()
  await h.until(near(0.35, 0.6))
  await h.page.goto(new URL('/nothing-here/', h.page.url()).href)
  await h.page.locator('h1').click()
  await h.until(near(3.7, 3.95))
  const foot = h.page.locator('.end [data-sound]'), says = (word: string) => h.until(`document.querySelector('.end [data-sound]').textContent === '${word}'`)
  await says('Mute')
  await h.page.keyboard.press('m'); await says('Sound')
  await h.page.keyboard.press('m'); await says('Mute')
  await foot.click()
  want('the button mutes them', 'Sound', await foot.textContent())
  await h.page.goto(new URL('/', h.page.url()).href)
  await h.page.locator('h1').click(); await wait(700)
  want('and the next page stays silent', '0,Sound', await h.run(`[heard.length, document.querySelector('.credit [data-sound]').textContent].join()`))
  await h.page.locator('.credit [data-sound]').click()
  await h.until(near(7, 7.5))
  want('the sounds make no errors', '', h.errors.join('\n'))
}
