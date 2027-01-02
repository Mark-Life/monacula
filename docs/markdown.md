# Markdown as a page

`monacula.markdown` shows Markdown as a formatted page that you can edit. Marks such as `#` and `**` are hidden until your caret is beside them. The file stays plain Markdown, and multiple carets, undo, search and the clipboard work as they do in code.

![The same file in the dark and the light theme](page.png)

| You want | Take |
|---|---|
| A window with a page, in a few lines | [markdown-window](../markdown-window/README.md) |
| A page inside your own app | [In your app](#in-your-app) |
| Text that nobody edits, such as the answer of a model | [Read-only text](#read-only-text) |
| To try it first | [Build the demo](demo.md), then run `.deps/demo --page docs/sample/page.md` |

## In your app

The page works with the same `Code`, `Pane` and `Editor` as a code editor. If you do not have them yet, start with [the editor alone](../examples/edit/README.md#the-editor-alone).

```blood
let pane = monacula.view.Pane.page()

// `host` is w.host_handle(), where `w` is the window you get in `turn`.
let page = monacula.markdown.Page.of(code, monacula.markdown.Type {}, host)

// Centers the page, about 70 letters wide at most.
let look = page.look(width)

// Instead of editor.on.
let reply = page.on(mut editor, mut code, mut pane, look, event, now)

// After a change or an event that did not go through page.on.
page.heard(code, mut pane, look, changes)

// Instead of editor.paste, then page.heard. The same goes for page.cut.
let pasted = page.paste(mut editor, mut code, mut pane, look, text)

// In each `turn`, along with pane.work: lays out the rest in small steps.
let done = page.work(code, mut pane, look, 65_536)

// Draw.
let inks = monacula.markdown.Inks.of(theme)
monacula.markdown.edit(
    mut v, "pane", code, page, pane, look, theme, inks
) { move e => .At(move e) }
```

It also needs:

1. **The widths of words.** Provide `monacula.markdown.Letters.Live` in `main`, or `Letters.Fake` in tests.
2. **Fonts.** For each `f` in `monacula.markdown.faces()`, call `fonts.add(f.face, f.spec, f.weight)` on your `ui.app.FontSet`.

| To change | Use |
|---|---|
| Text size, line height, fonts | `Type { size_pt, line_height, faces }` |
| Width of the page | `Type { letters: 90 }`, or `0` for the whole window |
| Always show the marks | `Type { signs: true }` |
| Any of these later, such as zoom | `page.set_type`, then `pane.restyle` and `page.heard` |
| Switch between page and source | `pane.turn_page`, then `page.heard`. The scroll position and the carets stay |

Full example: [demo/page.blood](../demo/page.blood). The dependencies are in [markdown](../markdown/README.md).

## Links

The page never opens a link. It gives you the address as written in the text:

```blood
// After page.on: Command and a click, or Command and Enter.
if page.take_open() is .Some(address) { ... }

// The address under the pointer. Needs pane.hovers = true.
let hint = page.pointed()

// Over a link or a checkbox: show another pointer.
let hand = page.is_over(code, pane, look)

// The line of the heading that `#fonts` leads to, if there is one.
let line = page.heading(code.text(), "fonts")
```

The address can be anything, so open only kinds you trust. [The Monacula editor](../app/README.md#markdown) passes `http`, `https` and `mailto` to the system and opens paths beside the file in tabs. It refuses the rest.

## Images

![A page with an image from the folder, and one from the web that waits for a click](pictures.png)

Images show as text until you call `show_pictures`. The page never loads them: it gives you addresses, and you give it pictures.

```blood
// Scale: pixels for a point.
page.show_pictures(true, scale)

// After each page.heard. Check an address as you check a link.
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

| `Picture` | What the reader sees |
|---|---|
| `.Comes` | A box with the address, while you load it |
| `.Waits("Click to load")` | A box with your words and the address. `take_picture` reports the click |
| `.Fails("There is no such file")` | The same box, without the click |
| `.Sized { w, h, image }` | The picture. `w` and `h` are in pixels, `image` comes from `Window.upload_image` |

Give each size as soon as you know it, with `ui.ImageId.none()` as the image. Upload pixels only for what `near_pictures` returns. [app/gallery.blood](../app/gallery.blood) does both.

Only an image alone on its line becomes a picture. It may be in a list, a quote or a link. In a sentence, a heading or a table cell it stays text, and so do `![words][name]` and HTML images.

## Read-only text

`Flow` shows Markdown that nobody edits, also while it still arrives. What is already on screen does not change when more text comes. For a whole chat with code and diffs, take [monacula.chat](../examples/chat/README.md), which is built on it.

```blood
// Fonts, for all flows in a window.
let press = monacula.markdown.Press.of(monacula.markdown.Type {}, host)
let flow = monacula.markdown.Flow.new()

// At the start, and when the width changes.
flow.measure(mut press, text, width)

// After each piece. True: nothing more comes.
flow.grow(mut press, text, false)

// Before each frame: the visible part, from 0 to 900 points.
flow.show(mut press, text, 0.0, 900.0)
flow.draw(mut v, press, monacula.markdown.Inks.of(theme), selected, 0.0)
```

| Call | Gives you |
|---|---|
| `flow.high()` | The height |
| `flow.at` | The letter at a point |
| `flow.link` | The address of the link at a point |
| `flow.source`, `flow.html` | The selection as Markdown or HTML, to copy |

[DESIGN.md](../DESIGN.md#text-while-it-arrives) lists what waits until it is complete, such as a table row.

## Keys

On Linux and Windows, use Ctrl instead of Command.

| Key | What it does |
|---|---|
| Command and B, or I | Turns bold or italic on or off, for the selection or the word |
| Command and K | Makes a link, or removes it. The caret moves to where the address goes |
| Command and Enter | Opens the link at the caret. Without a link, checks the box in the line |
| Enter in a list | Starts the next item. In an empty item it ends the list |
| Tab, Shift and Tab in a list | Moves the item in or out, with everything inside it. Numbers update |

A click checks a checkbox. In lists and tables, with multiple carets or a selection over several lines, Enter and Tab work as they do in code.

## Which marks you see

| Where your caret is | What you see |
|---|---|
| In or beside bold text, a link or inline code | Its marks |
| In a heading | Its `#`, left of the text |
| In a list item or a quote | `-` instead of the bullet, `>` beside the bar |
| At a checkbox | `[ ]` instead of the box |
| In a table row | The `\|` of this row |
| Anywhere else | No marks |

- The ends of a selection show marks in the same way, and so does a search result.
- While you hold the mouse button, nothing changes. The marks appear when you let go.
- Copying a selection copies the Markdown source.

## Tables

![Two tables in the dark and the light theme. The caret is in the first row, so its bars are visible](tables.png)

Columns are as wide as their longest cell. If the table does not fit, long cells end in `…`, and the cell with your caret shows all its text.

| Key | In a table |
|---|---|
| Tab, Shift and Tab | Next cell, previous cell. Tab in the last cell adds a row |
| Enter | The cell below. In the last row it adds a row, in an empty last row it ends the table |
| Enter before the first `\|` of a row, or after its last | Adds a row above, or below |
| Up, Down | The cell above, or below |
| Backspace in an empty row | Removes the row |

| You type or paste | In the file |
|---|---|
| `\|` in a cell | `\\|`, so it stays text |
| Several lines into a cell | One cell, with `<br>` for each line break |
| Rows of another table | New rows below this one |

## Fonts

| System | Font |
|---|---|
| macOS, Windows | Verdana |
| Linux | DejaVu Sans if installed, else the default font of the system |

Chinese, emoji and other letters come from the fonts of the system. If Linux shows boxes, see [which fonts to install](systems.md#letters-under-linux). If italic text looks plain there, install `fonts-dejavu-extra`.

## What it reads in another way

The page follows CommonMark, and GitHub for tables, checkboxes, strikethrough and plain web addresses. These differ:

| In the text | Here |
|---|---|
| `---` block at the top of the file (front matter) | Shown as code |
| A line with only `-` below text | An empty list item, not a heading |
| A line with only `*`, `+` or `1.` below a list item | An empty item inside it, not text |
| `- [ ]` without text | A checkbox |
| `&amp;` and the like | Stay as written |
| A mail address without `<` and `>` | Plain text |
| `[name]: address` over several lines | Must be on one line |
| A table head without any `\|` | Plain text |
| More than 8 lists and quotes inside each other | The ninth is plain text |

## Limits

- Each line of the file starts a new row, even inside a paragraph.
- HTML is shown as source.
- Table cells do not wrap. `<br>` shows as `↵`.
- A table with more than 1,000 rows or 256 KB is shown as source.
- Several Arabic or Hebrew words in one line are shown in the wrong order.

Measured times: [speed.md](speed.md#a-page-of-markdown).
