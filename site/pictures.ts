// bun site/pictures.ts DEMO [NAME...]: draws the pictures of the demo and the cards again, into site/pictures. DEMO is what web/build.sh has written.
// The browser: sh web/check/get.sh chromium
import { resolve } from 'node:path'
import { launch, wait, type Hands } from '../web/check/rig.ts'

type Box = { x: number, y: number, width: number, height: number }
type Theme = 'dark' | 'light'
type Shot = { name: string, part: string, window: [number, number], clip?: Box, scale?: number, quality?: number, act?: (h: Hands) => Promise<unknown> }

const [demo, ...names] = process.argv.slice(2)
const into = `${import.meta.dir}/pictures`
/** The bar above the demo, in one row and in two, and the line with the name of the file. */
const BAR = 38, BARS = 59, NAME = 25
const QUALITY = 0.66, SCALE = 1.6

const SHOTS: Shot[] = [
  { name: 'demo', part: 'code', window: [1136, 640], scale: 1.25, quality: 0.5 },
  { name: 'changes', part: 'changes', window: [680, 700], clip: { x: 0, y: BARS + NAME + 20, width: 680, height: 340 } },
  { name: 'chat', part: 'chat', window: [480, 700], clip: { x: 0, y: BARS + 66, width: 480, height: 340 } },
  { name: 'markdown', part: 'page', window: [480, 700], clip: { x: 0, y: BARS + NAME + 30, width: 480, height: 340 } },
]
const THEMES = ['Dracula', 'Tokyo Night', 'Catppuccin Latte']

const server = Bun.spawn(['bun', `${import.meta.dir}/../web/serve.ts`, resolve(demo!), '0'], { stdout: 'pipe' })
const url = new TextDecoder().decode((await server.stdout.getReader().read()).value).trim()
const browser = await launch('chromium')
const wanted = (name: string) => names.length === 0 || names.includes(name)
const data = (png: Buffer) => `data:image/png;base64,${png.toString('base64')}`

/** Chromium writes the files, so nothing else has to be there. Pictures stand side by side. */
async function write(h: Hands, file: string, pngs: Buffer[], quality = QUALITY) {
  const made = await h.page.evaluate(async ([urls, type, quality]) => {
    const all = await Promise.all(urls.map(async u => createImageBitmap(await (await fetch(u)).blob())))
    const canvas = Object.assign(document.createElement('canvas'), { width: all.reduce((sum, p) => sum + p.width, 0), height: all[0]!.height })
    const pen = canvas.getContext('2d')!
    all.reduce((x, p) => { pen.drawImage(p, x, 0); return x + p.width }, 0)
    return canvas.toDataURL(type, quality).split(',')[1]!
  }, [pngs.map(data), file.endsWith('jpg') ? 'image/jpeg' : 'image/webp', quality] as const)
  await Bun.write(`${into}/${file}`, Buffer.from(made, 'base64'))
  console.log(`${file}: ${Bun.file(`${into}/${file}`).size} bytes`)
}

async function open({ part, window: [width, height], scale = SCALE, act }: Omit<Shot, 'name'>, theme: Theme, label?: string) {
  const h = await browser.open(`${url}/demo.html#${part}`, { viewport: { width, height }, deviceScaleFactor: scale, colorScheme: theme })
  await h.until('globalThis.monacula?.first > 0')
  // The answer and the stream need their time.
  await wait(7000)
  if (label) await h.page.selectOption('#theme', { label })
  await act?.(h)
  await wait(400)
  return h
}

async function take(shot: Shot, theme: Theme) {
  const h = await open(shot, theme)
  await write(h, `${shot.name}-${theme}.webp`, [await h.page.screenshot(shot.clip ? { clip: shot.clip } : {})], shot.quality)
  await h.close()
}

const strips = async (width: number, height: number) => Promise.all(THEMES.map(async name => {
  const h = await open({ part: 'code', window: [1440, 700] }, 'dark', name)
  const png = await h.page.screenshot({ clip: { x: 0, y: BAR + NAME + 4, width, height } })
  await h.close()
  return png
}))

/** What a link to the site shows elsewhere. */
async function card(file: string, title: string, text: string, pictures: string[]) {
  const h = await browser.open('about:blank', { viewport: { width: 1200, height: 630 } })
  await h.page.setContent(`<!doctype html><style>
    body { margin: 0; height: 630px; overflow: hidden; display: grid; grid-template-columns: 430px 1fr; gap: 56px; align-items: center; padding-left: 72px; box-sizing: border-box;
      background: radial-gradient(circle at 85% 40%, #2a3350, #15171c 62%); color: #d9dde6; font: 30px/1.4 system-ui, sans-serif }
    b { display: block; margin-bottom: 22px; font-size: 62px; line-height: 1.08; letter-spacing: -0.03em; color: #fff }
    div { display: flex; width: 900px; height: 520px; overflow: hidden; border: 1px solid #ffffff2e; border-radius: 16px; box-shadow: 0 30px 80px #0009 }
    img { height: 100%; flex: none }
  </style><p><b>${title}</b>${text}</p><div>${pictures.map(p => `<img src="${p}">`).join('')}</div>`)
  await h.run('Promise.all([...document.images].map(i => i.decode()))')
  await write(h, file, [await h.page.screenshot()], 0.84)
  await h.close()
}
const picture = async (file: string) => `data:image/webp;base64,${Buffer.from(await Bun.file(`${into}/${file}`).arrayBuffer()).toString('base64')}`

try {
  for (const theme of ['dark', 'light'] as const) await Promise.all(SHOTS.filter(s => wanted(s.name)).map(s => take(s, theme)))
  const h = await browser.open('about:blank')
  if (wanted('themes')) await write(h, 'themes.webp', await strips(228, 340))
  if (wanted('cards')) {
    await card('card-home.jpg', 'A fast, light code editor', 'Monacula, for macOS, Windows and Linux', [await picture('app-dark.webp')])
    await card('card-demo.jpg', 'Try it in your browser', 'The Monacula demo, with code, changes, a chat and Markdown', [await picture('changes-dark.webp')])
    await card('card-docs.jpg', 'Monacula docs', 'The editor, and its packages for apps in Blood', (await strips(300, 520)).map(data))
  }
} finally {
  await browser.close()
  server.kill()
}
