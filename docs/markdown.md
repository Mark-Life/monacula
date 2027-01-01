# Markdown as a page

`monacula.markdown` shows a Markdown text as a page that you write on. The signs (`#`, `**`) hide, and come back where a caret is. The text stays the file, byte for byte. Carets, undo, search, clipboard and input methods are those of `monacula.editor` and `monacula.view`.

![The app on macOS with the same file, dark and light](page.png)

```sh
.deps/demo --page docs/sample/page.md    # Command and E: the source, and back. So in the app, too
```

| On the page | Keys |
|---|---|
| Headings in six sizes, bold, italic, struck out, code, links | Command and B, I: bold and italic, on and off, for the selection or the word. Off is for the whole part: `**one two**` with the caret in `two` loses both stars |
| Lists with dots and numbers, checkboxes to click | Command and K: makes a link, or takes it away. The caret waits where the address goes |
| Quotes with a bar, rules | Command and Enter: opens the link at the caret, else checks the boxes of the lines with a caret |
| Blocks of code with the colors of their language | Enter in a list: the next item, with its number or an empty checkbox. In an empty item: the list ends |
| Tables: [more below](#tables). [Images](#images). HTML as it is written | Tab: the item goes into the one above with all that is in it. Shift and Tab: out again. The numbers below are counted again |
| Properties at the top of a file, between two lines of `---`, as code | Each of them is one step of undo |

On Linux and Windows it is Ctrl in place of Command.

## Which signs are seen

| Where a caret or an end of a selection is | What is seen |
|---|---|
| In bold text, a link, code in a line, or right beside it | The signs of this part, and of those around it |
| In a heading | Its `#`, left of the page, so the words stay |
| In an item or a quote | Its `-` in place of the dot, its `>` beside the bar |
| At a checkbox | `[ ]` in place of the box |
| In a row of a table | The `\|` of this row, in the free room between its columns |
| Elsewhere | None |

- **The page stays calm.** A line with signs keeps its rows, as long as the words have room at the right. Else it wraps anew, as with a long address. The row of the caret stays where it is then, and the text around it moves. Only near the top of the text, where nothing is left to scroll away, the row you clicked can go up.
- **While the mouse is held nothing changes.** The signs come when you let go.
- **No hidden byte is ever skipped.** Signs come before the caret is beside them, so Left and Right go through each, and each step is seen.
- **Delete takes the letter that you see,** as in the source: once the caret is beside a sign, the sign is seen. Command and B takes both ends away.
- **Delete by word** (Option, or Ctrl on Linux and Windows) takes a word with its signs: `**so**`. Before a longer part, such as `**so it is**`, it stops, and the signs are seen. Deleting to the start or the end of a line stops there too, if it would take only one of the signs.
- **A selection by mouse** from one side of a part to the other takes the signs at both ends, or none. One that ends in the middle of a part has one of them: you see it then. What you copy is the source.
- **Find** shows the signs around what it found.
- `Type { signs: true }` keeps all of them on the page, in a quiet ink.

## Tables

![Tables on the page, dark and light. The caret is in the first row, so its bars are seen](tables.png)

- **A row is always one row,** as in the file. A column is as wide as its longest cell. `:---`, `:-:` and `---:` put its text left, in the middle and right.
- **Without room** the widest columns get the same width, and longer cells end in `…`. The cell with the caret is whole, and moves those right of it in its own row only. If the row goes past the window then, it moves left until the caret is seen.
- **Styles, links and code** are read in each cell by itself. Command and B, I, K work in a cell, and in each cell of a selection.

| Key | In a table |
|---|---|
| Tab, Shift and Tab | The next cell, the one before. A row that lacks the cell gets it. Behind the last cell: a new row |
| Enter | The cell below. In the last row: a new row. In an empty last row: the table ends, and you write below it |
| Enter before the table | An empty line above it |
| Enter before the first `\|` of a row, behind its last one | A new row above, below |
| Up, Down | The text of the cell above, below, and out of the table at its ends |
| Home, End | The text of the cell first, then the row |
| Backspace at the start of a cell, Delete at its end | Only the caret moves, over the `\|`. Backspace in an empty row takes the row away |
| Delete with a selection over cells of one row | Their text goes, the `\|` stay. Only a `\|` selected: that one goes |

| Comes into a cell | In the file |
|---|---|
| `\|`, typed or pasted | `\\|`, which is a letter. Behind a row that has no `\|` at its end yet, a typed one is the sign, so a table can be written by hand |
| A line break, pasted | `<br>`. One at the very end is left out |
| Lines that all start and end with `\|`. One line only if it has as many cells as the table, and two at least | New rows below this one. The line `\|---\|` of a whole table is left out |
| `\\` right before a `\|` | Gets a blank behind it, so that the `\|` stays a sign. Is that blank deleted, the `\\` goes too |

Each of them is one step of undo. Nothing else of a paste is ever lost. If one end of a selection is between a `\` and its `\|`, both of them go. Control and T on the Mac swaps letters only inside of the text of a cell. With many carets, or a selection over lines, Tab and Enter do what they do in code.

## In your app

A page stands beside the `Code`, `Pane` and `Editor` that an editor of code has too.

```blood
let pane = monacula.view.Pane.page()
let page = monacula.markdown.Page.of(code, monacula.markdown.Type {}, host)        // host: host_handle() of the window

let look = page.look(width)                                                        // in the middle, at most about 70 letters wide
let reply = page.on(mut editor, mut code, mut pane, look, event, now)              // in place of editor.on
page.heard(code, mut pane, look, changes)                                          // after a change or an event that did not go through page.on
let pasted = page.paste(mut editor, mut code, mut pane, look, text)                // in place of editor.paste, then page.heard; page.cut likewise
let done = page.work(code, mut pane, look, 65_536)                                 // in spare time, beside pane.work
monacula.markdown.edit(mut v, "pane", code, page, pane, look, theme, monacula.markdown.Inks.of(theme)) { move e => .At(move e) }
```

- Your `main` provides `monacula.markdown.Letters.Live`, which asks the window how wide words are. Tests take `Letters.Fake`.
- The window has to know the fonts: add those of `monacula.markdown.faces()` to your `ui.app.FontSet`.
- `Type`: size, line height, letters in a row, the fonts. `letters: 0` uses the whole window.
- `Pane.turn_page` goes from page to source and back: the same line at the top, the same carets.

The full example: [demo/page.blood](../demo/page.blood).

## Links

The package opens nothing. It tells which address was clicked, as it is written in the text:

```blood
if page.take_open() is .Some(address) { ... }      // after page.on: a click with Command, or Command and Enter
let hint = page.pointed()                          // the address under the pointer
let hand = page.is_over(code, pane, look)          // a link or a checkbox: another pointer
let byte = page.heading(code.text(), "fonts")      // where `#fonts` goes
```

The text decides what an address is, so let only few through. [The app](../app/README.md#markdown) gives `http`, `https` and `mailto` to the system, opens paths beside the file as tabs, and refuses all else. It never runs anything.

## Images

![A page with a picture of the folder, and one from the web that waits](pictures.png)

An image on a line of its own stands on the page: as wide as the rows at most, and 440 points high at a text size of 16. It is never larger than it is. Its words stand below it, and a screen reader says them. With a caret there you see the source, in the same place: nothing moves.

| Where the image is | What is seen |
|---|---|
| Alone in its line, also in an item, a quote or a task, also as the words of a link | The picture |
| In a line of words, in a cell, in a heading, two in one line, `![words][name]`, HTML | Its words, as written |

**The package loads nothing.** Without `show_pictures` all images are words. That is so in the demo, here and in a browser. With it, the page gives each address once, and takes an answer:

```blood
page.show_pictures(true, scale)                        // scale: pixels for a point
for address in page.new_pictures() { ... }             // after each Page.heard; check it as you check a link
let wants = page.near_pictures(code, pane, look)       // on screen or near it, with their size in points
if page.take_picture() is .Some(address) { ... }       // a click on a box that waits, or Command and Enter in its line
page.give_picture(code, mut pane, look, address, .Sized { w: 1200, h: 520, image })
page.heard(code, mut pane, look, [])                   // then draw
```

| `Picture` | |
|---|---|
| `.Comes` | A quiet box with the address |
| `.Waits("Click to load")` | The same, with these words. A click is told to you |
| `.Fails("There is no such file")` | The same, without a click |
| `.Sized { w, h, image }` | The size in pixels. `image` comes from `Window.upload_image`, or is `ui.ImageId.none()` until you have it |

The size may come late: the line at the top of the window stays, and so does the line of the caret. Give all sizes early, and pixels only for what is near. [The app](../app/README.md#images) does it in [app/gallery.blood](../app/gallery.blood).

In [chat answers](../examples/chat/README.md) an image is its words, as a link. Nothing loads it.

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

- Styles in HTML keep their signs.
- No animation and no SVG: a GIF shows its first picture. A page shows 4,096 different images at most, the rest stay words.
- A table with more than 1,000 rows or 256 KB stands as it is written, in letters of one width. Keys do what they do in code there.
- Cells do not wrap. A `<br>` is the sign `↵`.
- The line `|---|` is a thin line. Its signs are seen with a caret in it: Left, Right and a click get there, Up and Down go past it.
- A row without a `|` at its start can become something else, as in Markdown: `* |` is an item.
- Bold text or a link over two lines of the file: only the signs in the line of the caret are seen.
- Where Markdown cannot read a style, such as `(a)` in the middle of `x(a)y`, Command and B does nothing.
- A loose `*` right beside a sign can become a sign when the other goes, as in `**a*/ b /*<`. Then the text is still italic, and the key has to be pressed once more.
- No text from right to left.
- A line of the file starts a new row, also inside of a paragraph.
- With a selection or many carets Enter and Tab do in a list what they do in code.
- On Linux emoji are empty boxes. Without the slanted DejaVu Sans (`fonts-dejavu-extra`) italic text looks like plain text.
- A letter in one paragraph of 100 KB takes 2.1 ms on the M4, a letter in a normal one 0.14 ms.
