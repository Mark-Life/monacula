// The demo inside the first page: who gets the wheel and the finger, and where its links lead.
import { wait, want, type Hands, type Kind } from '../../web/check/rig.ts'

type Open = (path: string, options?: object) => Promise<Hands>
const top = (h: Hands) => h.run<number>('scrollY')
/** The first words on the screen of the demo, which change when it scrolls. They come when all is calm. */
const first = async (h: Hands) => { await wait(400); return h.page.frames()[1]!.evaluate(() => document.querySelector('#words')!.textContent!.slice(0, 80)) }

async function started(open: Open, options?: object) {
  const h = await open('/', options)
  await h.page.getByRole('button', { name: 'Start the demo' }).click()
  await h.page.frameLocator('#demo-frame').locator('#theme option').first().waitFor({ state: 'attached' })
  await h.run(`document.documentElement.style.scrollBehavior = 'auto', document.querySelector('.stage').scrollIntoView({ block: 'center' })`)
  await wait(300)
  const { x, y, width, height } = (await h.page.locator('#demo-frame').boundingBox())!
  return { h, x: x + width / 4, y: y + height / 2, above: y - 20 }
}

export async function framed(open: Open, kind: Kind) {
  const { h, x, y, above } = await started(open)
  const turn = async (at: number, by: number) => { const was = await top(h); await h.page.mouse.move(x, at); await h.page.mouse.wheel(0, by); await wait(300); return await top(h) - was }
  want('the wheel over a demo that nobody has pressed moves the page', 120, await turn(y, 120))
  want('and back', -120, await turn(y, -120))
  await h.page.mouse.click(x, y)
  const before = await first(h)
  want('after a click the page stands', 0, await turn(y, 300))
  want('and the demo scrolls', true, before !== await first(h))
  want('beside the demo the page moves', 20, await turn(above, 20))
  want('and over it again', 120, await turn(y, 120))
  await h.page.frameLocator('#demo-frame').getByRole('link', { name: 'About' }).click()
  await h.page.waitForURL('**/demo/')
  want('About leads to the page of the demo', '/demo/', await h.run('location.pathname'))
  want('no errors with the frame', '', h.errors.join('\n'))
  await h.close()
  if (kind !== 'chromium') return

  const phone = await started(open, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const port = await phone.h.page.context().newCDPSession(phone.h.page)
  const file = phone.above + 210
  const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', by?: number) => port.send('Input.dispatchTouchEvent', { type, touchPoints: by === undefined ? [] : [{ x: phone.x, y: file - by }] })
  const swipe = async () => {
    const was = await top(phone.h)
    await finger('touchStart', 0)
    for (let by = 10; by <= 150; by += 10) { await finger('touchMove', by); await wait(16) }
    await finger('touchEnd')
    await wait(300)
    return await top(phone.h) - was
  }
  want('a finger over the demo moves the page', true, await swipe() > 100)
  await phone.h.run(`document.querySelector('.stage').scrollIntoView({ block: 'center' })`)
  await phone.h.page.touchscreen.tap(phone.x, file - 40)
  const was = await first(phone.h)
  want('after a tap the page stands', 0, await swipe())
  await wait(1500)
  want('and the finger scrolls the demo', true, was !== await first(phone.h))
  await finger('touchStart', 40)
  await wait(700)
  await finger('touchEnd')
  await wait(300)
  want('a long press selects, and the buttons for it are there', 'Copy,All', await phone.h.page.frames()[1]!.evaluate(() => [...document.querySelectorAll('#picked:not([hidden]) button:not([hidden])')].map(b => b.textContent).join()))
  await phone.h.close()
}
