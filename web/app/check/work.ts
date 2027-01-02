// What a person does in the app: write, find, themes, files as copies, then other keys, a finger, and the wishes of the system.
import { fingerOf } from '../../check/finger.ts'
import { ALT, CTRL, META, SHIFT, wait, want } from '../../check/rig.ts'
import { browser, type App, type Of } from './page.ts'

/** Buttons are words for a screen reader too. */
const press = (h: App, name: string) => h.page.evaluate(name => { [...document.querySelectorAll<HTMLElement>('#words button')].find(b => b.textContent === name)!.click() }, name)

export async function writes(of: Of) {
  const b = await browser(of, 'writes'), h = await b.open()
  const { type, key, all, copied, put, calm } = h
  want('an empty page says what to do', true, await h.shows('Type, paste, or drop a file here'))
  await type('let one = 1'); await key('Enter'); await type('let two = 2')
  want('typed', 'let one = 1\nlet two = 2', await all())
  want('the page says that there is no file', true, await h.shows('In no file.'))
  await key('Home', CTRL); await key('ArrowDown', ALT | SHIFT); await h.fresh()
  await type('a b\na b'); await key('Home', CTRL); await key('ArrowDown', CTRL | ALT); await type('x')
  want('two carets type', 'xa b\nxa b', await all())
  await key('Home', CTRL); await key('ArrowDown', CTRL | ALT); await key('End', SHIFT)
  await key('x', CTRL); want('two carets cut', '\n', await all())
  await key('Home', CTRL); await key('ArrowDown', CTRL | ALT); await put('1\n2'); await key('v', CTRL)
  want('two carets paste a line each', '1\n2', await all())
  await key('z', CTRL); want('undo', '\n', await all()); await key('y', CTRL); want('redo', '1\n2', await all())

  await h.fresh(); await type('red blue red'); await key('f', CTRL); await put('red'); await key('v', CTRL)
  want('find: paste into its field', true, await h.shows('of 2'))
  await key('a', CTRL); want('find: copy from its field', 'red', await copied())
  await key('h', CTRL); await type('pink'); await h.shot('find')
  await wait(400); await press(h, 'Replace all'); await key('Escape')
  want('replace all, by a button that a screen reader finds', 'pink blue pink', await all())
  await h.fresh(); await type('1\n2\n3\n4'); await key('l', ALT); await type('3'); await key('Enter'); await type('x')
  want('go to line 3', '1\n2\nx3\n4', await all())

  // An input method: the browser writes into the field while it goes on.
  await h.fresh(); await type('a')
  await h.run(`(() => { const t = document.querySelector('main textarea'); t.dispatchEvent(new CompositionEvent('compositionstart')); t.setRangeText('に', t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new CompositionEvent('compositionupdate', { data: 'に' })); t.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', isComposing: true, data: 'に' })); t.dispatchEvent(new CompositionEvent('compositionend', { data: 'に' })); t.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', data: 'に' })) })()`)
  await calm(); await wait(50)
  want('an input method', 'aに', await all())
  await wait(1500)
  const rest = await h.run<number>(`new Promise(done => { const from = monacula.frames.length; setTimeout(() => done(monacula.frames.length - from), 3000) })`)
  want('at rest only the caret blinks', true, rest <= 8)
  want('all kinds of drawing are known', 0, await h.run('monacula.undrawn'))
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}

