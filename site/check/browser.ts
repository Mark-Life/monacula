// The site as a reader has it: in a browser without a window, with the headers that Cloudflare will send.
import { launch, score, wait, want, type Hands, type Kind } from '../../web/check/rig.ts'
import { weakTexts } from './contrast.ts'
import { films } from './films.ts'
import { sounds } from './sounds.ts'
import { framed, toEditor } from './framed.ts'
import { release, wide } from './looks.ts'
import { serve } from '../serve.ts'

const DARK = 'rgb(13, 9, 8)'
const PAGES = ['/', '/docs/', '/docs/edit/', '/docs/speed/', '/docs/find/', '/docs/app/', '/demo/', '/nothing']
const median = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)] ?? NaN
/** What came over the line: path and bytes. */
const fetched = (h: Hands) => h.run<[string, number][]>(`[...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].map(x => [new URL(x.name).pathname, x.transferSize])`)

/** What the editor on the first page shows in its lower corner, and what the page has there. */
const grounds = (h: Hands) => h.run<[number[], number[]]>(`(() => {
  const at = document.querySelector('.editor canvas'), pen = new OffscreenCanvas(1, 1).getContext('2d')
  pen.fillStyle = getComputedStyle(document.body).backgroundColor
  pen.fillRect(0, 0, 1, 1)
  return [[...at.getContext('2d').getImageData(at.width - 40, at.height - 4, 1, 1).data], [...pen.getImageData(0, 0, 1, 1).data]]
})()`)
const themeOf = (h: Hands) => h.page.frameLocator('#demo-frame').locator('#theme').evaluate(x => (x as HTMLSelectElement).selectedOptions[0]!.text)

/** On a phone one word opens the links and the buttons of the film. */
async function phoneMenu(open: (path: string, options?: object) => Promise<Hands>, small: object) {
  for (const [path, has] of [['/', 'Docs,GitHub,Pause,Sound'], ['/nothing', 'Docs,GitHub,Sound']] as const) {
    const h = await open(path, small)
    await h.page.getByRole('button', { name: 'Menu' }).click()
    want(`${path}: the menu has the links and the buttons`, has, await h.run(`[...document.querySelectorAll('#menu :is(a, button)')].filter(e => e.checkVisibility()).map(e => e.textContent).join()`))
    if (path === '/') {
      await h.page.getByRole('button', { name: 'Pause or play' }).click()
      want('its button stops the film', 'Play', await h.page.locator('#menu [data-pause]').textContent())
    }
    await h.page.keyboard.press('Escape')
    want('Escape closes it', false, await h.page.locator('#menu').isVisible())
    await h.close()
  }
}

/** The logo, the name and the links of the bar have one size and one place on all pages. */
async function sameBar(open: (path: string, options?: object) => Promise<Hands>) {
  for (const width of [1920, 1440, 390]) {
    const h = await open('/', { viewport: { width, height: 900 } }), found = new Set<string>()
    for (const path of PAGES) {
      await h.page.goto(new URL(path, h.page.url()).href)
      found.add(await h.run(`JSON.stringify([...document.querySelectorAll('.brand, .brand-mark')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round) }))`))
    }
    want(`${width}: the logo has one size and place on all pages`, 1, found.size)
    if (found.size > 1) console.log([...found].join('\n'))
    await h.close()
  }
}

