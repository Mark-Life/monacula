// Changes, chat and Markdown, then touch, a frame, and browsers that lack something.
import { ALT, CTRL, SHIFT, wait, want, type Hands, type Kind, type launch } from './rig.ts'
import { place } from './code.ts'
import { edit } from './people.ts'

type Browser = Awaited<ReturnType<typeof launch>>
export const to = async (h: Hands, part: string) => { await h.run(`location.hash = '${part}'`); await h.until(`document.querySelector('nav a[aria-current]')?.hash === '#${part}' && monacula.part === '${part}'`); await wait(300); await h.calm() }
const title = async (h: Hands) => (await h.words()).split('\n')[0]

export async function changes(h: Hands) {
  const { key, type, click, words, copied } = h
  await to(h, 'changes')
  const first = await words()
  want('changes: both files and their lines are words', true, /queue\.ts/.test(first) && /^added |^changed |^removed /m.test(first))
  await key('ArrowDown', ALT); await key('Enter', CTRL)
  want('changes: Ctrl and Enter accepts', true, (await title(h)).includes('1 accepted, 0 rejected'))
  await key('ArrowDown', ALT); await key('Backspace', CTRL | SHIFT)
  want('changes: Ctrl, Shift and Backspace rejects', true, (await title(h)).includes('1 accepted, 1 rejected'))
  const before = await title(h)
  await key('Enter', CTRL | ALT); want('changes: with Alt the whole file', true, !/ 1 accepted/.test(await title(h)))
  await key('z', CTRL); want('changes: and one Undo takes it back', before, await title(h))
  const { line } = await place(h)
  const rows = async () => { await wait(300); return (await words()).split('\n').filter(x => /^(added|changed|removed|\d+:) /.test(x) || x.startsWith('queue.ts')).length }
  const all = await rows()
  await click(900, line(3) + 20); await key('Home'); await type('// mine '); await key('Home', SHIFT)
  want('changes: a click into the new text, and typing', '// mine ', await copied())
  const writing = await rows()
  want('changes: the lines stay words while somebody writes', true, writing > 20 && Math.abs(writing - all) < 3)
  const at = await h.run<number>(`document.querySelector('main textarea').value.indexOf('mine ')`)
  await edit(h, at, at + 4, 'our'); await key('Home', SHIFT)
  want('changes: another word in the field is another word in the text', '// our', await copied())
  await key('z', CTRL); await key('z', CTRL); await key('Escape')
  want('changes: and after it', true, await rows() > 20)
}

export async function chat(h: Hands) {
  const { page, board, put, words, calm, wheel } = h
  await to(h, 'chat')
  await h.until(`document.querySelector('#words').textContent.includes('throw at once')`)
  want('chat: all of the answer came, as words', true, (await words()).startsWith('1 answer\nWhy the queue stops\n'))
  await put('old')
  // The button of the block, at its right edge.
  const at = await h.run<number[]>(`(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.left + r.width / 2 + 362, r.top + 169] })()`)
  await page.mouse.move(at[0], at[1]); await calm(); await page.mouse.click(at[0], at[1]); await calm()
  want('chat: the button copies the block, without a permission', true, (await board()).includes('await job()'))
  const opened = page.context().waitForEvent('page', { timeout: 5000 }).then(p => { const url = p.url(); void p.close(); return url || 'a page' }, () => 'nothing')
  await page.mouse.click(at[0] - 440, at[1] - 84)
  want('chat: a link opens in a new page', true, await opened !== 'nothing')
  await wheel(700, 300, 40); await h.key('a', CTRL)
  want('chat: copy all', true, (await h.copied()).startsWith('## Why the queue stops'))
}

