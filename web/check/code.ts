// The part with the file, the stream and the editor: keys, mouse, wheel and clipboard.
import { ALT, CTRL, SHIFT, wait, want, type Hands, type Kind } from './rig.ts'

const mac = process.platform === 'darwin'
/** The bar of the page is above the demo. */
export const place = async (h: Hands) => {
  const [top, width] = await h.run<number[]>(`(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.top, r.width] })()`)
  const cell = await h.run<number>(`(() => { const c = document.createElement('canvas').getContext('2d'); c.font = '12px "DejaVu Sans Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'; return c.measureText('M'.repeat(100)).width / 100 })()`)
  return { cell, top, left: Math.floor((width - 2) / 3) * 2 + 2 + 47 - 0.5, line: (n: number) => top + 34 + 8 + 9 + 18 * n }
}

export async function typing(h: Hands) {
  const { key, type, put, board, copied, all, fresh } = h
  await fresh()
  await type('let Ab = {[(<"é日ß')
  want('typed text, and what closes it', 'let Ab = {[(<"é日ß")]}', await all())
  await fresh(); await type('one two three')
  await key('ArrowLeft', CTRL | SHIFT); want('Ctrl, Shift and Left select a word', 'three', await copied())
  await key('Home'); await key('End', SHIFT); want('Home, Shift and End select the line', 'one two three', await copied())
  await key('End'); await key('Backspace', CTRL); want('Ctrl and Backspace', 'one two ', await all())
  await key('z', CTRL); want('Ctrl and Z', 'one two three', await all())
  await key('y', CTRL); want('Ctrl and Y', 'one two ', await all())
  await fresh(); await type('  a'); await key('Enter'); await type('b'); await key('Tab'); await type('c')
  want('Enter keeps the indent, Tab goes to the next stop', '  a\n  b c', await all())
  await key('Home', CTRL); await key('ArrowDown', SHIFT); want('Ctrl and Home, Shift and Down', '  a\n', await copied())
  await fresh(); await put('日本 한국 👩‍💻\r\nnext'); await key('v', CTRL)
  want('paste', '日本 한국 👩‍💻\nnext', await all())
  await put('nothing was cut'); await key('a', CTRL); await key('x', CTRL)
  want('Ctrl and X copies', '日本 한국 👩‍💻\nnext', await board())
  await type('z'); want('Ctrl and X deletes', 'z', await all())
}

/** The old names of copy, paste and cut. WebKit on Linux does not know them. */
export async function oldKeys(h: Hands, kind: Kind) {
  if (mac || kind === 'webkit') return
  const { key, type, put, board, all, fresh } = h
  await fresh(); await type('z'); await put('old'); await key('a', CTRL); await key('Insert', CTRL)
  want('Ctrl and Insert copies', 'z', await board())
  await put('pasted'); await key('a', CTRL); await key('Insert', SHIFT); want('Shift and Insert pastes', 'pasted', await all())
  await put('old'); await key('a', CTRL); await key('Delete', SHIFT)
  want('Shift and Delete copies', 'pasted', await board())
  await type('y'); want('Shift and Delete deletes', 'y', await all())
}

export async function colors(h: Hands) {
  const { key, put, board, fresh } = h
  const text = 'const a = "<b>&amp;" // 日本\n\tb'
  await fresh(); await put(text); await key('v', CTRL)
  await put('old'); await key('a', CTRL); await key('c', CTRL | ALT | SHIFT)
  want('Ctrl, Alt, Shift and C is a letter on some keyboards: no copy', 'old', await board())
  await key('a', CTRL); await key('c', ALT | SHIFT)
  want('Alt, Shift and C copies the text', text, await board())
  want('and its colors', `${text}|const `, await board(`(() => { const d = new DOMParser().parseFromString(helper.html, 'text/html'); return d.querySelector('pre')?.textContent + '|' + d.querySelector('pre span[style*=color]')?.textContent })()`))
  await fresh(); await put('const wide = 1\n'.repeat(140000)); await key('v', CTRL); await key('a', CTRL); await key('c', CTRL)
  want('paste 2 MB and copy it', 2100000, await board('helper.text.length'))
  await fresh()
}

