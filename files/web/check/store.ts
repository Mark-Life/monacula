import { writeFileSync, rmSync, statfsSync } from 'node:fs'
import { inStore, launch, privately, tab, wait, want, type Kind, type serve } from '../rig.ts'

type Server = ReturnType<typeof serve>
/** Opens the page, gives its text, closes it. */
const comesBack = async (context: Parameters<typeof tab>[0], url: string) => {
  const t = await tab(context, url)
  await t.ready()
  const text = await t.text()
  await t.page.close()
  return text
}

/** A draft that lost its end, or has a wrong byte. */
export async function torn(kind: Kind, server: Server, profiles: string) {
  const b = await launch(kind, `${profiles}/torn`), t = await tab(b.context, server.url), states = ['']
  await t.ready()
  for (let i = 0; i < 6; i++) { await t.add(`line ${i}\n`); await t.run('trial.all()'); await t.kept(); states.push(await t.text()) }
  await t.page.close()
  const whole: number[] = await inStore(b.context, server.url, `const f = await open(names[0]), b = new Uint8Array(f.getSize()); f.read(b, { at: 0 }); f.close(); return [...b]`)
  const put = (bytes: number[]) => inStore(b.context, server.url, `for (const n of names) await dir.removeEntry(n)
    await dir.getFileHandle('torn-0.draft', { create: true }); const f = await open('torn-0.draft'); f.write(new Uint8Array(${JSON.stringify(bytes)}), { at: 0 }); f.close(); return 1`)
  let wrong = 0
  const at = () => 1 + Math.floor(Math.random() * (whole.length - 1)), cuts = [whole.length - 2, 70, at(), at(), at(), at()]
  for (const n of cuts) {
    await put(Math.random() < 0.5 ? whole.slice(0, n) : whole.map((x, i) => i < n ? x : 0))
    const got = await comesBack(b.context, server.url)
    if (!states.includes(got) || (n === whole.length - 2 && got !== states[5])) { wrong++; console.log(`cut at ${n} of ${whole.length}: ${JSON.stringify(got)}`) }
  }
  want(`a draft cut off at ${cuts.join(', ')} of ${whole.length} bytes gives all up to a whole change`, 0, wrong)
  await put(whole.map((x, i) => i === whole.length - 3 ? x ^ 1 : x))
  want('a wrong byte in the last change: all before it', states[5], await comesBack(b.context, server.url))
  await put(whole.map((x, i) => i === 58 ? x ^ 1 : x))
  want('a wrong byte in what the draft belongs to: no text', '', await comesBack(b.context, server.url))
  want('and the draft stays for somebody who can read it', true, (await inStore(b.context, server.url, 'return names.join()')).includes('torn-0.draft'))
  await b.close()
}

/** As the user does it in the settings of the browser. */
const clear = async (kind: Kind, server: Server, context: Parameters<typeof tab>[0], t: Awaited<ReturnType<typeof tab>>) => {
  if (kind === 'chromium') await (await context.newCDPSession(t.page)).send('Storage.clearDataForOrigin', { origin: server.url.slice(0, -1), storageTypes: 'all' })
  else await t.run(`fetch('clear').then(r => r.text())`)
}

/** The user or the browser deletes all while the text is open. */
export async function cleared(kind: Kind, server: Server, profiles: string) {
  const b = await launch(kind, `${profiles}/cleared`), t = await tab(b.context, server.url)
  await t.ready(); await t.add('still here'); await t.kept()
  const count = () => inStore(b.context, server.url, 'return names.length')
  await clear(kind, server, b.context, t)
  await wait(300)
  const left = await count()
  if (left) console.log(`      this browser did not delete a draft that is open: ${left} left`)
  else {
    const from = Date.now()
    while (!await count() && Date.now() - from < 15_000) await wait(200)
    console.log(`time  the draft was there again ${Date.now() - from} ms after it was deleted`)
  }
  await t.add(', and more'); await t.kept()
  await b.kill()
  const c = await launch(kind, `${profiles}/cleared`)
  want('deleted while open: the draft is made again', 'still here, and more', await comesBack(c.context, server.url))
  await c.close()
}

/** Deleted, and a new draft is made or an old one thrown away before the worker has looked again. */
export async function clearedThenTyped(kind: Kind, server: Server, profiles: string) {
  const b = await launch(kind, `${profiles}/typed`), first = await tab(b.context, server.url)
  await first.ready(); await first.add('one'); await first.kept(); await first.page.close()
  const t = await tab(b.context, server.url)
  await t.ready()
  await clear(kind, server, b.context, t)
  await t.add(' two')
  want('deleted, then the first change of a text that came back: kept', true, await t.kept())
  await clear(kind, server, b.context, t)
  await t.run('trial.drop(0)'); await t.run('trial.state().docs || trial.add()')
  await t.add('important')
  want('deleted, one text thrown away, another one typed: kept', true, await t.kept())
  want('without another worker', '', await t.run('trial.broken()'))
  await b.kill()
  const c = await launch(kind, `${profiles}/typed`)
  want('and it is there after a kill', 'important', await comesBack(c.context, server.url))
  await c.close()
}