export async function markdown(h: Hands) {
  const { key, type, copied, all, page, calm, wheel, fresh } = h
  await to(h, 'page')
  want('markdown: the whole text', true, (await all()).startsWith('# A page you can edit\n\nMonacula'))
  await page.mouse.click(500, 300); await key('Home', CTRL); await key('End'); await type('!')
  // First to the text, then to its signs.
  await key('Home', SHIFT); await key('Home', SHIFT)
  want('markdown: a letter in the title', '# A page you can edit!', await copied())
  await key('e', ALT); await calm(); want('markdown: the source, with the same selection', '# A page you can edit!', await copied())
  await key('e', ALT); await calm(); await wheel(700, 400, 300)
  await fresh(); await type('- one'); await key('Enter'); await type('two'); want('markdown: Enter goes on with a list', '- one\n- two', await all())
  await fresh(); await type('[a](https://example.com/b)')
  await page.evaluate(`void (window.open = (...x) => { globalThis.opened = x })`)
  await key('Home'); await key('ArrowRight'); await key('Enter', CTRL); await calm()
  want('markdown: Enter with Control opens a link', 'https://example.com/b', await h.run('globalThis.opened?.[0]'))
  await to(h, 'code')
  want('back to the code: the editor is as it was', 'small', (await all()).slice(0, 5))
}

/** The field of the keys is what a screen reader reads while somebody writes. */
export async function field(h: Hands) {
  const { page, fresh, type, key, run } = h
  await page.locator('main textarea').focus()
  await fresh(); await type('first'); await key('Enter'); await type('second'); await key('ArrowUp'); await wait(50)
  const state = `(() => { const t = document.querySelector('main textarea'); return [t.value, t.selectionStart, t.getAttribute('aria-label')].join('|') })()`
  want('the field has the lines around the caret', 'first\nsecond|5|Editor', await run(state))
}

const FINGER = `(points => { const c = document.querySelector('canvas'), r = c.getBoundingClientRect(); points.forEach(([x, y], i) => c.dispatchEvent(new PointerEvent(i === 0 ? 'pointerdown' : i === points.length - 1 ? 'pointerup' : 'pointermove', { pointerType: 'touch', isPrimary: true, pointerId: 7, clientX: x, clientY: y, bubbles: true }))) })`

export async function touch(browser: Browser, url: string, kind: Kind) {
  const h = await browser.open(`${url}/demo.html#code`, { hasTouch: true, deviceScaleFactor: 2 })
  await h.until('globalThis.monacula?.first > 0'); await wait(300)
  want('scale 2: the canvas has twice the points', 2880, await h.run(`document.querySelector('canvas').width`))
  const { left, cell, line } = await place(h)
  await h.page.setViewportSize({ width: 390, height: 780 }); await h.calm()
  const box = await h.run<number[]>(`(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.top, r.height] })()`)
  await h.page.touchscreen.tap(200, box[0] + box[1] - 20); await h.key('End', CTRL); await h.type('low'); await wait(50)
  want('as narrow as a phone: the editor is as wide as the window, below the others', true, (await h.run<string>(`document.querySelector('main textarea').value`)).endsWith('low') && box[1] > 600)
  await h.key('z', CTRL); await h.page.setViewportSize({ width: 1440, height: 900 }); await h.calm()
  await h.page.touchscreen.tap(left + 3 * cell, line(2)); await h.type('X'); await h.key('Home', SHIFT)
  want('a tap places the caret', 'expX', await h.copied())
  const top = async () => (await h.words()).split('\n').find(x => /^\d+: /.test(x))
  await h.until(`document.querySelectorAll('#words > *').length > 9`)
  const before = await top()
  if (kind === 'chromium') {
    const port = await h.page.context().newCDPSession(h.page)
    const send = (type: string, y?: number) => port.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: y === undefined ? [] : [{ x: 200, y }] })
    await send('touchStart', 600); for (let y = 580; y >= 400; y -= 20) { await send('touchMove', y); await wait(16) }
    await send('touchEnd')
  } else await h.run(`${FINGER}([[200, 600], [200, 580], [200, 500], [200, 400], [200, 400]])`)
  let after = before
  for (let i = 0; i < 15 && after === before; i++) after = await top()
  want('a finger scrolls', true, before !== undefined && after !== before)
  await h.close()
}

