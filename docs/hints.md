# Errors, hints and completion

Show errors in a text, offer completions, and connect a language server.

![Errors under the text, beside it and in the scroll bar, with a message and a completion list](hints.png)

There are three parts, and each one works without the others:

| Part | What it gives you |
|---|---|
| `Code.set_notes` | Marks from any source. The view draws them, and they move with the text |
| `monacula.hints` | The completion list and the message box, as plain data and as a drawing |
| `monacula.lsp`, `monacula.lsp_run` | A client for language servers, and the process it talks to |

```blood
// All notes from one source. They replace the old ones from it.
code.set_notes("git", monacula.notes.Style { lines: false, signs: .All }, notes)

// There is also next, around, find and count.
code.notes().each(range) { x => ...; more }

// To know where the pointer is: pane.pointed(code, look).
pane.hovers = true

let list = monacula.hints.List.of(choices)

// After each letter.
list.filter(typed)

// For Up, Down, Enter, Tab and Escape.
match list.press(act) { .Take => put(list.chosen()), ... }
let place = pane.rect_of(code, look, at)
monacula.hints.list(mut v, "list", list, look, theme, place, size) { move e =>
    .List(move e)
}
```

Each level looks different without its color too: an error has a wavy line and a disc, a warning dashes and a triangle, an info dots and a ring, a hint dots and a small dot. F8 goes to the next problem, and Shift and F8 to the previous one.

To use a language server:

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

// After each change to the text.
client.changed_all(doc, reply.changes, now)

// Also: Items, Signatures, Definition, References, Rename, Format, Actions.
let ticket = client.ask(doc, code.text(), .Hover { at }, now)

// Once per turn of the app. It never waits.
match server.turn(mut client, now) {
    // No such program, or it has stopped: say so, or you wait for nothing.
    .Ended { why, .. } => say(why)
    .Fine => ()
}
client.sync(doc, code.text(), now)
for n in client.take_news() { match n {
    .Notes { notes, .. } => code.set_notes("server", style, notes),
    .Answer { what, .. } => ...,
    _ => ()
} }

server.close()
```

Your window can sleep: `server.due(client, now)` says for how long, and the layer that you give for `monacula.lsp_run.Bell` is called from the thread of the server when there is news. Without one provide `monacula.lsp_run.Bell.Silent` and look now and then.

If you change the text because of news, such as the answer to `Format`, take it with `while client.take_one() is .Some(n)` instead: what came behind it then still fits.

Colors for names, when you want them: `Options { names: true }`, then before each frame

```blood
// The bytes that are on the screen.
client.show_names(doc, seen)
client.names(doc, seen) { n =>
    names.push(monacula.code.Named { at: n.at.from, kind: kind_of(n.role) })
    true
}

// For the places in News.Names, call code.unname(line).
let _ = code.name(lines, names)
```

Only the program that you name is started: a full path, or a name from `PATH`. `folder` is the root of the project: a program that lies in it is never started by its name, also when `PATH` leads there. The home of the user does not count as a project. The server itself can still read and run what lies there, as each language server does: ask before you start one for a folder that you do not trust. The full example: [demo/tools.blood](../demo/tools.blood). More: [DESIGN.md](../DESIGN.md#notes).
