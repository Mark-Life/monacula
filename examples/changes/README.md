# Show changes

Shows two versions of a text side by side. You can edit the new one, and accept or reject each change.

```sh
blood build changes.main -o .deps/changes
.deps/changes docs/sample/before/queue.ts docs/sample/queue.ts
```

The whole program: [main.blood](main.blood). `State.decided` is called for each decision. To show a patch, call `review.push(bytes)` instead of `review.add`.

## The parts

![The same changes in one column, and side by side with a comment under a line](../../docs/diff.png)

`monacula.diff_view` draws the changes. Your app owns the `Review` and passes events to it, as with a `Pane`.

```blood
let r = monacula.diff_view.Review.new(look, monacula.diff.Options { layout: .Two })

// Two texts. You can make the Sheet in another thread.
r.add(monacula.diff_view.Sheet.of(head, old_bytes, new_bytes, options))

// Or a patch, whole or in pieces. Call r.finish() at the end.
r.push(bytes)

// Before each frame: colors and marks for the screen.
let _ = r.work(mut engine, 65_536)

monacula.diff_view.show(mut v, "review", r, theme) { move e => .Changes(move e) }

// Without editing: for each event, then r.apply(e).
match r.wish(e) {
    .Copy => clipboard = r.selected()
    // A click on a line number.
    .Line { file, side, line, extend } => comment_on(file, side, line)
    .Nothing => ()
}
```

`set_layout`, `set_wrap`, `open_file`, `expand` and `go` do in code what the user does with keys and mouse.

To let the user edit the new text, and accept or reject changes:

```blood
r.edits = true

// Buttons at each change. Without them: keys and `command`.
r.buttons = true

// For each event, instead of `wish` and `apply`.
let reply = r.on(e, now)

// d.change has the old and new lines. In a patch the texts stay as they are, so
// d.applied is false and your app makes the change.
for d in reply.decisions { tell_agent(d.file, d.accept, d.change, d.applied) }

// A click ended an input method in another file.
if reply.settled is .Some(x) { save(x.0) }
if reply.changes.len() > 0 { save(reply.file) }
match reply.need {
    .Copy(s) => clipboard = s
    .Cut(s) => { clipboard = s; let _ = r.cut() }
    .Paste => { let _ = r.paste(clipboard) }
    .Nothing => ()
}

// From a menu. Undo takes it back.
let _ = r.command(.RejectFile, now)

// After `work`: a change that is too large for one frame. Run j.run() in a
// thread, then call r.took_job(j).
if r.take_job() is .Some(j) { ... }

// Once per turn, for input methods.
r.tell_host(place, mut window)
```

To leave room for a comment under a line, and to search all files:

```blood
// It follows its line, also through undo. `show_with` draws it.
r.put_block(id, monacula.diff_view.Anchor { file, side: .New, line }, 80.0)
let _ = r.look_for(monacula.find.Query { text: "limit" })

// r.found() says how many there are, and whether the search is finished.
r.find_next(false)
```

The full example: [demo/diff.blood](../../demo/diff.blood) and [demo/diff_edit.blood](../../demo/diff_edit.blood).

`monacula.diff` only compares. It draws nothing and needs no window.

```blood
// Both are a monacula.text.Text.
let d = monacula.diff.Diff.of(old, new, monacula.diff.Options {})

// A row has its kind, its line numbers and the line to compare with.
d.each(top) { row => ...; more }

// What changed inside a line.
let m = monacula.diff.marks(old_line, new_line, .Word)

// Opens a fold step by step.
let _ = d.expand(row, 20, .Top)

// Side by side, with 3 lines around each change.
d.restyle(.Two, 3)

// You can edit the new side.
let e = new.edit(range, bytes)

// False for a very large change or line: call d.refresh(old, new) when there is
// time.
if !d.edited(old, new, e.change) { ... }

// The new text arrives in pieces.
let d = monacula.diff.Diff.stream(old, monacula.diff.Options {})
let _ = new.push(bytes)

// After each piece. Call d.finish(old, new) at the end.
d.grow(old, new)

// A patch, whole or in pieces.
let r = monacula.diff.Reader.new(monacula.diff.Options {})

// r.files() has the names, modes, lines and a Diff for each file.
r.push(bytes)
let changes = monacula.diff.compare(old, new, .Exact)
monacula.diff.write_patch(mut out, head, old, new, changes, 3)
```

`Options.space` ignores changes in white space. Other options set the number of lines around a change, and the layout.
