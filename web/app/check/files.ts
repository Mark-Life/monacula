// Real files on the disk, in Chromium: open, save, others who change them, no rights, and a kill in the middle of a save.
// The dialogs are those of the browser, answered through its own protocol. A browser without a window asks nobody for permission, so only there a script stands in.
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { ALT, CTRL, SHIFT, wait, want } from '../../check/rig.ts'
import { browser, type App, type Of } from './page.ts'

/** Without a window Chromium lets no page write, but for this. */
const LET = { args: ['--enable-experimental-web-platform-features'] }
type Hand = App & { give: (...paths: string[]) => void, pull: (...paths: string[]) => Promise<void> }

const room = (of: Of, name: string) => { const at = `${of.profiles}/files-${name}`; mkdirSync(at, { recursive: true }); return at }

async function start(of: Of, name: string) {
  const b = await browser(of, name, LET)
  const open = async (before?: string): Promise<Hand> => {
    const h = await b.open(before), wire = await b.context.newCDPSession(h.page) as any
    let next: string[] = []
    wire.on('Page.fileChooserOpened', (e: { requestId: string }) => wire.send('Page.handleFileChooser', { requestId: e.requestId, ...next.length ? { action: 'accept', paths: next } : { action: 'cancel' } }))
    await wire.send('Page.setInterceptFileChooserDialog', { enabled: true, mode: 'handle' })
    const pull = async (...files: string[]) => {
      for (const type of ['dragEnter', 'dragOver', 'drop']) await wire.send('Input.dispatchDragEvent', { type, x: 300, y: 300, data: { items: [], files, dragOperationsMask: 1 } })
      await wait(200); await h.calm()
    }
    return { ...h, give: (...paths) => { next = paths }, pull }
  }
  return { ...b, open }
}

const save = async (h: App) => { await h.key('s', CTRL); await wait(250); await h.calm() }
const bytes = (path: string) => readFileSync(path, 'latin1')
const press = (h: App, name: string) => h.page.evaluate(name => { [...document.querySelectorAll<HTMLElement>('#words button')].find(b => b.textContent === name)!.click() }, name)
/** After a reload the tabs can stand in another order. */
const tab = async (h: App, name: string) => { for (const n of ['Digit1', 'Digit2', 'Digit3']) { await h.key(n, ALT); await h.calm(); if ((await h.title()).includes(name)) return } }
const first = async (h: App, s: string) => { await h.key('Home', CTRL); await h.type(s) }

