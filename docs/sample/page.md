# A page you can edit

Monacula shows Markdown as a page, and the page is still plain text. Marks such as `#` and `**` are hidden until your caret is beside them. Type anywhere: several carets, undo, search and the clipboard work as they do in code.

## What you can write

Words can be **bold**, *italic* or ~~struck out~~, and `code` has its own background. Hold Command and click a [link](https://example.com/page) to open it.

- A bullet stands in front of its text, so a long item continues below its first letter.
- [x] Click a box to check it
- [ ] This one is not done yet
  1. Lists can hold other lists
  2. Enter adds the next number

> A quote has a bar at its side. It can have several lines, and hold lists or code.

### Code in color

```typescript
export const greet = (name: string, times = 3) => {
  const line = `Hello, ${name.trim()}!`
  return Array.from({ length: times }, () => line)
}
```

| Key in a table | What it does | Undo steps |
| :--- | --- | ---: |
| `Tab` | moves to the **next** cell | 0 |
| `Enter` | moves to the cell below | 0 |
| A vertical bar | is typed as text: `a \| b` | 1 |

---

Chinese 日本語の文章、中文和标点。 and accents like é fit in the same lines.
