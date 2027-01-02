# Markdown as a page

For a window in a few lines take [markdown-window](../markdown-window/README.md). This page is about what it can do, and about `monacula.markdown` inside an app of your own.

`monacula.markdown` shows Markdown as a formatted page that you can write on. Marks such as `#` and `**` are hidden, except where a caret is. The file stays plain Markdown, byte for byte. Carets, undo, search, clipboard and input methods work as in code: they come from `monacula.editor` and `monacula.view`.

![The app on macOS with the same file, dark and light](page.png)

```sh
# Command and E switches to the source and back, as in the app
.deps/demo --page docs/sample/page.md
```

| On the page | Keys |
|---|---|
| Headings in six sizes, bold, italic, struck out, code, links | Command and B, or I: turns bold or italic on and off, for the selection or the word. Off works on the whole part: with the caret in `two`, `**one two**` loses the stars at both ends |
| Lists with bullets and numbers, checkboxes you can click | Command and K: makes a link, or removes it. The caret goes to where the address belongs |
| Quotes with a bar, horizontal lines | Command and Enter: opens the link at the caret. If there is none, it checks the box in each line with a caret |
| Blocks of code with the colors of their language | Enter in a list: starts the next item, with its number or an empty checkbox. In an empty item it ends the list |
| Tables: [more below](#tables). [Images](#images). HTML stays as it is written | Tab: moves the item, with everything in it, into the one above. Shift and Tab moves it out again. The numbers below are updated |
| Properties at the top of a file, between two lines of `---`, as code | Each of these is one undo step |

On Linux and Windows, use Ctrl instead of Command.

## Which marks you see

| Where a caret or an end of a selection is | What you see |
|---|---|
| In or right beside bold text, a link, or code in a line | The marks of this part, and of the parts around it |
| In a heading | Its `#`, to the left of the page, so the words do not move |
| In an item or a quote | Its `-` instead of the bullet, its `>` beside the bar |
| At a checkbox | `[ ]` instead of the box |
| In a row of a table | The `\|` of this row, in the space between its columns |
| Anywhere else | No marks |

- **The page stays calm.** A line with marks keeps its rows, as long as there is room at the right. If there is not, for example with a long address, it wraps again. The row with the caret stays where it is, and the text around it moves. Only near the top of the text, where there is nothing left to scroll, can the row you clicked move up.
- **While the mouse is held nothing changes.** The marks appear when you let go.
- **No hidden byte is ever skipped.** Signs come before the caret is beside them, so Left and Right go through each, and each step is seen.
- **Delete takes the letter that you see,** as in the source: once the caret is beside a mark, the mark is seen. Command and B takes both ends away.
- **Delete by word** (Option, or Ctrl on Linux and Windows) takes a word with its marks: `**so**`. Before a longer part, such as `**so it is**`, it stops, and the marks are seen. Deleting to the start or the end of a line stops there too, if it would take only one of the marks.
- **A selection by mouse** from one side of a part to the other takes the marks at both ends, or none. One that ends in the middle of a part has one of them: you see it then. What you copy is the source.
- **Find** shows the marks around what it found.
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
| `\|`, typed or pasted | `\\|`, which is a letter. Behind a row that has no `\|` at its end yet, a typed one is the mark, so a table can be written by hand |
| A line break, pasted | `<br>`. One at the very end is left out |
| Lines that all start and end with `\|`. One line only if it has as many cells as the table, and two at least | New rows below this one. The line `\|---\|` of a whole table is left out |
| `\\` right before a `\|` | Gets a blank behind it, so that the `\|` stays a mark. Is that blank deleted, the `\\` goes too |

Each of them is one step of undo. Nothing else of a paste is ever lost. If one end of a selection is between a `\` and its `\|`, both of them go. Control and T on the Mac swaps letters only inside of the text of a cell. With many carets, or a selection over lines, Tab and Enter do what they do in code.

## In your app

A page stands beside the `Code`, `Pane` and `Editor` that an editor of code has too.

```blood
let pane = monacula.view.Pane.page()

// `host` is host_handle() of the window.
let page = monacula.markdown.Page.of(code, monacula.markdown.Type {}, host)

// In the middle, about 70 letters wide at most.
let look = page.look(width)

// Instead of editor.on.
let reply = page.on(mut editor, mut code, mut pane, look, event, now)

// After a change or an event that did not go through page.on.
page.heard(code, mut pane, look, changes)

// Instead of editor.paste, then page.heard. The same goes for page.cut.
let pasted = page.paste(mut editor, mut code, mut pane, look, text)

// When there is time, along with pane.work.
let done = page.work(code, mut pane, look, 65_536)
let inks = monacula.markdown.Inks.of(theme)
monacula.markdown.edit(
    mut v, "pane", code, page, pane, look, theme, inks
) { move e => .At(move e) }
```

- Your `main` provides `monacula.markdown.Letters.Live`, which asks the window how wide words are. Tests take `Letters.Fake`.
- The window has to know the fonts: give those of `monacula.markdown.faces()` to your `ui.app.FontSet`: `fonts.add(f.face, f.spec, f.weight)` for each.
- `Type`: size, line height, letters in a row, the fonts. `letters: 0` uses the whole window.
- `Pane.turn_page` goes from page to source and back: the same line at the top, the same carets.

The full example: [demo/page.blood](../demo/page.blood).

## Links

The package opens nothing. It tells which address was clicked, as it is written in the text:

```blood
// After page.on: Command and a click, or Command and Enter.
if page.take_open() is .Some(address) { ... }

// The address under the pointer.
let hint = page.pointed()

// Over a link or a checkbox: show another pointer.
let hand = page.is_over(code, pane, look)

// Where `#fonts` leads.
let byte = page.heading(code.text(), "fonts")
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
// Scale: pixels for a point.
page.show_pictures(true, scale)

// After each Page.heard. Check an address as you check a link.
for address in page.new_pictures() { ... }

// On screen or near it, with their size in points.
let wants = page.near_pictures(code, pane, look)

// A click on a box that waits, or Command and Enter in its line.
if page.take_picture() is .Some(address) { ... }

// Then draw.
let now: monacula.markdown.Picture = .Sized { w: 1200, h: 520, image }
page.give_picture(code, mut pane, look, address, now)
page.heard(code, mut pane, look, [])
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

For a text that nobody edits, such as an answer of a model, there is `Flow`: all marks hidden, lines of a paragraph joined, tables as a grid. Nothing it has shown changes when more comes. [monacula.chat](../examples/chat/README.md) is made of it. By itself:

```blood
// Fonts, for all flows in a window.
let press = monacula.markdown.Press.of(monacula.markdown.Type {}, host)
let flow = monacula.markdown.Flow.new()

// At the start, and when the width changes.
flow.measure(mut press, text, width)

// After each piece. True: nothing more comes.
flow.grow(mut press, text, false)

// Before a frame: the points that can be seen.
flow.show(mut press, text, 0.0, 900.0)
flow.draw(mut v, press, monacula.markdown.Inks.of(theme), selected, 0.0)
```

`flow.high()` is its height, `flow.at` the letter at a point, `flow.source` and `flow.html` what is copied. What waits while it arrives, and what it reads in another way: [DESIGN.md](../DESIGN.md#text-while-it-arrives).

## Fonts

| System | Font |
|---|---|
| macOS, Windows | Verdana: wide open letters, and much room between them. Chinese and emoji come from the system |
| Linux | DejaVu Sans if it is there, else the usual font of the system. Other letters and emoji come from the fonts of the system: [which ones](systems.md#letters-under-linux) |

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
| Rare marks of Unicode beside `*` and `_` | Count as letters |

How it was checked: [DESIGN.md](../DESIGN.md#markdown). How fast it is: [speed.md](speed.md#a-page-of-markdown).

## Limits

- Styles in HTML keep their marks.
- No animation and no SVG: a GIF shows its first picture. A page shows 4,096 different images at most, the rest stay words.
- A table with more than 1,000 rows or 256 KB stands as it is written, in letters of one width. Keys do what they do in code there.
- Cells do not wrap. A `<br>` is the sign `↵`.
- The line `|---|` is a thin line. Its marks are seen with a caret in it: Left, Right and a click get there, Up and Down go past it.
- A row without a `|` at its start can become something else, as in Markdown: `* |` is an item.
- Bold text or a link over two lines of the file: only the marks in the line of the caret are seen.
- Where Markdown cannot read a style, such as `(a)` in the middle of `x(a)y`, Command and B does nothing.
- A loose `*` right beside a mark can become a mark when the other goes, as in `**a*/ b /*<`. Then the text is still italic, and the key has to be pressed once more.
- No text from right to left.
- A line of the file starts a new row, also inside of a paragraph.
- With a selection or many carets Enter and Tab do in a list what they do in code.
- On Linux without the slanted DejaVu Sans (`fonts-dejavu-extra`) italic text looks like plain text.
- A letter in one paragraph of 100 KB takes 2.2 ms on the M4, a letter in a normal one 0.11 ms.