export async function commands(of: Of) {
  const b = await browser(of, 'commands'), h = await b.open()
  const { type, key, all, board, calm, page } = h
  await h.put('precious'); await key('c', ALT); await key('s', CTRL); await key('Enter'); await key('c', CTRL); await key('x', CTRL); await calm()
  want('an empty text does not take the place of what was copied', 'precious', await board())
  want('and the page goes on', '', await h.message())
  await type('# Title')
  await key('F1'); await h.shot('commands')
  const list = await h.words()
  want('F1: the list of commands, with the keys of a page', true, list.includes('New Tab Alt+T') && list.includes('Close Alt+W'))
  want('and none that a page cannot do', false, /Quit|New Window|Terminal|Open With|Updates|Settings/.test(list))
  await type('copy the whole'); await key('Enter'); await calm()
  want('Copy the whole text', '# Title', await board())
  await key('s', CTRL); await calm(); await h.shot('save')
  want('Save says that there is no file, and how to get the text out', true, await h.shows('cannot save into a file here yet') && await h.shows('Copy the whole text'))
  await h.put(''); await key('Enter'); await calm(); want('and its first answer copies', '# Title', await board())
  await key('t', ALT); await type('second')
  want('Alt and T: a new tab', 'second', await all())
  await key('Digit1', ALT); want('Alt and 1: the first tab', '# Title', await all())
  await key('w', ALT); await calm()
  want('Alt and W asks before a text is lost', true, await h.shows('Close it and lose it?'))
  await key('ArrowDown'); await key('Enter'); await calm()
  want('and closes', 'second', await all())
  await h.fresh(); await key('w', ALT); await calm(); await type('new')
  want('behind the last tab comes a new one', 'new', await all())
  const ground = () => h.run<string>(`[...document.querySelector('canvas').getContext('2d').getImageData(600, 500, 1, 1).data].join()`)
  const dark = await ground()
  await key('F1'); await type('choose a theme'); await key('Enter'); await type('github-light'); await wait(50); await key('Enter'); await calm()
  want('another theme', true, await ground() !== dark)
  want('the page around it has its color', true, await h.run(`getComputedStyle(document.body).backgroundColor !== 'rgba(0, 0, 0, 0)'`))
  await page.evaluate(`void (window.open = (...x) => { globalThis.opened = x })`)
  await key('F1'); await type('on github'); await key('Enter'); await calm()
  want('a link of the app opens beside it', 'https://github.com/Mark-Life/monacula', await h.run('globalThis.opened?.[0]'))
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}

export async function files(of: Of) {
  const b = await browser(of, 'files'), h = await b.open()
  const { type, key, all, board, calm, page } = h
  await h.drop('notes.md', '# One\r\n\r\n- [ ] do it\r\n'); await calm()
  want('a dropped file is a tab', 'notes.md | Monacula', (await h.title()).replace(/^• /, ''))
  want('and the page says that it is a copy', true, await h.shows('your file does not change'))
  await key('e', CTRL); await calm(); await h.shot('markdown')
  await key('c', ALT); want('its text comes out whole', '# One\r\n\r\n- [ ] do it\r\n'.replaceAll('\r', ''), (await board()).replaceAll('\r', ''))
  await key('Home', CTRL); await key('End'); await type('!'); await key('c', ALT)
  want('the page of Markdown takes letters', true, (await board()).startsWith('# One!'))
  const chosen = page.waitForEvent('filechooser')
  await key('o', CTRL)
  await (await chosen).setFiles([{ name: 'a.ts', mimeType: 'text/plain', buffer: Buffer.from('let a = 1\n') }, { name: 'b.ts', mimeType: 'text/plain', buffer: Buffer.from('let b = 2\n') }])
  await wait(200); await calm()
  want('Ctrl and O: files that are picked', 'let b = 2\n', await all())
  await key('BracketLeft', ALT); want('Alt and [: the tab before', 'let a = 1\n', await all())
  await wait(2500); await page.reload(); await h.ready()
  want('after a reload the copies are there, unchanged ones too', true, await h.shows('notes.md') && await h.shows('a.ts') && await h.shows('b.ts'))
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}

/** Letters on other keyboards: what stands on the key counts, as the list of commands shows it. By script: a browser without a window has only one keyboard. */
export async function keyboards(of: Of) {
  const b = await browser(of, 'keyboards'), h = await b.open()
  const alt = async (key: string, code: string) => { await h.run(`void document.querySelector('main textarea').dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', code: '${code}', altKey: true, bubbles: true, cancelable: true }))`); await h.calm() }
  const asks = async () => { const all = await h.words(), yes = all.includes('Close it and lose it?'); if (yes) await h.key('Escape'); return yes }
  await h.type('text')
  await alt('w', 'KeyZ'); want('French: Alt and W closes', true, await asks())
  await alt('z', 'KeyW'); want('French: Alt and Z does not', false, await asks())
  await alt('ц', 'KeyW'); want('Russian: the place of W closes', true, await asks())
  await alt('t', 'KeyT'); await h.type('second'); await alt('&', 'Digit1')
  want('French: Alt and the key of 1', 'text', await h.all())
  await alt('1', 'Numpad2'); want('Alt and the block of digits is left to Windows', 'text', await h.all())
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}