export async function saves(of: Of) {
  const at = room(of, 'saves'), b = await start(of, 'saves'), h = await b.open()
  writeFileSync(`${at}/a.ts`, 'let a = 1\r\nlet é = 2', { mode: 0o750 })
  h.give(`${at}/a.ts`); await h.key('o', CTRL); await wait(300); await h.calm()
  want('Ctrl and O opens a file of the disk', 'a.ts | Monacula', await h.title())
  want('and the page says where the text is', true, await h.shows('In your file'))
  await first(h, 'x'); want('a letter: not in the file yet', true, await h.shows('Not in your file yet'))
  await h.shot('files')
  await save(h)
  want('Ctrl and S: the bytes on the disk', Buffer.from('xlet a = 1\r\nlet é = 2').toString('latin1'), bytes(`${at}/a.ts`))
  want('its rights stay, and nothing lies beside it', '750 a.ts', `${(statSync(`${at}/a.ts`).mode & 0o777).toString(8)} ${readdirSync(at)}`)
  want('the page says so', true, await h.shows('Saved') && await h.shows('In your file'))

  const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('one\r\nzwei ü\r\n', 'utf16le')])
  const kinds: [string, Buffer, Buffer][] = [
    ['bom.txt', Buffer.from('\ufeffone\ntwo\n'), Buffer.from('\ufeffxone\ntwo\n')],
    ['utf16.txt', utf16, Buffer.concat([utf16.subarray(0, 2), Buffer.from('x', 'utf16le'), utf16.subarray(2)])],
    ['mixed.txt', Buffer.from('a\nb\r\nc\rd'), Buffer.from('xa\nb\r\nc\rd')],
    ['old-mac.txt', Buffer.from('a\rb\r'), Buffer.from('xa\rb\r')],
    ['latin.txt', Buffer.from('caf\xe9\n', 'latin1'), Buffer.from('xcaf\xe9\n', 'latin1')],
    ['empty.txt', Buffer.from(''), Buffer.from('x')],
  ]
  for (const [name, old, now] of kinds) {
    writeFileSync(`${at}/${name}`, old); await h.pull(`${at}/${name}`); await first(h, 'x'); await save(h)
    want(`dropped, a letter, saved: ${name}`, now.toString('hex'), readFileSync(`${at}/${name}`).toString('hex'))
  }

  await h.key('t', ALT); await h.type('new\ntext')
  h.give(); await save(h); want('a dialog that is closed saves nothing', '• Untitled | Monacula', await h.title())
  h.give(`${at}/new.md`); await save(h)
  want('a new text: Save asks for a name', 'new\ntext new.md | Monacula', `${bytes(`${at}/new.md`)} ${await h.title()}`)
  h.give(`${at}/bom.txt`); await h.key('s', CTRL | SHIFT); await wait(300); await h.calm()
  want('Save As over a file that was there, and is open here', 'new\ntext bom.txt | Monacula', `${bytes(`${at}/bom.txt`)} ${await h.title()}`)
  want('the text that was in it is not lost', true, await h.shows('• bom.txt'))

  mkdirSync(`${at}/folder`, { recursive: true }); symlinkSync(`${at}/new.md`, `${at}/link.md`)
  await h.pull(`${at}/folder`); want('a folder: the page says it', true, (await h.message()).includes('This is a folder'))
  await h.pull(`${at}/link.md`); want('a link comes as a copy', true, await h.shows('your file does not change'))

  await h.key('o', ALT); await h.calm()
  const recent = (await h.words()).split('Open a recent file')[1] ?? ''; await h.shot('recent')
  want('Alt and O: the files of before, the last one first', true, recent.indexOf('bom.txt') > 0 && recent.indexOf('bom.txt') < recent.indexOf('a.ts'))
  await h.type('utf16'); await h.key('Enter'); await wait(300); await h.calm()
  want('and one of them is there', 'utf16.txt | Monacula', await h.title())
  await h.key('F1'); await h.type('clear recent'); await h.key('Enter'); await wait(200); await h.key('o', ALT)
  want('Clear Recent Files', true, await h.shows('No recent files')); await h.key('Escape')
  await h.page.reload(); await h.back(); await h.key('o', ALT)
  want('also after a reload', true, await h.shows('No recent files')); await h.key('Escape')
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}

export async function others(of: Of) {
  const at = room(of, 'others'), b = await start(of, 'others'), h = await b.open(), a = `${at}/a.txt`
  writeFileSync(a, 'one'); await h.pull(a)
  await wait(20); writeFileSync(a, 'theirs'); await wait(2500)
  want('others change the file: its text comes in', true, await h.shows('another program has changed the file') && await h.all() === 'theirs')
  await first(h, 'mine '); writeFileSync(a, 'theirs 2'); await save(h)
  want('with own text a save runs over nothing', 'theirs 2', bytes(a))
  want('and asks', true, await h.shows('Another program has changed the file, and you have unsaved text.')); await h.shot('changed')
  await press(h, 'Keep mine'); await save(h)
  want('Keep mine, and save', 'mine theirs', bytes(a))

  rmSync(a); await wait(2500)
  want('the file is gone: the page says it', true, await h.shows('The file is gone. Your text is still here.'))
  await press(h, 'Save it again'); await wait(300); want('and saves it again', 'mine theirs', bytes(a))
  renameSync(a, `${at}/b.txt`); await wait(2500)
  want('a file with a new name is gone too', true, await h.shows('The file is gone.') && !existsSync(a))
  await press(h, 'Save it again'); await wait(300)

  chmodSync(a, 0o444); await first(h, 'x'); await save(h)
  want('no right to write: told, and the file is as it was', 'true mine theirs', `${await h.shows('"a.txt" is not saved. No permission.')} ${bytes(a)}`)
  await press(h, 'Cancel'); chmodSync(a, 0o644); chmodSync(at, 0o555); await save(h)
  want('no right to write into its folder', 'true mine theirs', `${await h.shows('"a.txt" is not saved. No permission.')} ${bytes(a)}`)
  chmodSync(at, 0o755); await press(h, 'Cancel'); await save(h); want('and with the rights back', 'xmine theirs', bytes(a))

  const two = await b.open(); await two.pull(a); await first(two, 'two '); await first(h, 'one '); await save(two); await save(h)
  want('the same file in two tabs: the second save asks', 'two xmine theirs true', `${bytes(a)} ${await h.shows('Another program has changed the file')}`)
  await press(h, 'Load theirs'); await h.calm(); want('and takes the text of the first', 'two xmine theirs', await h.all())
  await two.page.close()

  await first(h, 'draft '); await wait(2500); await h.page.reload(); await h.back()
  want('a reload: the text that was not saved is there, and the file is not touched', 'draft two xmine theirs|two xmine theirs', `${await h.all()}|${bytes(a)}`)
  await save(h); want('and it goes into its file', 'draft two xmine theirs', bytes(a))
  await wait(2500); await h.page.reload(); await h.back(); await wait(300)
  want('a saved text comes back with its file too', true, await h.shows('In your file') && await h.title() === 'a.txt | Monacula')
  await wait(2500); await h.page.reload(); writeFileSync(a, 'later'); await h.back(); await wait(2500)
  want('and with what others wrote meanwhile', 'later', await h.all())
  want('errors in the page', '', [...h.errors, ...two.errors].join('\n'))
  await b.close()
}

