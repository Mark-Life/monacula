# Find and replace

`monacula.find` finds the hits, and the view paints them. Searching a million lines for a word takes 6 to 50 ms, in steps of about 2 ms at most. What is on the screen is searched first.

```blood
let f = monacula.find.Find.new()

// There is also same_case and regex. False means an error: see f.error().
let ok = f.set(text, monacula.find.Query { text: "return", whole_words: true })

// The next hit. With true: the previous one.
f.go(pane.caret(), false)

// Before each frame.
let done = f.work(text, pane.seen_bytes(code, look), 1_048_576)
if f.take() is .Hit { at, .. } { pane.show_range(code, look, at) }

// The marks are made from f.hits(range).
pane.set_marks(marks)

f.moved(text, change)  // after each edit or piece of a stream
```

Replace all, as one undo step:

```blood
// There is also keep_case. Give ranges instead of [] to replace in a selection.
let r = f.replacing(monacula.find.Swap { with: "$1()", groups: true }, [])

// Each step takes about 1 ms. You can also do one step per frame.
while !r.work(mut f, text, 1_048_576) {}
let (cuts, bytes) = (std.mem.take(mut r.cuts), std.mem.take(mut r.bytes))
let reply = e.replace(mut code, mut pane, look, move cuts, move bytes)
```

`f.count()` is the number of hits so far, `f.is_done()` says whether the search is finished, and `f.number(at)` gives the 3 in "3 of 12". The full example: [demo/search.blood](../demo/search.blood).
