// What does not come from the usual keys: a phone, a screen reader, an input method, and a person without a mouse.
import { ALT, CTRL, SHIFT, wait, want, type Hands, type launch } from './rig.ts'
import { to } from './parts.ts'

const FIELD = `document.querySelector('main textarea')`
/** As a phone does it: no key, only a place and new words in the field. Without words something goes away. */
export const edit = async (h: Hands, from: number, to: number, words?: string) => {
  // On a slow machine the field still has the words of before.
  await wait(50); await h.calm()
  await h.run(`(() => { ${FIELD}.setSelectionRange(${from}, ${to}); document.execCommand(${words === undefined ? `'delete'` : `'insertText', false, ${JSON.stringify(words)}`}) })()`)
  await wait(50)
}

export async function written(h: Hands) {
  const { type, all, fresh, key, run, copied, put } = h
  const same = async (name: string, text: string) => {
    await wait(50)
    want(name, text, await run(`${FIELD}.value`))
    want(`${name}, in the text`, text, await all())
  }
  await fresh(); await type('abcdef'); await edit(h, 1, 1, 'X'); await same('the browser moves the caret, then a letter', 'aXbcdef')
  await fresh(); await type('say teh now'); await edit(h, 4, 7, 'the'); await same('a word gets another spelling', 'say the now')
  await fresh(); await type('alpha beta'); await edit(h, 0, 6); await same('a selection goes without a key', 'beta')
  await fresh(); await put('日本 😀 é'); await key('v', CTRL); await edit(h, 3, 5, '😁'); await same('a sign for a sign', '日本 😁 é')
  await fresh(); await type('aaaa'); await edit(h, 2, 2, 'a'); await type('b'); await same('the same letter, and the caret behind it', 'aaabaa')
  await fresh(); await type('f('); await edit(h, 1, 2); await same('a letter goes without a key, with its bracket', 'f')
  await fresh(); await type('one two'); await wait(50)
  await run(`${FIELD}.setSelectionRange(4, 7, 'backward')`); await wait(50); want('a selection in the field is one in the text', 'two', await copied())
  await key('ArrowRight', SHIFT); want('and it knows its moving end', 'wo', await copied())
  await fresh(); await type('alpha'); await wait(50)
  // Control and C writes the field again at once, before the browser tells of the selection.
  await run(`(() => { ${FIELD}.setSelectionRange(0, 5); ${FIELD}.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', ctrlKey: true })); document.execCommand('delete') })()`)
  await wait(50); want('a selection that the page has not heard of yet', '', await run(`${FIELD}.value`))
  await fresh(); await type('a b'); await key('f', ALT); await type('bb'); await edit(h, 0, 1); await key('Escape'); await type('!')
  await same('a letter of the search goes without a key', 'a !')
}

export async function leave(h: Hands) {
  const { page, key, type, run, all, fresh } = h
  const here = () => run<string>('document.activeElement.tagName')
  await fresh(); await type('a'); await key('Tab'); await type('b'); want('Tab belongs to the editor', 'a b', (await all()).replace(/ +/, ' '))
  await key('Escape'); await type('c'); await key('Tab'); want('also after Escape and a letter', 'TEXTAREA', await here())
  await key('Escape'); await key('Tab', SHIFT); want('Escape, then Shift and Tab: back to the bar', true, await here() !== 'TEXTAREA')
  await page.locator('main textarea').focus(); await to(h, 'chat'); await key('Tab', SHIFT)
  want('nothing to write: Tab goes on', true, await here() !== 'TEXTAREA')
  const theme = () => run<number>(`document.querySelector('#theme').selectedIndex`)
  const before = await theme()
  await page.locator('#theme').focus()
  for (let i = 0; i < 3; i++) { await key('ArrowDown'); await h.calm() }
  if (process.platform !== 'darwin') want('three keys in the list of themes: three themes on', before + 3, await theme())
  await run(`(() => { const t = document.querySelector('#theme'); t.selectedIndex = ${before}; t.dispatchEvent(new Event('change')); location.hash = 'code' })()`)
  await h.until(`monacula.part === 'code'`); await h.calm(); want('a theme goes along to the next part', before, await theme())
  await page.locator('main textarea').focus()
}

/** A sign that ends a line for some programs, in words for a screen reader. */
export async function hints(browser: Awaited<ReturnType<typeof launch>>, url: string) {
  const h = await browser.open(`${url}/index.html`)
  await h.page.route('**/reply.md.txt', r => r.fulfill({ body: 'one\u2028two\n\nthe end\n' }))
  await h.page.goto(`${url}/demo.html#chat`)
  await h.until(`document.querySelector('#words').textContent.includes('the end')`)
  want('a rare end of a line in the words', '', h.errors.join())
  await h.close()
}
