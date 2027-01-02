// A browser with a profile of its own that can be killed, and a server for the page. Nothing is shown.
import { mkdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import type { BrowserContext, Page } from 'playwright'

const home = resolve('.deps/browsers')
process.env.PLAYWRIGHT_BROWSERS_PATH ??= `${home}/programs`
const playwright = (await import(`${home}/node_modules/playwright/index.js`)).default as typeof import('playwright')
export type Kind = 'chromium' | 'firefox' | 'webkit'
export type State = { docs: number, ready: boolean, open: boolean, elsewhere: number, why: string }

let steps = 0, bad = 0
export const want = (name: string, expected: unknown, found: unknown) => {
  steps++
  if (Object.is(expected, found)) return console.log(`ok    ${name}`)
  bad++
  console.log(`WRONG ${name}: wanted ${JSON.stringify(expected)}, found ${JSON.stringify(found)}`)
}
export const score = () => ({ steps, bad })
export const wait = (ms: number) => Bun.sleep(ms)

/** `before`: script in front of that of the worker. `missing`: a file that is not there. `/blank` is a page of the same site without the app, `/clear` tells the browser to delete all. */
export const serve = (folder: string) => {
  const own = { before: '', missing: '' }
  const server = Bun.serve({
    hostname: '127.0.0.1', port: 0,
    fetch: async request => {
      const name = new URL(request.url).pathname.slice(1) || 'index.html'
      if (name === 'blank') return new Response('<!doctype html><title>blank</title>', { headers: { 'content-type': 'text/html' } })
      if (name === 'clear') return new Response('', { headers: { 'clear-site-data': '"storage"' } })
      if (name === 'drafts.js') return new Response(own.before + await Bun.file(`${folder}/drafts.js`).text(), { headers: { 'content-type': 'text/javascript' } })
      if (name === own.missing) return new Response('not there', { status: 404 })
      const file = Bun.file(`${folder}/${name}`)
      return /^[\w.]+$/.test(name) && await file.exists() ? new Response(file) : new Response('not there', { status: 404 })
    },
  })
  return { url: `http://127.0.0.1:${server.port}/`, own, stop: () => server.stop(true) }
}

/** All processes that name this profile, with their children. */
const pids = (profile: string) => Bun.spawnSync(['pgrep', '-f', '--', profile]).stdout.toString().trim().split('\n').filter(Boolean).map(Number).filter(p => p !== process.pid)
const groupOf = (pid: number) => Number(Bun.spawnSync(['ps', '-o', 'pgid=', '-p', String(pid)]).stdout.toString())
const mine = groupOf(process.pid)

export async function launch(kind: Kind, profile: string, options: object = {}) {
  mkdirSync(profile, { recursive: true })
  // On macOS WebKit keeps the files of all profiles in one folder of the user. With another home each profile has its own.
  const own = kind === 'webkit' && process.platform === 'darwin' ? { env: { ...process.env, CFFIXED_USER_HOME: resolve(profile) } } : {}
  const context: BrowserContext = await playwright[kind].launchPersistentContext(profile, { headless: true, ...own, ...options })
  const gone = new Promise(done => context.once('close', done))
  /** As `kill -9` of the whole browser. */
  const kill = async () => {
    const groups = new Set(pids(profile).map(groupOf).filter(g => g > 1 && g !== mine))
    if (!groups.size) throw new Error('no browser to kill')
    for (const g of groups) try { process.kill(-g, 'SIGKILL') } catch { /* gone already */ }
    await gone
  }
  return { context, kill, close: () => context.close(), version: context.browser()?.version() ?? '' }
}

/** A private window. Firefox has one only as a mode of the whole browser. */
export const privately = async (kind: Kind, profile: string) => {
  if (kind === 'firefox') return launch(kind, profile, { firefoxUserPrefs: { 'browser.privatebrowsing.autostart': true } })
  const b = await playwright[kind].launch()
  return { context: await b.newContext(), close: () => b.close() }
}

export async function tab(context: BrowserContext, url: string, script?: string) {
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  if (script) await page.addInitScript(script)
  await page.goto(url)
  return { ...hands(page), errors }
}
export type Tab = Awaited<ReturnType<typeof tab>>

export function hands(page: Page) {
  const run = <T = any>(code: string): Promise<T> => page.evaluate(code)
  const until = async (test: string, ms = 12_000) => {
    const end = Date.now() + ms
    while (Date.now() < end) { if (await run(`!!(globalThis.trial && (${test}))`).catch(() => false)) return true; await wait(20) }
    return false
  }
  const state = () => run<State>('trial.state()')
  const text = (doc = 0) => run<string>(`trial.text(${doc})`)
  const ready = async () => { if (!await until('trial.state().ready && trial.state().docs')) throw new Error(`never ready: ${await run('globalThis.trial ? JSON.stringify(trial.state()) + trial.broken() : document.body.outerHTML').catch(String)}`) }
  const edit = (from: number, to: number, s: string) => page.evaluate(([from, to, s]) => (globalThis as any).trial.edit(0, from, to, s), [from, to, s] as const)
  const add = (s: string, doc = 0) => page.evaluate(([s, doc]) => { const t = (globalThis as any).trial; t.edit(doc, t.size(doc), t.size(doc), s) }, [s, doc] as const)
  const kept = () => until('!trial.state().open && !trial.state().why')
  return { page, run, until, state, text, ready, edit, add, kept }
}

/** Runs code in a worker of a page without the app, with `dir`, the folder of the drafts. */
export const inStore = async (context: BrowserContext, url: string, code: string) => {
  const t = await context.newPage()
  await t.goto(`${url}blank`)
  const found = await t.evaluate(code => new Promise((done, fail) => {
    const w = new Worker(URL.createObjectURL(new Blob([`(async () => { const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('drafts', { create: true })
      const open = async (name, left = 20) => { try { return await (await dir.getFileHandle(name)).createSyncAccessHandle() } catch (x) { if (!left) throw x; await new Promise(d => setTimeout(d, 100)); return open(name, left - 1) } }, names = []
      for await (const n of dir.keys()) names.push(n)
      ${code} })().then(x => postMessage(x), x => postMessage('failed: ' + x))`])))
    w.onmessage = e => { done(e.data); w.terminate() }
    w.onerror = e => fail(new Error(e.message))
  }), code)
  await t.close()
  return found as any
}

/** A folder for the profiles of this run. */
export const room = () => { const dir = resolve(`.deps/profiles/${process.pid}`); process.on('exit', () => rmSync(dir, { recursive: true, force: true })); return dir }
