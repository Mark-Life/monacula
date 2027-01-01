# Edit a text and hear of changes

`State.heard` gets each change: typing, undo, paste.

```sh
blood build edit.main -o .deps/edit && .deps/edit FILE
```

The whole program: [main.blood](main.blood). To open and save files without damage: [docs/files.md](../../docs/files.md).

## How an app is built

`monacula.window.run` takes your state and five functions:

| Function | When | Here |
|---|---|---|
| `spec` | Each frame | Title, colors, what has the keys at the start |
| `placed` | At the start and when the size changes | Makes the message `Placed`: `Page.put` gets the place |
| `draw` | Each frame | `Page.draw`: its events become the message `At` |
| `on` | For each message | `Page.on` gives the changes |
| `turn` | After the events of a moment | `Page.turn`: clipboard, caret, input methods. It gives the changes of a paste and of what was typed right after it, and when it must be called again |

A blocking call in one of them stops the window. Do long work in a thread.

## The editor alone

![Three carets, each with a quote that closed by itself](../../docs/carets.png)

```blood
let e = monacula.editor.Editor.new()                                // one for each pane
let r = e.on(mut code, mut pane, look, event, now)                  // each event; now: a clock in nanoseconds
match r.need {                                                      // the clipboard is yours
    .Copy(s) => { let _ = put(s) }
    .Cut(s) => if put(s) { let _ = e.cut(mut code, mut pane, look) } // it deletes only what the clipboard has taken
    .Paste => { let _ = e.paste(mut code, mut pane, look, text) }   // both give a Reply with the changes
    .Nothing => ()
}
f.moved_all(code.text(), r.changes)                                 // whatever else follows the text, such as a search

e.run(mut code, mut pane, look, .Comment, now)                      // a command from a menu, a list or a test: monacula.view.ACTS
e.heard(code, mut pane, look, change)                               // after a change of a stream or an agent: undo leaves it alone
e.heard_all(code, mut pane, look, all.changes)                      // the same after Code.edit_all, such as by a formatter
e.read_only = true                                                  // moves and copies only
e.options.close_quotes = false                                      // also close_brackets, type_over, wrap, delete_pairs, indent_lines, indent, pause, memory
```

| Do | macOS | Linux, Windows |
|---|---|---|
| One more caret | Option and click | Alt and click |
| Select columns | Option, Shift and drag | Alt, Shift and drag |
| One more caret above or below | Command, Option, Up or Down | Ctrl, Alt, Up or Down |
| The next same word, all of them | Command and D; Command, Shift and L | Ctrl and D; Ctrl, Shift and L |
| Back to one caret | Escape | Escape |
| Move lines; copy them with Shift | Command, Control, Up or Down | Alt, Up or Down |
| Comment, join, delete lines | Command and `/`, J, Shift and K | Ctrl and `/`, J, Shift and K |

Without a key: `.TrimBlanks`, `.EndWithBreak`. Bind any command with `pane.keys`. 10,000 carets in 100,000 lines: a letter takes 0.6 ms on an M4, the slowest command 12 ms. Some window managers on Linux keep Alt and click for themselves. More: [DESIGN.md](../../DESIGN.md#editor).

## Input methods, screen readers, keys

![Letters of a Japanese input method on their way, Hebrew and Arabic in strings](../../docs/people.png)

```blood
if pane.finish(code, look, e) is .Some(x) { put(x.0, x.1) }         // for each event: letters of an input method that it ends. Code.edit, Pane.moved, Pane.go
match pane.wish(code, look, e) {                                    // a small field with one caret and no undo; else use monacula.editor
    .Replace { at, text } => replace(at, text)                      // the same, then Pane.reveal
    .Nothing => pane.apply(code, look, e)
    ...                                                             // clipboard and undo
}

pane.tell_host(code, look, place, mut window)                       // once a turn, or dead keys and input methods do not work on macOS
if pane.beat(now, monacula.view.Beat {}) is .Some(ns) { ... }       // the caret blinks: call it again after so many nanoseconds

pane.read_aloud = true                                              // a screen reader is on
let _ = window.a11y_announce(pane.take_words(), false)              // once a turn: the letter, word or line of the last move

pane.keys = [monacula.view.Bind { key: .Char { ch: 'd' }, mods: ui.Mods { cmd: true }, act: .DeleteWordRight }]
theme.sharpen(7.0)                                                  // more contrast
```

`edit` gives the focus to `monacula.view.focus_id(id)`, not to `id`. A menu can send `.Do { act: .Copy, extend: false }`. Keys are those of the platform; Control, Shift and M lets Tab leave the editor. On macOS switch the window with accents off for your app, as `host/native/user.m` does: `ui` 0.0.28 would type "e" and "é". Take its `CommandLetters` too: without it no key with Command works on a Russian or Greek keyboard. The demo asks macOS for a screen reader, less motion, more contrast and the times of the blink: [host/user.blood](../../host/user.blood). Limits: [DESIGN.md](../../DESIGN.md#for-everyone).
