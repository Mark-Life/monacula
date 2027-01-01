import { launch, tab, wait, want, type Kind, type serve } from '../rig.ts'

const SEEN = `document.dispatchEvent(new Event('visibilitychange'))`
/** A browser may take long for a name to go away. */
const SLOW_REMOVE = `{ const p = FileSystemDirectoryHandle.prototype, real = p.removeEntry; p.removeEntry = async function (...a) { await new Promise(d => setTimeout(d, 1000)); return real.apply(this, a) } };`
/** And it may give all names first, and open them later. */
const SLOW_OPEN = `{ const p = FileSystemDirectoryHandle.prototype, real = p.entries
  p.entries = async function* () { const all = []; for await (const x of real.call(this)) all.push(x); await new Promise(d => setTimeout(d, 500)); yield* all } };`

/** Two tabs in the orders that go wrong most easily. */
export async function orders(kind: Kind, server: ReturnType<typeof serve>, profiles: string) {
  const b = await launch(kind, `${profiles}/orders`), { url, own } = server
  own.before = SLOW_REMOVE
  const one = await tab(b.context, url)
  await one.ready()
  own.before = SLOW_OPEN
  const two = await tab(b.context, url)
  await two.ready()
  own.before = ''
  await one.add('old'); await one.kept()
  await two.run(SEEN)
  want('both open before anything is typed: the second learns of the first', true, await two.until('trial.state().elsewhere === 1'))

  // So much that the next draft is a whole one, in a new file.
  await one.add('x'.repeat(1_200_000)); await one.kept()
  await wait(2000)
  await two.run(SEEN)
  await wait(200)
  await one.add('new'); await one.run('trial.all()'); await one.kept()
  await wait(1500)
  want('a new draft is made while the other tab looks: it does not take the old one', 1, (await two.state()).docs)

  await one.run('trial.drop(0)')
  await wait(200)
  await two.run(SEEN)
  await wait(1500)
  want('a text thrown away in one tab does not turn up in the other', 1, (await two.state()).docs)

  await one.run('trial.state().docs || trial.add()')
  await one.add('typed in one'); await one.kept()
  await one.page.close()
  await two.run(SEEN)
  want('the first is closed: its text comes', true, await two.until('trial.state().docs === 2 && trial.text(1) === "typed in one" && trial.state().elsewhere === 0'))
  await b.kill()
  const c = await launch(kind, `${profiles}/orders`), three = await tab(c.context, url)
  await three.ready()
  want('killed: only this text comes back', '1 typed in one', `${(await three.state()).docs} ${await three.text()}`)
  await c.close()
}
