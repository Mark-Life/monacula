# Show changes

Two texts side by side. The new one can be edited, and each change accepted or rejected.

```sh
blood build changes.main -o .deps/changes && .deps/changes docs/sample/before/queue.ts docs/sample/queue.ts
```

The whole program: [main.blood](main.blood). `State.decided` hears of each decision. For a patch: `review.push(bytes)` in place of `review.add`.

## The parts

![The same changes in one column, and side by side with a comment under a line](../../docs/diff.png)

`monacula.diff_view` draws them. The app owns the `Review` and gives it events, as with a `Pane`.

```blood
let r = monacula.diff_view.Review.new(look, monacula.diff.Options { layout: .Two })
r.add(monacula.diff_view.Sheet.of(head, old_bytes, new_bytes, options))   // two texts; may be made in another thread
r.push(bytes)                                                             // or a patch, whole or in pieces; r.finish() at the end
let _ = r.work(mut engine, 65_536)                                        // before each frame: colors and marks for the screen

monacula.diff_view.show(mut v, "review", r, theme) { move e => .Changes(move e) }

match r.wish(e) {                                                         // to read only: for each event, then r.apply(e)
    .Copy => clipboard = r.selected()
    .Line { file, side, line, extend } => comment_on(file, side, line)    // a click on a number
    .Nothing => ()
}
```

`set_layout`, `set_wrap`, `open_file`, `expand` and `go` do from code what keys and mouse do.

To edit the new text, and to accept or reject changes:

```blood
r.edits = true
r.buttons = true                                                          // Accept and Reject at each change; or only keys and `command`

let reply = r.on(e, now)                                                  // for each event, in place of `wish` and `apply`
for d in reply.decisions { tell_agent(d.file, d.accept, d.change, d.applied) }   // d.change: old and new lines. Not applied: in a patch the texts stay, so the app has to do it
if reply.settled is .Some(x) { save(x.0) }                                // a click ended an input method in another file
if reply.changes.len() > 0 { save(reply.file) }
match reply.need { .Copy(s) => clipboard = s, .Cut(s) => { clipboard = s; let _ = r.cut() }, .Paste => { let _ = r.paste(clipboard) }, .Nothing => () }

let _ = r.command(.RejectFile, now)                                       // from a menu; undo takes it back
if r.take_job() is .Some(j) { ... }                                       // after `work`: a change too large for a frame. Run j.run() in a thread, then r.took_job(j)
r.tell_host(place, mut window)                                            // once a turn, for input methods
```

Room for a comment under a line, and find over all files:

```blood
r.put_block(id, monacula.diff_view.Anchor { file, side: .New, line }, 80.0)   // it follows its line, also through undo; `show_with` draws it
let _ = r.look_for(monacula.find.Query { text: "limit" })
r.find_next(false)                                                        // r.found(): how many, and if all is searched
```

The full example: [demo/diff.blood](../../demo/diff.blood) and [demo/diff_edit.blood](../../demo/diff_edit.blood).

`monacula.diff` alone has no drawing and needs no window.

```blood
let d = monacula.diff.Diff.of(old, new, monacula.diff.Options {})    // two monacula.text.Text
d.each(top) { row => ...; more }                                     // kind, line numbers, the line to compare with
let m = monacula.diff.marks(old_line, new_line, .Word)               // what changed inside a line
let _ = d.expand(row, 20, .Top)                                      // open a fold step by step
d.restyle(.Two, 3)                                                   // side by side, 3 lines around a change

let e = new.edit(range, bytes)                                       // the new side can be edited
if !d.edited(old, new, e.change) { ... }                             // very large change or line: call d.refresh(old, new) when there is time

let d = monacula.diff.Diff.stream(old, monacula.diff.Options {})     // the new text arrives in pieces
let _ = new.push(bytes)
d.grow(old, new)                                                     // after each piece; d.finish(old, new) at the end

let r = monacula.diff.Reader.new(monacula.diff.Options {})           // a patch, whole or in pieces
r.push(bytes)                                                        // r.files(): names, modes, lines, a Diff for each file
monacula.diff.write_patch(mut out, head, old, new, monacula.diff.compare(old, new, .Exact), 3)
```

`Options.space` leaves out blanks that do not count. Other options: lines around a change, and the layout.
