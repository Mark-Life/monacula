# Find and replace

`monacula.find` searches in small steps, so your window does not freeze. What is on the screen comes first. Finding a word in a million lines takes about 8 ms on an M4 Mac.

You need its [`package.blood`](../find/README.md). `code`, `pane`, `editor` and `look` are those of [the editor alone](../examples/edit/README.md#the-editor-alone), or the fields of a `monacula.window.Page`. `text` is `code.text()`.

```blood
let f = monacula.find.Find.new()
let query = monacula.find.Query { text: "return", whole_words: true }
if !f.set(text, query) { show(f.error()) }

// Go to the next hit.
f.go(pane.caret(), false)

// Before each frame: search about 1 MB more.
let seen = pane.seen_bytes(code, look)
let done = f.work(text, seen, 1_048_576)
if f.take() is .Hit { at, .. } { pane.show_range(code, look, at) }

// Mark the hits on the screen.
let marks: Vec<monacula.view.Mark> = []
for r in seen { for h in f.hits(r) { marks.push(monacula.view.Mark { at: h }) } }
pane.set_marks(marks)

// After each edit. Without it the hits are in the wrong places.
f.moved_all(code.text(), reply.changes)
```

| You want | Use |
|---|---|
| The previous hit | `f.go(pane.select.from, true)` |
| `Return` and `return` to be different words | `same_case: true` in `Query` |
| Search with a regular expression | `regex: true` in `Query` |
| The number of hits so far | `f.count()` |
| The 3 in "3 of 12" | `f.number(at)` plus 1, where `at` is the start of the hit |

Full example: [demo/search.blood](../demo/search.blood).

## Replace all

One undo takes it all back:

```blood
let swap = monacula.find.Swap { with: "yield", keep_case: true }
let r = f.replacing(swap, [])

// For a large text, do one step per frame instead.
while !r.work(mut f, text, 1_048_576) {}
let (cuts, bytes) = (std.mem.take(mut r.cuts), std.mem.take(mut r.bytes))
let reply = editor.replace(mut code, mut pane, look, move cuts, move bytes)
f.moved_all(code.text(), reply.changes)
```

- `keep_case: true` turns `Return` into `Yield` and `RETURN` into `YIELD`.
- `groups: true` fills in `$1` or `$name` from a regular expression.
- To replace only in a selection, give its ranges instead of `[]`.

## Limits

- A regular expression cannot match across lines. Plain text can.
- Look-around and back references do not work in a regular expression.
- The search text can be 1,000 bytes long at most.
