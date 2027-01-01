# Markdown as a page

`monacula.markdown` shows a Markdown text as a page that you write on. Each letter of the file stays on the page, the signs (`#`, `**`) in a quiet ink. Carets, undo, search, clipboard and input methods are those of `monacula.editor` and `monacula.view`.

![The same file in a window on macOS, dark and light](page.png)

```sh
.deps/demo --page docs/sample/page.md    # Command and E: the source, and back
```

| On the page | Keys |
|---|---|
| Headings in six sizes, bold, italic, struck out, code, links | Enter in a list: the next item, with its number or an empty checkbox |
| Lists with right indents, numbers, checkboxes as text | Enter in an empty item: the list ends |
| Quotes with a bar, rules | Tab: the item goes into the one above, if there is one. Shift and Tab: out again. Its number follows the item before it, or is 1 |
| Blocks of code with the colors of their language | Each of them is one step of undo |
| Tables and HTML as they are written, in cells | |
| Properties at the top of a file, between two lines of `---`, as code | |

## In your app

A page stands beside the `Code`, `Pane` and `Editor` that an editor of code has too.

```blood
let pane = monacula.view.Pane.page()
let page = monacula.markdown.Page.of(code, monacula.markdown.Type {}, host)        // host: host_handle() of the window

let look = page.look(width)                                                        // in the middle, at most about 70 letters wide
let reply = page.on(mut editor, mut code, mut pane, look, event, now)              // in place of editor.on
page.heard(code, mut pane, look, changes)                                          // after a change or an event that did not go through page.on
let done = page.work(code, mut pane, look, 65_536)                                 // in spare time, beside pane.work
monacula.markdown.edit(mut v, "pane", code, page, pane, look, theme, monacula.markdown.Inks.of(theme)) { move e => .At(move e) }
```

- Your `main` provides `monacula.markdown.Letters.Live`, which asks the window how wide words are. Tests take `Letters.Fake`.
- The window has to know the fonts: add those of `monacula.markdown.faces()` to your `ui.app.FontSet`.
- `Type`: size, line height, letters in a row, the fonts. `letters: 0` uses the whole window.
- `Pane.turn_page` goes from page to source and back: the same line at the top, the same carets.

The full example: [demo/page.blood](../demo/page.blood).

## Text to read, also while it arrives

For a text that nobody edits, such as an answer of a model, there is `Flow`: all signs hidden, lines of a paragraph joined, tables as a grid. Nothing it has shown changes when more comes. [monacula.chat](../examples/chat/README.md) is made of it. By itself:

```blood
let press = monacula.markdown.Press.of(monacula.markdown.Type {}, host)            // fonts, for all flows of a window
let flow = monacula.markdown.Flow.new()
flow.measure(mut press, text, width)                                               // at the start, and for another width
flow.grow(mut press, text, false)                                                  // after each piece; true: nothing more comes
flow.show(mut press, text, 0.0, 900.0)                                             // the points that can be seen, before a frame
flow.draw(mut v, press, monacula.markdown.Inks.of(theme), selected, 0.0)
```

`flow.high()` is its height, `flow.at` the letter at a point, `flow.source` and `flow.html` what is copied. What waits while it arrives, and what it reads in another way: [DESIGN.md](../DESIGN.md#text-while-it-arrives).

## Fonts

| System | Font |
|---|---|
| macOS, Windows | Verdana: wide open letters, and much room between them. Chinese and emoji come from the system |
| Linux | DejaVu Sans, and Noto Sans CJK SC for Chinese, Japanese and Korean, if they are there |

Rows are 1.65 times as high as their letters. That, the width of 70 letters and the font were chosen for people who read with effort.

## What it reads in another way

The reader follows CommonMark 0.31.2, and GitHub for tables, checkboxes, struck out text and plain addresses. On purpose different:

| In the text | Here |
|---|---|
| The address of a link, `[name]: ...`, over several lines | Only on one line |
| `&amp;` and the like | Stay as written |
| A line with only `-` below text | An empty item. In CommonMark it makes the text a heading, so the page would jump while you start a list |
| A line with only `*`, `+` or `1.` below the text of an item | An empty item in that one, not text |
| `- [ ]` without text | A checkbox already |
| Properties: `---` in line 1, a `:` in line 2, and `---` or `...` by line 256 | Code, not a rule and headings |
| A mail address without `<` and `>` | Plain text |
| A table | Its head needs a `\|` |
| More than 8 lists and quotes in each other | The ninth is text |
| A paragraph of more than 255 lines | Read in parts: a style does not go from one part to the next |
| A paragraph of more than 256 KB | No styles |
| Names of links with `ẞ` | `ẞ` is not the same as `ss` |
| Rare signs of Unicode beside `*` and `_` | Count as letters |

How it was checked: [DESIGN.md](../DESIGN.md#markdown). How fast it is: [speed.md](speed.md#a-page-of-markdown).

## Limits

- On the page to edit the signs are always there. Hidden signs, links to click, checkboxes to click, drawn tables and images are to come.
- No text from right to left.
- A line of the file starts a new row, also inside of a paragraph.
- Tab moves one item, not those below it, and the numbers below it stay as they are.
- On Linux emoji are empty boxes. Without the slanted DejaVu Sans (`fonts-dejavu-extra`) italic text looks like plain text.
- A letter in one paragraph of 100 KB takes 1.7 ms on the M4, a letter in a normal one 0.13 ms.
