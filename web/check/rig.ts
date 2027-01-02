// A browser without a window, and hands for it: keys, mouse, wheel, touch and a clipboard without any permission.
import { resolve } from 'node:path'
import type { BrowserContextOptions, Page } from 'playwright'

const home = resolve('.deps/browsers')
process.env.PLAYWRIGHT_BROWSERS_PATH ??= `${home}/programs`
const playwright = (await import(`${home}/node_modules/playwright/index.js`)).default as typeof import('playwright')
export type Kind = 'chromium' | 'firefox' | 'webkit'

export const CTRL = 2, SHIFT = 8, ALT = 1, META = 4
const mac = process.platform === 'darwin'

/** The keys of the checks are those of Linux and Windows. A Mac has others for the same: web/keys.ts. */
const local = (name: string, modifiers: number): [string, number] => {
  if (!mac) return [name, modifiers]
  const shift = modifiers & SHIFT
  const letter = name.length === 1
  if (modifiers & CTRL && modifiers & ALT) return [name, META | ALT | shift]
  if (modifiers & CTRL) return name === 'y' ? ['z', META | SHIFT] : name === 'Home' ? ['ArrowUp', META | shift] : [name, (letter || name === 'Enter' || name === 'Backspace' && shift ? META : ALT) | shift]
  if (modifiers & ALT && (letter || name === 'Equal' || name === 'Minus')) return [name, CTRL | shift]
  if (name === 'Home' || name === 'End') return [name === 'Home' ? 'ArrowLeft' : 'ArrowRight', META | shift]
  return [name, modifiers]
}
const held = (modifiers: number) => [[CTRL, 'Control'], [ALT, 'Alt'], [META, 'Meta'], [SHIFT, 'Shift']].filter(([bit]) => modifiers & bit as number).map(([, name]) => name as string)

let steps = 0, bad = 0
export const want = (name: string, expected: unknown, found: unknown) => {
  steps++
  if (expected === found) console.log(`ok    ${name}`)
  else { bad++; console.log(`WRONG ${name}: wanted ${JSON.stringify(expected)}, found ${JSON.stringify(found)}`) }
}
export const score = () => ({ steps, bad })
export const wait = (ms: number) => Bun.sleep(ms)

export async function launch(kind: Kind) {
  const browser = await playwright[kind].launch()
  const open = async (url: string, options: BrowserContextOptions = {}, before?: string) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', ...options })
    if (before) await context.addInitScript(before)
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(url)
    return { ...hands(page), page, errors, close: () => context.close() }
  }
  return { open, version: browser.version(), close: () => browser.close() }
}
export type Hands = Awaited<ReturnType<Awaited<ReturnType<typeof launch>>['open']>>

export function hands(page: Page) {
  const run = <T = any>(code: string): Promise<T> => page.evaluate(code)
  const until = async (test: string) => { for (let i = 0; i < 200; i++) { if (await run(test)) return; await wait(50) } throw new Error(`never: ${test}`) }
  /** The page has drawn what it knows. */
  const calm = () => run('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 5))))')
  const key = async (usual: string, modifiers = 0) => {
    const [name, all] = local(usual, modifiers)
    await page.keyboard.press([...held(all), name.length === 1 ? `Key${name.toUpperCase()}` : name].join('+'))
  }
  const type = (s: string) => page.keyboard.type(s)
  const click = async (x: number, y: number, times = 1, modifiers = 0) => {
    const names = held(modifiers)
    for (const name of names) await page.keyboard.down(name)
    await page.mouse.click(x, y, { clickCount: times })
    for (const name of names) await page.keyboard.up(name)
  }
  const wheel = async (x: number, y: number, by: number) => { await page.mouse.move(x, y); await page.mouse.wheel(0, by); await wait(60); await calm() }

  // The clipboard through a field and the keys of the browser, as a person would do it: a page that asks for the clipboard needs a permission.
  const helper = async (act: () => Promise<unknown>, read: string) => {
    await run(`(() => {
      const t = document.createElement('textarea'), on = (name, f) => t.addEventListener(name, e => { f(e.clipboardData); e.preventDefault() })
      t.id = 'helper'; t.value = ' '
      on('copy', d => d.setData('text/plain', t.text)); on('paste', d => { t.text = d.getData('text/plain'); t.html = d.getData('text/html') })
      document.body.append(t); t.select()
    })()`)
    await act()
    const found = await run<string>(read)
    await run(`helper.remove(); document.querySelector('main textarea').focus()`)
    return found
  }
  const put = (s: string) => helper(async () => { await page.evaluate(s => { Object.assign(document.querySelector('#helper')!, { text: s }) }, s); await key('c', CTRL) }, `''`)
  const board = (read = 'helper.text') => helper(() => key('v', CTRL), read)
  const copied = async () => { await put('nothing was copied'); await key('c', CTRL); return board() }
  const all = async () => { await key('a', CTRL); return copied() }
  const fresh = async () => { await key('a', CTRL); await key('Backspace') }
  /** What a screen reader finds: 200 ms after the last picture, and one of a caret that blinks may come between. */
  const words = async () => { await wait(450); return run<string>(`[...document.querySelectorAll('#words > *')].map(x => x.textContent).join('\\n')`) }
  return { run, until, calm, key, type, click, wheel, put, board, copied, all, fresh, words }
}
