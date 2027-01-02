# Files and drafts

`monacula.files` opens and saves text files, and keeps drafts, so unsaved text survives a crash. It needs no window. Encoding, line breaks and bytes that are not UTF-8 stay as they were in the file.

You need its [`package.blood`](../files/README.md). In `main`, also provide `std.sys.Threads.Live`, `monacula.files.ExtrasC` and `monacula.files.Extras.Real`.

`turn` is the function that your window calls [after each batch of events](../examples/edit/README.md#how-an-app-is-built). `now` is `std.perf.now_ns()`.

```blood
// One for the whole app. `folder` is for the drafts of this app only.
let k = monacula.files.Keeper.start(folder, monacula.files.Pace {})?

// Err(t): t.say() explains it to the user.
// Ok(o): o.text is the text, o.form its encoding and line breaks. o.was shows
// later whether another program has changed the file.
let r = monacula.files.open(path, monacula.files.Wish {})
// One guard for each open text. It decides when to write the draft.
// `code` is the text in your editor.
let g = k.guard(monacula.files.Header {
    path: .Some(path.clone()), form: o.form, was: .Some(o.was.clone())
}, code.text())

// After each edit.
g.changed(change, now)

// In `turn`. g.due() says when it is needed next.
k.keep(mut g, code.text(), now, false)

// When the user saves.
k.save(mut g, code.text(), monacula.files.Order {
    path: path.clone(), form: g.header().form, was: g.header().was.clone()
}, now)

// In `turn`: the results. Give each to the guard with the same `key`.
for n in k.news() { ... g.heard(n, now) }

// At the end. It waits until everything is written.
k.finish()
```

## What the news says

| News | What to do |
|---|---|
| `Found` | There is a draft from an earlier run. Show its text, and get its guard with `k.guard_of` |
| `Saved` | Tell the user |
| `NotSaved` | Tell the user why: `trouble.say()` |
| `NotKept` | Tell the user that the draft is not on the disk. The guard tries again by itself |

When the user discards a text, call `k.drop(g)`. Otherwise its draft comes back at the next start.

## When a file cannot be opened or saved

| `Trouble` | What to do |
|---|---|
| `Changed` | Another program has changed the file. Ask the user, then save with `over: true` |
| `Exists` | "Save as" would replace another file. Ask the user, then save with `over: true` |
| `Letter` | The file's encoding has no such character. The error says where it is |
| `NoMemory` | The file needs more memory than is free |

To learn earlier that a file has changed, call `monacula.files.look(mut was)`.

## Options for opening

| In `Wish` | What it does |
|---|---|
| `encoding: .Some(.Latin1)` | Reads Latin-1. Also `.Windows1252`. Neither is detected for you |
| `most` | The largest file, in bytes: 1 GB if you do not set it |
| `free` | How much memory is free. Set it, or a very large file can crash your app |

## Limits

- A draft is written 1 s after the last key, and every 4 s while the user keeps typing. A crash can cost the last 5 s.
- Drafts are not encrypted. Only the user's own account can read them.
- In a browser only Chrome and its family can save into a file. In the others a save is a download.

## In a browser

A browser has no threads for this, so a worker keeps the drafts:

1. In the page, use `Keeper.by_post` instead of `Keeper.start`.
2. In `turn`, send what `k.letter()` gives to a `Desk` in the worker.
3. Give the answers of the `Desk` to `k.heard`.

Both sides are in [files/web](../files/web).

Files are opened and saved step by step, because only the page can reach them:

1. Start a job with `Reach.open` or `Reach.look`, or take the next save from `k.reach()`.
2. `r.next(told)` says what the page does now, such as `See`, `Write` or `Swap`. Do it, and give the result to the next call.
3. Stop at `Over`. It has the same results as `open`, `look` and `save`.

[web/app/files.ts](../web/app/files.ts) does this in Chromium. What can be lost there: [the editor in a browser](browser.md).
