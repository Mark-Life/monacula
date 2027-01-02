// bun web/check.ts FOLDER [chromium | firefox | webkit] [FOLDER FOR PICTURES]: does the demo do the right thing in this browser? Then times.
// The browsers: sh web/check/get.sh chromium
import { resolve } from 'node:path'
import { colors, mouse, oldKeys, onlyChromium, screen, typing } from './check/code.ts'
import { changes, chat, field, framed, markdown, touch, without } from './check/parts.ts'
import { phone } from './check/finger.ts'
import { keys } from './check/keys.ts'
import { hints, leave, written } from './check/people.ts'
import { launch, score, want, wait, type Hands, type Kind } from './check/rig.ts'

const [folder, kind = 'chromium', pictures] = process.argv.slice(2) as [string, Kind?, string?]
keys()
const server = Bun.spawn(['bun', `${import.meta.dir}/serve.ts`, resolve(folder), '0'], { stdout: 'pipe' })
const url = new TextDecoder().decode((await server.stdout.getReader().read()).value).trim()

const median = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)] ?? NaN
const high = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length * 0.99)] ?? NaN
async function times(h: Hands, name: string, act: (i: number) => Promise<unknown>, n: number) {
  await h.run('void (monacula.frames.length = 0)')
  for (let i = 0; i < n; i++) { await act(i); await wait(20) }
  const f = await h.run<{ step: number, paint: number, tell: number }[]>('monacula.frames')
  const sum = f.map(x => x.step + x.paint)
  const show = (x: number[]) => median(x).toFixed(2)
  console.log(`time  ${name}: ${f.length} frames, program ${show(f.map(x => x.step))} ms, drawing ${show(f.map(x => x.paint))} ms, together ${show(sum)}, 99% ${high(sum).toFixed(2)}; words for a screen reader after it ${show(f.map(x => x.tell))}`)
}

const browser = await launch(kind).catch(e => { server.kill(); throw e })
console.log(`${kind} ${browser.version}`)
try {
  const h = await browser.open(`${url}/demo.html#code`)
  await h.until('globalThis.monacula?.first > 0')
  const [ready, first] = await h.run<number[]>(`(() => { const from = performance.getEntriesByType('navigation')[0].responseStart; return [monacula.ready - from, monacula.first - from] })()`)
  console.log(`time  from the first byte of the page: program loaded ${ready.toFixed(0)} ms, first picture ${first.toFixed(0)} ms`)
  await wait(1500)
  const picture = async (name: string) => { if (pictures) await h.page.screenshot({ path: `${pictures}/${kind}-${name}.png` }) }
  await picture('code')
  if (kind === 'chromium') want('the page may not read the clipboard', 'NotAllowedError', await h.run(`navigator.clipboard.readText().then(() => 'read', e => e.name)`))
  await typing(h)
  await oldKeys(h, kind)
  await colors(h)
  await mouse(h)
  await screen(h)
  await field(h)
  await written(h)
  await leave(h)
  await h.fresh(); await h.type('small')
  await times(h, 'a typed letter', () => h.type('x'), 200)
  await times(h, 'wheel, 3 lines', i => { const by = i % 20 < 10 ? 54 : -54; return h.page.mouse.move(100, 300).then(() => h.page.mouse.wheel(0, by)) }, 200)
  await changes(h); await picture('changes')
  await chat(h); await picture('chat')
  await markdown(h); await picture('markdown')
  if (kind === 'chromium') await onlyChromium(h)
  want('all kinds of drawing are known', 0, await h.run('monacula.undrawn'))
  want('errors in the page', '', h.errors.join('\n'))
  await h.close()
  await touch(browser, url, kind)
  await phone(browser, url, kind)
  await framed(browser, url)
  await without(browser, url)
  await hints(browser, url)
} finally {
  await browser.close()
  server.kill()
}
const { steps, bad } = score()
console.log(`${steps - bad} of ${steps} right`)
process.exit(bad ? 1 : 0)
