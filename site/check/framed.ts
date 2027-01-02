// The editor inside the first page: who gets the wheel and the finger.
import { wait, want, type Hands, type Kind } from '../../web/check/rig.ts'

type Open = (path: string, options?: object) => Promise<Hands>
const top = (h: Hands) => h.run<number>('scrollY')
/** A number for the picture of the editor, which changes when it scrolls. */
const first = async (h: Hands) => { await wait(400); return h.run<number>(`(() => { const c = document.querySelector('.editor canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 41) n = Math.imul(n ^ d[i], 16777619); return n })()`) }

/** Goes to the editor, and waits until it has come. */
export async function toEditor(h: Hands) {
  await h.run(`document.documentElement.style.scrollBehavior = 'auto', document.querySelector('#stage').scrollIntoView({ block: 'center' })`)
  await h.until('globalThis.monacula?.first > 0')
}

/** With the page of Markdown, which is longer than its place. */
async function started(open: Open, options?: object) {
  const h = await open('/', options)
  await toEditor(h)
  await h.page.getByRole('tab', { name: 'Markdown' }).click()
  await h.until(`monacula.part === 'page'`)
  await h.run(`document.querySelector('#stage').scrollIntoView({ block: 'center' })`)
  await wait(300)
  const { x, y, width, height } = (await h.page.locator('#stage').boundingBox())!
  return { h, x: x + width / 2, y: y + height / 2, above: y - 20 }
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
  want('at the end of the text it is the turn of the page', 120, await turn(y, 9000) || await turn(y, 120))
  want('back up the text goes first', 0, await turn(y, -120))
  want('and at its start the page again', -120, await turn(y, -9000) || await turn(y, -120))
  want('beside the demo the page moves', 20, await turn(above, 20))
  want('and over it again', 120, await turn(y, 120))
  want('no errors with the editor', '', h.errors.join('\n'))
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
  await phone.h.run(`document.querySelector('#stage').scrollIntoView({ block: 'center' })`)
  await phone.h.page.touchscreen.tap(phone.x, file - 40)
  const was = await first(phone.h)
  want('after a tap the page stands', 0, await swipe())
  await wait(1500)
  want('and the finger scrolls the demo', true, was !== await first(phone.h))
  for (let i = 0; i < 12 && await swipe() === 0; i++);
  await phone.h.run(`document.querySelector('#stage').scrollIntoView({ block: 'center' })`)
  want('at the end of the text the finger moves the page', true, await swipe() > 100)
  await phone.h.run(`document.querySelector('#stage').scrollIntoView({ block: 'center' })`)
  // How far the swipe went hangs on the time it took, and not each place has a word.
  await phone.h.page.keyboard.press('Control+Home')
  await wait(300)
  await finger('touchStart', 40)
  await wait(700)
  await finger('touchEnd')
  await wait(300)
  want('a long press selects, and the buttons for it are there', 'Copy,Cut,Paste,All', await phone.h.run(`[...document.querySelectorAll('#picked:not([hidden]) button:not([hidden])')].map(b => b.textContent).join()`))
  await phone.h.close()
}
