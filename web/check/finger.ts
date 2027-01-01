// A page as narrow as a phone, and a finger on it. The finger is imitated: in Chromium by the browser itself, elsewhere by events of the page.
import { CTRL, wait, want, type Hands, type Kind, type launch } from './rig.ts'
import { to } from './parts.ts'

type Point = [x: number, y: number]
const PHONE = { hasTouch: true, deviceScaleFactor: 2, viewport: { width: 390, height: 780 } }
/** What the browser gives to a page that reads the clipboard: a text, or nothing at all. */
const BOARD = `Object.defineProperty(navigator, 'clipboard', { value: { readText: () => globalThis.board === undefined ? Promise.reject(new Error('no')) : Promise.resolve(globalThis.board) } })`
const title = async (h: Hands) => (await h.words()).split('\n')[0]
const box = (h: Hands, what = 'canvas') => h.run<{ x: number, y: number, width: number, height: number }>(`document.querySelector('${what}').getBoundingClientRect().toJSON()`)

/** Goes through the points, 16 ms each, after `still` ms at the first. */
async function fingerOf(h: Hands, kind: Kind) {
  const port = kind === 'chromium' ? await h.page.context().newCDPSession(h.page) : undefined
  const send = (type: 'down' | 'move' | 'up', [x, y]: Point, on: string) => port
    ? port.send('Input.dispatchTouchEvent', { type: ({ down: 'touchStart', move: 'touchMove', up: 'touchEnd' } as const)[type], touchPoints: type === 'up' ? [] : [{ x, y }] })
    : h.run(`void document.querySelector('${on}').dispatchEvent(new PointerEvent('pointer${type}', { pointerType: 'touch', isPrimary: true, pointerId: 7, clientX: ${x}, clientY: ${y}, bubbles: true, cancelable: true }))`)
  return async (points: Point[], still = 0, on = 'canvas') => {
    await send('down', points[0]!, on)
    await wait(still)
    for (const p of points.slice(1)) { await send('move', p, on); await wait(16) }
    await send('up', points.at(-1)!, on)
    await h.calm()
  }
}
const line = ([x0, y0]: Point, [x1, y1]: Point, n: number): Point[] => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n])

