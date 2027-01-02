// How long the first picture takes, what a letter costs, and how long a large file holds the page up.
import { gzipSync } from 'node:zlib'
import { CTRL, wait, want } from '../../check/rig.ts'
import { browser, type Of } from './page.ts'

const median = (x: number[]) => [...x].sort((a, b) => a - b)[x.length >> 1] ?? NaN
const FIRST = `[monacula.ready, monacula.first]`
/** Gaps between turns of the page: a long one is a page that does not answer. */
const WATCH = `void (() => { const c = new MessageChannel(), all = globalThis.gaps = []; let last = performance.now(); c.port1.onmessage = () => { const now = performance.now(); if (now - last > 30) all.push(Math.round(now - last)); last = now; if (!globalThis.calm) c.port2.postMessage(0) }; c.port2.postMessage(0) })()`

export async function start(of: Of) {
  const b = await browser(of, 'start'), h = await b.open()
  console.log(`${of.kind} ${b.version}`)
  const firsts = [await h.run<number[]>(FIRST)]
  for (let i = 0; i < 7; i++) { await h.page.reload(); await h.ready(); firsts.push(await h.run<number[]>(FIRST)) }
  const warm = firsts.slice(1)
  console.log(`time  from the click to the program and the first picture: first visit ${firsts[0]!.map(Math.round).join(' and ')} ms, after that ${[0, 1].map(k => Math.round(median(warm.map(x => x[k]!)))).join(' and ')} ms, median of ${warm.length}`)
  want('the first picture comes in less than a second', true, median(warm.map(x => x[1]!)) < 1000)
  let bytes = 0
  for (const name of ['', 'page.js', 'app.wasm', 'drafts.js', 'drafts.wasm']) bytes += gzipSync(new Uint8Array(await (await fetch(of.url + name)).arrayBuffer()), { level: 9 }).length
  want('with gzip no more than 2.5 MB', true, bytes < 2_500_000)
  await h.type('let a = 1'); await h.run('void (monacula.frames.length = 0)')
  for (let i = 0; i < 100; i++) { await h.type('x'); await wait(20) }
  const f = await h.run<{ step: number, paint: number }[]>('monacula.frames'), part = (k: 'step' | 'paint') => median(f.map(x => x[k])).toFixed(1)
  console.log(`time  a typed letter: program ${part('step')} ms, drawing ${part('paint')} ms, median of ${f.length} pictures`)
  await b.close()
}

/** The program takes its time to arrive, and somebody types already. */
export async function early(of: Of) {
  const b = await browser(of, 'early')
  await b.context.route('**/app.wasm', async r => { await wait(1500); await r.continue() })
  const page = await b.context.newPage()
  await page.goto(of.url); await page.keyboard.type('typed early'); await page.keyboard.press('Backspace'); await wait(700)
  if (of.pictures) await page.screenshot({ path: `${of.pictures}/${of.kind}-loading.png` })
  const text = () => page.evaluate(() => document.querySelector<HTMLTextAreaElement>('main textarea')!.value)
  await page.waitForFunction('globalThis.monacula?.first > 0'); await wait(200); await page.keyboard.type('!'); await wait(200)
  want('what was typed before the program was there is not lost', 'typed earl!', await text())
  await b.close()
}

export async function large(of: Of) {
  const b = await browser(of, 'large'), h = await b.open()
  const gaps = async () => { const all = await h.run<number[]>('gaps.splice(0)'); return `longest ${Math.max(0, ...all)} ms, ${all.length} longer than 30 ms` }
  await h.run(WATCH)
  const from = Date.now()
  await h.run(`(() => { const line = 'export const answer = (x: number) => x + 42 // the same again\\n', d = new DataTransfer(); d.items.add(new File([line.repeat(${Math.ceil(50e6 / 62)})], 'large.ts')); document.querySelector('canvas').dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })) })()`)
  for (let i = 0; i < 300 && !(await h.title()).includes('large.ts'); i++) await wait(20)
  console.log(`time  a file of 50 MB: there after ${Date.now() - from} ms`)
  await wait(8000)
  console.log(`time  50 MB, opened and kept as a draft: the page did not answer: ${await gaps()}`)
  await h.key('End', CTRL); await h.type('last words'); await wait(300)
  want('50 MB: typing at its end', true, (await h.run<string>(`document.querySelector('main textarea').value`)).endsWith('last words'))
  console.log(`time  50 MB, to the end and ten letters: ${await gaps()}`)
  await wait(8000)
  console.log(`time  50 MB, until the draft is written and all is at rest: ${await gaps()}`)
  await h.key('Home', CTRL); await h.key('f', CTRL); await h.type('last words'); await h.shows('1 of 1')
  console.log(`time  50 MB, find the last words: ${await gaps()}`)
  await h.run('void (globalThis.calm = true)')
  await h.page.reload(); await h.ready()
  const back = Date.now()
  for (let i = 0; i < 300 && !(await h.title()).includes('large.ts'); i++) await wait(20)
  await h.key('End', CTRL); await wait(300)
  want('50 MB: there again after a reload', true, (await h.run<string>(`document.querySelector('main textarea').value`)).endsWith('last words'))
  console.log(`time  50 MB, back ${Date.now() - back - 300} ms after the first picture`)
  await wait(3000); await h.run(WATCH); await h.type('!'); await wait(4000)
  console.log(`time  50 MB, the first letter after it came back: ${await gaps()}`)
  want('errors in the page', '', h.errors.join('\n'))
  await b.close()
}
