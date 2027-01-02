// Is typed text there again: after a reload, in two tabs, after a kill of the browser?
import type { Dialog } from 'playwright'
import { ALT, CTRL, wait, want } from '../../check/rig.ts'
import { browser, type Of } from './page.ts'

const SEEN = `document.dispatchEvent(new Event('visibilitychange'))`

export async function returns(of: Of) {
  const b = await browser(of, 'returns'), h = await b.open()
  const yes = async (d: Dialog) => { await wait(50); await d.accept() }
  h.page.on('dialog', yes)
  // WebKit makes no new file while a page goes away, so this is the second change of the text.
  await h.type('one'); await wait(2500); await h.type(' two')
  await h.page.reload(); await h.ready(); await wait(500)
  want('a reload in the middle of typing', 'one two', await h.all())
  await h.key('End', CTRL); await h.type(' three'); await wait(2500); await h.type(' four')
  const gone = h.page.waitForEvent('close')
  await h.page.close({ runBeforeUnload: true }); await gone
  const again = await b.open(); await wait(500)
  want('a tab that is closed in the middle of typing', 'one two three four', await again.all())
  // Before the worker has said a word.
  await again.page.close()
  const slow = await b.open(`const real = Worker; globalThis.Worker = class extends EventTarget { constructor(...x) { super(); const w = this.w = new Promise(done => setTimeout(() => { const w = new real(...x); w.onmessage = e => this.onmessage?.(e); w.onerror = e => this.onerror?.(e); done(w) }, 1500)) } postMessage(...x) { this.w.then(w => w.postMessage(...x)) } terminate() { this.w.then(w => w.terminate()) } }`)
  await slow.type('early')
  want('typing works before the drafts are there', 'early', await slow.all())
  await wait(2500)
  await slow.key('Digit1', ALT); const first = await slow.all(); await slow.key('Digit2', ALT); const second = await slow.all()
  want('and then both texts are', 'early|one two three four', [first, second].sort().join('|'))
  want('errors in the page', '', [...h.errors, ...again.errors, ...slow.errors].join('\n'))
  await b.close()
}

export async function tabs(of: Of) {
  const b = await browser(of, 'tabs'), one = await b.open()
  await one.type('in the first'); await wait(2500)
  const two = await b.open(); await wait(500); await two.run(SEEN)
  want('a second tab does not show the text of the first', '', await two.run(`document.querySelector('main textarea').value`))
  want('and says where it is', true, await two.shows('1 unsaved text is open in another tab of the browser'))
  await two.shot('elsewhere')
  await two.type('in the second'); await wait(2500)
  want('each has its own', 'in the first|in the second', `${await one.all()}|${await two.all()}`)
  await one.page.close(); await wait(2500); await two.run(SEEN); await wait(1000)
  await two.key('Digit1', ALT); const a = await two.all(); await two.key('Digit2', ALT); const c = await two.all()
  want('the first is closed: its text comes to the second', 'in the first|in the second', [a, c].sort().join('|'))
  want('errors in the page', '', [...one.errors, ...two.errors].join('\n'))
  await b.close()
}

/** Types until the browser is killed. What was typed last may be missing, but not more than the drafts promise. */
export async function kills(of: Of, times: number) {
  let worst = 0, bad = ''
  for (let i = 0; i < times; i++) {
    const b = await browser(of, `kill-${i}`), h = await b.open(), typed: [number, string][] = [[Date.now(), '']]
    const end = Date.now() + 5000 + Math.random() * 4000
    let text = ''
    for (let n = 0; Date.now() < end; n++) {
      await h.type(`${n},`); text += `${n},`; typed.push([Date.now(), text])
      await wait(Math.random() * 250)
      if (h.errors.length) break
    }
    const last = Date.now()
    await b.kill()
    const c = await browser(of, `kill-${i}`), g = await c.open(); await wait(700)
    const found = await g.all(), at = typed.findIndex(([, s]) => s === found)
    if (at < 0) bad ||= `found ${JSON.stringify(found)} of ${JSON.stringify(text)}`
    else if (at < typed.length - 1) worst = Math.max(worst, last - typed[at + 1]![0])
    await c.close()
  }
  if (!times) return
  want(`kill -9 while typing, ${times} times: the text is one that was there`, '', bad)
  want('and no more than the last seconds are missing', true, worst < 6000)
  console.log(`time  the oldest letter lost in ${times} kills was typed ${(worst / 1000).toFixed(1)} s before`)
}
