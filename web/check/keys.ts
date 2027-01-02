// What the program gets for a key, on a PC and on a Mac. No browser: so the keys of a Mac are checked on Linux too.
import { keyOf } from '../keys.ts'
import { want } from './rig.ts'

// The key as a person presses it, then what comes out. `-`: the browser keeps it.
const PC = `
Enter Enter | Ctrl+Enter cmd+Enter | Ctrl+Alt+Enter cmd+opt+Enter | Shift+Enter shift+Enter
Ctrl+Backspace cmd+Backspace | Ctrl+Shift+Backspace cmd+shift+Backspace | Ctrl+Alt+Shift+Backspace cmd+shift+opt+Backspace
Alt+ArrowUp opt+ArrowUp | Alt+Shift+ArrowDown shift+opt+ArrowDown | Ctrl+ArrowDown cmd+ArrowDown | Ctrl+Alt+ArrowDown cmd+opt+ArrowDown
Ctrl+ArrowLeft cmd+ArrowLeft | Ctrl+Shift+ArrowRight cmd+shift+ArrowRight | Home Home | Ctrl+End cmd+End
Ctrl+a cmd+a | Ctrl+Shift+z cmd+shift+z | Alt+f cmd+f | Ctrl+f - | Ctrl+Insert - | Shift+Delete - | x -`
const MAC = `
Enter Enter | Meta+Enter cmd+Enter | Meta+Alt+Enter cmd+opt+Enter | Alt+Enter Enter
Alt+Backspace cmd+Backspace | Alt+Shift+Backspace cmd+Backspace | Meta+Shift+Backspace cmd+shift+Backspace | Meta+Alt+Shift+Backspace cmd+shift+opt+Backspace
Alt+ArrowUp opt+ArrowUp | Alt+Shift+ArrowDown shift+opt+ArrowDown | Meta+ArrowDown cmd+End | Meta+Alt+ArrowDown cmd+opt+ArrowDown | Meta+Ctrl+ArrowUp opt+ArrowUp
Alt+ArrowLeft cmd+ArrowLeft | Meta+ArrowLeft Home | Meta+Shift+ArrowRight shift+End
Meta+a cmd+a | Meta+Shift+z cmd+shift+z | Ctrl+f cmd+f | Meta+f - | Alt+f - | x -`

const pressed = (keys: string, onMac: boolean) => {
  const held = keys.split('+'), key = held.pop()!, has = (name: string) => held.includes(name)
  return keyOf({ key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, ctrlKey: has('Ctrl'), shiftKey: has('Shift'), altKey: has('Alt'), metaKey: has('Meta'), getModifierState: () => false } as unknown as KeyboardEvent, onMac)
}
const codes = Object.fromEntries(['Enter', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].map(name => [pressed(name, false)!.code, name]))
const name = (key: ReturnType<typeof keyOf>) => key ? [key.mods & 1 && 'cmd', key.mods & 2 && 'shift', key.mods & 4 && 'opt', codes[key.code] ?? String.fromCharCode(key.code)].filter(Boolean).join('+') : '-'

export function keys() {
  for (const [system, table] of [['PC', PC], ['Mac', MAC]] as const) {
    for (const row of table.split(/[|\n]/).map(x => x.trim()).filter(Boolean)) {
      const [keys, wanted] = row.split(' ')
      want(`key on a ${system}: ${keys}`, wanted, name(pressed(keys, system === 'Mac')))
    }
  }
}
