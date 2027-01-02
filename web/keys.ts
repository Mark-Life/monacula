// Keys of a browser as `ui` wants them: the numbers of `mac_key` and the bits of `mac_mods`.
export const mac = /Mac|iPhone|iPad/.test(navigator.platform)

export const CODES: Record<string, number> = {
  Tab: 9, Enter: 13, Escape: 27, Backspace: 127, ArrowUp: 63232, ArrowDown: 63233, ArrowLeft: 63234, ArrowRight: 63235,
  Insert: 63271, Delete: 63272, Home: 63273, End: 63275, PageUp: 63276, PageDown: 63277,
}
// The program reads keys as on Linux and Windows. These are the ones that a Mac has instead.
const OF_MAC: Record<string, [string, boolean]> = {
  ArrowLeft: ['Home', false], ArrowRight: ['End', false], ArrowUp: ['Home', true], ArrowDown: ['End', true],
}
export const SIGNS: Record<string, string> = { Equal: '=', Minus: '-', Slash: '/', BracketLeft: '[', BracketRight: ']' }
const CMD = 1, SHIFT = 2, OPTION = 4

export type Key = { code: number, mods: number }

/** Undefined: the browser keeps the key, or it becomes text. */
export function keyOf(e: KeyboardEvent, onMac = mac): Key | undefined {
  const cmd = onMac ? e.metaKey : e.ctrlKey && !e.getModifierState('AltGraph')
  // Copy, paste and cut under their old names: the browser has the clipboard. A Mac does not have them.
  const old = e.key === 'Insert' ? cmd || e.shiftKey : e.key === 'Delete' && e.shiftKey
  if (old && !onMac) return undefined
  const row = e.key === 'ArrowUp' || e.key === 'ArrowDown'
  // To accept, to reject, to open a link: Command on a Mac too. All else there goes by words with Option.
  const answers = e.key === 'Enter' || cmd && e.key === 'Backspace' && e.shiftKey
  const word = onMac && !answers ? e.altKey && !row : cmd
  // With Ctrl, Shift and Backspace the program rejects a change. Option, Shift and Backspace deletes a word.
  const shift = e.shiftKey && !old && !(word && !answers && e.key === 'Backspace') ? SHIFT : 0
  if (onMac && e.metaKey && (e.altKey || e.ctrlKey) && row) {
    return { code: CODES[e.key], mods: shift | OPTION | (e.altKey ? CMD : 0) }
  }
  if (onMac && e.metaKey && OF_MAC[e.key]) {
    const [key, all] = OF_MAC[e.key]
    return { code: CODES[key], mods: shift | (all ? CMD : 0) }
  }
  // The table of the program is that of Linux and Windows. There Alt and an arrow to the side is the way back of the browser.
  const option = e.altKey && (row || cmd && answers) ? OPTION : 0
  if (CODES[e.key]) return { code: CODES[e.key], mods: shift | option | (word ? CMD : 0) }
  const letter = e.key.toLowerCase()
  if (cmd && (letter === 'a' || letter === 'z' || letter === 'y')) return { code: letter.charCodeAt(0), mods: CMD | shift }
  // Ctrl and T, L, F or D belong to the browser: here Alt, on a Mac Control.
  const own = /^Key([TLKRUFGIBEDJ])$/.exec(e.code)?.[1].toLowerCase() ?? SIGNS[e.code]
  if (own && (onMac ? e.ctrlKey : e.altKey && !e.ctrlKey)) {
    return { code: own.charCodeAt(0), mods: CMD | shift }
  }
  return undefined
}
