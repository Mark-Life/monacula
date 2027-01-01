import type { BrowserContext, Dialog } from 'playwright'
import { launch, tab, wait, want, type Kind, type serve } from '../rig.ts'

const SEEN = `document.dispatchEvent(new Event('visibilitychange'))`
const closed = async (context: BrowserContext, url: string) => { const t = await tab(context, url); await t.ready(); return t }

/** Two tabs, and all the ways in which a tab can go away. */
export async function tabs(kind: Kind, server: ReturnType<typeof serve>, profiles: string) {
  const b = await launch(kind, `${profiles}/tabs`), { url } = server
  const one = await tab(b.context, url)
  await one.ready(); await one.add('first tab'); await one.kept()
  const two = await tab(b.context, url)
  await two.ready()
  want('a second tab does not show the text of the first', '', await two.text())
  want('and says where it is', true, await two.until('trial.state().elsewhere === 1') && /another tab/.test(await two.run('document.querySelector("#state").textContent')))
  await two.add('second tab'); await two.kept()
  await one.add(', more'); await one.kept()
  want('both go on, each with its own', 'first tab, more|second tab', `${await one.text()}|${await two.text()}`)
  await one.page.close()
  await two.run(SEEN)
  want('the first is closed: its text comes to the second, when the user looks at it', true, await two.until('trial.state().docs === 2 && trial.text(1) === "first tab, more"'))
  await two.run('trial.drop(1)'); await wait(300)
  await two.page.close()
  const three = await closed(b.context, url)
  want('one text was dropped, the other is there in the next tab', '1 second tab', `${(await three.state()).docs} ${await three.text()}`)

  let asked = 0
  const yes = async (d: Dialog) => { if (d.type() === 'beforeunload') asked++; await wait(50); await d.accept() }
  three.page.on('dialog', yes)
  // Only after a real click or key a browser asks.
  const press = async (t: typeof three, key: string) => { await t.page.click('textarea'); await t.page.keyboard.press('End'); await t.page.keyboard.type(key) }
  // The first change after a start makes a new file. WebKit makes none while a page goes away, so there this one could be lost.
  await press(three, '.'); await three.kept()
  await press(three, '!')
  await three.page.reload()
  await three.ready()
  want('typed and loaded anew at once', 'second tab.!', await three.text())
  await press(three, '.'); await three.kept()
  await press(three, '?')
  const gone = three.page.waitForEvent('close')
  await three.page.close({ runBeforeUnload: true }); await gone
  const four = await closed(b.context, url)
  want('typed and closed at once', 'second tab.!.?', await four.text())
  want('the browser asked before it closed them', 2, asked)

  await four.add(' gone'); await four.kept()
  await four.page.goto(`${url}blank`)
  await four.page.goto(url); await four.ready()
  want('another page, then this one anew', 'second tab.!.? gone 0', `${await four.text()} ${(await four.state()).elsewhere}`)
  await four.page.goto(`${url}blank`)
  await four.page.goBack(); await four.ready()
  await four.add(' and back'); await four.kept()
  want('another page and back: it goes on', 'second tab.!.? gone and back', await four.text())
  await four.page.close()

  const five = await closed(b.context, url)
  const [worker] = five.page.workers()
  await worker.evaluate(`void setTimeout(() => { throw new Error('on purpose') }, 0)`).catch(() => {})
  await five.until('trial.broken()')
  await five.add(', after the worker died')
  want('the worker dies: another one goes on', true, await five.kept())
  want('with one text, not two', 1, (await five.state()).docs)
  want('errors in the page', '', five.errors.join('\n'))
  await five.page.close()
  const six = await closed(b.context, url)
  want('and all is there', '1 second tab.!.? gone and back, after the worker died', `${(await six.state()).docs} ${await six.text()}`)
  if (kind === 'chromium') await onlyChromium(b.context, url, six)
  await b.close()
}

/** Hidden, and then no word more: as when a phone stops the browser. */
export async function hidden(kind: Kind, server: ReturnType<typeof serve>, profiles: string) {
  const b = await launch(kind, `${profiles}/hidden`), t = await tab(b.context, server.url)
  await t.ready(); await t.add('one'); await t.kept(); await t.add(' two')
  await t.run(`Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }), ${SEEN}`)
  // Less than the second after which it would be written anyway.
  await wait(300)
  await b.kill()
  const c = await launch(kind, `${profiles}/hidden`), u = await closed(c.context, server.url)
  want('hidden and killed at once: the last key is there', 'one two', await u.text())
  await c.close()
}

/** What only this one lets us do from outside. */
async function onlyChromium(context: BrowserContext, url: string, t: Awaited<ReturnType<typeof tab>>) {
  const own = await context.newCDPSession(t.page), text = await t.text()
  await t.add(' frozen')
  await t.run(`Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }), ${SEEN}`)
  await own.send('Page.setWebLifecycleState', { state: 'frozen' })
  const two = await tab(context, url)
  await two.ready()
  want('a frozen tab keeps its draft', true, await two.until('trial.state().elsewhere === 1') && await two.text() === '')
  void t.page.goto('chrome://crash').catch(() => {})
  await wait(500)
  await two.run(SEEN)
  want('the browser throws the tab away: its text is there, with the last key before it was hidden', true, await two.until(`trial.state().docs === 2 && trial.text(1) === ${JSON.stringify(`${text} frozen`)}`))
}
