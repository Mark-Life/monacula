// The side of the page: takes letters to the worker and back, and knows when a tab may go away.
import type { Letter } from './memory.ts'

/** The program of the page, a `Keeper.by_post`. */
export type App = {
  /** Gives each letter that has to go out now to `post`. `all`: also what could still wait. */
  keep(all: boolean): void
  heard(letters: Letter[]): void
  /** The worker is gone, nothing that is under way will be answered. */
  unheard(why: string): void
  /** Something typed is not in a draft yet. */
  isOpen(): boolean
  /** True: the browser will not delete the drafts by itself. Told at the start, and when it was asked. */
  promised?(yes: boolean): void
}

/** So long the worker may take for a letter, in ms. */
const PATIENCE = 10_000

export function drafts(app: App, script: string | URL) {
  let worker: Worker | undefined, asked = false, busy = 0, patience = PATIENCE, rest = 0, watch: ReturnType<typeof setTimeout> | undefined
  const post = (l: Letter) => { if (!worker) start(); if (!worker) return; worker.postMessage(l, [l.head.buffer, l.body.buffer]); if (!busy++) expect() }
  const fail = (why: string) => { worker?.terminate(); worker = undefined; busy = 0; expect(); app.unheard(why); again() }
  /** Soon, also when nothing is typed: without a worker nobody holds our drafts, and another tab could take them. */
  const again = () => { setTimeout(() => { if (!worker) start() }, rest); rest = Math.min(rest * 2 || 1000, 32_000) }
  /** A worker can hang without a word. Each time it gets longer, for a disk can just be slow. */
  const expect = () => { clearTimeout(watch); if (busy) watch = setTimeout(() => { patience *= 2; fail('the worker does not answer') }, patience) }
  /** The first draft is there, so now there is something to protect. Chrome and Safari decide alone, Firefox asks the user. */
  const ask = async () => { asked = true; if (navigator.storage?.persist) app.promised?.(await navigator.storage.persisted() || await navigator.storage.persist()) }
  if (app.promised) navigator.storage?.persisted?.().then(yes => { if (!asked) app.promised!(yes) }, () => {})

  function start() {
    let w: Worker
    // Later, for the app is in the middle of a call.
    try { w = worker = new Worker(script) } catch (x) { return void setTimeout(() => fail(String(x))) }
    w.onmessage = ({ data }) => {
      if (w !== worker) return
      if (data.broken) return fail(data.broken)
      rest = 0
      if (data.done) busy--
      expect()
      app.heard(data.letters)
      if (data.drafts && !asked) ask().catch(() => {})
    }
    w.onerror = x => { x.preventDefault(); if (w === worker) fail(x.message) }
    w.postMessage('find')
  }

  // A hidden tab can be frozen or thrown away without another word.
  const save = () => app.keep(true)
  /** Another tab may have opened or closed since. */
  const find = () => worker?.postMessage('find')
  document.addEventListener('visibilitychange', () => document.hidden ? save() : find())
  addEventListener('focus', find)
  addEventListener('beforeunload', x => { save(); if (app.isOpen()) x.preventDefault() })
  // The next page must find the drafts free, also when the browser keeps this one for the way back.
  addEventListener('pagehide', () => { save(); worker?.postMessage('bye') })
  addEventListener('pageshow', x => { if (x.persisted) location.reload() })
  start()
  return { post }
}