/** A save as that cannot work: the browser empties the file when it is picked, so what can be known before is told before. */
export async function failed(of: Of) {
  const at = room(of, 'failed'), b = await start(of, 'failed'), a = `${at}/a.txt`, c = `${at}/c.txt`
  const h = await b.open(`(() => { const real = FileSystemFileHandle.prototype.createWritable; FileSystemFileHandle.prototype.createWritable = function (...x) { if (globalThis.noRoom) throw new DOMException('no room', 'QuotaExceededError'); return real.apply(this, x) } })()`)
  const saveAs = async (path: string) => { h.give(path); await h.key('s', CTRL | SHIFT); await wait(300); await h.calm() }
  writeFileSync(a, 'caf\xe9\n', 'latin1'); writeFileSync(c, 'precious'); await h.pull(a)
  await h.key('F1'); await h.type('encoding'); await h.key('Enter'); await h.calm(); await h.key('Enter'); await wait(300); await h.calm()
  await first(h, '日'); await saveAs(c)
  want('Save As with a letter that the encoding cannot hold: told before a file is picked', 'true precious', `${await h.shows('The encoding of the file cannot hold 日.')} ${bytes(c)}`); await h.shot('letter')
  await press(h, 'Save as UTF-8'); await wait(300); await h.calm()
  want('as UTF-8 it goes into the picked file, and the first one keeps its bytes', 'true caf\xe9\n c.txt | Monacula', `${readFileSync(c, 'utf8') === '日café\n'} ${bytes(a)} ${await h.title()}`)

  await h.run('globalThis.noRoom = true'); writeFileSync(a, 'old'); await saveAs(a)
  want('no room for Save As: the page says that the file was emptied', 'true false', `${await h.shows('"a.txt" is not saved. The disk is full. The browser has emptied the file that you picked.')} ${await h.shows('as it was')}`)
  await press(h, 'Cancel'); await saveAs(c)
  want('also for the file of this text', 'true ', `${await h.shows('"c.txt" is not saved. The disk is full. The browser has emptied the file that you picked.')} ${bytes(c)}`)
  await press(h, 'Cancel'); await wait(2500); want('and it does not blame others', false, await h.shows('The file is empty now'))
  await h.run('globalThis.noRoom = false'); await save(h); want('with room again it is saved', '日café\n', readFileSync(c, 'utf8'))
  await h.key('Home', CTRL); await h.type('x'); await wait(2500); await h.key('z', CTRL); await h.calm()
  const gone = h.page.waitForEvent('close'); await h.page.close({ runBeforeUnload: true }); await gone
  const g = await b.open(); await g.back(); await wait(300)
  want('undo, and the tab closed at once: the letter does not come back', '日café\n c.txt | Monacula', `${await g.all()} ${await g.title()}`)
  want('errors in the page', '', [...h.errors, ...g.errors].join('\n'))
  await b.close()
}

/** What Chromium does with a window after a reload, as its source has it: it asks, but only behind a click. */
const ASKS = `(() => { globalThis.rights = { now: sessionStorage.rights ?? 'granted', answer: 'denied', asked: 0 }
  FileSystemHandle.prototype.queryPermission = async () => rights.now
  FileSystemHandle.prototype.requestPermission = async () => { if (rights.now === 'prompt') { if (!navigator.userActivation.isActive) throw new DOMException('no click', 'SecurityError'); rights.asked++; if (rights.answer === 'granted') rights.now = 'granted' } return rights.now } })()`

