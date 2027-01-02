# Errors, hints and completion

![Errors under the text, beside it and in the scroll bar, with a message and a completion list](hints.png)

Use these parts together or alone:

| Part | What it gives you |
|---|---|
| `Code.set_notes` | Error marks in the text, from any source |
| `monacula.hints` | A completion list and a message box |
| `monacula.lsp`, `monacula.lsp_run` | Errors, completion and more from a language server |

Full example with all of them: [demo/tools.blood](../demo/tools.blood). `code`, `pane` and `look` are those of [the editor alone](../examples/edit/README.md#the-editor-alone), or the fields of a `monacula.window.Page`.

## Show errors

```blood
let note = monacula.notes.Note {
    at: monacula.text.Range { from: 120, to: 126 }  // in bytes
    level: .Error, message: "unknown name"
}
code.set_notes("checker", monacula.notes.Style {}, [note])
```

- The view draws the marks, and they move with the text when the user types.
- Each call replaces all notes of that source, here `"checker"`. An empty list removes them.
- `Style` turns off the lines under the text (`lines`), the signs beside it (`signs`) or the marks in the scroll bar (`bar`).
- F8 goes to the next problem, Shift and F8 to the previous one.

To show a message under the pointer, set `pane.hovers = true`. Then `pane.pointed(code, look)` gives the byte under it, and `monacula.hints.message` draws the box.

## Completion list

```blood
let list = monacula.hints.List.of(choices)

// After each letter.
list.filter(typed)

// For Up, Down, Enter, Tab and Escape.
match list.press(act) { .Take => put(list.chosen()), ... }

// Draw it at the start of the word.
let place = pane.rect_of(code, look, at)
monacula.hints.list(mut v, "list", list, look, theme, place, size) { move e =>
    .List(move e)
}
```

The list changes no text. Insert the chosen word yourself with `Editor.put`.

## Language server

You need the `package.blood` of [lsp-run](../lsp-run/README.md). In `main`, also provide `std.sys.Threads.Live` and `monacula.lsp_run.Bell.Silent`.

Start the server and open a file. `now` is `std.perf.now_ns()`:

```blood
let spec = monacula.lsp_run.Spec {
    program: "typescript-language-server"
    args: ["--stdio"], folder: folder.clone()
}
let server = monacula.lsp_run.Server.new(
    spec, monacula.lsp_run.Options {}, now
)
let client = monacula.lsp.Client.new(monacula.lsp.Options {
    root: monacula.lsp.uri_of(folder)
}, now)
let doc = client.open(monacula.lsp.uri_of(path), "typescript")
```

Tell it about edits, and ask it questions:

```blood
// After each change to the text.
client.changed_all(doc, reply.changes, now)

// Also: Items (completion), Signatures, Definition, References, Rename,
// Format, Actions (fixes).
let ticket = client.ask(doc, code.text(), .Hover { at }, now)
```

[After each batch of events](../examples/edit/README.md#how-an-app-is-built), take what is new. None of these calls waits:

```blood
match server.turn(mut client, now) {
    // Tell the user. If `again` is true, the server restarts by itself.
    .Ended { why, again, .. } => say(why)
    .Fine => ()
}
client.sync(doc, code.text(), now)
for n in client.take_news() { match n {
    .Notes { notes, .. } => code.set_notes("server", style, notes),
    .Answer { what, .. } => ...,
    _ => ()
} }
```

At the end call `server.close()`.

- **If nothing happens in your window:** `server.due(client, now)` says after how many nanoseconds to do this again. To hear of news sooner, provide your own `monacula.lsp_run.Bell` in place of `Bell.Silent`. The server's thread calls it.
- **If an answer changes the text,** as `Format` does, use `while client.take_one() is .Some(n)` instead of `take_news`. Otherwise the news after it can point to wrong places.

### Colors for names

The server knows what a name means, so it can color it better. Set `names: true` in `monacula.lsp.Options`. Then, before each frame:

```blood
// The bytes that are on the screen.
client.show_names(doc, seen)
client.names(doc, seen) { n =>
    names.push(monacula.code.Named { at: n.at.from, kind: kind_of(n.role) })
    true
}
let _ = code.name(lines, names)
```

`News.Names` has a list `gone` of bytes where a name went away. Call `code.unname` with the line of each. Full example: [demo/tools_names.blood](../demo/tools_names.blood).

## Limits

- **Ask the user before you start a server in a folder they do not trust.** A language server can read and run files there.
- You install and name the server: give a full path, or a name from `PATH`. A program inside the project starts only by its full path.
- File paths must be full, with no `..` in them.