export async function checkBrowser(folder: string, kind: Kind, pictures?: string) {
  const server = serve(folder), url = `http://127.0.0.1:${server.port}`
  const browser = await launch(kind)
  console.log(`${kind} ${browser.version}`)
  const open = async (path: string, options = {}) => {
    const h = await browser.open(url + path, { viewport: { width: 1440, height: 900 }, colorScheme: 'dark', ...options })
    h.page.on('console', m => { if (m.type() === 'error' && !/404|Prefetch request denied: URL must be secure/.test(m.text())) h.errors.push(m.text()) })
    return h
  }
  try {
    const h = await open('/')
    await wait(500)
    const came = await fetched(h)
    want('the first page brings no demo', '', came.map(([p]) => p).filter(p => /^\/demo|wasm/.test(p)).join())
    want('and one film', '/films/stairs.mp4', came.map(([p]) => p).filter(p => p.startsWith('/films/')).join())
    console.log(`note  first page: ${came.length} requests, ${came.reduce((sum, [, n]) => sum + n, 0)} bytes with their headers`)

    // Safari goes to links with Option only.
    await h.page.keyboard.press(kind === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab')
    want('the first key leads past the bar', 'Skip to content', await h.run('document.activeElement.textContent'))
    await h.page.keyboard.press('Enter')
    want('and into the page', 'content', await h.run('document.activeElement.id'))
    await toEditor(h)
    want('the program is there before the editor is, for all who have no script', true, await h.run(`document.querySelector('.still').textContent.includes('pub fn main()')`))
    await h.page.locator('.editor canvas').click({ position: { x: 700, y: 120 } })
    await h.page.keyboard.press('ControlOrMeta+KeyA'); await h.page.keyboard.press('Backspace'); await h.page.keyboard.type('on the first page'); await wait(100)
    want('the editor runs on the first page', 'on the first page', await h.page.locator('.editor textarea').inputValue())
    const [there, here] = await grounds(h)
    want('its ground is that of the page', here.join(), there.join())
    const parts = h.page.getByRole('tablist', { name: 'Parts of the editor' })
    const held = Promise.withResolvers<void>()
    await h.page.route('**/changes.wasm', async r => { await held.promise; await r.continue() })
    const canvas = h.page.locator('.editor canvas')
    await parts.getByRole('tab', { name: 'Diff' }).click()
    want('a tab that still loads takes the old part away at once', 'false,true', [await canvas.isVisible(), await parts.getByRole('tab', { name: 'Diff' }).getAttribute('aria-selected')].join())
    held.resolve()
    await h.until(`monacula.part === 'changes'`)
    want('and then shows its own', true, await canvas.isVisible())
    await h.page.unroute('**/changes.wasm')
    for (const [name, part] of [['Diff', 'changes'], ['Chat', 'chat'], ['Markdown', 'page']] as const) {
      await h.page.keyboard.press('Escape')
      await parts.getByRole('tab', { name }).click()
      await h.until(`monacula.part === '${part}'`)
      want(`the tab ${name}`, 'true', await parts.getByRole('tab', { name }).getAttribute('aria-selected'))
    }
    await h.page.keyboard.press('ArrowRight')
    await h.until(`monacula.part === 'code'`)
    want('the arrows go round the tabs', 'Code', await h.run('document.activeElement.textContent'))
    const bench = () => h.run<string>(`[...document.querySelectorAll('.bench')].filter(x => x.checkVisibility({ visibilityProperty: true })).map(x => x.querySelector('h3').textContent).join()`)
    const first = await bench()
    await h.page.getByRole('tab', { name: 'Memory' }).click()
    want('a tab shows its comparison, and no other', 'Memory with a small file', await bench())
    want('and leaves the editor as it is', 'code', await h.run('monacula.part'))
    await h.page.keyboard.press('ArrowRight')
    want('the arrow keys go round', first, await bench())
    want('with the focus on the tab', 'Color', await h.run('document.activeElement.textContent'))
    const middle = async (of: string) => { await h.run(`document.documentElement.style.scrollBehavior = 'auto', document.querySelector('${of}').scrollIntoView({ block: 'center' })`); await wait(100) }
    await h.page.locator('.editor canvas').click({ position: { x: 700, y: 120 } })
    await h.page.keyboard.press('ArrowRight')
    want('the arrow keys stay in the editor while one writes there', 'code', await h.run('monacula.part'))
    await middle('#versus')
    await h.page.keyboard.press('ArrowRight')
    want('without a press the arrow keys turn the comparisons on the screen', 'Find 1,000 changes in a million lines', await bench())
    await h.run('document.activeElement.blur()'); await middle('#try')
    await h.page.keyboard.press('ArrowRight')
    await h.until(`monacula.part === 'changes'`)
    want('and the parts of the editor, when those are on the screen', 'Find 1,000 changes in a million lines', await bench())
    want('no errors there', '', h.errors.join('\n'))

    await h.page.goto(`${url}/demo/`)
    await h.page.frameLocator('#demo-frame').locator('#theme option').first().waitFor({ state: 'attached' })
    want('the demo runs on its page without a press, in the dark', 'Monacula Dark', await themeOf(h))
    await h.page.goto(`${url}/docs/find/`)
    want('the key of the search has the name of this system', process.platform === 'darwin' ? '⌘K' : 'Ctrl K', await h.run(`[...document.querySelectorAll('.find kbd')].filter(x => x.checkVisibility()).map(x => x.textContent).join('') || getComputedStyle(document.querySelector('.find'), '::after').content.replaceAll('"', '')`))
    want('code has colors', true, await h.run(`new Set([...document.querySelectorAll('.code code span')].map(x => getComputedStyle(x).color)).size > 3`))
    await h.until(`performance.getEntriesByType('resource').some(x => x.name.endsWith('.wasm'))`)
    await wait(300)
    await h.page.keyboard.press('ControlOrMeta+KeyK')
    await h.page.getByPlaceholder(/search/i).waitFor({ state: 'visible' })
    await h.page.keyboard.type('undo')
    await h.until(`document.querySelector('.hit')`)
    await h.page.keyboard.press('Escape')
    await h.page.getByPlaceholder(/search/i).waitFor({ state: 'hidden' })
    await h.page.keyboard.press('ControlOrMeta+KeyK')
    await h.page.getByPlaceholder(/search/i).waitFor({ state: 'visible' })
    await h.page.keyboard.type('input methods')
    want('a second search takes the place of the first', 'input methods', await h.page.getByPlaceholder(/search/i).inputValue())
    await h.until(`document.querySelector('.hit')`)
    await h.page.keyboard.press('Enter')
    await h.page.waitForURL('**/docs/edit/#input-methods-screen-readers-keys')
    want('the search finds a place', '/docs/edit/#input-methods-screen-readers-keys', await h.run('location.pathname + location.hash'))
    await h.until(`(top => top > 0 && top < innerHeight)(document.querySelector('#input-methods-screen-readers-keys').getBoundingClientRect().top)`)
    want('no errors in the docs', '', h.errors.join('\n'))
    await h.close()

    const small = { viewport: { width: 360, height: 740 }, hasTouch: true }
    for (const path of PAGES) {
      const p = await open(path, small)
      want(`${path} fits a phone`, 360, await p.run('document.documentElement.scrollWidth'))
      want('and no button lies on code', 0, await p.run(`[...document.querySelectorAll('.copy')].filter(b => b.getBoundingClientRect().bottom > b.parentElement.querySelector('code').getBoundingClientRect().top).length`))
      await p.close()
    }
    for (const width of [1440, 1024, 390]) await wide(open, width)
    await framed(open, kind)
    await sameBar(open)
    await films(open)
    await sounds(open, kind)
    await release(open)

    await phoneMenu(open, small)
    const menu = await open('/docs/find/', small)
    await menu.page.getByRole('button', { name: 'Menu' }).click()
    want('the menu opens on a phone', true, await menu.page.getByRole('link', { name: 'Files and drafts' }).isVisible())
    await menu.close()

    for (const path of PAGES.slice(0, 7)) {
      const p = await open(path, { colorScheme: 'light' })
      want(`${path} is dark on a light system`, DARK, await p.run('getComputedStyle(document.body).backgroundColor'))
      want('with no button for a theme', 0, await p.page.getByRole('button', { name: /^(Light|Dark)$/ }).count())
      want('and can be read', '', await p.page.evaluate(weakTexts))
      await p.close()
    }

    if (pictures) for (const [name, path] of [['first', '/'], ['docs', '/docs/find/']] as const) {
      const p = await open(path)
      await wait(300)
      await p.page.screenshot({ path: `${pictures}/${name}.png`, fullPage: name === 'first' })
      await p.close()
    }

    const times: number[][] = []
    for (let i = 0; i < 9; i++) {
      const p = await open('/')
      await wait(200)
      times.push(await p.run(`[performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? NaN, performance.getEntriesByType('navigation')[0].loadEventEnd]`))
      await p.close()
    }
    console.log(`time  first page, this machine, median of 9: first words ${median(times.map(t => t[0]!)).toFixed(0)} ms, all loaded ${median(times.map(t => t[1]!)).toFixed(0)} ms`)
  } finally {
    await browser.close()
    server.stop(true)
  }
  const { steps, bad } = score()
  console.log(`${steps - bad} of ${steps} right`)
  return bad === 0
}
