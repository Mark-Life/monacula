// The hidden field that takes the keys. It holds the lines around the caret, so a screen reader and an input method find them there.
export type Told = { label: string, value: string, from: number, to: number }

/** With nothing to write in, one blank is selected: some browsers copy only then. */
const NOTHING: Told = { label: 'Keys for the text on the screen', value: ' ', from: 0, to: 1 }

export function fieldOf(typed: HTMLTextAreaElement, draft: HTMLElement, write: (s: string) => void, erase: () => void) {
  let before = '', after = ''
  const put = (told: Told | undefined) => {
    const { label, value, from, to } = told ?? NOTHING
    if (typed.value !== value) typed.value = value
    if (typed.selectionStart !== from || typed.selectionEnd !== to) typed.setSelectionRange(from, to)
    if (typed.ariaLabel !== label) typed.ariaLabel = label
    // A tap on text that cannot be changed opens no keyboard.
    typed.inputMode = told ? 'text' : 'none'
    before = value.slice(0, from)
    after = value.slice(to)
  }
  /** What the browser has put between the text before and after the selection. Undefined: it took something away instead. */
  const news = () => typed.value.length < before.length + after.length ? undefined : typed.value.slice(before.length, typed.value.length - after.length)
  const take = () => {
    const s = news()
    before = typed.value.slice(0, typed.value.length - after.length)
    if (s === undefined) erase(); else if (s) write(s)
  }
  let composing = false
  typed.addEventListener('compositionstart', () => { composing = true; draft.hidden = false })
  typed.addEventListener('compositionend', () => { composing = false; draft.hidden = true; draft.textContent = ''; take() })
  typed.addEventListener('input', () => { if (composing) draft.textContent = news() ?? ''; else take() })
  return { put, composing: () => composing }
}
