// bun web/check.ts FOLDER [PNG]: do keys, mouse, wheel and clipboard do the right thing in Chrome? Then times.
import { resolve } from 'node:path'
import { chrome } from './chrome.ts'

const [folder, png] = process.argv.slice(2)
const server = Bun.spawn(['bun', `${import.meta.dir}/serve.ts`, resolve(folder), '0'], { stdout: 'pipe' })
const url = new TextDecoder().decode((await server.stdout.getReader().read()).value).trim()
const c = await chrome(process.env.CHROME ?? 'google-chrome', resolve('.deps/chrome'), 1440, 900).catch(e => { server.kill(); throw e })
const wait = (ms: number) => Bun.sleep(ms)
const until = async (test: string) => { for (let i = 0; i < 400; i++) { if (await c.run(test)) return; await wait(100) } throw new Error(`never: ${test}`) }
const CTRL = 2, SHIFT = 8, ALT = 1, META = 4
const mac = process.platform === 'darwin'

// The keys below are those of Linux and Windows. A Mac has others for the same: web/keys.ts.
const local = (name: string, modifiers: number): [string, number] => {
  if (!mac) return [name, modifiers]
  const shift = modifiers & SHIFT
  const letter = name.length === 1
  if (modifiers & CTRL && modifiers & ALT) return [name, META | ALT | shift]
  if (modifiers & CTRL) return name === 'y' ? ['z', META | SHIFT] : name === 'Home' ? ['ArrowUp', META | shift] : [name, (letter ? META : ALT) | shift]
  if (modifiers & ALT && letter) return [name, CTRL | shift]
  if (name === 'Home' || name === 'End') return [name === 'Home' ? 'ArrowLeft' : 'ArrowRight', META | shift]
  return [name, modifiers]
}

const key = async (usual: string, held = 0) => {
  const [name, modifiers] = local(usual, held)
  const letter = name.length === 1
  const code = letter ? `Key${name.toUpperCase()}` : name
  const vk = ({ Enter: 13, Escape: 27, Tab: 9, Backspace: 8, Delete: 46, Insert: 45, Home: 36, End: 35, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Equal: 187, Minus: 189 } as Record<string, number>)[name] ?? name.toUpperCase().charCodeAt(0)
  const commands = modifiers === (mac ? META : CTRL) ? { c: ['copy'], x: ['cut'], v: ['paste'] }[name] : undefined
  const event = { key: ({ Equal: '=', Minus: '-' } as Record<string, string>)[name] ?? name, code, modifiers, windowsVirtualKeyCode: vk }
  await c.send('Input.dispatchKeyEvent', { ...event, type: 'rawKeyDown', commands })
  await c.send('Input.dispatchKeyEvent', { ...event, type: 'keyUp' })
}
const type = async (s: string) => { for (const ch of s) await c.send('Input.dispatchKeyEvent', { type: 'char', text: ch }) }
const mouse = (kind: string, x: number, y: number, clickCount = 0, modifiers = 0) =>
  c.send('Input.dispatchMouseEvent', { type: kind, x, y, button: kind === 'mouseWheel' ? 'none' : 'left', buttons: 1, clickCount, modifiers })
const click = async (x: number, y: number, times = 1, modifiers = 0) => {
  for (let i = 1; i <= times; i++) { await mouse('mousePressed', x, y, i, modifiers); await mouse('mouseReleased', x, y, i, modifiers) }
}
const wheel = (x: number, y: number, deltaY: number) => c.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY })
const put = (s: string) => c.run(`navigator.clipboard.writeText(${JSON.stringify(s)})`)
const copied = async () => { await put('nothing was copied'); await key('c', CTRL); await wait(30); return await c.run('navigator.clipboard.readText()') as string }
const all = async () => { await key('a', CTRL); return await copied() }
const fresh = async () => { await key('a', CTRL); await key('Backspace') }
let steps = 0, bad = 0, turn = 0
const want = (name: string, expected: unknown, found: unknown) => {
  steps++
  if (expected === found) console.log(`ok    ${name}`)
  else { bad++; console.log(`WRONG ${name}: wanted ${JSON.stringify(expected)}, found ${JSON.stringify(found)}`) }
}
const median = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)] ?? NaN
const high = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length * 0.99)] ?? NaN

