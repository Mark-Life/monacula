# A page you can edit

Monacula shows Markdown as a page, and the page is still the text. The signs of Markdown hide, and come back where your caret is. Type anywhere: carets, undo, search and the clipboard work as they do in code.

## What you can write

Some words are **bold**, some are *italic*, some are ~~gone~~, and `code` stands on its own ground. A [link](https://example.com/page) opens with a click while you hold Command.

- A list has its signs in front of the text, so that a long item goes on below its first letter and not below the sign.
- [x] Click a box to check it
- [ ] This one is still open
  1. Lists go in each other
  2. Enter writes the next number

> A quote has a bar at its side. It can hold more than one row, and lists or code too.

### Code has its colors

```typescript
export const greet = (name: string, times = 3) => {
  const line = `Hello, ${name.trim()}!`
  return Array.from({ length: times }, () => line)
}
```

| Key in a table | What it does | Undo steps |
| :--- | --- | ---: |
| `Tab` | goes to the **next** cell | 0 |
| `Enter` | goes to the cell below | 0 |
| A vertical bar | is a letter in a cell: `a \| b` | 1 |

---

Chinese 日本語の文章、中文和标点。 and accents é stand in the same rows.
