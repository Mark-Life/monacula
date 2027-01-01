// bun site/pictures.ts FOLDER: draws the cards that a link to the site shows elsewhere, and docs/site.png. FOLDER is what site/build.sh has written.
// The browser: sh web/check/get.sh chromium
import { resolve } from 'node:path'
import { launch, wait, type Hands } from '../web/check/rig.ts'
import { serve } from './serve.ts'

const into = `${import.meta.dir}/pictures`, root = `${import.meta.dir}/..`
const server = serve(resolve(process.argv[2]!)), url = `http://127.0.0.1:${server.port}`
const browser = await launch('chromium')

type View = { path: string, width: number, height: number, light?: boolean, style?: string, pause?: number }
async function shot<T>({ path, width, height, light = false, style = '', pause = 1500 }: View, take: (h: Hands) => Promise<T>) {
  const h = await browser.open(url + path, { viewport: { width, height }, colorScheme: light ? 'light' : 'dark' })
  if (style) await h.page.addStyleTag({ content: style })
  await wait(pause)
  const taken = await take(h)
  await h.close()
  return taken
}

/** The film has reached the shadow on the wall. */
const SHADOW = 3000
const card = (name: string, path: string, style = '', pause?: number) => shot({ path, width: 1200, height: 630, style, pause }, h => h.page.screenshot({ path: `${into}/${name}.jpg`, type: 'jpeg', quality: 84 }))

try {
  await card('card-home', '/', '.hero { min-height: 0 } .over nav, .say .button, .credit { display: none !important } h1 { font-size: 9rem }', SHADOW)
  await card('card-docs', '/docs/')
  await card('card-demo', '/demo/', '', 4000)
  const size = { width: 1440, height: 900 }
  const four = [{ path: '/', pause: SHADOW }, { path: '/', pause: SHADOW, light: true }, { path: '/docs/find/' }, { path: '/docs/find/', light: true }]
  const pictures = await Promise.all(four.map(v => shot({ ...size, ...v }, h => h.page.screenshot())))
  await shot({ path: '/nothing', width: 1280, height: 800 }, async h => {
    await h.page.setContent(`<style>body { margin: 0; display: grid; grid-template-columns: 1fr 1fr } img { width: 100%; display: block }</style>${pictures.map(p => `<img src="data:image/png;base64,${p.toString('base64')}">`).join('')}`)
    await h.page.screenshot({ path: `${root}/docs/site.png` })
  })
} finally {
  await browser.close()
  server.stop(true)
}