export async function asked(of: Of) {
  const at = room(of, 'asked'), b = await start(of, 'asked'), h = await b.open(ASKS), a = `${at}/a.txt`
  writeFileSync(a, 'one'); writeFileSync(`${at}/b.txt`, 'two'); await h.pull(a, `${at}/b.txt`); await wait(300); await first(h, 'x'); await wait(2500)
  await h.run(`sessionStorage.rights = 'prompt'`); await h.page.reload(); await h.back(); await wait(300)
  want('after a reload the browser wants to ask: the page says that the file is not reached', true, await h.shows('Until you allow it again, this file is not read and not saved.') && await h.shows('File not reached')); await h.shot('allow')
  want('it has asked nobody by itself', 0, await h.run('rights.asked'))
  await tab(h, 'b.txt'); await h.key('s', CTRL); await wait(300)
  want('the user says no: nothing is saved, the text stays', 'true two xtwo', `${await h.shows('is not saved. The browser has not let this page at the file.')} ${bytes(`${at}/b.txt`)} ${await h.all()}`)
  await h.run(`rights.answer = 'granted'`); await h.key('s', CTRL); await wait(300)
  want('the user says yes: one key, and it is saved', 'xtwo', bytes(`${at}/b.txt`))
  await wait(300); await tab(h, 'a.txt'); await wait(300)
  want('one answer is enough for the other file', true, await h.shows('In your file') && await h.run('rights.asked') === 2)
  await h.run(`sessionStorage.rights = 'prompt'`); await h.page.reload(); await h.back(); await wait(300)
  await h.key('t', ALT); await h.type('new'); await h.run(`rights.now = 'granted'`); h.give(a); await save(h); await tab(h, '• a.txt'); await wait(2500)
  want('a text that lost its file to another one is not told to allow it', 'new true false', `${bytes(a)} ${await h.shows('In no file')} ${await h.shows('Until you allow it again')}`)
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}

/** A disk with little room: `SMALL` is a folder on it. */
export async function full(of: Of) {
  const at = process.env.SMALL
  if (!at) return
  const b = await start(of, 'full'), h = await b.open(), a = `${at}/a.txt`
  writeFileSync(a, 'x'.repeat(600_000)); await h.pull(a); await first(h, 'more'); await save(h); await wait(500)
  want('no room for a second file: the page says it, and the old file is whole', 'true 600000', `${await h.shows('"a.txt" is not saved.')} ${bytes(a).length}`)
  console.log(`note  full disk: ${(await h.words()).split('\n').find(x => x.includes('not saved'))}`)
  rmSync(`${at}/rest`, { force: true }); await press(h, 'Cancel'); await save(h); await wait(500)
  want('with room again it is saved', 600_004, bytes(a).length)
  await b.close()
}

/** The browser dies at any moment of a save: the file is the old one or the new one. */
export async function cuts(of: Of, times: number) {
  const size = 20_000_000, at = room(of, 'cuts'), a = `${at}/a.txt`
  let old = 0, now = 0, bad = '', left = 0
  for (let i = 0; i < times; i++) {
    writeFileSync(a, 'a'.repeat(99).concat('\n').repeat(size / 100))
    const b = await start(of, `cut-${i}`), h = await b.open()
    await h.pull(a); await wait(2000); await first(h, 'NEW'); await wait(1500)
    await h.key('s', CTRL); await wait(Math.random() * 250)
    await b.kill()
    const found = readFileSync(a), is = found.length === size && found[0] === 97 ? 'old' : found.length === size + 3 && found.subarray(0, 3).toString() === 'NEW' ? 'new' : `${found.length} bytes`
    if (is === 'old') old++; else if (is === 'new') now++; else bad ||= is
    left += readdirSync(at).length - 1
    const c = await start(of, `cut-${i}`), g = await c.open(); await g.back(); await wait(500)
    if (!await g.run<boolean>(`document.querySelector('main textarea').value.startsWith('NEW')`)) bad ||= 'the text did not come back'
    if (await g.shows('Another program')) bad ||= 'it blames others'
    await g.key('s', CTRL); await wait(800); if (!readFileSync(a).subarray(0, 3).equals(Buffer.from('NEW'))) bad ||= 'the next save did not work'
    await c.close()
    for (const f of readdirSync(at)) rmSync(`${at}/${f}`)
  }
  if (!times) return
  want(`kill -9 while 20 MB are saved, ${times} times: the file is whole, and the text comes back with it`, '', bad)
  console.log(`note  after the kill the file was the old one ${old} times and the new one ${now} times; files left beside it: ${left}`)
}

