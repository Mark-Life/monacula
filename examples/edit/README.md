# Edit a text and react to changes

An editor in a window. Your app gets each change: typing, undo and paste. To try it, run this in a copy of the [repository](https://github.com/Mark-Life/monacula):

```sh
blood build edit.main -o .deps/edit && .deps/edit FILE
```

The whole program: [main.blood](main.blood). What it needs: [package.blood](package.blood).

![Three carets, each with a quote that was closed automatically](../../docs/carets.png)

## How an app is built

`monacula.window.run` opens the window and runs until the user closes it. You give it your state and five functions:

| Function | Called | What it does here |
|---|---|---|
| `spec` | Each frame | Returns the title, the colors and what gets the keyboard first |
| `placed` | At the start, and when the size changes | Makes a message with the new size, for `Page.put` |
| `draw` | Each frame | Calls `Page.draw`, which makes a message from each event |
| `on` | For each message | Calls `Page.on`, which returns the changes |
| `turn` | After each batch of events | Calls `Page.turn`, which handles the clipboard, the caret and input methods (for Japanese, for example). It returns `next`, which `turn` must return, and the changes of a paste |

A slow function freezes the window. Do long work in another thread.

## Use the changes

The example sends the changes from `on` and `turn` to one function of its own, `State.heard`:

```blood
// In `on`. The engine colors the text: one is enough for the whole app.
let changes = s.page.on(mut s.engine, e)
s.heard(changes)

// In `turn`.
let (next, later) = s.page.turn(mut s.engine, mut w, wants)
s.heard(later)
next
```

- A `Change` says which bytes (`from`, `old_to`, `new_to`) and lines (`line`, `old_lines`, `new_lines`) were replaced.
- `page.code.text()` is the whole text after the change.
- To save it: [docs/files.md](../../docs/files.md).

To change the text from your app, call `page.edit(range, bytes)`. Undo skips such changes: it takes back only what the user did.

## More to set

```blood
// Closing brackets and quotes, indent, undo: see monacula.editor.Options.
page.editor.options.close_quotes = false

// Your own key for a command. All commands: monacula.view.ACTS.
page.pane.keys = [monacula.view.Bind {
    key: .Char { ch: 'd' }, mods: ui.Mods { cmd: true }, act: .DeleteWordRight
}]

// Run a command from a menu. It returns the changes.
let changes = page.on(mut engine, .Do { act: .Comment, extend: false })

// More contrast. In `turn`, `wants.contrast` says whether the user asked for it.
page.theme.sharpen(7.0)
```

- **Read only:** create the page with `Page.to_read(code)`.
- **Ctrl:** `cmd` in `ui.Mods` is Command on macOS and Ctrl on Linux and Windows.

## Keys

| Do | macOS | Linux, Windows |
|---|---|---|
| Add a caret | Option and click | Alt and click |
| Select columns | Option, Shift and drag | Alt, Shift and drag |
| Add a caret above or below | Command, Option, Up or Down | Ctrl, Alt, Up or Down |
| Select the next same word, or all of them | Command and D; Command, Shift and L | Ctrl and D; Ctrl, Shift and L |
| Back to one caret | Escape | Escape |
| Move lines; copy them with Shift | Command, Control, Up or Down | Alt, Up or Down |
| Comment, join, delete lines | Command and `/`, J, Shift and K | Ctrl and `/`, J, Shift and K |
| Let Tab leave the editor, or stop that | Control, Shift and M | Ctrl and M |

Some Linux desktops use Alt and click themselves.

## The editor alone

You need this only if your app has its own window loop. `Page` does all of it for you.

Start from the program in [monacula.editor](../../editor/README.md): it handles events and the clipboard. Its parts:

| Name | What it holds |
|---|---|
| `code` | The text and its colors |
| `pane` | What the user sees: scroll position, carets, selection |
| `editor`, here `e` | What typing does, and undo |
| `look` | Font size and spacing |

Then add what you need. `f` is a [search](../../docs/find.md), `r` is what `on` returned:

```blood
// Tell a search about the changes. `on`, `run`, `cut` and `paste` return them.
f.moved_all(code.text(), r.changes)

// Run a command from a menu. `now` is std.perf.now_ns().
let r = e.run(mut code, mut pane, look, .Comment, now)

// After your app changed the text. For Code.edit_all: e.heard_all.
e.heard(code, mut pane, look, change)

// The user can select and copy, but not edit.
e.read_only = true
```

After each batch of events:

```blood
// What the user has set in the system.
let wants = monacula.host.Wants.now()

// Dead keys on macOS and input methods, such as Japanese, need this.
// `main` provides `monacula.letters.Fonts` for it.
pane.tell_host(code, look, place, mut window)

// The caret blinks: draw, and call it again after this many nanoseconds.
if pane.beat(now, wants.beat) is .Some(ns) { ... }

// For a screen reader: the letter, word or line the caret moved to.
pane.read_aloud = wants.read_aloud
monacula.host.announce(window, pane.take_words())
```

- **Focus:** give it to `monacula.view.focus_id(id)`, not to `id`.
- **macOS keyboards:** [monacula.host](../../host/README.md) makes Command keys work with Russian and Greek keyboards. It also turns off the accent window for held keys, which would type both "e" and "é".
- **Small field:** for one caret and no undo, `Pane.wish` from [monacula.view](../../view/README.md) is enough.
