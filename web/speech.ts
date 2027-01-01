// What a screen reader gets: the words that the demo gives its own nodes, as hidden elements. The field with the caret is that of `field.ts`.

/** `tree`: see `web_tree`. One element for each line, and an element stays when its words do. `press` is for a button. */
export function showWords(list: HTMLElement, tree: string, press: (id: bigint) => void) {
  const lines = tree.split('\n').slice(0, -1)
  lines.forEach((line, i) => {
    const [, kind, id, words] = /^(.)(\d+) (.*)$/s.exec(line)!
    const tag = kind === 'b' ? 'BUTTON' : 'P'
    let at = list.children[i] as HTMLElement | undefined
    if (at?.tagName !== tag) {
      const made = document.createElement(tag)
      made.tabIndex = -1
      if (at) at.replaceWith(made); else list.append(made)
      at = made
    }
    if (at.textContent !== words) at.textContent = words
    at.onclick = kind === 'b' ? () => press(BigInt(id)) : null
  })
  while (list.children.length > lines.length) list.lastChild!.remove()
}
