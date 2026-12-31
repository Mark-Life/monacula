# Find and replace

`monacula.find` searches, the view paints. A million lines take 6 to 50 ms for words, in steps of at most about 2 ms, and what is on screen comes first.

```blood
let f = monacula.find.Find.new()
let ok = f.set(text, monacula.find.Query { text: "return", whole_words: true })   // or same_case, regex; false: see f.error()
f.go(pane.caret(), false)                                                         // the next hit, or with true the one before

let done = f.work(text, pane.seen_bytes(code, look), 1_048_576)                   // before each frame
if f.take() is .Hit { at, .. } { pane.show_range(code, look, at) }
pane.set_marks(marks)                                                             // from f.hits(range)

f.moved(text, change)                                                             // after each edit or chunk
```

Replace all, as one step of undo:

```blood
let r = f.replacing(monacula.find.Swap { with: "$1()", groups: true }, [])       // or keep_case; ranges instead of [] for a selection
while !r.work(mut f, text, 1_048_576) {}                                         // about 1 ms each: or a step in each frame
let reply = e.replace(mut code, mut pane, look, std.mem.take(mut r.cuts), std.mem.take(mut r.bytes))
```

`f.count()` counts so far, `f.is_done()` says if that is all, `f.number(at)` tells "3 of 12". The full example: [demo/search.blood](../demo/search.blood).
