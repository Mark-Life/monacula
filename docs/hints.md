# Errors, hints and completion

![Errors under the text, beside it and in the scroll bar, a message and a list for completion](hints.png)

Three parts, each good without the others:

| Part | Gives |
|---|---|
| `Code.set_notes` | Marks from any source. The view draws them, and they move with the text |
| `monacula.hints` | The list and the box, as plain data and as a drawing |
| `monacula.lsp`, `monacula.lsp_run` | A client for language servers, and the process |

```blood
code.set_notes("git", monacula.notes.Style { lines: false, signs: .All }, notes)      // all notes of one source, in place of its old ones
code.notes().each(range) { x => ...; more }                                          // or next, around, find, count
pane.hovers = true                                                                   // tells where the pointer is: then pane.pointed(code, look)

let list = monacula.hints.List.of(choices)
list.filter(typed)                                                                   // after each letter
match list.press(act) { .Take => put(list.chosen()), ... }                           // Up, Down, Enter, Tab, Escape
monacula.hints.list(mut v, "list", list, look, theme, pane.rect_of(code, look, at), size) { move e => .List(move e) }
```

An error has a wave, a disc and a wide mark. A warning has dashes and a triangle, an info dots and a ring, a hint dots and a small dot. F8 goes to the next problem, with Shift to the one before.

A language server:

```blood
let server = monacula.lsp_run.Server.new(monacula.lsp_run.Spec { program: "typescript-language-server", args: ["--stdio"], folder }, monacula.lsp_run.Options {}, now)
let client = monacula.lsp.Client.new(monacula.lsp.Options { root: monacula.lsp.uri_of(folder) }, now)
let doc = client.open(monacula.lsp.uri_of(path), "typescript")

client.changed_all(doc, reply.changes, now)                                          // after each change of the text
let ticket = client.ask(doc, code.text(), .Hover { at }, now)                        // or Items, Signatures, Definition, References, Rename, Format, Actions

let _ = server.turn(mut client, now)                                                 // once a turn of the app; waits for nothing
client.sync(doc, code.text(), now)
for n in client.take_news() { match n { .Notes { notes, .. } => code.set_notes("server", style, notes), .Answer { what, .. } => ..., _ => () } }

server.close()
```

Your window can sleep: `server.due(client, now)` says for how long, and the layer that you give for `monacula.lsp_run.Bell` is called from the thread of the server when there is news. Without one provide `monacula.lsp_run.Bell.Silent` and look now and then.

If you change the text because of news, such as the answer to `Format`, take it with `while client.take_one() is .Some(n)` instead: what came behind it then still fits.

Colors for names, when you want them: `Options { names: true }`, then before each frame

```blood
client.show_names(doc, seen)                                                         // the bytes on screen
client.names(doc, seen) { n => names.push(monacula.code.Named { at: n.at.from, kind: kind_of(n.role) }); true }
let _ = code.name(lines, names)                                                      // and code.unname(line) for the places in News.Names
```


Only the program that you name is started: a full path, or a name from `PATH`. `folder` is the root of the project: a program that lies in it is never started by its name, also when `PATH` leads there. The home of the user does not count as a project. The server itself can still read and run what lies there, as each language server does: ask before you start one for a folder that you do not trust. The full example: [demo/tools.blood](../demo/tools.blood). More: [DESIGN.md](../DESIGN.md#notes).
