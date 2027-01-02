// The hidden field that takes the keys. It holds the lines around the caret, so a screen reader and an input method find them there, and can change them there.
export type Told = { label: string, value: string, from: number, to: number }

/** With nothing to write in, one blank is selected: some browsers copy only then. */
const NOTHING: Told = { label: 'Keys for the text on the screen', value: ' ', from: 0, to: 1 }

/** `select` has both ends counted from the start of the selection, and is false where nothing can be selected. */
type Act = { ready: () => boolean, write: (s: string) => void, erase: () => void, select: (from: number, to: number) => boolean }

/** What an edit has put in place of `was[from..to]`. The caret is behind it: a phone may first move the caret, or replace a word. */
export function changed(was: Told, now: string, caret: number) {
  const before = was.value.slice(0, was.from), after = was.value.slice(was.to)
  if (caret === now.length - after.length && caret >= before.length && now.startsWith(before) && now.endsWith(after)) return { from: was.from, to: was.to, text: now.slice(before.length, caret) }
  let end = now.length - caret
  if (!was.value.endsWith(now.slice(caret))) for (end = 0; end < Math.min(now.length, was.value.length) && now.at(-1 - end) === was.value.at(-1 - end);) end++
  const most = Math.min(now.length, was.value.length) - end
  let from = 0
  while (from < most && now[from] === was.value[from]) from++
  // Not between the two halves of a sign.
  if (from > 0 && /[\uD800-\uDBFF]/.test(now[from - 1])) from--
  return { from, to: was.value.length - end, text: now.slice(from, now.length - end) }
}

export function fieldOf(typed: HTMLTextAreaElement, draft: HTMLElement, { ready, write, erase, select }: Act) {
  /** What the program knows of the field. */
  let known = NOTHING
  const put = (told: Told = NOTHING) => {
    // A field has no "\r". With as many signs as before, the places stay right.
    const { label, from, to } = told, value = told.value.replace(/\r(?=\n)/g, ' ').replaceAll('\r', '\n')
    if (typed.value !== value) typed.value = value
    if (typed.selectionStart !== from || typed.selectionEnd !== to) typed.setSelectionRange(from, to)
    if (typed.ariaLabel !== label) typed.ariaLabel = label
    // A tap on text that cannot be changed opens no keyboard.
    typed.inputMode = told === NOTHING ? 'none' : 'text'
    known = { label, value, from, to }
  }
  const news = () => changed(known, typed.value, typed.selectionEnd)
  const take = () => {
    const { from, to, text } = news(), was = known
    known = { ...was, value: typed.value, from: typed.selectionStart, to: typed.selectionEnd }
    // One letter before the caret goes as with the key, which may take its bracket along.
    const back = !text && was.from === was.to && to === was.from && [...was.value.slice(from, to)].length === 1
    if (!back && (from !== was.from || to !== was.to)) select(from - was.from, to - was.from)
    if (text) write(text); else if (from < to) erase()
  }
  let composing = false
  typed.addEventListener('compositionstart', () => { composing = true; draft.hidden = false })
  typed.addEventListener('compositionend', () => { composing = false; draft.hidden = true; draft.textContent = ''; if (ready()) take() })
  typed.addEventListener('input', () => { if (composing) draft.textContent = news().text; else if (ready()) take() })
  // A phone moves the caret with its space bar, a screen reader with its own keys.
  const follow = () => {
    const { selectionStart: from, selectionEnd: to } = typed
    if (composing || document.activeElement !== typed || typed.value !== known.value || (from === known.from && to === known.to)) return
    const back = typed.selectionDirection === 'backward', ends = [from - known.from, to - known.from]
    if (select(ends[back ? 1 : 0], ends[back ? 0 : 1])) known = { ...known, from, to }
  }
  document.addEventListener('selectionchange', follow)
  /** Some browsers copy only where something is selected. */
  const lend = <T>(act: () => T): T => {
    const { value, selectionStart: from, selectionEnd: to } = typed
    if (!value) typed.value = ' '
    if (from === to) typed.select()
    try { return act() } finally { if (!value) typed.value = ''; typed.setSelectionRange(from, to) }
  }
  /** What was typed before the program was there. */
  const early = () => { if (typed.value && !composing) take() }
  return { put, early, follow, lend, composing: () => composing }
}
