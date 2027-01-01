# Files and drafts

`monacula.files` needs no window. Bytes that are no UTF-8, line breaks and a last break stay as they were found.

```blood
let k = monacula.files.Keeper.start(folder, monacula.files.Pace {})?       // one for the app: threads for the disk
let o = monacula.files.open(path, monacula.files.Wish {})                  // Ok: o.text, o.form, o.was. Err: a Trouble, t.say() is a sentence
let g = k.guard(monacula.files.Header { path: .Some(path.clone()), form: o.form, was: .Some(o.was.clone()) }, code.text())

g.changed(change, now)                                  // after each edit
k.keep(mut g, code.text(), now, false)                  // each turn; g.due() says when it is needed next
k.save(mut g, code.text(), monacula.files.Order { path: path.clone(), form: g.header().form, was: g.header().was.clone() }, now)
for n in k.news() { ... g.heard(n, now) }               // Found: a draft of before. Saved, NotSaved, NotKept: tell the user. No answer for long: g.waited(now)
k.finish()                                              // waits until all is written
```

- `Trouble.Changed`: somebody else has changed the file. Ask, then save with `over: true`. `monacula.files.look(mut was)` tells it earlier.
- `Trouble.Exists`: the name is taken, and `was` does not belong to it, as after "Save as". Ask, then `over: true`.
- `Trouble.Letter`: the encoding has no such letter. It says where.
- `k.drop(g)`: the user throws the text away.
- Latin-1 and Windows-1252 only when picked: `Wish { encoding: .Some(.Latin1) }`. The limit is 1 GB: `most`.
- To run out of memory ends the app. Tell `Wish` how much is `free`, and a file over 16 MB that would take more is not read: `Trouble.NoMemory`.

**When a draft cannot be kept,** the guard tries again: after 1 s, then each time after twice as long, 32 s at most. A change is tried as soon as ever.

**Without threads,** as in a browser: `Keeper.by_post` in place of `Keeper.start`, all else the same. Each turn send what `k.letter()` gives to the program that keeps the drafts, a `Desk`, and give its answers to `k.heard`. `files/web` has both sides for a page and a worker. Drafts only, no saves yet. [What a browser can promise](browser.md).

What a kill or a power cut can do: [DESIGN.md](../DESIGN.md#files). Try it, with files of its own:

```sh
sh files/tools/check.sh .deps/files-check
.deps/files-check saves 300     # kills a program that saves, at random moments
.deps/files-check rivals 100    # two programs that save one file at the same time
.deps/files-check drafts 100    # the same while it types
```