/** The worker never comes back from a call. */
export async function hangs(kind: Kind, server: Server, profiles: string) {
  const b = await launch(kind, `${profiles}/hangs`)
  server.own.before = `{ const p = FileSystemSyncAccessHandle.prototype, real = p.flush; let n = 0; p.flush = function () { if (++n > 1) for (;;); return real.call(this) } };`
  const t = await tab(b.context, server.url)
  await t.ready(); await t.add('one'); await t.kept()
  server.own.before = ''
  await t.add(' two')
  want('the worker hangs: another one goes on', true, await t.until('/does not answer/.test(trial.broken()) && !trial.state().open', 25_000))
  await b.kill()
  const c = await launch(kind, `${profiles}/hangs`)
  want('and the newest text is there', 'one two', await comesBack(c.context, server.url))
  await c.close()
}

/** Without a store, without a worker, and with a store that says no for a while. */
export async function refused(kind: Kind, server: Server, profiles: string) {
  const b = await launch(kind, `${profiles}/refused`)
  const goesOn = async (name: string, script?: string) => {
    const t = await tab(b.context, server.url, script)
    await t.until('trial.state().docs')
    await t.add('words')
    want(`${name}: the page says it`, true, await t.until('/only in this window/.test(document.querySelector("#state").textContent)', 6000))
    await t.add(' and more')
    want(`${name}: and goes on`, 'words and more', await t.text())
    want(`${name}: errors`, '', t.errors.join('\n'))
    return t
  }
  server.own.before = `Object.defineProperty(navigator, 'storage', { value: undefined });`
  const none = await goesOn('no store', `{ const p = Worker.prototype, real = p.postMessage; globalThis.sent = 0; p.postMessage = function (x, ...a) { if (x.head) sent++; return real.call(this, x, ...a) } }`)
  await wait(3000)
  const sent = await none.run<number>('sent')
  await wait(10_000)
  const more = await none.run<number>('sent') - sent
  want(`no store: the text is not copied each second (${more} times in 10 s)`, true, more <= 3)
  await none.add('.')
  want('no store: a change is tried soon', true, await none.until(`sent > ${sent + more}`, 3000))
  await none.page.close()
  server.own.before = ''
  await (await goesOn('no workers', 'delete globalThis.Worker')).page.close()
  server.own.missing = 'drafts.wasm'
  // The program fails before the first letter comes.
  const late = await goesOn('the program does not load', `{ const p = Worker.prototype, real = p.postMessage; p.postMessage = function (...a) { setTimeout(() => real.apply(this, a), 300) } }`)
  server.own.missing = ''
  want('it loads later: the text is kept', true, await late.kept())
  await late.page.close()
  server.own.before = `self.no = true; { const p = StorageManager.prototype, real = p.getDirectory; p.getDirectory = function () { return self.no ? Promise.reject(new DOMException('', 'SecurityError')) : real.call(this) } };`
  const t = await goesOn('the store says no')
  want('the store says no: in words for it', true, /does not let this page keep/.test((await t.state()).why))
  await t.page.workers()[0].evaluate('self.no = false')
  want('the store says yes later: the text is kept', true, await t.kept())
  server.own.before = ''
  await b.kill()
  const c = await launch(kind, `${profiles}/refused`), u = await tab(c.context, server.url)
  await u.ready()
  want('and both came back', 2, (await u.state()).docs)
  await c.close()

  const p = await privately(kind, `${profiles}/private`), w = await tab(p.context, server.url)
  await w.until('trial.state().docs')
  await w.add('a secret')
  const kept = await w.until('!trial.state().open', 4000)
  console.log(`      a private window: ${kept ? 'drafts are kept while it is open' : `nothing is kept, and the page says: ${(await w.state()).why}`}`)
  want('a private window: kept, or the page says why', true, kept || /does not let this page keep/.test((await w.state()).why))
  await p.close()
}

/** `small`: a folder on a disk of its own of about 200 MB, which is filled here. */
export async function full(kind: Kind, server: Server, small: string) {
  const b = await launch(kind, `${small}/${kind}`), t = await tab(b.context, server.url), filler = `${small}/filler`
  await t.ready(); await t.add('before'); await t.kept()
  const free = () => { const s = statfsSync(small); return s.bavail * s.bsize }
  for (let i = 0; i < 400 && free() > 0; i++) try { writeFileSync(`${filler}${i}`, new Uint8Array(Math.max(4096, Math.min(free(), 1 << 20)))) } catch { break }
  await t.add(` ${'x'.repeat(300_000)}`)
  want('a full disk: the page says it', true, await t.until('/no room/.test(trial.state().why)', 8000))
  console.log(`      it says: ${(await t.state()).why}`)
  want('a full disk: the text stays in the window', 300_007, (await t.text()).length)
  for (let i = 0; i < 400; i++) rmSync(`${filler}${i}`, { force: true })
  want('there is room again: the text is kept', true, await t.kept())
  await b.kill()
  const c = await launch(kind, `${small}/${kind}`)
  want('and comes back', 300_007, (await comesBack(c.context, server.url)).length)
  await c.close()
}

/** Chromium can be told that a site may have so much. */
export async function quota(server: Server, profiles: string) {
  const b = await launch('chromium', `${profiles}/quota`), t = await tab(b.context, server.url)
  await t.ready(); await t.add('before'); await t.kept()
  const own = await b.context.newCDPSession(t.page), origin = server.url.slice(0, -1)
  await own.send('Storage.overrideQuotaForOrigin', { origin, quotaSize: 1000 })
  // It always gives a few megabytes more than was said.
  await t.add(` ${'x'.repeat(9_000_000)}`)
  want('no room for this site: the page says it', true, await t.until('/no room/.test(trial.state().why)', 8000))
  await own.send('Storage.overrideQuotaForOrigin', { origin })
  want('and then there is: the text is kept', true, await t.kept())
  await b.close()
}
