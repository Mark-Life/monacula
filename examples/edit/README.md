# Edit a text and react to changes

A window with an editor. `State.heard` is called for each change, whether by typing, undo or paste.

```sh
blood build edit.main -o .deps/edit && .deps/edit FILE
```

The whole program: [main.blood](main.blood). To open and save files safely: [docs/files.md](../../docs/files.md).

## How an app is built

`monacula.window.run` takes your state and five functions:

| Function | When | Here |
|---|---|---|
| `spec` | Each frame | Title, colors, and what has the focus at the start |
| `placed` | At the start and when the size changes | Sends the message `Placed`, and `Page.put` takes the new place |
| `draw` | Each frame | `Page.draw`. Its events become the message `At` |
| `on` | For each message | `Page.on` returns the changes |
| `turn` | After a batch of events | `Page.turn`: clipboard, caret, input methods. It returns the changes of a paste, and of what was typed right after it. It also says when to call it again |

If one of them blocks, the window freezes. Do long work in a thread.

## The editor alone

![Three carets, each with a quote that was closed automatically](../../docs/carets.png)

```blood
// One for each pane.
let e = monacula.editor.Editor.new()

// For each event. `now` is a clock in nanoseconds.
let r = e.on(mut code, mut pane, look, event, now)

// Your app works with the clipboard.
match r.need {
    .Copy(s) => { let _ = put(s) }
    // Delete the text only after the clipboard has taken it.
    .Cut(s) => if put(s) { let _ = e.cut(mut code, mut pane, look) }
    // Like cut, it returns a Reply with the changes.
    .Paste => { let _ = e.paste(mut code, mut pane, look, text) }
    .Nothing => ()
}

// Tell everything else that follows the text, such as a search.
f.moved_all(code.text(), r.changes)

// A command from a menu, a list or a test. All of them: monacula.view.ACTS.
e.run(mut code, mut pane, look, .Comment, now)

// After a change by a stream or an agent. Undo leaves it alone.
e.heard(code, mut pane, look, change)

// The same after Code.edit_all, for example by a formatter.
e.heard_all(code, mut pane, look, all.changes)

// The user can move and copy, but not edit.
e.read_only = true

// Also: close_brackets, type_over, wrap, delete_pairs, indent_lines, indent,
// pause, memory.
e.options.close_quotes = false
```

| Do | macOS | Linux, Windows |
|---|---|---|
| Add a caret | Option and click | Alt and click |
| Select columns | Option, Shift and drag | Alt, Shift and drag |
| Add a caret above or below | Command, Option, Up or Down | Ctrl, Alt, Up or Down |
| Select the next same word, or all of them | Command and D; Command, Shift and L | Ctrl and D; Ctrl, Shift and L |
| Back to one caret | Escape | Escape |
| Move lines; copy them with Shift | Command, Control, Up or Down | Alt, Up or Down |
| Comment, join, delete lines | Command and `/`, J, Shift and K | Ctrl and `/`, J, Shift and K |

`.TrimBlanks` and `.EndWithBreak` have no key. Bind any command with `pane.keys`. With 10,000 carets in 100,000 lines, typing a letter takes 0.6 ms on an M4, and the slowest command 12 ms. Some window managers on Linux use Alt and click themselves. More: [DESIGN.md](../../DESIGN.md#editor).

## Input methods, screen readers, keys

![Japanese letters while an input method composes them, and Hebrew and Arabic in strings](../../docs/people.png)

```blood
// For each event: text of an input method that the event ends. `put` calls
// Code.edit, Pane.moved and Pane.go.
if pane.finish(code, look, e) is .Some(x) { put(x.0, x.1) }

// For a small field with one caret and no undo. Otherwise use monacula.editor.
match pane.wish(code, look, e) {
    // The same, then Pane.reveal.
    .Replace { at, text } => replace(at, text)
    .Nothing => pane.apply(code, look, e)
    // Clipboard and undo.
    ...
}

// Once per turn. Without it, dead keys and input methods do not work on macOS,
// and input methods not on Linux. `main` provides `monacula.letters.Fonts` for it.
pane.tell_host(code, look, place, mut window)

// The caret blinks: call it again after this many nanoseconds.
if pane.beat(now, monacula.view.Beat {}) is .Some(ns) { ... }

// A screen reader is on.
pane.read_aloud = true

// Once per turn: the letter, word or line the caret moved to.
let _ = window.a11y_announce(pane.take_words(), false)

// For both on Linux too, where a reader asks the text itself: this in place
// of `tell_host` and `a11y_announce`.
monacula.host.tell(mut window, code, mut pane, look, place)

pane.keys = [monacula.view.Bind {
    key: .Char { ch: 'd' }, mods: ui.Mods { cmd: true }, act: .DeleteWordRight
}]
theme.sharpen(7.0)  // more contrast
```

`edit` gives the focus to `monacula.view.focus_id(id)`, not to `id`. A menu can send `.Do { act: .Copy, extend: false }`. Keys are those of the platform; Control, Shift and M lets Tab leave the editor. On macOS switch the window with accents off for your app, as `host/native/user.m` does: `ui` 0.0.28 would type "e" and "é". Take its `CommandLetters` too: without it no key with Command works on a Russian or Greek keyboard. The demo asks macOS for a screen reader, less motion, more contrast and the times of the blink: [host/user.blood](../../host/user.blood). Limits: [DESIGN.md](../../DESIGN.md#for-everyone).