/** Firefox and Safari: a text leaves the page as a download. */
export async function downloads(of: Of) {
  const b = await browser(of, 'downloads'), h = await b.open()
  const got = async (act: () => Promise<unknown>) => { const d = h.page.waitForEvent('download'); await act(); const x = await d; return `${x.suggestedFilename()} ${JSON.stringify(readFileSync(await x.path(), 'latin1'))}` }
  await h.drop('a.ts', 'let a = 1\r\nlet b'); await h.calm(); await first(h, 'x')
  want('Save hands out the bytes as a download', 'a.ts "xlet a = 1\\r\\nlet b"', await got(() => h.key('s', CTRL)))
  await h.calm(); await h.shot('download')
  want('and says so', true, await h.shows('Downloaded as a new file'))
  want('no word calls it saved', false, /\bsaved\b/i.test(await h.words()))
  await h.key('w', ALT); want('closing asks if it is there', true, await h.shows('was downloaded as a new file. Is it there, and can this text go?')); await h.key('Escape')
  await wait(2500); await h.page.reload(); await h.back()
  want('after a reload the text is there, and counts as unsaved', '• a.ts | Monacula', await h.title())
  await h.key('t', ALT); await h.type('new'); await h.key('s', CTRL); await h.calm()
  want('a new text asks for its name', true, await h.shows('Download as a new file'))
  await h.key('a', CTRL); await h.type('my notes.txt')
  want('and comes as a download', 'my notes.txt "new"', await got(() => h.key('Enter')))
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}

/** From the key to the mark that goes: the file has the text then. */
export async function speed(of: Of) {
  const at = room(of, 'speed'), b = await start(of, 'speed'), h = await b.open(), middle = (x: number[]) => x.sort((a, b) => a - b)[x.length >> 1]!
  await h.run(`void (() => { globalThis.saves = []; globalThis.gaps = []; let from = 0
    addEventListener('keydown', e => { if (e.ctrlKey && e.key === 's') from = performance.now() }, true)
    new MutationObserver(() => { if (from && !document.title.startsWith('•')) { saves.push(performance.now() - from); from = 0 } }).observe(document.querySelector('title'), { childList: true })
    globalThis.watch = () => { const c = new MessageChannel(); let last = performance.now(); c.port1.onmessage = () => { const now = performance.now(); gaps.push(now - last); last = now; c.port2.postMessage(0) }; c.port2.postMessage(0) } })()`)
  for (const [name, size, times] of [['small.txt', 1_000, 20], ['middle.txt', 1_000_000, 10], ['large.txt', 50_000_000, 5]] as const) {
    writeFileSync(`${at}/${name}`, 'a line of some text, and its end\n'.repeat(Math.ceil(size / 33)))
    const from = Date.now(); await h.pull(`${at}/${name}`)
    for (let i = 0; i < 400 && !(await h.title()).includes(name); i++) await wait(10)
    const there = Date.now() - from
    await wait(size > 1e7 ? 6000 : 500); await h.run(`void (saves = [], gaps = [], ${size > 1e7} && watch())`)
    for (let i = 0; i < times; i++) { await first(h, 'x'); await h.key('s', CTRL); await h.until(`saves.length > ${i}`); await wait(size > 1e7 ? 2000 : 50) }
    const all = await h.run<number[]>('saves'), gap = await h.run<number>('gaps.reduce((a, b) => Math.max(a, b), 0)')
    want(`${name}: all saves are in the file`, `${times} true`, `${all.length} ${bytes(`${at}/${name}`).startsWith('x'.repeat(times))}`)
    console.log(`time  ${name}: dropped and there after ${there} ms at most, saved ${middle(all).toFixed(1)} ms after the key (median of ${times}, longest ${Math.max(...all).toFixed(0)})${gap ? `, longest time without an answer ${gap.toFixed(0)} ms` : ''}`)
  }
  await b.close()
}