/** Escape, then Tab: out of the page, but only when there was nothing to close. */
export async function leaves(of: Of) {
  const b = await browser(of, 'leaves'), h = await b.open()
  const { type, key } = h, here = () => h.run<boolean>(`document.activeElement === document.querySelector('main textarea')`)
  await type('foo'); await key('f', CTRL); await type('foo'); await key('Escape'); await key('Tab'); await type('bar')
  want('Escape closes find, and Tab stays in the text', true, await here() && (await h.all()).includes('bar'))
  await h.fresh(); await key('F1'); await key('Escape'); await key('Tab'); await type('x')
  want('the same behind the list of commands', true, await here() && /^\s+x$/.test(await h.all()))
  const frames = () => h.run<number>(`new Promise(done => { const from = monacula.frames.length; setTimeout(() => done(monacula.frames.length - from), 2000) })`)
  await key('End', CTRL); await key('Escape'); await key('Tab'); await wait(1500)
  want('with nothing to close Tab leaves, and no caret blinks', 'false 0', `${await here()} ${await frames()}`)
  await h.run(`void document.querySelector('main textarea').focus()`); await wait(100)
  want('back again it blinks', true, await frames() > 0)
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}

/** The keys of a Mac, in a browser that says that it is on one. */
export async function macKeys(of: Of) {
  if (process.platform === 'darwin') return
  const b = await browser(of, 'mac'), h = await b.open(`Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' })`)
  const { type, key, calm } = h, press = (keys: string) => h.page.keyboard.press(keys)
  const text = async () => { await wait(50); return h.run<string>(`document.querySelector('main textarea').value`) }
  await type('one'); await key('F1')
  const list = await h.words()
  want('Mac: the list shows its keys', true, list.includes('New Tab ⌃T') && list.includes('Comment Lines ⌘/'))
  await key('Escape'); await press('Control+KeyT'); await type('two'); want('Mac: Control and T', 'two', await text())
  await press('Control+Digit1'); want('Mac: Control and 1', 'one', await text())
  await h.page.keyboard.down('Meta'); await h.page.keyboard.press('KeyA'); await h.page.keyboard.up('Meta'); await type('x'); want('Mac: Command and A', 'x', await text())
  await press('Meta+KeyS'); await calm(); want('Mac: Command and S', true, await h.shows('cannot save into a file here yet'))
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}

export async function phones(of: Of) {
  const b = await browser(of, 'phone', { hasTouch: true, deviceScaleFactor: 2, viewport: { width: 390, height: 780 } }), h = await b.open()
  if (of.kind !== 'chromium') await h.run(`void (Element.prototype.setPointerCapture = () => {})`)
  const finger = await fingerOf(h, of.kind)
  await finger([[150, 300]]); await h.type('alpha beta'); await wait(600)
  const caret = await h.run<{ x: number, y: number }>(`document.querySelector('main textarea').getBoundingClientRect().toJSON()`)
  await finger([[caret.x - 12, caret.y + 9]], 600)
  want('a long press selects a word', false, await h.run(`document.querySelector('#picked').hidden`))
  await h.page.locator('#picked [name=copy]').click(); want('and its button copies', 'beta', await h.board())
  await h.drop('a.ts', 'let a = 1'); await h.calm(); await h.shot('phone')
  want('a narrow page has room for the words that count', true, await h.shows('your file does not change') && !(await h.words()).includes('Line 1'))
  const long = 'my-notes-of-the-week-before-the-last-one.md'
  for (const width of [390, 320]) {
    await h.page.setViewportSize({ width, height: 780 }); await wait(200)
    await h.drop(long, '# Notes'); await h.calm()
    want(`${width} wide: a long name has dots, and its end`, true, (await h.words()).includes('….md') || /my-\S*….*md/.test(await h.words()))
    await h.shot(`phone-${width}`); await h.key('s', CTRL); await h.shot(`phone-${width}-save`); await h.key('Escape')
  }
  await h.key('Digit1', ALT); await h.key('End')
  await h.page.setViewportSize({ width: 390, height: 430 }); await wait(300); await h.calm(); await h.type('!')
  want('the keyboard of a phone takes half of it: it goes on', 'alpha beta!', await h.all())
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}

export async function systems(of: Of) {
  const b = await browser(of, 'systems'), h = await b.open()
  const ground = () => h.run<number>(`document.querySelector('canvas').getContext('2d').getImageData(600, 400, 1, 1).data[0]`)
  const dark = await ground()
  await h.page.emulateMedia({ colorScheme: 'light' }); await wait(100); await h.calm()
  want('the system goes from dark to light, and the app with it', true, dark < 80 && await ground() > 200)
  await h.type('text'); await h.shot('light')
  const at = () => h.run<number>(`document.querySelector('main textarea').getBoundingClientRect().x`)
  const small = await at(); await h.key('Equal', ALT); await h.key('Equal', ALT); await h.calm()
  want('Alt and =: larger letters', true, await at() > small + 2)
  await wait(400); await press(h, 'New'); await h.type('beside')
  want('a button of the title, as a screen reader presses it', 'beside', await h.all())
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}
