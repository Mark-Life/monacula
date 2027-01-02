// The first page before and after a release, and code that is wider than its box.
import { want, type Hands } from '../../web/check/rig.ts'

type Open = (path: string, options?: object) => Promise<Hands>

/** As each system names itself, and the file that its reader has to see first. */
const SYSTEMS = [
  ['macOS', 'MacIntel', 0, 'Monacula-macos-arm64.zip'],
  ['Windows', 'Win32', 0, 'Monacula-Setup.exe'],
  ['Linux', 'Linux x86_64', 0, 'Monacula-linux-x64.tar.gz'],
] as const
const seen = (h: Hands) => h.run<string[]>(`[...document.querySelectorAll('.files a.button')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map(a => a.getAttribute('href').split('/').at(-1))`)

export async function release(open: Open) {
  const h = await open('/')
  const files = await h.run<string[]>(`[...new Set([...document.querySelectorAll('a')].map(a => a.href).filter(x => x.includes('/releases/download/')))]`)
  const says = await h.run<string>('document.body.innerText'), bar = await h.run<string>(`document.querySelector('.over').innerText`)
  await h.close()
  if (files.length === 0) {
    want('without a release the bar has no download', false, /download/i.test(bar))
    want('and the page says so', true, says.includes('There is no release yet'))
    return
  }
  want('with a release the bar leads to it', true, /download/i.test(bar))
  want('three files and their sums', 4, files.length)
  want('and nothing says that there is none', false, /no release/.test(says))
  for (const [name, platform, fingers, file] of SYSTEMS) {
    const p = await open('/nothing')
    await p.page.addInitScript(({ platform, fingers }) => {
      const put = (key: string, value: unknown) => Object.defineProperty(Navigator.prototype, key, { get: () => value })
      put('platform', platform); put('maxTouchPoints', fingers)
    }, { platform, fingers })
    await p.page.goto(new URL('/', p.page.url()).href)
    want(`the file for ${name} comes first`, file, (await seen(p))[0])
    await p.close()
  }
  const phone = await open('/', { hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 15) Mobile', viewport: { width: 390, height: 844 } })
  want('a phone gets no file of its own', '', await phone.run('document.documentElement.dataset.system'))
  await phone.close()
}

const WIDE = ['/', '/docs/', '/docs/edit/', '/docs/changes/', '/docs/chat/', '/docs/theme/', '/docs/print/', '/docs/find/', '/docs/hints/', '/docs/files/', '/docs/markdown/', '/docs/app/', '/docs/speed/', '/docs/changelog/']
/** On a phone lines are longer than the screen. There the box has to scroll, and a shadow says so. */
export async function wide(open: Open, width: number) {
  const h = await open('/', { viewport: { width, height: 900 } })
  const cut: string[] = [], stuck: string[] = []
  for (const path of WIDE) {
    await h.page.goto(new URL(path, h.page.url()).href)
    const boxes = await h.run<[string, number, string, string][]>(`[...document.querySelectorAll('.code pre')].map(x => [x.textContent.slice(0, 40), x.scrollWidth - x.clientWidth, getComputedStyle(x).overflowX, getComputedStyle(x).backgroundImage])`)
    for (const [text, over, how, shadow] of boxes) if (over > 1) { cut.push(`${path} ${text}: ${over}`); if (how !== 'auto' || !shadow.includes('gradient')) stuck.push(path) }
  }
  if (width > 1000) want(`code of the guides fits at ${width}`, '', cut.join('\n'))
  want(`code that is too wide at ${width} scrolls and shows it`, '', stuck.join())
  await h.close()
}
