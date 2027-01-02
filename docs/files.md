# Files and drafts

`monacula.files` opens and saves text files, and keeps drafts of unsaved text. It needs no window. What it does not understand stays as it was in the file: bytes that are not UTF-8, the kind of line breaks, and the break at the end.

```blood
// One for the whole app. It has threads for the disk.
let k = monacula.files.Keeper.start(folder, monacula.files.Pace {})?

// Ok: o.text, o.form, o.was. Err: a Trouble, and t.say() explains it.
let o = monacula.files.open(path, monacula.files.Wish {})
let g = k.guard(monacula.files.Header {
    path: .Some(path.clone()), form: o.form, was: .Some(o.was.clone())
}, code.text())

// After each edit.
g.changed(change, now)

// Each turn. g.due() says when it is needed next.
k.keep(mut g, code.text(), now, false)
k.save(mut g, code.text(), monacula.files.Order {
    path: path.clone(), form: g.header().form, was: g.header().was.clone()
}, now)

// Found is a draft from an earlier run. Tell the user about Saved, NotSaved and
// NotKept. If no answer comes for a long time: g.waited(now).
for n in k.news() { ... g.heard(n, now) }

// Waits until everything is written.
k.finish()
```

- `Trouble.Changed`: another program has changed the file. Ask the user, then save with `over: true`. `monacula.files.look(mut was)` can tell you earlier.
- `Trouble.Exists`: there is already a file with this name, and it is not the one you opened, as after "Save as". Ask the user, then save with `over: true`.
- `Trouble.Letter`: the encoding has no such character. It says where.
- `k.drop(g)`: call it when the user discards the text.
- Latin-1 and Windows-1252 are used only when you ask for them: `Wish { encoding: .Some(.Latin1) }`.
- The size limit is 1 GB. `most` changes it.
- An app that runs out of memory ends. So tell `Wish` how much is `free`: a file over 16 MB that needs more is not read, and you get `Trouble.NoMemory`.

**When a draft cannot be kept,** the guard tries again after 1 s, and then waits twice as long each time, 32 s at most. A new change is tried without this wait.

**Without threads,** as in a browser: `Keeper.by_post` in place of `Keeper.start`, all else the same. Each turn send what `k.letter()` gives to the program that keeps the drafts, a `Desk`, and give its answers to `k.heard`. `files/web` has both sides for a page and a worker. [What a browser can promise](browser.md).

Files of the user go another way there, for only the page reaches them. `Reach.open`, `Reach.look` and `k.reach()`, which gives the next save, are jobs: `r.next(told)` says what the page does next, such as `See`, `Write` or `Swap`, until it is `Over`. The rules are those of `open`, `look` and `save`. `web/app/files.ts` does the deeds in Chromium.

What can be lost when the app is killed or the power fails: [DESIGN.md](../DESIGN.md#files). You can try it. The check makes its own files:

```sh
sh files/tools/check.sh .deps/files-check
.deps/files-check saves 300   # kills a program at random moments while it saves
.deps/files-check rivals 100  # two programs save one file at the same time
.deps/files-check drafts 100  # kills a program at random moments while it types
```
