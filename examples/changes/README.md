# Show changes

Two versions of a text side by side. The user can edit the new one, and accept or reject each change. To try it, run this in a copy of the [repository](https://github.com/Mark-Life/monacula):

```sh
blood build changes.main -o .deps/changes
.deps/changes docs/sample/before/queue.ts docs/sample/queue.ts
```

The whole program: [main.blood](main.blood). What it needs: [package.blood](package.blood).

![The same changes in one column, and side by side with a comment under a line](../../docs/diff.png)

## How an app is built

The window works as in [Edit text](../edit/README.md#how-an-app-is-built). In place of `Page` there is `monacula.diff_window.Changes`, with a `review` inside:

```blood
// .Two: side by side. .One: one column.
let files = monacula.diff_window.Changes.new(.Two)

// Two texts. Call it again for each file. `head` holds the two file names,
// `options` is monacula.diff.Options { layout: .Two }.
files.review.add(monacula.diff_view.Sheet.of(head, old_bytes, new_bytes, options))

// Or a patch, whole or in pieces. Call files.review.finish() at the end.
files.review.push(bytes)

// Let the user edit, accept and reject. Without it they can only read.
files.review.edits = true

// Add buttons at each change. Without them there are only keys.
files.review.buttons = true
```

The user can accept and reject the changes of a patch, but not edit it: a patch does not hold the whole text.

## Use the decisions

`on` returns a `Reply`. `turn` returns a list of them, after a paste. The example sends both to `State.decided`.

| In the reply | What it says |
|---|---|
| `decisions` | What the user accepted or rejected: `file`, `accept`, and the old and new lines in `change` |
| `changes` | Edits in the new text of `file`. The text now: `files.review.sheet(file).code(.New).text()` |
| `settled` | Edits in an earlier file, if the user left it in the middle of typing with an input method. Save that file too |
| `wish` | `.Line { file, side, line, extend }`: a click on a line number |

- **Accept** puts the change into the old text. **Reject** puts the old lines back into the new text.
- In a patch, `applied` of a decision is false: your app has to change the file itself.

## More to set

`review` is `files.review`, and `now` is `std.perf.now_ns()`.

```blood
// Room for a comment, 80 points high. It stays with its line.
// `monacula.diff_view.show_with` draws it.
review.put_block(id, monacula.diff_view.Anchor { file, side: .New, line }, 80.0)

// Search all files. review.found() returns the count, and whether it is final.
let _ = review.look_for(monacula.find.Query { text: "limit" })
review.find_next(false)

// A command from a menu. It returns a Reply.
let reply = review.run(.RejectFile, now)
```

- **From code:** `set_layout`, `set_wrap`, `open_file`, `expand` and `go` (to the next change) do what the user does with keys and mouse.
- **White space:** to ignore changes in it, pass `monacula.diff.Options { space: .All }` to `Sheet.of`.
- **Patches from a model:** they often have no file names or wrong line counts. To read them, set this before `push`:

```blood
files.review = monacula.diff_view.Review.new(
    files.look, monacula.diff.Options { layout: .Two, loose: true }
)
```

## Keys

| Do | macOS | Linux, Windows |
|---|---|---|
| Accept | Command and Enter | Ctrl and Enter |
| Reject | Command, Shift and Backspace | Ctrl, Shift and Backspace |
| Accept or reject the whole file | The same with Option | The same with Alt |
| Next change, previous change | F7, Shift and F7 | F7, Shift and F7 |
| Edit at the current change | E | E |

## The parts

Use these without `diff_window`:

| Package | For |
|---|---|
| `monacula.diff_view` | Shows changes inside an app with its own window loop |
| `monacula.diff` | Only compares, and reads and writes patches. It needs no window |

### Show changes in your own window

Start from the program in [monacula.diff_view](../../diff-view/README.md). To let the user edit:

```blood
r.edits = true

// For each event, in place of `apply`. `now` is std.perf.now_ns().
let reply = r.on(e, now)
match reply.need {
    .Copy(s) => clipboard = s
    .Cut(s) => { clipboard = s; let _ = r.cut() }
    .Paste => { let _ = r.paste(clipboard) }
    // Linux: text selected with the mouse, and the middle button that pastes it.
    .Select(_) | .PasteSelected | .Nothing => ()
}

// After `work`: a very large change is left to compare. Call j.run() in another
// thread, so that the window does not freeze. Then call r.took_job(j).
if r.take_job() is .Some(j) { ... }

// After each batch of events, for input methods.
r.tell_host(place, mut window)

// For screen readers: the text that is written, and words for the rest.
r.read_aloud = wants.read_aloud
r.writer(place) { code, mut pane, look, at =>
    monacula.host.hear(window, code, mut pane, look, at)
}
monacula.host.announce(window, r.take_words())
```

`cut` and `paste` return a `Reply` too. For the caret, see [the editor alone](../edit/README.md#the-editor-alone).

The full example: [demo/diff.blood](../../demo/diff.blood) and [demo/diff_edit.blood](../../demo/diff_edit.blood).

### Compare without a window

Start from the program in [monacula.diff](../../diff/README.md): it compares two texts and writes a patch. `old`, `new` and `d` come from there.

```blood
// What changed inside a line.
let m = monacula.diff.marks(old_line, new_line, .Word)

// Show 20 more of the hidden lines. `row` is the row that stands for them.
let _ = d.expand(row, 20, .Top)

// Side by side, with 3 lines around each change.
d.restyle(.Two, 3)
```

After an edit in the new text:

```blood
let e = new.edit(range, bytes)

// False for a very large change or line: call d.refresh(old, new) later.
if !d.edited(old, new, e.change) { ... }
```

When the new text arrives in pieces:

```blood
let d = monacula.diff.Diff.stream(old, monacula.diff.Options {})

// For each piece.
let _ = new.push(bytes)
d.grow(old, new)

// At the end.
d.finish(old, new)
```

Read a patch in pieces:

```blood
// r.files() has the names, modes, lines and a Diff for each file.
let r = monacula.diff.Reader.new(monacula.diff.Options {})
r.push(bytes)
r.finish()
```