/** What is not there is taken away before the page starts. */
export async function without(browser: Browser, url: string) {
  const message = `(() => { const m = document.querySelector('#message'); return m.hidden ? '' : m.textContent })()`
  const gpu = await browser.open(`${url}/demo.html#code`, {}, `delete Navigator.prototype.gpu; const was = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webg/.test(kind) ? null : was.call(this, kind, ...rest) }`)
  await gpu.until('globalThis.monacula?.first > 0')
  await gpu.fresh(); await gpu.type('fine'); want('no WebGPU and no WebGL: it needs neither', 'fine', await gpu.all())
  await gpu.run(`(() => { const c = document.querySelector('canvas'); c.dispatchEvent(new Event('contextlost')); c.getContext('2d').clearRect(0, 0, 9999, 9999) })()`)
  want('a lost picture: a message', true, (await gpu.run<string>(message)).includes('taken the picture away'))
  await gpu.run(`document.querySelector('canvas').dispatchEvent(new Event('contextrestored'))`); await gpu.calm()
  want('and it is drawn again', true, (await gpu.run<string>(message)) === '' && await gpu.run<string>(`[...document.querySelector('canvas').getContext('2d').getImageData(300, 800, 1, 1).data].join()`) !== '0,0,0,255')
  await gpu.close()
  const cases: [string, string, string][] = [
    ['no canvas', `HTMLCanvasElement.prototype.getContext = () => null`, 'nothing to draw on'],
    ['no WebAssembly', `delete globalThis.WebAssembly`, 'does not run WebAssembly'],
  ]
  for (const [name, code, words] of cases) {
    const h = await browser.open(`${url}/demo.html#code`, {}, code)
    await h.until(`!document.querySelector('#message').hidden`)
    want(`${name}: a clear message`, true, (await h.run<string>(message)).includes(words))
    await h.close()
  }
  const mute = await browser.open(`${url}/index.html`)
  await mute.page.route('**/page.js', r => r.fulfill({ status: 404 }))
  await mute.page.goto(`${url}/demo.html#code`)
  await mute.until(`!document.querySelector('#message').hidden`)
  want('without its script: a clear message', true, (await mute.run<string>(message)).includes('page.js did not come'))
  await mute.close()
  const lost = await browser.open(`${url}/index.html`)
  await lost.page.route('**/code.wasm', r => r.fulfill({ status: 404 }))
  await lost.page.goto(`${url}/demo.html#code`)
  await lost.until(`!document.querySelector('#message').hidden`)
  want('a file that is missing: a clear message', true, (await lost.run<string>(message)).includes('code.wasm: 404'))
  await to(lost, 'chat')
  want('and it goes when another part works', '', await lost.run(message))
  await lost.close()
}

/** From a folder below, in a frame of a page with another origin, by the links of the first page, without the type of a .wasm file. */
export async function framed(browser: Browser, url: string) {
  const body = `<!doctype html><body style="margin:0"><iframe src="${url}/some/where/index.html" style="width:1400px;height:800px;border:0"></iframe>`
  const site = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response(body, { headers: { 'content-type': 'text/html' } }) })
  const h = await browser.open(`http://localhost:${site.port}/`)
  await h.page.route('**/*.wasm', async r => { const answer = await r.fetch(); await r.fulfill({ response: answer, headers: { 'content-type': 'application/octet-stream' } }) })
  const frame = h.page.frameLocator('iframe')
  await frame.locator('a', { hasText: 'A file, a text' }).click()
  await frame.locator('#theme option').first().waitFor({ state: 'attached' })
  const inside = h.page.frames()[1]
  await frame.locator('canvas').click({ position: { x: 1100, y: 60 } })
  await h.fresh(); await h.type('in a frame'); await wait(100)
  want('in a frame of another site, from another folder', 'in a frame', await inside.evaluate(() => document.querySelector('textarea')!.value))
  await h.close()
  site.stop(true)
}
