# Monacula

A code highlighter, viewer and editor package in the [Blood](https://github.com/anomalyco/blood) language.
The text is stored once. Whole, streamed and edited text get equal colors.

![The demo: a file, a stream and an editor](docs/demo.png)

## State

Early. Typing, selection, mouse and clipboard work on four systems:

| System | State | Missing |
|---|---|---|
| macOS, arm64 | Daily work is done here. Tests, and a check in a real window | |
| Linux, x86-64 | Tests, gate, and a check in a window under X11: 34 of 34. Under Wayland (Weston) tried by hand. Both without a graphics card, drawn by the processor | Emoji: most show as empty boxes, a few simple ones without color. Scrolling sideways, screen readers, input methods under Wayland. `ui` 0.0.28 has none of these. Speed on a real screen: not known |
| Windows, x86-64 | Tests, and a check in a window on a GitHub machine without a graphics card: 23 of 23 | A person with a real screen, keyboard and touchpad: [please try it](docs/windows-test.md). |
| Web, Wasm | Check in Chrome 36 of 36 on Linux, 32 of 32 on macOS, first picture after 0.1 s. A key takes 2.2 ms of script; the time until Chrome shows it is not in that | Screen readers, touch, find in the page. Other browsers: not run |
| Linux and Windows on arm64, Mac with Intel | The parts without a window compile for Linux arm64 and macOS arm64 from Linux. Never run | |

![The demo under Linux, in Chrome and under Windows](docs/platforms.png)

Input methods (Chinese, Japanese), dead keys and a tree for screen readers are there. Nobody has listened to it with VoiceOver yet: [docs/voiceover-test.md](docs/voiceover-test.md). In Arabic words the caret stands only near its letter.

## Packages

| Folder | Package | Does |
|---|---|---|
| `text` | `monacula.text` | Text tree, edits, undo |
| `colors` | `monacula.colors` | Lexers, states, tokens, themes |
| `languages` | `monacula.languages` | Add-on: 152 rarer languages |
| `diff` | `monacula.diff` | Line and word diffs, rows for a diff view, patches |
| `find` | `monacula.find` | Finds words or a pattern, in small steps, kept right under edits |
| `notes` | `monacula.notes` | Marks on a text, such as errors or changes, that move with its edits |
| `code` | `monacula.code` | A text, its colors and notes, kept right under edits and streams |
| `view` | `monacula.view` | Draws it in a Blood `ui` window |
| `editor` | `monacula.editor` | Add-on: changes the text at all carets, undo, brackets, indent, comments |
| `diff-view` | `monacula.diff_view` | Add-on: changes of many files, in one column or side by side: edit, accept, reject, find |
| `hints` | `monacula.hints` | Add-on: a list for completion and a box for messages |
| `lsp` | `monacula.lsp` | Add-on: talks to language servers; bytes in, bytes out |
| `lsp-run` | `monacula.lsp_run` | Add-on: runs a language server on a thread of its own |
| `files` | `monacula.files` | Add-on: opens and saves files without damage, keeps drafts of unsaved text |
| `rich` | `monacula.rich` | Add-on: code with its colors as HTML and as RTF |
| `rich-copy` | `monacula.rich_copy` | Add-on: puts that on the clipboard of macOS and Windows |
| `host` | `monacula.host` | Add-on: a loop with one frame for each refresh, fonts for code, what the user has set in the system |
| `themes` | `monacula.themes` | Add-on: 71 well-known themes, Dracula first |
| `zed-theme` | `monacula.zed_theme` | Add-on: reads Zed theme files |
| `vscode-theme` | `monacula.vscode_theme` | Add-on: reads VS Code theme files |
| `demo` | `monacula.demo` | A file, a stream and an editor side by side |
| `app` | `monacula.app` | A light text editor for macOS, Linux and Windows: [app/README.md](app/README.md) |
| `web` | `monacula.web` | The demo in a browser |
| `bench` | `monacula.bench` | Times the demo in a real window. macOS only, not part of the library |

How it works: [DESIGN.md](DESIGN.md). How fast it is: [docs/speed.md](docs/speed.md).

## Languages

The core has 40: TypeScript, JavaScript, TSX, JSX, JSON, JSON5, JSON lines, Markdown, MDX, HTML, CSS, SCSS, Less, Vue, Svelte, Python, Blood, Rust, Go, Java, Kotlin, Swift, C, C++, C#, PHP, Ruby, Lua, shell, SQL, YAML, TOML, XML, diff, Docker, regular expressions, CoffeeScript, HLSL, Sass and Stylus. All others show as plain text, also inside a Markdown fence.

The add-on has the rest. Use its engine in place of `monacula.colors.Engine`:

```blood
let engine = monacula.languages.Engine.new()
```

The highlighter alone, core against all: a program of 0.96 MB, not 1.9, built in 2.3 s, not 3.6, on an M4: [docs/speed.md](docs/speed.md#program-size).

## Themes

![One text in six themes](docs/themes.png)

The core has one dark and one light theme. All others are add-ons: an app that does not use them does not grow by a byte.

```blood
let theme = monacula.colors.Theme.dark()                       // or Theme.light()
theme.ground = .hex(0x000000)                                  // one part; the gutter follows unless it has a color of its own
theme.recolor_text(.hex(0xffffff))                             // the text, and all kinds that looked like it
let _ = theme.paint("string", monacula.colors.Ink { color: .hex(0xf1fa8c), italic: true })

let theme = monacula.themes.dracula()                          // from the add-on
let all = monacula.zed_theme.read(file)?                       // all themes of a Zed file
let one = monacula.vscode_theme.read(file)?                    // the theme of a VS Code file, `None` if there is none in it

let look = monacula.view.Look { size_pt: 14.0, line_height: 1.6, numbers: false, pad_y: 8.0, caret: .Block }
look.face = ui.FACE_USER                                       // your fonts, as registered with the window
look.bold = ui.FACE_USER + 1
look.italic = ui.FACE_USER + 2
look.bold_italic = ui.FACE_USER + 3
look.cell = window.measure_text("MMMMMMMMMM", look.size_pt, look.face, "") / 10.0
```

`cell` is the width of one character. Measure it again after each change of the font or its size, or letters and caret drift apart. Without fonts of their own, bold and slanted text look like plain text. The demo does both: `faces` and `with_faces` in [host/fonts.blood](host/fonts.blood).

The other parts keep their colors when you change the ground. For a very different ground start with `Theme.plain(name, dark, ground, text)`, which mixes them from your two colors.

Give the view another theme and the next frame shows it. No line is lexed again. After a change of the font or the spacing call `Pane.restyle`: the line at the top stays there.

Where each theme comes from, and which were left out: [themes/NOTICE.md](themes/NOTICE.md). A VS Code theme that takes colors from a second file (`include`) is refused: the error `Elsewhere` names that file.

To make `themes/data.blood` again: `sh tools/pierre.sh && sh themes/tools/gen.sh`.

## Blood

![One Blood file in four styles over the same theme](docs/blood.png)

The lexer for Blood follows the compiler of Blood 0.0.28. `from`, `layer` or `default` is a keyword only where the compiler takes it as one. Types, constants, enum cases, module paths, effect words and attributes have kinds of their own.

A style is a short list of inks for one language. It lies over your theme: ground and caret stay. Blood wears the look of its website in every theme, with its selection: white letters on red, where found words have a line around them.

```blood
theme.wear(monacula.colors.BLOOD, monacula.colors.Style.compiler())    // or website(), vs_code(); for a menu: Style.for_blood()
theme.wear(monacula.colors.BLOOD, monacula.colors.Style {})            // no style: the inks of the theme
let whole = monacula.colors.Style.website().theme(true)                // a theme with the ground of the website, #0a0a0a

let rust = monacula.colors.Lang.named("rust") ?? monacula.colors.PLAIN
theme.wear(rust, monacula.colors.Style { name: "Mine", rows: [monacula.colors.Row { kind: "keyword", dark: red, light: dark_red }] })
theme.wear(rust, monacula.colors.Style { select: .Some(monacula.colors.Select { ground: .hex(0xffd60a), ink: .hex(0x000000) }) })   // or its selection alone
theme.select_ink = .Some(.hex(0xffffff))                               // one ink for selected text in all languages without such a style
```

The next frame shows it, and no line is lexed again. It works in the view, the editor, a diff with files of many languages, blocks of a chat, fences in Markdown and copied code. An ink that is weaker on your ground than on its own one gets lighter, or darker. After you change the ground or an ink by hand, call `theme.refit()`. Both `wear` and `refit` keep the contrast that `theme.sharpen` asked for.

The signs and comments of the website are grey on purpose: contrast 3.5 on your ground, 2.1 or more on a match. On its selection all letters are white, with 4.9. For more, choose another style or call `theme.sharpen`.

`sh colors/tools/roles.sh` compares the kinds with the compiler's own highlighter on 6,416 files of the Blood repository, and fails if a difference or its count is not in [differences.txt](colors/tools/roles/differences.txt).

## Reading

```blood
let look = monacula.view.Look { wrap: true, folds: true, guides: 2 }    // long lines go on in the next row, signs to fold, lines in the indent

pane.toggle_fold(code, look, line)                                      // by code what a click on the sign does
pane.fold_all(code, look)
pane.open_all(code, look)
pane.show_range(code, look, range)                                      // scrolls there, selects it, opens folds
```

`copy: true` shows a button that copies all of the text: `Pane.wish` gives `CopyAll`, and `monacula.view.whole_text(code)` is the text. A double click and a drag select by words, three clicks and a drag by lines. While the mouse is held outside, `pane.pulls` is true: then call `pane.pull(code, look, seconds)` about 60 times a second.

Call `Pane.work` before each frame, as the demo does. It colors, counts rows, and looks for the end of a long fold and for the bracket that belongs to the one at the caret, in steps.

### Many blocks in one scroll view

For code in a chat: each block is as high as its text, the app scrolls. A block keeps no scroll place up and down and draws only the part on screen.

```blood
let high = pane.height_for(code, look, width)            // for each block, before a frame; next to nothing when nothing changed
pane.show_part(code, look, from, visible)                // for each block: which points of it can be seen, 0 for none
monacula.view.block(mut v, "code", code, pane, look, theme) { move e => .At(i, move e) }

pane.apply(code, look, e)                                // for each event
list_top += pane.wants()                                 // a key or a drag went past the edge
```

The wheel goes on to your scroll view, a turn sideways stays in the block. The full example, with an answer that arrives: [demo/chat.blood](demo/chat.blood).

![An answer with three code blocks, each with a button that copies it](docs/chat.png)

## Editing

![Three carets, each with a quote that closed by itself](docs/carets.png)

```blood
let e = monacula.editor.Editor.new()                                // one for each pane
let r = e.on(mut code, mut pane, look, event, now)                  // each event; now: a clock in nanoseconds
match r.need { .Copy(s) => ..., .Paste => ..., .Nothing => () }     // the clipboard is yours; then e.paste(mut code, mut pane, look, text)
f.moved_all(code.text(), r.changes)                                 // whatever else follows the text, such as a search

e.run(mut code, mut pane, look, .Comment, now)                      // a command from a menu, a list or a test: monacula.view.ACTS
e.heard(code, mut pane, look, change)                               // after a change of a stream or an agent: undo leaves it alone
e.heard_all(code, mut pane, look, all.changes)                      // the same after Code.edit_all, such as by a formatter
e.read_only = true                                                  // moves and copies only
e.options.close_quotes = false                                      // also close_brackets, type_over, wrap, delete_pairs, indent_lines, indent, pause, memory
```

| Do | macOS | Linux, Windows |
|---|---|---|
| One more caret | Option and click | Alt and click |
| Select columns | Option, Shift and drag | Alt, Shift and drag |
| One more caret above or below | Command, Option, Up or Down | Ctrl, Alt, Up or Down |
| The next same word, all of them | Command and D; Command, Shift and L | Ctrl and D; Ctrl, Shift and L |
| Back to one caret | Escape | Escape |
| Move lines; copy them with Shift | Command, Control, Up or Down | Alt, Up or Down |
| Comment, join, delete lines | Command and `/`, J, Shift and K | Ctrl and `/`, J, Shift and K |

Without a key: `.TrimBlanks`, `.EndWithBreak`. Bind any command with `pane.keys`. 10,000 carets in 100,000 lines: a letter takes 0.6 ms on an M4, the slowest command 12 ms. Some window managers on Linux keep Alt and click for themselves. More: [DESIGN.md](DESIGN.md#editor).

## Copy with colors

![Code pasted into a page, from a dark and from a light theme](docs/rich.png)

```blood
let _ = code.color(mut engine, parts, 1_048_576)                                     // true when they have their final colors
let r = monacula.rich.of(code, parts, theme, monacula.rich.Options { face: "Menlo", size_pt: 13.0 })     // r.text, r.html, r.rtf
if !monacula.rich_copy.put(r) { let _ = window.clipboard_write(r.text) }             // on Linux always the plain text
```

`parts` are ranges of the text, such as the selections of all carets. An app that knows no colors still gets the plain text. `ground: false` leaves out the ground of the theme. HTML or RTF over 4 MB (`most`) is left out. `monacula.rich.page` makes a file of it. For a diff: `review.selection()` has the file, the side and the parts, `review.color_selection(mut engine, selection, 1_048_576)` does the same as `code.color`, `review.sheet(file).code(side)` is the text.

| System | Plain text | HTML | RTF |
|---|---|---|---|
| macOS, Windows | yes | yes | yes |
| Web | yes | yes | no |
| Linux | yes | no | no |

## Files and drafts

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

What a kill or a power cut can do: [DESIGN.md](DESIGN.md#files). Try it, with files of its own:

```sh
sh files/tools/check.sh .deps/files-check
.deps/files-check saves 300     # kills a program that saves, at random moments
.deps/files-check rivals 100    # two programs that save one file at the same time
.deps/files-check drafts 100    # the same while it types
```

## Editing, for everyone

![Letters of a Japanese input method on their way, Hebrew and Arabic in strings](docs/people.png)

```blood
if pane.finish(code, look, e) is .Some(x) { put(x.0, x.1) }         // for each event: letters of an input method that it ends. Code.edit, Pane.moved, Pane.go
match pane.wish(code, look, e) {                                    // a small field with one caret and no undo; else use monacula.editor
    .Replace { at, text } => replace(at, text)                      // the same, then Pane.reveal
    .Nothing => pane.apply(code, look, e)
    ...                                                             // clipboard and undo
}

pane.tell_host(code, look, place, mut window)                       // once a turn, or dead keys and input methods do not work on macOS
if pane.beat(now, monacula.view.Beat {}) is .Some(ns) { ... }       // the caret blinks: call it again after so many nanoseconds

pane.read_aloud = true                                              // a screen reader is on
let _ = window.a11y_announce(pane.take_words(), false)              // once a turn: the letter, word or line of the last move

pane.keys = [monacula.view.Bind { key: .Char { ch: 'd' }, mods: ui.Mods { cmd: true }, act: .DeleteWordRight }]
theme.sharpen(7.0)                                                  // more contrast
```

`edit` gives the focus to `monacula.view.focus_id(id)`, not to `id`. A menu can send `.Do { act: .Copy, extend: false }`. Keys are those of the platform; Control, Shift and M lets Tab leave the editor. On macOS switch the window with accents off for your app, as `host/native/user.m` does: `ui` 0.0.28 would type "e" and "é". Take its `CommandLetters` too: without it no key with Command works on a Russian or Greek keyboard. The demo asks macOS for a screen reader, less motion, more contrast and the times of the blink: [host/user.blood](host/user.blood). Limits: [DESIGN.md](DESIGN.md#for-everyone).

## Find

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

`f.count()` counts so far, `f.is_done()` says if that is all, `f.number(at)` tells "3 of 12". The full example: [demo/search.blood](demo/search.blood).

## Errors, hints and completion

![Errors under the text, beside it and in the scroll bar, a message and a list for completion](docs/hints.png)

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

Only the program that you name is started: a full path, or a name from `PATH`. `folder` is the root of the project: a program that lies in it is never started by its name, also when `PATH` leads there. The home of the user does not count as a project. The server itself can still read and run what lies there, as each language server does: ask before you start one for a folder that you do not trust. The full example: [demo/tools.blood](demo/tools.blood). More: [DESIGN.md](DESIGN.md#notes).

## Diffs

![The same changes in one column, and side by side with a comment under a line](docs/diff.png)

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
match reply.need { .Copy(s) => clipboard = s, .Paste => { let _ = r.paste(clipboard) }, .Nothing => () }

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

The full example: [demo/diff.blood](demo/diff.blood) and [demo/diff_edit.blood](demo/diff_edit.blood).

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

## Tests

You need [Blood](https://github.com/anomalyco/blood) 0.0.28 with Clang 16 or newer. The gate also needs `git`, [Bun](https://bun.sh) and network access on its first run.

```sh
sh tools/test.sh   # unit tests of all packages
sh tools/gate.sh   # colors and code against Pierre, Blood against its compiler, patches against git
sh tools/layers.sh  # the parts without a window: here, as WebAssembly, and machine code for other systems; also in the gate
sh tools/random.sh .deps/random && .deps/random 60    # random work in all languages for 60 s
```

`sh rich-copy/tools/check.sh` on macOS: code with colors goes to a clipboard of its own and comes back as macOS reads it. Yours is left alone.

The random test edits, undoes, streams, scrolls, selects and draws, and compares with a slow simple model. It prints the seed of each session: `.deps/random one SEED` runs that one again.

The gate fetches [Pierre](https://github.com/pierrecomputer/pierre) and [Blood](https://github.com/anomalyco/blood) at pinned commits, makes its cases from them and builds four checkers. All of it goes into `.deps/`, which git ignores.

| Checker | Compares |
|---|---|
| `code/tools/gate` | Whole, streamed, edited and undone text |
| `colors/tools/checker` | Colors with Pierre's own WebAssembly, and the lexers written by hand with the translated ones |
| `colors/tools/roles` | Colors of Blood with the highlighter of its compiler |
| `diff/tools/gate` | Our patches with `git apply`, and git's patches with the real files |

To make `colors/gen` and `languages/gen` again: `sh tools/pierre.sh && bun colors/tools/gen.ts .deps/pierre/packages/highlights`.

## Demo

```sh
blood build monacula.demo.main -o .deps/demo
.deps/demo docs/sample/queue.ts docs/sample/answer.md                    # a window
.deps/demo --shot demo.png docs/sample/queue.ts docs/sample/answer.md    # a picture without a window, macOS
```

On Linux and Windows press Ctrl where this text says Command, and Alt for Option. The usual keys of these systems work: Ctrl and Left for a word, Ctrl and Home, Ctrl and Y, Shift and Insert.

In the window, Command and T gives the next theme, with Shift the one before. Command and P gives the next style for Blood. Command and plus or minus changes the size of the text, Command and L the line numbers, Command and K the caret, Command and R wraps long lines or not, Command and U draws lines in the indent. Command and `[` folds the block of the caret, Command and `]` folds all. The signs left of the text do the same.

Command, Shift and C copies with colors; Command and C copies plain text, as always. In the browser it is Alt, Shift and C, on a Mac Control, Shift and C.

Command and F searches in the pane: type, Enter for the next hit, with Shift the one before, Escape to end. Command and I: upper and lower case count. Command and B: whole words. Command and E: regular expression. Tab goes to the words that replace: Enter replaces a hit, Command and Enter all.

On macOS the demo draws at most one new frame for each refresh of the screen: `monacula.host.Pace`. Your app can use it too. `--plain`, as the first word, turns it off. What it gains, and where it does not: [DESIGN.md](DESIGN.md#in-a-real-window).

```sh
.deps/demo --theme dracula docs/sample/queue.ts          # dark, light, an id from themes/data.blood, or a Zed theme file
.deps/demo --theme dracula+compiler docs/sample/note.blood   # and a style for Blood: website, vs-code, compiler, app-theme
.deps/demo --theme blood docs/sample/note.blood              # the website with its ground; blood-light
.deps/demo --themes themes.png docs/sample/weather.ts dark light dracula tokyo-night rose-pine-dawn zed-theme/samples/one.json
.deps/demo --themes docs/blood.png docs/sample/note.blood dark+website dark+vs-code dark+compiler dark+app-theme
```

A file with a language server. The program and its arguments are one word for the shell:

```sh
.deps/demo --server "typescript-language-server --stdio" docs/sample/basket.ts
.deps/demo --server "blood lsp" text/text.blood
```

Control and Space opens the list, Command and I says what is at the caret, F8 goes to the next problem, F12 to the definition, Shift and F12 lists all places, Command, Shift and F formats. The help for a call stays open while you type its arguments. Page Up and Page Down go through a long box, Escape closes it.

A file as a page with its colors:

```sh
.deps/demo --theme light --html page.html docs/sample/queue.ts
```

An answer in Markdown that arrives bit by bit, with blocks of code:

```sh
.deps/demo --chat docs/sample/answer.md
```

Changes of two files, or of a patch:

```sh
.deps/demo --diff docs/sample/before/queue.ts docs/sample/queue.ts
git diff > .deps/a.patch && .deps/demo --diff .deps/a.patch
.deps/demo --diff-shot docs/diff.png docs/sample/before/queue.ts docs/sample/queue.ts docs/sample/before/weather.ts docs/sample/weather.ts
.deps/demo --diff-time .deps/a.patch    # frame times without a window
```

| Keys | Do |
|---|---|
| Command and D | One column or side by side |
| Option and Up or Down | Previous or next change |
| Enter, with Shift | 20 more lines around the change, all of them |
| Option and Left or Right | Close or open the file |
| Command and A, Command and C | Select one side of a file, copy |
| Command, Shift and C | Copy with colors |
| E, or a click into the new text; Escape | Write there; read again |
| Command and Enter; Command, Shift and Backspace | Accept or reject the change, or the selected lines. With Option: the whole file |
| Command and Z, with Shift | Undo, redo, also of accept and reject |
| F7, with Shift | Next or previous change, also while you write |
| Command and R | Wrap long lines or not |
| Command and F | Find in all files. Enter: next, with Shift the one before |

Mouse: a click on a fold opens all of it, on its arrows 20 lines. A click on a head closes the file. A click on a line number opens a comment under the line, one more closes it. The demo never writes to your files.

### Linux

`ui` needs the headers of Wayland, XCB, xkbcommon, FreeType, HarfBuzz, Fontconfig and D-Bus, and [wgpu-native v29](https://github.com/anomalyco/blood/blob/v0.0.28/pkg/ui/README.md). Blood takes headers only from the usual system folders ([issue](https://github.com/anomalyco/blood/issues/2922)). Chinese, Japanese and Korean need the font Noto Sans Mono CJK.

```sh
sh tools/window.sh .deps/demo    # keys, mouse, wheel and clipboard, in an X server of its own without a screen
```

### Windows

Blood needs Clang and the Windows SDK; from another system the program cannot be linked. [This job](.github/workflows/windows.yml) builds it and runs `tools/window.ps1`. To try it by hand: [docs/windows-test.md](docs/windows-test.md).

### Web

```sh
sh web/build.sh .deps/web    # needs wasm-ld and Bun
bun web/serve.ts .deps/web
bun web/check.ts .deps/web   # the check, in a Chrome without a window
```

The browser keeps Ctrl and T for itself, and Ctrl and F. In the page the keys of the demo take Alt, on a Mac Control.

## Times without a window

The main table of [docs/speed.md](docs/speed.md) for your machine, about 2 minutes, macOS or Linux:

```sh
sh bench/all.sh my-numbers.md
```

One part alone:

```sh
sh bench/texts.sh     # fetches the texts
sh bench/times.sh .deps/times
.deps/times .deps/texts lexers               # or: table, lines, memory, open, view, find, hard, folds, blocks, people, editor, key, notes, all
.deps/times .deps/texts file python FILE     # a file of your own
.deps/times .deps/texts reviews              # edits, wrap and find in diffs
.deps/times .deps/texts changes              # diffs; patches of your own may follow
```

## Times in a real window

On macOS. A window opens, takes the focus and gets keys and scrolling from the program itself. Each run stops after 60 s at most.

```sh
sh bench/build.sh .deps/stock
sh bench/run.sh ".deps/stock|check"                                   # do keys, mouse and trackpad do the right thing?
sh bench/run.sh ".deps/stock|people"                                  # an input method; with READER=1 the tree for screen readers
F="fling 1,fling 1,fling 1,fling 1"
FILE=a-long-file.ts sh bench/run.sh ".deps/stock|single 30,fast 250,steady 4,steady 4,$F,$F,resize 3" >.deps/times.txt
bun bench/report.ts .deps/times.txt
STREAM=docs/sample/answer.md sh bench/run.sh ".deps/stock|shot docs/demo.png"    # the picture above
```

- `FILE` and `STREAM` name the texts. `WRAP=1` wraps long lines. `AT=end` starts at the end of a line, for texts with very long ones. `PROBE_CPU_MS` and `PROBE_GPU_MS` make each frame heavier. `PROBE_STRAY_MS` makes scroll events come late, by chance up to so much.
- `theme 3` in the plan presses Command and T at each refresh for 3 seconds.
- `STILL=1`: a caret that does not blink. `SHOT=file.png` with `people` keeps a picture.
- `PLAIN=1` draws as `ui` does by itself, without the loop of the demo.
- `VIEW=changes FILE=old STREAM=new` shows a diff, `VIEW=changes FILE=patch` a patch. Its `check` needs `docs/sample/before/queue.ts` and `docs/sample/queue.ts`.
- `check` leaves the clipboard alone. `run.sh` fails if a step fails.
- Eight blocks of `fling` or `page` try eight places between two refreshes. One block alone says little.
- To compare with a changed `ui`: `sh bench/build.sh .deps/changed FOLDER`, where the folder is a changed copy of Blood's `pkg`. Build the other side the same way from an unchanged copy.
- "In front" in the table counts the blocks in which the app was active and its window could be seen. Do not trust the others.

## License

Own code: MIT, see [LICENSE](LICENSE).

The lexers are a translation to Blood of [Pierre Highlights](https://github.com/pierrecomputer/pierre) (`@pierre/highlights`), Copyright 2025 Pierre Computer Company, Apache 2.0.
Those for JSON, TypeScript, JavaScript, JSX, Python, shell, CSS, SCSS, Less, Rust, Go, C, C++, Java, C#, YAML, SQL, HTML, Blood and the text of Markdown are written by hand after the same sources.
The rules for Blood and two of its styles come from the [Blood](https://github.com/anomalyco/blood) repository, Copyright (c) 2026 Anomaly, MIT. The third has the colors of VS Code, Copyright (c) Microsoft Corporation, MIT.
The themes of the add-on are by other authors, under MIT or Apache 2.0: [themes/NOTICE.md](themes/NOTICE.md).
Details: [NOTICE](NOTICE) and [licenses/Apache-2.0.txt](licenses/Apache-2.0.txt).
