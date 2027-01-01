import { launch, tab, wait, want, type Kind, type serve } from '../rig.ts'

const median = (x: number[]) => [...x].sort((a, b) => a - b)[x.length >> 1]

/** What a draft costs the page, which draws in the same thread, and how long until it is safe. */
export async function times(kind: Kind, server: ReturnType<typeof serve>, profiles: string) {
  const b = await launch(kind, `${profiles}/times`), rounds = 7
  for (const mb of [0.1, 5, 50]) {
    const t = await tab(b.context, `${server.url}?blind`)
    await t.ready()
    const cost = (edit: string) => t.run<[number, number]>(`(async () => {
      ${edit}
      const from = performance.now(); trial.all(); const page = performance.now() - from
      while (trial.state().open) await new Promise(done => setTimeout(done, 1))
      return [page, performance.now() - from]
    })()`)
    const line = 'const answer = 42 // the same again\\n', n = Math.round(mb * 1e6 / 37)
    const whole: [number, number][] = [], key: [number, number][] = []
    for (let i = 0; i < rounds; i++) {
      whole.push(await cost(`trial.drop(0); trial.add(); trial.edit(0, 0, 0, '${line}'.repeat(${n}))`))
      key.push(await cost(`trial.edit(0, 9, 9, 'x')`))
    }
    const show = (x: [number, number][]) => `${median(x.map(y => y[0])).toFixed(1)} ms of the page, safe after ${median(x.map(y => y[1])).toFixed(1)} ms`
    console.log(`time  ${mb} MB, the whole text: ${show(whole)}; then one key: ${show(key)}; median of ${rounds}`)
    await t.run('trial.drop(0)'); await wait(300)
    await t.page.close()
  }
  await b.close()
}

/** Types without a pause until the browser is killed. A ledger here knows each state of the text and when it was typed. */
export async function kills(kind: Kind, server: ReturnType<typeof serve>, profiles: string, times: number) {
  const ages: number[] = []
  let start = '', wrong = 0, twice = 0
  for (let i = 0; i < times; i++) {
    const b = await launch(kind, `${profiles}/kill`), t = await tab(b.context, server.url)
    if (!i) console.log(`${kind} ${b.version}`)
    await t.ready()
    const found = await t.text(), docs = (await t.state()).docs
    if (docs !== 1) twice++
    const ledger: [number, string][] = [[0, start]]
    let text = found
    const end = Date.now() + 1500 + Math.random() * 6000
    while (Date.now() < end) {
      // The time before the call: so a lost change never counts as younger than it is.
      const at = Date.now(), dice = Math.random(), end = text.length
      // Mostly at the end, sometimes in the middle, a part less, or a large paste.
      const from = dice < 0.8 ? end : Math.floor(Math.random() * end), to = dice < 0.9 ? from : Math.min(end, from + 40)
      const word = dice < 0.02 ? `${'paste '.repeat(50_000)}${i}` : `${i}.${ledger.length} `
      await t.edit(from, to, word)
      ledger.push([at, text = text.slice(0, from) + word + text.slice(to)])
      await wait(Math.min(Math.max(0, end - Date.now()), Math.random() < 0.04 ? 1300 : 30 + Math.random() * 120))
    }
    const dead = Date.now()
    await b.kill()
    const c = await launch(kind, `${profiles}/kill`), u = await tab(c.context, server.url)
    await u.ready()
    const back = await u.text(), at = ledger.findLastIndex(([, s]) => s === back)
    if (at < 0) { wrong++; console.log(`came back: ${JSON.stringify(back.slice(-80))}, typed: ${JSON.stringify(text.slice(-80))}`) }
    ages.push(at < ledger.length - 1 ? dead - ledger[at + 1]?.[0] : 0)
    start = back
    await c.close()
  }
  want(`${times} kills while typing: each text that came back was there before`, 0, wrong)
  want('it came back once', 0, twice)
  want('no change older than 5 s is lost', true, ages.every(a => a <= 5000))
  console.log(`time  the oldest lost change, in ms: ${ages.join(', ')}`)
}
