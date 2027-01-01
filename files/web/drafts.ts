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
}

export function drafts(app: App, script: string | URL) {
  let worker: Worker | undefined, elsewhere = false, asked = false
  const post = (l: Letter) => { if (!worker) start(); worker?.postMessage(l, [l.head.buffer, l.body.buffer]) }
  const fail = (why: string) => { worker?.terminate(); worker = undefined; app.unheard(why) }
  /** The first draft is there, so now there is something to protect. Chrome and Safari decide alone, Firefox asks the user. */
  const ask = async () => { asked = true; if (navigator.storage?.persist && !await navigator.storage.persisted()) await navigator.storage.persist() }

  function start() {
    let w: Worker
    // Later, for the app is in the middle of a call.
    try { w = worker = new Worker(script) } catch (x) { return void setTimeout(() => fail(String(x))) }
    w.onmessage = ({ data }) => {
      if (w !== worker) return
      if (data.broken) return fail(data.broken)
      for (const l of data.letters) if (l.head[0] === ELSEWHERE) elsewhere = l.head[1] > 0
      app.heard(data.letters)
      if (data.drafts && !asked) ask().catch(() => {})
    }
    w.onerror = x => { x.preventDefault(); if (w === worker) fail(x.message) }
    w.postMessage('find')
  }

  // A hidden tab can be frozen or thrown away without another word.
  const save = () => app.keep(true)
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else if (elsewhere) worker?.postMessage('find') })
  addEventListener('beforeunload', x => { save(); if (app.isOpen()) x.preventDefault() })
  // The next page must find the drafts free, also when the browser keeps this one for the way back.
  addEventListener('pagehide', () => { save(); worker?.postMessage('bye') })
  addEventListener('pageshow', x => { if (x.persisted) location.reload() })
  start()
  return { post }
}
/** `News.Elsewhere` as a letter: see post.blood. */
const ELSEWHERE = 6
