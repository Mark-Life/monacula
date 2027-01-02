// The app in a page with a store of its own, and how to see what it holds.
import { launch } from '../../../files/web/rig.ts'
import { hands, type Kind } from '../../check/rig.ts'

export type Of = { kind: Kind, url: string, own: { before: string }, profiles: string, pictures?: string }
export type App = Awaited<ReturnType<typeof open>>

/** `name`: the profile, which stays until the end of the check. */
export async function browser(of: Of, name: string, options: object = {}) {
  const b = await launch(of.kind, `${of.profiles}/${name}`, { viewport: { width: 1100, height: 700 }, colorScheme: 'dark', ...options })
  return { ...b, open: (before?: string) => open(b.context, of, before) }
}

async function open(context: Awaited<ReturnType<typeof launch>>['context'], of: Of, before?: string) {
  const page = await context.newPage(), errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  if (before) await page.addInitScript(before)
  const h = hands(page)
  const ready = async () => { await h.until('globalThis.monacula?.first > 0'); await h.calm() }
  /** As `ready`, and the text that this tab had is there. A busy machine may need its time. */
  const back = async () => { await ready(); await h.until(`document.querySelector('main textarea').value.trim()`).catch(() => {}) }
  const load = async () => { await page.goto(of.url); await ready() }
  await load()
  const message = () => h.run<string>(`document.querySelector('#message').hidden ? '' : document.querySelector('#message').textContent`)
  /** A file that is pulled onto the page. */
  const drop = (name: string, text: string) => page.evaluate(([name, text]) => {
    const data = new DataTransfer()
    data.items.add(new File([text!], name!))
    document.querySelector('canvas')!.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }))
  }, [name, text])
  const shot = async (name: string) => { if (of.pictures) { await h.calm(); await page.screenshot({ path: `${of.pictures}/${of.kind}-${name}.png` }) } }
  /** In words: is this to be seen? A box breaks its lines. */
  const shows = async (words: string) => { for (let i = 0; i < 20; i++) if ((await h.words()).replaceAll('\n', ' ').includes(words)) return true; return false }
  return { ...h, page, errors, ready, back, load, message, drop, shot, shows, title: () => page.title() }
}