export async function phone(browser: Awaited<ReturnType<typeof launch>>, url: string, kind: Kind) {
  const h = await browser.open(`${url}/demo.html#code`, PHONE, BOARD)
  await h.until('globalThis.monacula?.first > 0'); await wait(300)
  if (kind !== 'chromium') await h.run(`void (Element.prototype.setPointerCapture = () => {})`)
  const finger = await fingerOf(h, kind)
  const press = (name: string) => h.page.locator(`#picked [name=${name}]`).click()
  const shown = () => h.run<string>(`document.querySelector('#picked').hidden ? '' : [...document.querySelectorAll('#picked button:not([hidden])')].map(b => b.textContent).join()`)
  const cell = await h.run<number>(`(() => { const c = document.createElement('canvas').getContext('2d'); c.font = '12px "DejaVu Sans Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'; return c.measureText('M'.repeat(100)).width / 100 })()`)

  // The editor is the lowest of three.
  const page = await box(h), low: Point = [200, page.y + page.height - 20]
  await finger([low]); await h.fresh()
  // Its one line, found by the caret.
  await h.type('alpha beta gamma'); await wait(600)
  const end = await box(h, 'main textarea'), at = (column: number): Point => [end.x - (16 - column) * cell, end.y + 9]
  await finger([at(7)], 600)
  want('finger: a long press selects a word and shows what to do', 'Copy,Cut,Paste,All', await shown())
  await press('copy'); want('finger: Copy', 'beta', await h.board()); want('finger: after it the buttons go', '', await shown())
  await finger(line(at(1), at(8), 6), 600); await press('copy')
  want('finger: a long press, then a drag, goes by words', 'alpha beta', await h.board())
  await finger([at(8)]); await finger([[at(8)[0] + 9, at(8)[1] + 6]])
  want('finger: two taps near each other select a word', 'Copy,Cut,Paste,All', await shown())
  await wait(600)
  const grip = await box(h, '#grip'), from: Point = [grip.x + 22, grip.y + 22]
  await finger(line(from, [from[0] + 3 * cell, from[1]], 5), 0, '#grip')
  await press('copy'); want('finger: the grip takes the end of the selection along, by letters', 'beta ga', await h.board())
  await finger([at(7)], 600); await press('cut')
  want('finger: Cut puts it into the clipboard', 'beta', await h.board()); want('finger: and takes it out', 'alpha  gamma', await h.all())
  await h.key('End'); await wait(500)
  await finger([at(13)]); await wait(500); want('finger: one tap shows no buttons', '', await shown())
  await finger([at(13)]); want('finger: a second one at the caret does, without a selection', 'Paste,All', await shown())
  await press('paste'); await wait(50)
  want('finger: no clipboard for the page: a message', true, (await h.run<string>(`document.querySelector('#message').hidden ? '' : document.querySelector('#message').textContent`)).includes('does not give'))
  await h.run(`void (globalThis.board = ' delta')`)
  await wait(500); await finger([at(13)]); await press('paste'); await wait(50)
  want('finger: Paste', 'alpha  gamma delta', await h.all())
  await finger([at(3)]); await wait(500); await finger([at(3)]); await press('all'); await press('copy')
  want('finger: All', 'alpha  gamma delta', await h.board())

  await h.fresh(); await h.type('line\n'.repeat(40)); await h.type('last'); await wait(600)
  await h.page.setViewportSize({ width: 390, height: 430 }); await wait(700); await h.calm()
  const seen = async () => { const [caret, all] = [await box(h, 'main textarea'), await box(h)]; return caret.y >= all.y && caret.y + 18 <= all.y + all.height + 1 && caret.y + 18 <= 430 }
  want('a keyboard that makes the page smaller leaves the caret in sight', true, await seen())
  await h.page.setViewportSize({ width: 390, height: 780 }); await h.calm(); await h.key('End', CTRL); await wait(600)
  await h.run(`(() => { Object.defineProperty(visualViewport, 'height', { value: 430, configurable: true }); visualViewport.dispatchEvent(new Event('resize')) })()`); await wait(700); await h.calm()
  want('and so does one that lies over the page', true, await seen())
  await h.run(`(() => { delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize')) })()`); await h.calm()
  want('without it the page is as high as before', page.height, (await box(h)).height)

  await to(h, 'page')
  const picture = () => h.run<string>(`document.querySelector('canvas').toDataURL()`)
  await finger(line([200, 600], [205, 480], 6))
  const left = await picture(); await wait(120); await h.calm()
  want('finger: the text goes on for a while', true, await picture() !== left)
  await finger(line([200, 500], [200, 400], 6)); await finger([[200, 400]])
  const stopped = await h.words(); await wait(300)
  want('finger: a touch stops it, and is no tap', stopped, await h.words())
  await h.run(`void (globalThis.board = undefined)`)

  await to(h, 'chat')
  await h.until(`document.querySelector('#words').textContent.includes('throw at once')`)
  await finger([[120, 508]], 600); want('finger: in an answer there is only Copy', 'Copy,All', await shown())
  await press('copy'); want('finger: a word of an answer, and not the blank beside it', true, /^\w+$/.test(await h.board()))

  await to(h, 'changes')
  const all = await box(h), knob = (part: number): Point => [390 * part / 13, all.y + all.height - 22]
  const words = (await h.words()).split('\n').filter(x => /^(Accept|Reject|Undo|Next|Change before)/.test(x))
  want('changes on a phone: five buttons in a bar, none at the code', 5, words.length)
  await finger([knob(8.5)]); want('changes: Accept', true, (await title(h)).includes('1 accepted, 0 rejected'))
  await finger([knob(3)]); await finger([knob(5.5)]); want('changes: the next change, then Reject', true, (await title(h)).includes('1 accepted, 1 rejected'))
  const counts = async () => (await h.words()).split('\n').find(x => x.startsWith('queue.ts'))
  const now = await counts()
  await finger([knob(11.5)]); await finger([knob(11.5)]); want('changes: Undo', true, await counts() !== now)
  await wait(300)
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.calm()
  want('changes: a wide page has the buttons at the code', true, !(await h.words()).includes('Change before'))
  want('finger: errors in the page', '', h.errors.join('\n'))
  await h.close()
}