try {
  await c.send('Browser.grantPermissions', { origin: url, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] })
  await c.send('Page.navigate', { url })
  await until('!!globalThis.monacula?.first')
  const start = await c.run(`(() => { const from = performance.getEntriesByType('navigation')[0].responseStart; return { ready: monacula.ready - from, first: monacula.first - from } })()`)
  await wait(1500)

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
  await fresh(); await put('日本 한국 👩‍💻\r\nnext'); await key('v', CTRL); await wait(50)
  want('paste', '日本 한국 👩‍💻\nnext', await all())
  await put('nothing was cut'); await key('x', CTRL); await wait(30)
  want('Ctrl and X copies', '日本 한국 👩‍💻\nnext', await c.run('navigator.clipboard.readText()'))
  await type('z'); want('Ctrl and X deletes', 'z', await all())
  if (!mac) {
    await key('a', CTRL); await put('old'); await key('Insert', CTRL); await wait(30)
    want('Ctrl and Insert copies', 'z', await c.run('navigator.clipboard.readText()'))
    await put('pasted'); await key('Insert', SHIFT); await wait(50); want('Shift and Insert pastes', 'pasted', await all())
    await put('old'); await key('Delete', SHIFT); await wait(30)
    want('Shift and Delete copies', 'pasted', await c.run('navigator.clipboard.readText()'))
    await type('y'); want('Shift and Delete deletes', 'y', await all())
  }
  await fresh(); await put('const a = "<b>&amp;" // 日本\n\tb'); await key('v', CTRL); await wait(50)
  await key('a', CTRL); await put('old'); await key('c', CTRL | ALT | SHIFT); await wait(50)
  want('Ctrl, Alt, Shift and C is a letter on some keyboards: no copy', 'old', await c.run('navigator.clipboard.readText()'))
  await key('c', ALT | SHIFT); await wait(50)
  want('Alt, Shift and C copies the text', 'const a = "<b>&amp;" // 日本\n\tb', await c.run('navigator.clipboard.readText()'))
  want('and its colors', 'const a = "<b>&amp;" // 日本\n\tb|const ', await c.run(`navigator.clipboard.read().then(x => x[0].getType('text/html')).then(x => x.text()).then(x => { const d = new DOMParser().parseFromString(x, 'text/html'); return d.querySelector('pre').textContent + '|' + d.querySelector('pre span[style*=color]').textContent })`))
  await fresh(); await c.run(`navigator.clipboard.writeText('const wide = 1\\n'.repeat(140000))`); await key('v', CTRL); await wait(300)
  await key('a', CTRL); await key('c', CTRL); await wait(300)
  want('paste 2 MB', 2100000, await c.run('navigator.clipboard.readText().then(s => s.length)'))
  await fresh()
  await c.send('Input.imeSetComposition', { text: 'にほ', selectionStart: 2, selectionEnd: 2 })
  await c.send('Input.imeSetComposition', { text: '日本', selectionStart: 2, selectionEnd: 2 })
  await c.send('Input.insertText', { text: '日本' }); await wait(30)
  want('input method', '日本', await all())

  const cell = 7.2246, left = 2 * 480 + 47, line = (n: number) => 34 + 8 + 9 + 18 * n
  await fresh(); await type('one two one'); await key('f', ALT); await type('two'); await wait(50); await key('Escape')
  want('Alt and F finds a word, Escape ends it', 'two', await copied())
  await fresh(); await type('one two'); await put('two'); await key('f', ALT); await key('v', CTRL); await wait(50); await key('Escape'); await type('x')
  want('paste into the words of find', 'one x', await all())
  await fresh(); await type('ab ab'); await key('Enter'); await type('ab ab')
  await click(left, line(0)); await click(left, line(1), 1, ALT); await type('x'); want('Alt and a click: one more cursor', 'xab ab\nxab ab', await all())
  await key('z', CTRL); await click(left + cell, line(0)); for (let i = 0; i < 3; i++) await key('d', ALT)
  await type('cd'); want('Alt and D: the next same word', 'cd cd\ncd ab', await all())
  await click(left, line(0)); await key('ArrowDown', CTRL | ALT); await type('y'); want('Ctrl, Alt and Down: a cursor below', 'ycd cd\nycd ab', await all())
  await wait(600); await fresh(); await type('alpha beta'); await key('Enter'); await type('gamma delta')
  await click(left + 2 * cell, line(0), 2); want('double click', 'alpha', await copied())
  await wait(600)
  await click(left + 2 * cell, line(1), 3); want('triple click', 'gamma delta', await copied())
  await wait(600)
  await click(left, line(0)); await click(left + 5 * cell, line(1), 1, SHIFT); want('Shift and click', 'alpha beta\ngamma', await copied())
  await mouse('mousePressed', left + 6 * cell, line(0), 1)
  for (const n of [7, 8, 10]) await mouse('mouseMoved', left + n * cell, line(0))
  await mouse('mouseReleased', left + 10 * cell, line(0), 1); await wait(50)
  want('drag', 'beta', await copied())
  await wait(600); await mouse('mousePressed', left, line(0), 1); await mouse('mouseMoved', left + 3 * cell, line(0)); await wait(100)
  await Promise.all([mouse('mouseMoved', left + 10 * cell, line(0)), mouse('mouseReleased', left + 10 * cell, line(0), 1)]); await wait(50)
  want('drag, let go before the next picture', 'alpha beta', await copied())
  await wait(600)
  await click(100, line(1), 3); const second = await copied()
  want('second line of the file', 'export type Job<T> = () => Promise<T>\n', second)
  await wheel(100, 300, 90); await wait(100); await click(100, line(1), 3); want('wheel, 5 lines', '}\n', await copied())
  await wheel(100, 300, -500); await wait(100); await wait(500); await click(100, line(1), 3); want('wheel back', second, await copied())

  const colour = () => c.run(`(() => { const p = document.querySelector('canvas').getContext('2d').getImageData(300, 870, 1, 1).data; return [...p].join() })()`)
  await click(left, line(0))
  const dark = await colour()
  await key('t', ALT); await wait(50); want('Alt and T: another theme', true, dark !== await colour())
  await key('t', ALT | SHIFT); await wait(50); want('and back', dark, await colour())
  if (png) await Bun.write(png, Buffer.from((await c.send('Page.captureScreenshot')).data, 'base64'))
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 600, deviceScaleFactor: 2, mobile: false }); await until('document.querySelector("canvas").width === 2000')
  await click(2 * 333 + 60, 300); await fresh(); await type('small'); want('typing after another size and scale', 'small', await all())
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }); await until('document.querySelector("canvas").width === 1440')

  const size = async (width: number, height: number, deviceScaleFactor: number) => { await c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false }); await wait(200) }
  await size(1440, 900, 2); await mouse('mouseMoved', 100, 300); await wait(100); want('another scale alone', 2880, await c.run('document.querySelector("canvas").width'))
  await size(1440, 900, 1)
  await mouse('mouseMoved', 1007, 300); await size(500, 20, 1); await size(1440, 900, 1)
  want('a very low window, then high again', dark, await colour())
  await click(left, line(0)); await wait(600); await click(100, line(1), 3); want('and the mouse finds its place', second, await copied()); await click(left, line(0))

  const times = async (name: string, act: () => Promise<unknown>, n: number) => {
    await c.run('monacula.frames.length = 0')
    for (let i = 0; i < n; i++) { await act(); await wait(20) }
    const f = await c.run('monacula.frames') as { step: number, paint: number }[]
    const sum = f.map(x => x.step + x.paint)
    console.log(`time  ${name}: ${f.length} frames, program ${median(f.map(x => x.step)).toFixed(2)} ms, drawing ${median(f.map(x => x.paint)).toFixed(2)} ms, together ${median(sum).toFixed(2)}, 99% ${high(sum).toFixed(2)}`)
  }
  console.log(`time  from the first byte of the page: program loaded ${start.ready.toFixed(0)} ms, first picture ${start.first.toFixed(0)} ms`)
  await times('a typed letter', () => type('x'), 200)
  await times('wheel, 3 lines', () => wheel(100, 300, turn++ % 20 < 10 ? 54 : -54), 200)
  want('errors in the page', '', c.errors.join('\n'))
} finally {
  await c.close()
  server.kill()
}
console.log(`${steps - bad} of ${steps} right`)
process.exit(bad ? 1 : 0)