export async function mouse(h: Hands) {
  const { page, key, type, put, copied, all, fresh, click, wheel, calm } = h
  const { cell, left, line } = await place(h)
  await fresh(); await type('one two one'); await key('f', ALT); await type('two'); await calm(); await key('Escape')
  want('Alt and F finds a word, Escape ends it', 'two', await copied())
  await fresh(); await type('one two'); await put('two'); await key('f', ALT); await key('v', CTRL); await calm(); await key('Escape'); await type('x')
  want('paste into the words of find', 'one x', await all())
  await fresh(); await type('ab ab'); await key('Enter'); await type('ab ab')
  await click(left, line(0)); await click(left, line(1), 1, ALT); await type('x'); want('Alt and a click: one more cursor', 'xab ab\nxab ab', await all())
  await key('z', CTRL); await wait(600); await click(left + cell, line(0)); for (let i = 0; i < 3; i++) await key('d', ALT)
  await type('cd'); want('Alt and D: the next same word', 'cd cd\ncd ab', await all())
  await wait(600); await click(left, line(0)); await key('ArrowDown', CTRL | ALT); await type('y'); want('Ctrl, Alt and Down: a cursor below', 'ycd cd\nycd ab', await all())
  await wait(600); await fresh(); await type('alpha beta'); await key('Enter'); await type('gamma delta')
  await click(left + 2 * cell, line(0), 2); want('double click', 'alpha', await copied())
  await wait(600)
  await click(left + 2 * cell, line(1), 3); want('triple click', 'gamma delta', await copied())
  await wait(600)
  await click(left, line(0)); await click(left + 5 * cell, line(1), 1, SHIFT); want('Shift and click', 'alpha beta\ngamma', await copied())
  await wait(600); await page.mouse.move(left + 6 * cell, line(0)); await page.mouse.down(); await page.mouse.move(left + 10 * cell, line(0), { steps: 3 }); await page.mouse.up()
  want('drag', 'beta', await copied())
  await wait(600)
  await click(100, line(1), 3); const second = await copied()
  want('second line of the file', 'export type Job<T> = () => Promise<T>\n', second)
  await wheel(100, 300, 90); await wait(600); await click(100, line(1), 3); want('wheel, 5 lines', '}\n', await copied())
  await wheel(100, 300, -500); await wait(600); await click(100, line(1), 3); want('wheel back', second, await copied())
  await click(left, line(0))
}

const inkAt = (h: Hands) => h.run<string>(`[...document.querySelector('canvas').getContext('2d').getImageData(300, 800, 1, 1).data].join()`)

export async function screen(h: Hands) {
  const { page, key, type, all, fresh, copied, click, until, calm, run } = h
  const dark = await inkAt(h)
  await key('t', ALT); await calm(); want('Alt and T: another theme', true, dark !== await inkAt(h))
  want('the bar names it', 'Monacula Light', await run(`document.querySelector('#theme').selectedOptions[0].text`))
  await key('t', ALT | SHIFT); await calm(); want('and back', dark, await inkAt(h))
  await page.selectOption('#theme', { label: 'Dracula' }); await calm(); want('a theme from the bar', '40,42,54,255', await inkAt(h))
  await type('x'); want('the keys stay with the editor', 'x', (await all())[0])
  await page.selectOption('#theme', { label: 'Monacula Dark' })
  const size = () => run<number>(`document.querySelector('canvas').width`)
  await key('Equal', ALT); await calm(); await fresh(); await type('larger'); want('Alt and plus: larger letters, and typing', 'larger', await all()); await key('Minus', ALT)
  const wide = await size()
  await page.setViewportSize({ width: 1000, height: 600 }); await until(`document.querySelector('canvas').width < ${wide}`); await calm()
  await click(2 * 333 + 60, 300); await fresh(); await type('small'); want('typing after another size', 'small', await all())
  await page.setViewportSize({ width: 500, height: 60 }); await calm(); await page.setViewportSize({ width: 1440, height: 900 }); await until(`document.querySelector('canvas').width === ${wide}`); await calm()
  want('a very low window, then high again', dark, await inkAt(h))
  const { line } = await place(h)
  await wait(600); await click(100, line(1), 3); want('and the mouse finds its place', 'export type Job<T> = () => Promise<T>\n', await copied())
  await click((await place(h)).left, line(0))
}

/** Only the debugging port of Chromium can change the scale of a running page and write as an input method does. */
export async function onlyChromium(h: Hands) {
  const { page, all, fresh, run, until, type, click } = h
  const { left, line } = await place(h)
  const port = await page.context().newCDPSession(page)
  await click(left, line(0)); await fresh()
  await port.send('Input.imeSetComposition', { text: 'にほ', selectionStart: 2, selectionEnd: 2 })
  await port.send('Input.imeSetComposition', { text: '日本', selectionStart: 2, selectionEnd: 2 })
  want('an input method shows its draft', '日本', await run(`document.querySelector('#draft').textContent`))
  await port.send('Input.insertText', { text: '日本' }); await wait(30)
  want('input method', '日本', await all())
  const scale = (deviceScaleFactor: number) => port.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor, mobile: false })
  await scale(2); await until(`document.querySelector('canvas').width === 2880`); await h.key('End'); await type('!')
  want('the window goes to a screen with another scale', '日本!', await all())
  await scale(1); await until(`document.querySelector('canvas').width === 1440`)
}
