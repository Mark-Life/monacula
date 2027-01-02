// Keys of a browser for the app, as the numbers and bits of `ui`. Which ones it takes, its own tables say: `web_takes`.
import { CODES, mac, SIGNS, type Key } from '../keys.ts'

const CMD = 1, SHIFT = 2, OPTION = 4, CONTROL = 8, F1 = 63236

/** The letter that the key has. Its place counts where Option makes another sign of it, or the letters are not Latin. */
const letterOf = (e: KeyboardEvent) => {
  const own = e.altKey || e.ctrlKey && mac, place = /^(?:Key|Digit)(.)$/.exec(e.code)?.[1].toLowerCase() ?? SIGNS[e.code]
  // For the tabs by number: in France the row of digits gives them only with Shift. On Windows Alt and the block of digits write a letter.
  if (own && /^(?:Digit|Numpad)/.test(e.code)) return place
  return /^[a-z0-9[\]/,=-]$/i.test(e.key) ? e.key.toLowerCase() : place
}

/** Undefined: the browser keeps the key, or it becomes text. */
export function keyOfApp(e: KeyboardEvent, takes: (key: Key) => boolean): Key | undefined {
  const held = (e.ctrlKey || e.altKey || e.metaKey) && !e.getModifierState('AltGraph')
  const f = Number(/^F(\d+)$/.exec(e.key)?.[1] ?? 0)
  const code = CODES[e.key] ?? (f ? F1 + f - 1 : held ? letterOf(e)?.charCodeAt(0) : undefined)
  if (!code || !mac && e.metaKey) return undefined
  const cmd = mac ? e.metaKey : e.ctrlKey
  const key = { code, mods: (cmd ? CMD : 0) | (e.shiftKey ? SHIFT : 0) | (e.altKey ? OPTION : 0) | (mac && e.ctrlKey ? CONTROL : 0) }
  return takes(key) ? key : undefined
}
