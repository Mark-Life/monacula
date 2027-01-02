# Monacula: design

Monacula stores a text once, in a tree, and draws it itself. The lexers come from Pierre: most are translated, and 35 languages have a lexer of our own, written by AI agents.
A text gets the same colors whether it was loaded whole, streamed in, or edited.
How fast it is, and how that was measured: [docs/speed.md](docs/speed.md).

## Packages

```
demo ──> view ──> code ──> text      (tree, pieces, undo)
 │        │         ├────> notes ──> text   (marks that move with edits)
 │        │         └────> colors    (lexers, states, tokens, the theme value and two themes)
 │        └──> ui            ▲
 └──> themes, zed-theme ─────┘       (add-ons: nothing in the core knows them)

vscode-theme ──> zed-theme, colors   (add-on: VS Code theme files)

languages ──> colors                 (add-on: the lexers of 150 rarer languages)

diff ──> text                        (changes, rows, patches)
find ──> text                        (hits of words or a pattern)

editor ──> find, view                (add-on: changes the text at all carets, undo, indent, comments)

markdown ──> editor, view            (add-on: Markdown as a page that can be edited)

hints ──> view                       (add-on: a list for completion, a box for messages)

lsp-run ──> lsp ──> text, notes      (add-on: the process ──> the protocol of language servers)

rich-copy ──> rich ──> code          (add-ons: the clipboard ──> code as HTML and RTF)

files ──> text                       (add-on: open, safe save, drafts of unsaved text)

diff-view ──> diff, editor, find     (add-on: changes of many files; the core does not know it)

demo, app ──> host ──> editor        (the loop of a window, the clipboard, fonts for code, what the user has set)

window ──> editor, host              (add-on: a whole window in a few lines; examples/ use it)
diff-window ──> window, diff-view    (add-on: the same for changes)
markdown-window ──> window, markdown (add-on: the same for a page of Markdown)
chat ──> window, diff-view, rich, markdown     (add-on: answers of a model as they arrive)
```

| Folder | Package | May use | Never |
|---|---|---|---|
| `text` | `monacula.text`, `monacula.text.tree` | `std` | caps, FFI, `colors` |
| `colors` | `monacula.colors`, `monacula.colors.gen` | `std` | caps, FFI, `text` |
| `languages` | `monacula.languages`, `.languages.gen` | `std`, `colors` | being used by the core, caps, FFI |
| `diff` | `monacula.diff` | `std`, `text` | caps, FFI, a clock, `ui`, changing a text |
| `find` | `monacula.find` | `std`, `text`, Blood's own `regex` | caps, FFI, a clock, `ui`, being used by `code` or `view` |
| `notes` | `monacula.notes` | `std`, `text` | caps, FFI, a clock, `ui` |
| `code` | `monacula.code` | `std`, `text`, `notes`, `colors` | caps, FFI, a clock, `ui` |
| `view` | `monacula.view` | the four above, `ui`, `ui.doc`, `regex` for what a letter is | own C code, a clock, changing a text |
| `diff-view` | `monacula.diff_view` | all above, `ui` | own C code, a clock, being used by the core |
| `editor` | `monacula.editor` | `text`, `colors`, `code`, `find`, `view`, `ui` for its events | own C code, a clock, being used by the core |
| `markdown` | `monacula.markdown` | `text`, `colors`, `code`, `view`, `editor`, `ui`, its window for the widths of words | own C code, a clock, being used by the core |
| `hints` | `monacula.hints` | `text`, `notes`, `colors`, `view`, `ui` | own C code, a clock, `lsp`, being used by the core |
| `lsp` | `monacula.lsp` | `std`, `text`, `notes` | caps, FFI, a clock, `ui`, being used by the core |
| `lsp-run` | `monacula.lsp_run` | `std` with processes, threads, files and the environment, `lsp` | FFI, `ui`, being used by the core |
| `rich` | `monacula.rich` | `std`, `text`, `colors`, `code` | caps, FFI, a clock, `ui`, being used by the core |
| `rich-copy` | `monacula.rich_copy` | `rich`, own C code for the clipboard | `ui`, being used by the core |
| `files` | `monacula.files` | `std` with files, clock, threads and random numbers, `text`, own C code for what belongs to a file but its bytes | `ui`, colors, being used by the core, a trap on any file or draft |
| `themes` | `monacula.themes` | `std`, `colors` | being used by the core, caps, FFI |
| `zed-theme` | `monacula.zed_theme` | `std`, `colors` | being used by the core, caps, FFI, a trap on any input |
| `vscode-theme` | `monacula.vscode_theme` | `std`, `colors`, `zed-theme` | the same |
| `host` | `monacula.host` | `view`, `editor`, `letters`, `ui`, own C code for the refreshes of the screen and what the user has set in the system | being used by the core |
| `letters` | `monacula.letters` | `ui`, own C code for the fonts and the input methods of Linux | being used by the core |
| `window` | `monacula.window` | `text`, `colors`, `code`, `view`, `editor`, `host`, `ui`, `ui.app` | own C code, `diff-view`, being used by the core |
| `diff-window` | `monacula.diff_window` | `window`, `diff-view` and what they use | own C code, being used by the core |
| `markdown-window` | `monacula.markdown_window` | `window`, `markdown` and what they use | own C code, opening a link, being used by the core |
| `chat` | `monacula.chat` | `text`, `colors`, `code`, `diff`, `view`, `diff-view`, `rich`, `markdown`, `host`, `window`, `ui`, `ui.app` | own C code, opening a link, being used by the core |
| `examples/*` | `show`, `print`, `chat`, `changes`, `edit`, `theme` | all but `demo` and `app` | more than 60 lines |
| `demo` | `monacula.demo` | all, `ui` | being used by another package but `bench` and `web` |
| `app` | `monacula.app` | all, `ui`, own C code for what `ui` has not: one process, dialogs, menus, files from the system | being used by another package |
| `files/web` | `monacula.files.web` | `files`; TypeScript in the worker and the page | `ui`, being a member of the workspace, or used by another package |
| `web` | `monacula.web` | all, `ui`, `ui.web`; TypeScript in the page | being used by another package, or a member of the workspace |
| `bench`, `bench/times`, `bench/work`, `bench/compare/own`, `tools/random` | `monacula.bench`, `.bench.times`, `.bench.work`, `.compare`, `.random` | all, `ui`; only `bench` has own C code | being used by another package, or a member of the workspace |

Packages name each other without a folder: Blood refuses a package from outside whose `package.blood` has a path in it, and finds the others in `workspace.blood`. Blood takes only the folder of a package, so each has a copy of its licenses. `bun tools/release.ts` checks both.

A window has one part that knows time and the system: `run` of `monacula.window`. `Page` and `Changes` have the same calls: `put`, `draw`, `on`, `turn`. Only `turn` sees the window, so all else can be tested without one. So the clipboard has to wait for it, and all events that come after a copy or a paste wait too: a cut, a paste and letters of one slow moment keep their order. `run` opens the window and gives the focus before its first turn: `ui` draws and then reads keys in one turn, so with a slow first frame all keys typed until then would be lost. The demo does the same. macOS puts its title bar on the content without the title, so `run` draws it, and a title that is too long loses its middle: a path ends with the name of the file.

An app with a loop of its own asks the clipboard in the event that wants it, as `ui` does for its fields: `on` of the demo and the app takes a closure with `host.Board`. Nothing has to wait then, and all that comes next, also a save or a close, finds the pasted text. `Board` lives for one turn and asks a clipboard that did not answer only once: under X11 each question costs 0.1 s, and a held Ctrl and V made the window stand still for 4 s. A field of `ui` reads the clipboard itself, each time, and loses the keys typed before it is drawn. So neither the app nor the demo has one: an open search of the demo takes the text of a paste from `Board`, and the app has `app/field.blood`, our editor in a pane of one line.

**A cut deletes only what the clipboard has taken.** The clipboard may refuse: `ui` 0.0.28 takes at most 4 MiB under X11 and Wayland. So the editor gives `Need.Cut` and deletes nothing; `Board.ask` puts the text on the clipboard and answers `Got.Cut` or `Got.Refused`; only then `Editor.cut`, or `Review.cut`, deletes. Otherwise the text stays, and the app and the demo say why.

`diff-window` and `markdown-window` are apart from `window`, or an app that only shows a file would fetch the packages for diffs and Markdown too.

**Public, but not for apps.** Blood 0.0.28 knows public, this package and this file, and nothing for "our other packages". So the explanation of such a name starts with `Inner:`. `bun tools/surface.ts` counts them apart, and [no version promises them](docs/release.md#what-a-version-promises).

## Main types

| Type | Is |
|---|---|
| `text.Text` | The bytes it was opened with, plus typed bytes, plus a tree of pieces. Places are byte offsets |
| `text.Change` | What an edit did: bytes and lines, before and after. `code` needs nothing else |
| `text.tree.Tree` | Tree with three sums, changed in place. Also holds the token pages of `code` |
| `colors.Engine` | Lexer memory for one line at a time |
| `colors.States`, `StateId` | The lexer states of one text, each stored once. Equal ids mean equal states |
| `colors.Token` | 4 bytes: kind and length |
| `notes.Notes` | Marks on a text, in sets by their source. `code.Code` owns one |
| `lsp.Client` | What one server was told and asked, and what of its answers still fits. The app owns it |
| `lsp_run.Server` | One process, started again when it ends. The app has to close it |
| `code.Code` | A `Text`, its colors and notes, its blocks and pairs of brackets |
| `colors.Theme` | An ink for each kind and a color for each part of a view |
| `diff.Block` | Old lines that became new lines. A list of them is a whole diff |
| `diff.Diff` | The rows of a diff view, kept right under edits and streams |
| `diff.Reader`, `File` | A patch as it arrives, and what it says about one file |
| `diff_view.Sheet` | One changed file: its rows, and both texts as `Code` |
| `diff_view.Review` | Many sheets in one scroll view, with the place of the reader. The app owns it |
| `find.Find` | A search in one text: its hits, kept right under edits. The app owns it |
| `chat.Chat`, `Part`, `Key` | A list of answers, one text, block or diff of it, and its numbers. The app owns the list |
| `editor.Editor` | The steps of undo and what the user has switched on. The app owns it, one for each pane |
| `files.Was` | What a file was when it was read or saved: a later look tells if somebody else changed it |
| `files.Keeper` | Threads for the disk: one keeps drafts, one for each file being saved, one looks at what was left at the start. One for the app, which has to call `finish` |
| `files.Guard` | What of one text is not on the disk yet. The app keeps one beside each text |
| `view.Look` | Font, size, line height, free space, line numbers, shape of the caret, wrap, signs of folds, guide lines |
| `view.Act`, `Bind`, `Platform` | What a key does, and the tables of macOS and of Linux and Windows |
| `view.Pane` | Scroll, size, selection, folds, marks, and rulers for long lines. The app owns it. It belongs to one `Code`: a new text needs a new pane |

## One pass over a line

```
text pieces ──put──> engine memory ──run──> tokens ──> page
                         ▲    │
            state before ┘    └close──> state after ──> id
```

1. `open(state before, n)` makes room and loads the state. `next(n)` skips the load for the line that follows.
2. `put` copies each piece of the line, line break included, straight from the text. This is the only copy.
3. `run(bytes)` lexes. False means it paused.
4. `close` stores the state after the line and gives its id.

## Rules that must hold

**1. One line at a time is the truth.** "Whole" means: line by line from the top. A chunk, an edit and a file then use the same steps and get the same colors.
Cost: against Pierre's whole-file run, 0.037% of the non-space bytes in 3,472 texts differ, and 3,437 texts are equal. Most of the difference is Mathematica (11%).

**2. The text of a line always starts at the same address in engine memory.** Some lexers keep addresses in their state (Dockerfile, Perl, Swift and others). With lines at different addresses, equal states got different ids in 79 of 15,052 texts.

**3. At least 32 zero bytes after the line.** One lexer (`gts`) reads past the end. Without them, one text got other colors. Junk before the line changed nothing.

**4. Memory grows in `open` only.** Records take 6 bytes and hold at least one byte of text, so `6 n` plus fixed room is always enough. The lexers never grow memory and never run out. A line over 16 MB (`WIDEST`) gets no colors: 16 MB already need 120 MB of engine memory. Zero pages that are not touched cost little.

**5. An engine holds nothing but the last state.** One engine per thread serves all texts. Call `open`, not `next`, when the text changes.
`check twin` and `check cases` run texts that end inside a string through the engine between two others.

**6. A state id belongs to one `States`,** and a `States` to one `Code`. It dies with the text. `Code` calls `States.keep` when `count`, the states in use, has doubled since the last time and is over 1,024. It also does so when the store is full (64 MB), or when more bytes were taken out of the text than are left. `bound` also counts free places: with it the store grew without end.

**7. The state after the last line is not stored.** Its place holds `START`, and `close` is not called. Else nearly every chunk of a stream leaves a state behind. The prototype did that: 50 states a block after 100 chunks.

**8. The local rule.** For every line outside `todo`: its tokens and the state after it are what its bytes and the stored state before it give.

| Event | What happens to `todo` |
|---|---|
| Open | One range: all lines. Stored states are `START` |
| Edit | The new lines join it. The last new line takes over the stored state of the last old line. Later ranges move |
| A line is lexed, state as stored | It leaves. At the end of the range: stop |
| A line is lexed, state is new | It leaves, the next line joins |

- Ranges may be worked on in any order. The end result is the same, because work goes on until `todo` is empty.
- **Visible lines first** needs no special case: cut the range at the top of the screen and start there, from the stored state. That is a guess. `is_sure` is false until the lines above are done.
- Tokens stay until new ones replace them. A line never turns blank.
- Tested: 784 random sessions of 40 steps in 192 languages, all equal. With the last row of the table switched off on purpose, 405 of them fail.

**9. A paused line keeps its engine.** Lines under 4 KB never pause. `work` puts the engine into `Code.paused` and gives the caller a new one (about 5 us).
It goes on only if the line and the state before it are still the same. Otherwise it is dropped. The proof failed without the second check.
Exception: a chunk that only makes the paused line longer lets it finish the old length first (`outgrown`). Those colors show at once, and the line stays in `todo`.
A line with rests needs no engine of its own: see "Long lines".

**9a. A gap starts anew.** `Code.gap_before(line)` says that lines are missing in front of a line, as between two parts of a patch. The state before it is `START` for good. So a comment left open in one part does not color the next. Gaps move with edits.

**10. No lexer runs for ever.** Every loop counts its rounds. A line may take 262,144 rounds plus 32 for each byte. At the limit the lexer leaves, the whole line becomes plain, its state after is `START` and the engine starts anew.
- In the translated lexers only a loop that could stand still checks the limit. `wat2blood.ts` finds these: all but those that move one variable a fixed step each round. After a call that can run out, the caller leaves too, so no code sees a half answer.
- In our own lexers each turn of the main loop is a round. It takes a token or leaves a bracket, a tag or a mode behind. The scans inside it only move forward in the line. Looks ahead for type arguments stop after 256 bytes. In CSS, SCSS and Less the look ahead for the end of a statement takes one more round for each byte: it can reach the end of the line. In Markdown each stop of a search for the end of code or of a run of `*`, and in Go each comment in a look ahead, takes 3 rounds more and one for each 16 bytes, about what the translated lexers take. The searches for the end of a link or an address are free: each remembers what it did not find, so it never reads a part of the line more than a few times. Natural CSS, 1 MB in one line, takes 1.1% of the limit.
- Natural text stays far below: at most 1.9% of the limit in our 21,042 test texts, 4.4% in large files joined to one line (HTML read as MDX).
- Cost: lexing alone 1 to 4% (Markdown up to 11%). A whole file in `code` takes 2 to 7% longer than before this work. Taking the checks out did not win that back, so the cause of the rest is not known.
- It also ends lines whose time grows with the square of their length. See "Long lines".
- The five loops we know are repaired themselves (RST, AsciiDoc, Marko, JSX with TSRX), so those texts keep their colors.
- A line right at the limit could be plain or not, depending on where it paused. No such text is known.

**11. Tokens are canonical:** they cover the line without its break, neighbours differ in kind, and a token over 16,777,215 bytes is split at that length.

## Core and add-on for languages

`colors` knows the names of all languages, and holds the lexers of 40: 36 that people and coding agents write most, and four that Vue and others need inside (CoffeeScript, HLSL, Sass, Stylus). The list is `colors/tools/core.ts`. `languages` holds the rest. `gen.ts` splits the generated files between them; code that both need stands in `colors` only.

```
core only:    colors.Engine ──────> lexers of the core ── not there ──> plain text
with add-on:  languages.Engine ───> lexers of the core ── not there ──> lexers of the add-on
```

- An app takes `monacula.languages.Engine` in place of `monacula.colors.Engine`. `Code.work` and `Review.work` take both. No table is filled at the start, so a program without the add-on holds none of it.
- A language that is not there is plain, also inside another: a Haskell fence in Markdown, for example. The text around it keeps its colors. `languages/contract_tests.blood` runs all languages through both engines.
- An engine must stay with its texts. If you change from one to the other, open the texts anew.

Astro has a lexer of our own in the core, as it is HTML with scripts. Its translated one, for a fence behind `>` and the tests, is in the add-on.

Generated lines: 33,412 in the core, 58,919 in the add-on. An app with both is twice as large and takes twice the work to build: [docs/speed.md](docs/speed.md#program-size).

**Translated lexers that a program does not hold.** `TWINS` in `core.ts` names 21 languages of the core whose own lexer does all the work. `Engine` leaves their translated lexers out. Two types still name them, so only programs with one of these hold them: the engine of the add-on, as some lexers there have code of the core inside, and `Translated`, the reference of the tests.

## Our own lexers

JSON (with JSONC), JSON5, JSON lines, TypeScript, JavaScript, TSX, JSX, Python, shell, CSS, SCSS, Less, Rust, Go, C, C++, Java, C#, YAML, SQL, HTML, Vue, Svelte, Astro, PHP, Kotlin, Swift, Ruby, TOML, Lua, Dockerfile, XML, patches, Blood and the text of Markdown. `Hand.of` picks them; all other languages use the translated ones.

```
Engine ──> hand.blood ──> json.blood     JSON family
                    ├───> js.blood       main loop, one token read ahead
                    │       ├ js_words   word table (perfect hash) and token flags
                    │       ├ js_scan    bytes to tokens: regexp or division, templates
                    │       ├ js_kind, js_types, js_sign    token to kind
                    │       ├ js_text    strings, templates, doc comments
                    │       └ js_markup  JSX
                    ├───> python.blood   with python_text: strings, f-strings
                    ├───> shell.blood    with shell_text: words, quotes, here documents
                    ├───> css.blood      with css_scan: is this a selector or a property?
                    ├───> rust.blood, go.blood    with brackets: comments, raw strings, parameters
                    ├───> c.blood (also C++), java.blood, csharp.blood    with c_text: strings, comments, numbers
                    │                    and csharp_text: strings with code in them
                    ├───> yaml.blood, sql.blood
                    ├───> kotlin.blood, swift.blood, ruby.blood, php.blood    each with its file of strings; heredoc: `<<A`
                    ├───> toml.blood, lua.blood, docker.blood, xml.blood, diff.blood
                    ├───> html.blood     text, tags, attributes; `guest` lexes the scripts and styles
                    │       ├ frame      what Vue, Svelte and Astro add: `{{ }}`, `{ }`, the front part of Astro
                    │       └ php_page   PHP: a page of HTML with code in it
                    ├───> blood.blood    with blood_words: keyword or name; blood_text: strings
                    └───> markdown.blood with markdown_text: emphasis, code, links
```

- They give the same tokens as the translated ones on every text tested. Blood is left out, see below, and one case of Ruby: fed line by line, Pierre forgets the word of `<<A` when a string that goes on in the next line opens behind it in the same line. Fed the whole text it does not, and neither do we. The checks ask Pierre for the whole text there.
- **What differs** (the gain of each part was not measured alone): 16-byte scans for names, blanks, strings and comments; one hash for all words; tokens go straight to `out`, with no record list between; a state has 16 bytes and its open brackets, 60 or more inside a template, markup or a list of parameters. The translated ones have 312 bytes or more; they are saved without their zeros (`image.blood`).
- **State.** One image a line, as before. It starts with a number that no translated image can start with, and a translated image holds the number of its language. So an image of another lexer gives a fresh state, never a trap. Equal states stay equal: the new ones are never finer than the old ones, so an edit lexes no line more than before. Ruby is the exception: our state holds the word of `<<A` where Pierre forgets it, so an edit there may lex a few lines more. That was 172 states in 992,846 lines of random Ruby tokens, and far fewer in real files.
- **HTML and CSS in a template** (`` html`...` ``, `` css`...` ``, Angular `template:`): the translated lexers run over that part of the same line. Such a part cannot pause.
- **Scripts, styles and fences** are guests: `guest.blood`. A `<script>` or `<style>` in HTML, Vue or Svelte, and a fence in Markdown or MDX, is a text of its own for Pierre too: its state starts clean and is dropped at the end. So from the line after the opening one one of our own lexers takes the whole lines. The state of the host waits in the image beside that of the guest.
- **Our lexer of HTML hands over a body at once,** also in the line of its tag (`Engine.fill_body`), and a guest may stand in a guest: a script in HTML in a fence of Markdown. The guest runs up to the closing tag as if the line ended there. Sass and Stylus are guests too, with their translated lexers (`Hand.Foreign`). A body in the line of its tag is the start of a text: `#!` is a comment there, but not in the next line.
- **Broken letters at the end of a guest.** A guest sees zeros behind its body, but Pierre's lexers read on into `</script>` when the last letter lacks bytes. So `leave` keeps as many bytes there as that letter needs (`cut_letter`).
- **An expression is a guest too:** `{{ a }}` and `:b="c"` in Vue, `{a}` in Svelte and Astro. The lexer of TypeScript ends at the brace that closes it (`Js.closes`), which may be lines further down.
- **PHP is a page.** `php_page.blood` runs the lexer of HTML up to the next `<?php`, also in an attribute, a script or a comment, then that of PHP up to `?>`. What was open in the HTML waits in the state. A file without `<?php` at its start is code if its first line looks like that.
- **Behind `>`, and in Markdown in Markdown,** the translated lexer of Markdown leads, and each line has marks in front. It hands the rest of the line to our own lexer (`body.blood`), whose state stands at the end of its own. Not for TypeScript, HTML and PHP, which need the engine in the middle of a line, and not for C, C++, YAML and shell: there Pierre looks back, sees the `>`, and takes `#include` behind it for no directive.
- **Not guests,** so lexed as before: scripts in other hosts (TSRX, Marko and others).
- **One color more or less in a mix without sense.** `check dense 234083684 30000` finds a line of Svelte with pieces of tags, types and regular expressions where our own lexer sees a property and the translated one a tag: 1 in 4,320,000 such texts.
- **A guest can make the states of a host finer** in rare cases: 101 states in 3,262,739 random lines. An edit there may lex a few lines more. The colors are the same. `check twin` allows 1 in 2,000.
- **Markdown: only its text has a lexer of our own.** In a line, tags go to the translated lexer of HTML as a part of that line. What stays open at the end of a line (a tag, a comment, a fence in a quote, front matter) goes to the translated lexer until it is closed.
- **MDX and patterns (`regexp`) stay translated.** MDX hands parts of one line to Markdown, TSX and back, more than its use is worth; its fences are guests. A lexer of our own for patterns was made, 1.6 times as fast, and left out again: it made the program larger for a language that is rarely shown.
- **A fence in a language that is translated** is lexed as one text with Markdown, as before.
- **States of Markdown are empty** while nothing is open: only fences have an image. It is the one that `capture` would give, so both lexers can go on from it.
- **Where Pierre is plainly wrong, these stay equal to it.** In C the second line of a `#define` with a `\` is colored as code, in C++ as a directive. In C# only the first line of a list of attributes has their color. In SQL a comment in a comment closes both, but not so in PostgreSQL. In HTML `<?php a > b` ends at the `>` if the line has no `?>`. In C++ a letter in quotes has the color of a number.
- `Translated` uses the translated lexer everywhere. `check twin` runs both over random mixes of real code and tokens: equal tokens, each line alone from its state, paused, and states not finer.

- **The call around each line counts too.** A line of code is about 50 bytes long, so 5 ns more a line is 4% of the time for TypeScript. So `put` copies short pieces itself (`copy_piece`), the state is compared 16 bytes at a time (`same_bytes`), and only the lexer in use is set back. Before this, PR 9 had made TypeScript 5% and JSON 10% slower: more lexers in the program, and the compiler no longer put the copy and the compare into the loop.
- **Helpers of a hot loop stand at most two calls below it.** Blood 0.0.28 cuts a program into parts and hands LLVM only bodies that are a few calls away. A helper further down stays a call, also with `@inline(always)`, unless both land in the same part by luck. So each new lexer could slow down the others: Python and shell lost 2 to 4%, until `Pen.flush` built its token itself and `is_called` moved up. What is rare is `@inline(never)`, so that `close` and `keep_state` stay small. After a change compare all lexers with the build before, in turns: `check time FILE LANGUAGE`.
- **Which functions share a part** follows from who calls whom, up to eight calls up. One function more between `run_as` and `run_part` put all lexers into one part with one budget for such helpers: Blood, Python, Rust and shell lost 9 to 14%, in a program that was otherwise the same. `blood build --emit ir` shows the parts. Tables go to `word_in` as slices: an array is copied whole at a call that is not inlined, and that had cost Blood half of its speed. The other way round, too much in the loop costs as well: `long_space_end` is `@inline(never)`, as LLVM had put it into the loop of Blood, which took 4 to 7% more time.
- **The place of a function in the program file counts too, on some processors.** Not ours to fix: [docs/speed.md](docs/speed.md#limits).

### Blood

The lexer began as Pierre's and now follows the compiler of Blood 0.0.28. 34 words are keywords in one place and names in another. `blood_words.blood` gives each a rule, taken from the parser: what stands before the word and what follows it. A rule looks no further than the next word. Not covered, all rare: a variable with the name `in`, `try` or `fail` at some places, as in `1 + try`, is a keyword, and `str` in `str + 1` a type.

- **Kinds** that Pierre does not have: `keyword.effect` (`needs`, `fails`, `fail`), `keyword.control.effect` (`try`, `catch`, `provide`), `keyword.declaration.effect` (`service`, `layer`, `bundle`) and `keyword.wildcard` (`_`). A theme that does not know them uses the parent.
- **A capital behind a dot:** `.Some` and `Option.Some` are enum cases, `std.sys.Fs` a type, `std.u64.MAX` a constant, `Kind.U64` a case because it ends in a digit. In the body of an `enum` the names are cases, their contents types.
- **Code that is not finished** must not color what follows it. A declaration ends an open `enum`. A word that is never a name, such as `let`, stays a keyword when the line before ends in a dot or in `fn`.
- **`$name` in a string** ends before a letter that is not ASCII, as in `"$deg°"`.
- **`std.sys` in front of a type is a module path.** In front of a function, as in `std.bytes.find`, it stays a variable: the text does not tell a module from a value.

`colors/tools/roles.sh` builds a program with the compiler's own highlighter inside the Blood sources and compares each word and sign of 6,416 files: 4.6 million lines, 62.9 million words and signs. Each kind of difference has its reason in `roles/accepted.blood`. The sources are pinned, so the counts are exact: `roles/differences.txt` holds them, with each word where a keyword is part of it, and the gate fails at any other number. After a change of the rules `roles.sh --update` writes the file; read its diff. What differs, on purpose:

| Compiler | Here | Why |
|---|---|---|
| Keyword or effect, 16,418 times | A name | `let from = 1`: the compiler paints each word of its list |
| Type, 459,132 | Enum case | `Option.Some`: the compiler knows cases only behind `(`, a blank or a sign |
| Type, 187,313 | Constant | `MAX_LEN`. A type in capitals such as `U256` is a constant here: wrong, and rare |
| Type, 11,647 | Variable | A variable with the name `buf` |
| Path, 1,054,323 | Sign | The dots of a path |
| Text, 12,920 | Function, module, case | `fn default`, `test.X`, `enum A { String }` |
| Keyword, 3,371 | Type | `Self` |
| Function, 4,590 | Module | `std` in `fn std.Vec.push` |

For the 34 words the official Tree-sitter grammar of Blood is a second judge, by a program that is not in this repo: of 1,004,448 of them 3 differ, all `defer std.sys.close_quiet(...)`, where the grammar is wrong.

The translated lexer does not judge Blood any more. `check twin` still cuts it, pauses it and starts each line from its state, also in a fence in Markdown.

## Long lines

A line of 1 to 16 MB costs what is on screen, not its length. Three things do this. Each keeps marks along the line, and an edit repairs only the marks near it.

| Marks | Where | What they save |
|---|---|---|
| Ruler: the width of each part of about 4 KB | `view/ruler.blood`, in the pane | Counting columns from the start of the line for each caret, click, scroll and frame |
| Rests: the lexer state each 2 KB | `code/long.blood`, `colors/rest.blood` | Lexing the whole line again after a key |
| Token marks: each 1,024 tokens | `code/moved.blood`, in the page | Walking all tokens to find those on screen |

**Rulers.** A tab makes the width of all text after it depend on its place. So a part holds two numbers: the columns before its first tab, and those after it. Parts end only between two characters as the reader sees them. Lines from 16 KB on get a ruler when they first come on screen: that costs one walk over the line. The pane must hear of each change (`Pane.moved`); if it missed one, it measures again. After many changes at once (`Code.edit_all`) it hears of each, and measures the line once, at the last one.

**An edit moves no marks.** In 16 MB there are 4,000 widths and 8,000 rests, and to move them for each letter cost more than the letter. So the rests behind a change count their places from the end of the line. A rest holds the state of one lexer, 104 bytes, not room for all of them. The ruler keeps sums of its widths in blocks: a change adds up one block. `bench/work.sh` counts the instructions of a letter and fails when they grow: see [docs/checks.md](docs/checks.md#work-counted).

**Rests.** Only these of our own lexers can rest: JSON, JSONC, JSON5, JSON lines, TypeScript, JavaScript, TSX, JSX, Python, Rust, Blood. The others of our own cannot: they look back over more than a name, or ahead over comments or to the end of a statement or a line. Why it is safe for the others:

1. All they know between two tokens is in the rest: the saved state, one token read ahead, and the pen.
2. *Ahead.* An open search runs over blanks, letters, digits and `_ $ . : - #` only. Any other byte stops it. Looks for type arguments end after 256 bytes. So a lexer that stopped at byte `p` has seen nothing behind the first stopping byte after `p + 256`, plus 16. A change behind that leaves the rest at `p` right.
3. *Back.* The same holds for searches to the left: none goes past the nearest stopping byte before the first byte not lexed yet. So a window that starts there is as good as the whole line.
4. After a change the lexer goes on from the last right rest. At an old rest behind the change it compares: with an equal state, and a stopping byte since the change, all that follows is as before. It stops, and the old tokens stay.

Tests break each of the rules 2 to 4 on purpose: then `code/rest_tests.blood` fails. A new lexer of our own must keep them, or `Engine.line_start` must refuse it.

**What still costs the length of the line:**

- **All other languages,** also C, Java, YAML, HTML and Kotlin, and scripts, styles and fences inside another. The translated lexers read as far as they like, so there is no safe place to go on. An edit lexes the line again, in slices. The old tokens, moved by the edit, stay on screen meanwhile. The same is true for a line with an `html` or `css` template with holes.
- The first look at a line: one walk for the ruler.
- Many flags or accents in a row with no plain letter between them: the caret walks to the nearest letter.
- Enter in the middle: the two halves get new pages.
- **Many changes in one line at once,** such as typing with many carets: one walk for the ruler. 200 places in a line of 1 MB, Linux: 0.3 ms plain, 0.6 ms with accents, 6.5 ms of joined emoji.
- **One very long token,** such as data in a string. A lexer rests only between tokens and does not cut one, so a key inside lexes all of it in one step. A string of 15 MB, Linux, median of 9: 3.2 ms in JSON, 5.1 ms in TypeScript. A string of 1 MB: 0.1 to 0.3 ms.

Other rules:

- Colors up to 16 MB in one line. Above that the line is plain. `run` pauses between two tokens, so one slice stays small.
- A line over 4 KB is worked on alone. Its tokens move from step to step and into the page. Nothing copies them.
- A script or style that also ends in the line of its tag, the code in a value of Vue such as `:a="b + c"`, and a fence of a translated language cannot pause. One 1 MB script line took 5 to 9 ms, in HTML on the EPYC 7 to 12, and 1 MB in one value of Vue 8 to 12 there: up to one lost frame. `{{ }}` and `{ }` do pause.
- `fortran-fixed-form` gives other colors when paused at each token. It runs a line in one go. The colors builder tests all languages for this.
- A character of more than 128 bytes, a letter under a heap of accents, is cut there.
- **Some lexers look ahead to the end of the line from many places,** so their time grows with the square of the length. Known: SCSS and Sass after an open `#{`, Less with many `;` in parentheses, Stylus after `{`, Hack with many `${`, Vue, Svelte and others with many open `<?php`, Svelte and Astro with many `<style` in one line, and Markdown with many `*` and backticks where each backtick may pair anew. Only unnatural texts do this. Rule 10 stops them, and the line is plain: 160 KB of `_\#{|` in SCSS took 4.4 s and now takes 8 ms. `check slope` looks for more: in 44,700 random parts none is left, 8 were given up, the slowest 128 KB take 10 ms. In the languages of `check dense` one that opens a string or a tag may stand in front. It also puts 1 MB of letters behind the part: the slowest takes 37 ms. And no part takes one of our own lexers over 3 times as long as the translated one. `check hard` asks the same for 27 parts that were once slow, up to 1 MB of each: there the gate fails. So a scan for a run of equal bytes must step over all of it, and `Html.unclosed` lives on behind a script. Timings on a busy machine give false alarms: run it alone.

Times for 1 MB and 16 MB, also with tabs, accents and emoji: [docs/speed.md](docs/speed.md#very-long-lines).

## Memory

Bytes that the packages count, with colors:

| What | Bytes |
|---|---:|
| 200 chat blocks of 2 KB, in all | 1,372,032 |
| One block of 2 KB: text, then colors | 2,096 + 4,768 |
| Colors a line, 10,826 lines | 42.3 |
| Colors a line, 1,000,001 lines | 39.7 |

- A tree of one item has no nodes. A short text is one item in both trees, and a node takes 528 bytes.
- `States` holds images of up to 64 bytes as they are, for speed. Longer ones are packed: the bits of the bytes that are not zero, then these bytes.
- Typed bytes take room as they come, not 4 KB at once.
- In a large file nearly all of it is tokens: 4 bytes each, about 8 a line. The text itself comes on top, once.
- One engine takes 137,136 bytes. All blocks share it.

## How the app replaces itself

What the user sees, and what can go wrong: [docs/updates.md](docs/updates.md). Why it is so:

- **One list, signed as a whole** with Ed25519 under a key of its own purpose. So neither the server of the list nor that of the files has to be trusted, and no part of it can come from another release.
- **`curl` of the system fetches, `tar` or `ditto` unpacks.** Blood 0.0.28 has HTTPS of its own, and its guide says not to rely on it yet. The same guide says it of `std.crypto`, which checks our signature: a fault there alone is not enough for an attacker, who also has to break HTTPS. They run on a thread of their own, so no frame waits.
- **The swap is one step of the disk:** two folders change names (`renameat2`, `renamex_np`), or a junction of Windows turns. There is no moment without a whole app.
- **The old version watches the new one.** It starts it and waits for its word; only a program that still runs can bring itself back. If the watcher dies too, a file beside the app tells the next start.
- **The word is the first picture, with all drafts read.** A start of the process alone would say nothing about the graphics card. One that ends without a picture has failed, unless the user has ended it.
- **What lies beside the app is believed only if it is ours.** Else another user of a shared folder could put a program there that runs as you. So the folder of an update is made with mode 0700, and ignored with another owner or wider rights.
- **A process is its number and the time it began.** After a power cut the number in the file can belong to any other program.
- **Nothing of it costs the start:** the app reads only its own memory and looks for one folder that is mostly not there. All else comes 3 s after the first picture.

## What cannot stop the app

A trap ends the whole app, so nothing that comes from outside may cause one. "Any" means tests do it: `*/wrong_tests.blood` and `tools/random`.

| From outside | What happens |
|---|---|
| Any bytes: not UTF-8, zeros, a lone CR | Kept as they are. The view shows `?` for each broken byte |
| Any place or range, also behind the end or turned around | Cut to the text |
| An undo of another text, or out of turn | Puts in some bytes of this text. The counts stay right |
| A line over 16 MB, a token over 16 MB | Plain; split |
| A lexer that stands still | Rule 10 |
| A state id of another `States`, or of a text in another language | Some state or that of a new text |
| A file where each line opens a bracket | Colors as far down as their states fit in 48 MB, plain below. See below |
| A window or look with sizes that are zero, below it, huge or no number | The nearest size that can be drawn |
| A pane that missed a change, or has a change of another text | Selection and scroll place are cut to the text |

**When the states do not fit.** The colors are right or there are none, never wrong ones, and never all gone.

1. The store reaches 64 MB: `Code` stops and drops the states that no line uses.
2. Over 56 MB are still in use: the text starts over from the top down, without what is on screen first.
3. At 48 MB it stops. That line is the edge: all above it keeps its colors, all from it on is plain. The edge moves with edits above it, and the 16 MB that are free are for these.
4. An eighth of the text is taken out: the whole text is tried again.

An edit above the place that step 3 has reached: when the 48 MB are full, the old states below the line in work go, and the search goes on from that line.

Size and order of the steps do not move the edge, and neither does typing during step 3. An edit after it moves the edge only by the lines that come or go above it. Only with 48 to 64 MB can they decide whether there is one. A TypeScript state has at most about 1.2 KB in deep brackets, so this takes some 50,000 lines that stay over 1,000 brackets deep.

**How likely.** No real file came near. 10,523 files over 100 KB from working folders and packages of npm, 4.4 GB and 81 million lines, minified and generated ones too: the states of the worst one, 146,000 lines made by a compiler, take 0.8 MB, a bundle of 39 MB 0.7 MB. 99 of 100 need under 80 KB. Dropping states at 64 MB may take longer than a frame: not measured.

What is left:

- **Out of memory** ends the app: Blood gives no way to catch it. What is done, and what is not:
  - A file over 16 MB is read only if three times its size is free: `Wish.free`. The app asks the system for the number. 296 MB of TypeScript take 2.8 times their size in memory with their colors and the copy for a save, 71 MB of minified JavaScript the same.
  - Undo and states stop at 64 MB each for a text, and a line over 16 MB has no colors. A line of 16 MB takes 150 MB more while it is lexed.
  - Not counted: many files opened at the same moment, each asks alone; a limit that a container sets; text that is pasted or typed; a file of very short lines. 60 MB of line breaks alone take 666 MB.
- **A mistake in a translated lexer** that reads outside its memory. None is known: see "Tests". There is no proof.
- **Calls from package to package,** such as `Rest.run`, trust their caller. An app does not need them.

## Budget

`Code.work` counts bytes, not time, so tests repeat exactly. Each line costs 32 bytes more than its length. An engine over 2 MB is given back after use.
The view or app turns time into bytes:

1. After each change: `work(engine, pane.lines(), 64 KB)`. That is about 1 ms, up to 2 for text with a token every 3 bytes.
2. While it gives false and the frame has time left: again.
3. Still false: ask for another turn after the frame.
4. A new file: work for up to 4 ms before the first frame, so a guess is rarely seen.

## Pages in `code`

- A tree item is a page: `a` = lines, `d` = page number. Up to 128 lines a page.
- Lines never lexed are one item without a page, so opening costs nothing.
- A page with over 16,384 tokens takes no neighbors, so a very long line stays alone and its tokens are never copied.
- `todo` is a list with a gap at the place of work. Two ranges less than 64 lines apart become one.
- After an edit the old tokens move with the text until new ones come. Above 1,000 cuts at once this is skipped.
- Do not write `list[i][j]` in hot code: Blood copies the inner list. Take a view first.
- Only LF ends a line. A lone CR does not.

## Drawing

One node with `paint_rect` and `paint_text`, visible lines only. `view.runs` cuts a line into runs. Each run starts at `column x cell`, so columns stay right with Chinese and emoji. While a text is open, bytes from `Code.hold` on are plain. JSON and plain text have no hold. Strings, comments, numbers and names over 128 bytes are never held.

The app owns the `Pane` and the `Code`:

```
ui event ──> Event ──┬─> Pane.finish  text of an input method that this event ends: the app puts it in first
                     ├─> Pane.wish ──> Wish ──> app changes the Code ──> Pane.moved
                     └─> Pane.apply   if there was no wish: scroll, caret, selection, letters on their way
```

- `view.read` shows, `view.edit` also takes keys and text. The view never changes a text.
- `Pane.top` and `left` are `f64`: `f32` loses pixels in a file with a million lines.
- Sideways, scrolling stops at the end of the widest line on screen, not of the whole text: the view does not know the other lines. Scrolling up or down never moves the text sideways.
- Attach input handlers after the container closes. Inside it they do nothing.
- Escape comes to the app as an `Event`, the pane does nothing with it. Left to `ui`, it takes the focus away, and a search in the app never ends.

### Rows

```
line ──> cuts: where its rows start ──> how high it is ──┐
folds: lines that are hidden: 0 points ──────────────────┴──> tree of runs: lines, points ──> line at a point, points above a line
```

`Look.wrap` cuts lines at the width of the view. Without wrap and folds there is no tree: each line is one row, and all rows are equally high.

- **Where a row ends** (`cuts.blood`): after a blank or before a Chinese or Japanese letter, else beside a sign, else anywhere between two characters. Rows after the first stand two cells right of the indent of their line, at most at half the width. One cell on the right stays free: for a blank, the second half of a wide letter, or the caret.
- **A line of 16 KB or more** is cut at fixed columns, not at words. Then its ruler gives any row of it at once, and a key moves no list of rows.
- **The tree** (`text.tree.Runs`) has one item for each run of lines of equal height. So a point and a line find each other in log time, also with a million lines. The diff view keeps its rows in the same kind of tree.
- **Only `Rows` knows how high a row is.** All other code asks it for the row at a point or the points above a row, so a line may have rows of its own height. In the product all have the one of `Look`; on a page each row has its own. Points are whole 64-bit numbers, so no place in a huge file is rounded.
- **Another width** makes the height of all lines a guess: one row. The lines on screen and a screen above and below are measured in the same event. `Pane.work` counts the rest in steps. Only the scroll thumb moves meanwhile.
- **Another line height** with the same width keeps the rows of all lines and changes the points in the tree: 1.6 ms for a million wrapped lines on the M4.
- **A look that the pane was not told of.** An app calls `Pane.restyle`. If it does not, the next frame draws each line as one row, folded ones too; the next event puts all right, with the same place at the top.
- **A change that cannot be true**, such as more new lines than the text has, counts as a missed one: folds open and the lines are measured anew.
- **What stays:** the byte that starts the row at the top edge. Going to another width and back gives the same place, as long as nothing scrolls in between.
- **While a window changes its size** the demo leaves the rest for later: each size makes all rows new again. A frame of three panes with 108,251 lines each then costs as much as without wrap.
- The caret has one place at a border of two rows: the start of the lower one. In a long line a tab can be wider than a row: Up goes past the rows that have no character. A click behind the end of a row takes the last place before it, a drag the end.

### Places

`view/places.blood` is the one part that knows where letters stand. Outside of it, and of the code that cuts rows and draws runs, a place is a byte of the text or a point. Points from the left count from the start of the text, as `f64`.

```
byte ──> spot ────> row, points from the left
point ─> nearest ─> the place between two letters
         letter ──> the letter under it
byte ──> cross ───> the place above or below it, for Up, Down and dragged columns
bytes ─> Part.boxes > what selection, marks, waves, signs and the caret fill
```

- **Two forms.** Cells of one width: all code, and all that the product shows. Or a page, where a line says where each of its letters stands. The same questions, the same code around them.
- The view of changes asks with `nearest`, `clicked` and `x_of`. It has rows of its own, so it does not ask its pane.
- What Up and Down keep is in widths of a letter: it fits after another font size.

### A page

`Pane.page()` is for a text whose lines somebody else lays out: [`markdown`](#markdown) does, in a package of its own. The width of a letter takes the window, which `view` does not know. So the pane says what it lacks, and is told:

```
event ──> Pane.apply ──┐
                       v
        Pane.asks: lines near the screen and the carets ──> none: draw
                       ^                                 └─> the package asks `ui` for widths ──> Pane.lay: rows, each with its letters
                       └────────────────────────────────────────────────────────────────────────┘
```

- **Data, no callback.** A trait in Blood cannot use the window and a closure cannot be kept, so two calls stand where one part would ask the other.
- **An event never waits.** A line that is not laid out counts as one row of cells. Its real height comes with `lay`, and what stands at the top edge stays there, also where the guess says that the text ends before. Only when nothing near is missing the caret comes into view: else the line above it could push it off again.
- The pane keeps the letters of each line, and moves them along with an edit above. `Pane.stops` gives those of a row on screen to who draws the text.
- Several places of the text can stand at one point, as around a sign without a width. A click means the last of them.
- `edges`, `letter_at` and `pointer` say which letters the carets and the mouse touch. A click with Command is an event of its own, `Visit`: the pane does nothing with it.
- The second click of two means the letter that the first one hit, also if that moved in between.
- `turn_page` makes a page out of a pane of code, and back. The line at the top edge and all carets stay.
- `lay_again` forgets lines that look different although their text has not changed, as all lines below the start of a block of code.
- **Limits:** no text from right to left. Lines far from the screen are as high as somebody told with `tell`, counted or as a guess: what is on screen stays there. Without it each counts as one row. A draft in a line of 16 KB or more lies over the text, as in code.

### Mouse

`view.Drag` holds what a click selected and where the mouse is. `Pane` and `diff_view.Review` both use it, so a drag feels the same in both: by letters, after a double click by words, after three clicks by lines, and what the click selected always stays.

Held outside of the text the mouse pulls at it: 60 points a second at the edge, 12 more for each point further out, 6,000 at most. The view has no clock. While `pulls` is true the app calls `pull` about 60 times a second, with the seconds since the last call.

### Blocks in a scroll view

A chat has hundreds of texts in one scroll view. `block` draws one of them in a box of its full height, but only the part on screen is described. The app asks for the heights (`height_for`), places the blocks, and tells each pane its part (`show_part`). The pane never scrolls by itself: `wants` says how far a key or a drag went past the edge.

An app with thousands of blocks keeps their heights and asks only for those that changed.

### Folds

```
click on a sign ──> Code.find_blocks, in steps ──> Fold: line, last line hidden ──> Rows ──> rows on screen
```

- **What a block is** (`code/blocks.blood`): a line whose last open bracket is closed in another line, or a line before lines that stand further to the right. The longer one counts. A line that starts with the bracket that closes stays on screen. A bracket that nothing closes, as in code that still arrives, goes to the last line with text.
- **Brackets** in strings, comments and plain text between tags do not count: the tokens tell. All kinds of brackets count as one, so `(]` is a pair. In a line over 4 KB they start no block.
- **Nothing waits for a long search.** The end of a block, all blocks and the other bracket of a pair are looked for in steps, by `Pane.work`, and only in lines whose colors are sure. A sign needs only the lines on screen and 8 more. A click asks the same lines, so each sign that is drawn folds.
- **One fold is inside of another or beside it,** never across. Closing one that crosses another opens that one.
- **In another language** the search for folds and pairs starts anew: `Code.round` tells, as the text stays the same.
- **What opens a fold:** a click on the sign or on the dots, a key that moves the caret into it, `show_range` for a hit in it, an edit of a line in it. Closing one moves a caret in it to the end of the line that stays. All folds that one edit touches open in one pass over the list.
- Folded text is still text: it is copied, searched and lexed.
- `Look.guides` draws a line in the indent each so many columns. The app chooses the number: the view does not guess the indent of a file.

Bold, italic and both are fonts of their own: `ui` 0.0.28 slants or thickens nothing itself. The app registers the four fonts and names them in `Look`. If it names one, all text looks the same. `ui` draws no lines under text, so the view draws them as rectangles.

## Systems

`text`, `colors`, `languages`, `code`, `diff`, `find`, `themes`, `zed-theme` and `vscode-theme` hold no system code. `tools/layers.sh` runs them here and as WebAssembly without a single import, over whole, edited, undone and streamed text in all languages, a search, diffs and patches: both must give the same number. For Windows x86-64, Linux arm64 and macOS arm64 it stops at machine code: the linker needs files of those systems.

- **Keys.** `ui` gives Ctrl as `cmd` on Linux and Windows, `view/acts.blood` has a table for them. The page takes that table too, `keys.ts` turns the keys of a Mac into it. So Option and an arrow must arrive as Ctrl and an arrow.
- **Double click.** Windows tells of a mouse move after each press, so a word just selected must stay when the mouse has not moved: `view.Drag` does that.
- **Linux.** What `ui` leaves out there: [below](#linux).
- **Web.** Each file in `web/sites` is one part of the demo as a program: all have a `Site` with the same functions, and `web.blood` exports them. So a page loads only what it shows. The build takes the 150 languages of the add-on out: with them the part "Code" was 1.62 MB with gzip, without them it is 1.26. `web.blood` gives the page what `ui` would draw: boxes, texts, clips. `paint.ts` draws them on a 2D canvas, `keys.ts` turns keys of the browser into those of `ui`. WebAssembly has no clock, so `State.color` also stops after 12 steps. `ui` draws again only after an event that reaches the demo; text, size and letters come from the page past `ui`, so each ends with a message. Moves and wheel wait for the next picture, and any other event first sends what waits. In a frame the demo takes the wheel and a finger only after a press into it, and gives them back when the mouse or the focus leaves: a page must not stop under the mouse. `touch.ts` turns a finger into scrolling, taps and a hold that selects, and keeps the browser from scrolling during it. Before a hold it asks the program what is under the finger (`Site.under`): a press on a button acts at once, so a hold there must wait and count as one tap. The run-out ends when two pictures in a row are the same, as the text stands at its end then; `hand.ts` has the buttons and the dot, which are elements of the page, as only a press on a real button may use the clipboard. Where a keyboard lies over the page, `visualViewport` tells how much is left. The first picture of a part is drawn at once: WebKit shows the bar in a frame of its own before it calls `requestAnimationFrame`.
- **Site.** `site` is a project of its own, with a Blood of its own, because blood-web needs 0.0.30. `web.docs` turns the `.md` files of the repo into pages; `docs.blood` changes links between files into links between pages, gives pictures their size, and has code painted by `monacula.colors`, which compiles on both versions. The page loads the demo only after a press. `release.blood` is the only switch for the downloads.
- **Words in the page.** A hidden field has the focus. It holds the lines around the caret (`Pane.field_text`), so a screen reader reads them. Keys do not write in it, but a phone, an input method, dictation and a menu of accents do: they move its caret, and replace words in it. So `field.ts` compares the value with the one before, and the program first selects the same part of its text (`Pane.near_by`, counted from the selection). While a search is open the field holds one selected blank: a search takes letters at its end only. The other words are hidden elements beside the canvas, from the tree that `ui` makes for screen readers. They wait until 0.2 s after the last picture. Only the field is filled after each one, in 0.2 to 0.3 ms.

- **Windows.** Blood links with VCRUNTIME140.dll, which not every Windows has. The job puts static libraries under the names the linker looks for, so the demo needs only what Windows brings, and stops if that DLL is back.

The search of the browser does not find the words in the page.

### Linux

`ui` 0.0.28 stays as it is. Two packages stand between it and the system. On macOS and Windows they do nothing.

```
app ──> draft of the frame ──> letters.dress ──> ui ──> screen
ui  <── libxcb, libwayland-client <── host/native/linux.c <── screen
```

- **Letters.** `ui` looks into one font beside the one that was asked for. Before a frame goes to `ui`, `letters.dress` finds a font for each painted text with letters that its font lacks, tells `ui` of it, and gives the text the number of that font. Lines of plain ASCII are skipped. Fontconfig puts all fonts in order once for each style and script, and the first one with the letter is taken. That answer is kept for each letter, also "no font has it". So what stands around a letter does not change its form. What fitted is kept for 16,384 texts in the order of the frame, for the next frame reads them in the same order.
- **Cells on Linux.** `letters.cells` says how many a letter takes, and `view` asks it. Terminals give a letter of Hindi one cell with all its signs, and then a word has to shrink to half its size. Here each letter and each sign beside it is a cell, and the wide letters of Tamil, Malayalam and Sinhala are two. macOS and Windows keep the count of terminals.
- **Emoji** are drawn by cairo from the color font of the system and handed to `ui` as images, up to eight that stand side by side in one, as `ui` holds only 1,024 for a window. From 512 on, those that the last frame did not show go. Cairo is opened while the app runs: without it, emoji are gray.
- **Input.** Functions in our own program stand before those of the same name in a library, and call the real ones. So `linux.c` sees what the screen sends before `ui` does: `xcb_poll_for_event`, and the listeners that `ui` gives to `wl_proxy_add_listener`. It adds the wheel to the side, dropped files and the selection of the mouse, and hands on all else.
- **Frame.** Where a compositor does not say `zxdg_decoration_manager_v1`, `frame.c` adds two surfaces to that of `ui`: a bar and a shadow, whose rim can be pulled. `ui` gets each size without the bar.
- **Input methods under X11** are asked over D-Bus, in the way that both ibus and fcitx5 know (`letters/native/keys.c`). A key is held back until the answer is there, and all keys and clicks after it wait in a row behind it. The text that comes for a key goes to `ui` at the place of that key. The window stands still for 50 ms at most, and after that goes on without the letter. After 3 s the keys go to `ui` as they are, and what the input method still says to them is dropped. When it goes and comes again, the bus tells, and the app asks for a new context. `app/linux/keys.sh` plays all that with an input method that is slow on purpose. A program without `XMODIFIERS` for one, and not in GNOME, never asks.
- **Settings** come from the portal of the desktop, by a thread of its own. The first question waits for it, 0.1 s at most, or a light desktop would see a dark window first.
- **The ground of a window is two triangles, and the app paints it once.** `ui` works out corners, border, shadow and glass for each pixel of a rectangle, of a plain one too. Without a graphics card that is 7 to 10 ms for a window of 1440 x 900, and the app had two of them, one below the other. Now the app paints its own, and `Look.ground` is off for its panes. `view.fill_ground` paints the triangles. They lie over text and rectangles of the same box, so all else has to be in boxes inside of it. Lines and selections stay rectangles for that reason. On the very first start each kind of shape is made ready, and triangles are one more: about 0.1 s. So the app begins with one rectangle and takes the triangles in the first pause of 0.3 s (`State.ease`). Neither the text nor a key right behind it waits for them; a key that comes just then does, once. A window of `window.run` has the triangles from its first frame. It paints its ground, and a page in it paints a second one, about 3 ms, because the page may have another theme. `window.show`, `markdown_window.show` and the examples leave that out with `look.ground = false`.
- **A start without a graphics card** does not load the drivers of cards, and not OpenGL, which `ui` makes ready and never uses ([#783](https://github.com/anomalyco/blood/issues/783)). Both ask for a variable that says so. `host/native/linux.c` has its own `getenv` and `secure_getenv`, which answer for these two names, and only where no card is and the user has not set them. `setenv` would be a race with threads that read, and programs that we start would get the variables. `app/check.sh` looks which drivers are loaded.
- **What we tried and left:** for `Shell.on_change` `ui` asks the X server eight things in each turn. Leaving that out made no difference for a key that we could measure. Other ways to present (`MESA_VK_WSI_PRESENT_MODE`) neither.

**Screen readers, the plan.** `ui` is built without its part for Linux, and even that sends signals only and has no tree, so Orca sees no window of ours ([#13154](https://github.com/anomalyco/blood/issues/13154)). From our side it is a package of its own, `monacula.reader`, on the bus that `letters/native/bus.c` already opens. It has to name itself to `org.a11y.atspi.Registry` and answer for three things: the program, its window, the text field. For those: `Accessible`, `Component`, `Text`, and the signals for focus, caret, and text that came or went. Our guess: 700 to 900 lines of C, 150 of Blood, and a test that talks to it as Orca does. `Pane.field_text` and `take_words` have the words already. Not begun.

Times of the page: [docs/speed.md](docs/speed.md#in-a-browser). Each part is 3.4 to 3.7 MB, 1.25 to 1.37 MB with gzip, with 42 languages and 73 themes; `page.js` is 20 KB.

Frames without a window and without a graphics card, `demo --time`, 2880 x 1800, median: lay out 0.3 to 0.4 ms on Linux and 0.2 to 0.4 ms on Windows. The processor then draws for 0.2 to 0.35 s, which says nothing about a graphics card.

## Find

`find` and `view` do not know each other. The app joins them: `Pane.seen_bytes` tells what is on screen, `Find.hits` gives the hits there (of a line wider than the pane only those that can be seen), `Pane.set_marks` paints them and `Pane.show_range` goes to one. See `Block.hunt` in `demo/search.blood`.

```
Find.set ──> one item, not searched ──work, in steps──> pages of 32 KB with their hits ──> tree: bytes, hits, bytes not searched
change ──> pages near it are not searched again ────────────┘
```

- **Order of the work:** the hit that `go` asked for, then the bytes on screen, then the rest. So the first hit and the marks do not wait for the whole text.
- **The tree** gives the number of a hit, the hit before or after a place and the count in log time.
- **Words** (`words.blood`): two bytes of the word are compared at 32 places at a time. Without `same_case` each character may have either case, if both take the same number of bytes: `ſ` finds no `s`.
- **Patterns** (`pattern.blood`): Blood's own `regex`. One search takes time in line with its text, but all hits of a line could still take its square: `a|a.*z` reads to the end of the line for each `a`. So a search sees 4 KB at most, and each search costs its page a part of what it could have read. A page that has cost too much ends between two hits, in the middle of a line too, and the next one goes on there. Lazy patterns (`*?`) and `(?m)` cannot use the table of `regex` and count 16 times as much. Before this, one step could take 0.26 s.
- **Whole words**: a letter is what `\w` is in `regex`, also outside of ASCII, so quotes and dashes are none. Words that begin or end with a sign may touch a letter there: `.map` is in `x.map`. A hit of a pattern may not.
- **An edit** searches the pages it touches again, for a pattern also the rest of the line. A page whose first hit is cut by a hit from the page before is searched again too.

| Limit | What happens |
|---|---|
| Words or a pattern over 1,000 bytes, a pattern that `regex` refuses (look-around, back references, too large) | `Find.set` gives false, `Find.error` says why |
| A pattern over more than one line | Finds nothing: each line is searched alone. Plain words may hold a line break |
| A hit of a pattern over 2 KB | May be cut, at 2 to 4 KB |
| Hits without a length (`x*`, `^`) | Do not count |
| Words that can overlap themselves, such as `aa` in `aaaa` | The hit that `go` gives before all is searched can be one that later does not count |

## Editor

```
event ──> Editor.on ──> moves, clicks ──────────────────────> Pane.apply
              └──────> Plan: a list of cuts, and the carets ──> Code.edit_all ──> Pane.moved_all, one step of undo
others' changes ──> Editor.heard: the steps of undo move along
```

A command is a value, `view.Act`. A key, a menu and a test send the same one, `Editor.on` or `Editor.run` carries it out. All that it remembers is in the `Editor`, which the app owns. `Act.name` and `Act.named` are for files with key settings.

### Many carets

- `Pane.select` is the main caret: the screen, brackets, screen readers and input methods follow it. The others stand in order in the pane. Carets that meet become one. There are 100,000 at most (`MOST_CARETS`).
- **One change.** All carets change the text in one go. Up to 256 places go one by one, so their old colors move along. Above that one pass goes over the text, the pages of tokens and the rows.
- **Copy** joins the selections with line breaks, and the editor remembers where each ends. **Paste** of that text gives each of as many carets its piece. Other text gives each its line if there are as many lines as carets, else each gets all.
- **Input methods:** the letters on their way show at the main caret only. All carets get the text when it is taken.
- **Long wrapped lines.** To cut a line into rows costs its length. So with more than one caret the pane keeps the rows of the last two lines (`Pane.know`), and carets in order cost a row each, not a line. Down with 30,000 carets in wrapped lines of 31 KB, EPYC 9645: 0.1 s for code, 0.5 s for joined emoji. Before: 0.3 and 5.4 s.
- **Columns:** a drag stands for one selection in each row. Rows that end before the columns are left out, unless all do. A drag measures only the lines that can get a caret, at most `MOST_CARETS`.

### Undo

- Letters of one word and the blanks behind it are one step, and so is deleting without a rest. A rest of a second, a move of the caret or 500 changes start a new one. A paste, a command and a replacement stand alone. All carets are one step, and they come back as they were, with their selections.
- **Changes of others,** such as a stream or a formatter, are no steps. An undo goes past them: it takes back what the user did, at the place where it is now. What others have deleted since does not come back. All their changes since a step are one list, so an undo passes over them once, however many they are. After many changes in one go call `Editor.heard_all`, not `heard` for each.
- **Memory:** 64 MB for the steps (`Options.memory`). When they are full, the oldest go, an eighth of them at once. The last one stays. Deleted text is not in this number: the `Text` keeps all bytes that were ever typed.
- **Limit:** more than 10,000 changes of others at separate places between two steps end the history. A stream that goes on at one place counts as one.

### Brackets, indent, comments

| What | How |
|---|---|
| A bracket or a quote closes by itself | Not before a word, not in a string or a comment: the tokens tell. Where the colors are not ready the main caret decides for all, so that all do the same. Only closing signs that came by themselves are typed over, as long as the caret has not left the pair |
| New line | Keeps the indent, one more behind an open bracket that the line does not close. A closing bracket goes one back, but not in a string or a comment |
| Tabs or blanks | Counted in the first lines of the file, or `Options.indent` |
| Comments | A table of signs for each language. In HTML, Vue, Svelte, Astro and Markdown the text above tells which language a line is in |
| Line breaks of a paste | Become those of the first line of the file |

- **Limit:** in the children of JSX a comment is `//`, which is wrong there.
- **Limit:** a line that holds the closing sign of a comment stays as it is where a language has only comments with two ends. The other lines go on and off without it.

### Replace

`Find.replacing` turns the hits into a list of cuts, in steps like the search. With `1_048_576` a step takes about 1 ms, and the 100,000 hits below take 86 steps with groups and 14 with the case kept. Then `Editor.replace` makes one change of them. If the text changes meanwhile, it starts again; with a selection it ends without a change.

Times with 10,000 carets and 100,000 hits: [docs/speed.md](docs/speed.md#many-carets-and-replace). Undo of five letters at 10,000 carets, each a step of its own, holds 4.4 MB. With one caret the pane is as fast as before; undo, indent and brackets add about 0.3 us to a key (EPYC, builds taking turns). Replacing with patterns made to be slow, such as `(a)(.*?x)?` on lines of 3,900 letters: a step took 0.5 to 2.3 ms in the middle, the slowest 7.8.

`Pane.wish` in `view` stays for a small field without this package. It is simpler: one caret, no undo, and Tab puts in a fixed number of blanks.

## Markdown

`markdown/`. A page is drawn from the text at each frame; there is no second document. How to use it: [docs/markdown.md](docs/markdown.md).

```
edit ──> Book.heard ──> read on from the line of the edit, until the state is the old one
                                     │ kinds of lines, heights as a guess
Pane.asks ──> Book.shape ──> Setter.lay ──> Pane.lay       (lines near the screen)
              styles, signs    words, rows
spare time ──> Setter.count ──> Pane.tell                  (heights of all others)
```

- **Two readers.** `blocks.blood` reads line by line with a state of 8 bytes: open lists and quotes, a fence, a table. `marks.blood` reads one paragraph. Both take time in line with the text, also where signs pile up: `judge long` looks for texts where they do not. `Shape` says for each byte what it wears, and if it is a sign: `MARK`.
- **States are kept as runs** of equal ones in a tree of `text`. So an edit in the middle moves all below at once, and a letter that changes no state reads one or two lines.
- **A fence changes all lines below.** Those near the screen are read at once, the others in parts of 64 KB until the event is over or 500 lines are read, then in spare time.
- **Names of links.** When `[name]: address` comes or goes, paragraphs anywhere can change. Then what is laid out is laid out again, and heights are counted anew. Another address for the same name changes nothing.
- **Widths by word, never by letter.** Letters added up miss the real word by up to 2.6 points. So `ui` is asked once for each word, font and size, and for the places in a word only on a line near the screen. The store has at most 262,144 places, 4 MB, then it starts empty.
- **Code, HTML and too large tables stand in letters of one width,** laid out like a pane of code, with the colors of `Code`.
- **Cells of a table do not wrap** (`columns.blood`). So a line of the file is one row, its places are one list from left to right, its height is known without reading it, and a letter in a cell never moves what is above or below. The price: a long cell is cut, and seen whole only with the caret in it.
- **Columns** (`tables.blood`). Each table that was on screen keeps how wide each of its cells is, without carets. A key measures its own row again and looks through these numbers for the longest. Only if a column has another width now the rows near the screen are laid out again. A table is read to its end before its first row is laid out, so its columns do not change while more is read.
- **The `|` have their places in the free room between columns,** seen or not, so a caret changes no width. Every byte of a row has a place, also behind `…` and in the line `|---|`.
- **Keys in a table** (`cells.blood`, `cells_text.blood`): what would take or make a `|` by accident does something else. Nothing comes between a `\` and its `|`, and a selection with one of them has both. A source can still be broken: then it is no table any more, and is seen as text at once.
- **A missed change is no fault.** The page knows the number of the text that it read. With another one it reads anew.
- **An empty item is an item at once.** `- a`, Enter, Tab gives a line with only `-` below `a`. CommonMark reads that as the line below a heading until the first letter comes. The page does not.
- **Properties** at the top are a fence without signs. Only line 0 has to know that the block ends somewhere, so an edit in the first 256 lines looks there again.
- **Lists.** Enter and Tab change the text with one call of `Editor`, so undo takes one step. With a selection or many carets they do what they do in code.
- **Signs hide by layout, not by text.** `marks.blood` gives the parts of a line with the places of their signs. `Pane.edges` says where carets and ends of selections are. `turn_signs` compares both after each event, and lays out only the lines where the answer has changed. A hidden sign has no width and one place.
- **Nothing moves because signs come.** Those of headings, quotes and items stand in the free space left of the text. In the text the words keep their rows, and the longer row goes into the free space at the right. Only when that is too small the line wraps anew. `Pane.pin_caret` keeps the row of the caret in its place then, so a second click hits what the first one hit. At the start of the text there is nothing to scroll away: there it can move. Not while the mouse is held: what you aim at would move.
- **A caret is never beside a hidden sign,** so Left, Delete and a selection by keys do what they do in code. Two things reach further. Keys that delete a word or to the end of a line (`erase.blood`): a word that is a part by itself goes with its signs, and before a longer part they stop. And the mouse, which can select between signs that are not seen: `even` takes those at both ends of a part, or none.
- **Styles** (`styles.blood`): the signs go around the words of each line or item, never around a `-`, a fence, a checkbox, or half of a link. `Book.reads` reads the new text before it is put in: where the style cannot be read nothing is made. So the same key takes away what it made. An empty pair (`**|**`) is no part for the reader, so `Prose.around` counts the stars beside the caret.
- **Links are data.** A click gives the address as it is written. Who opens it decides what is let through: `way_of` in `app/page.blood`.
- **Images are data too** (`pictures.blood`). The page gives addresses and takes sizes and ids of `ui`. It opens nothing and decodes nothing, so a page in a chat or a browser cannot ask a server by accident.
- **A picture is room above the text of its line** (`Laid.above`). The rows of the source are counted always, seen or not, so a caret changes no height. A late size is `lay_again` and `tell` for its lines: what is on screen stays, and with a caret on screen the text of its row (`pin_caret`). A row can be higher than the window now, so "the caret is seen" means the text of its row, not all of it (`Pane.needed`).
- **Words stay words** in a line with other words, in a cell and in a heading: one line of the file is one row of text, and a row of a table has one height.

## Notes

```
set(source, notes) ──> Layer: places of the starts, places of the ends   (gap trees)
                              worst level, reach                         (a pyramid of the greatest, 16 to one)
edit ──> moves one gap in each tree
```

- **One set for each source.** A source sends all of its notes again and again, so the only way in is to replace them all. A note that comes again with the same place, level and words keeps its id.
- **An edit costs a search, not a walk.** 100,000 notes: a key takes a few microseconds more. More than 256 changes at once go in one pass over all notes.
- Text typed at the start or the end of a note stays outside of it. A note whose text is all deleted goes away. One that never had text stays.
- `Code` moves its notes in each way that changes the text, so nobody can forget it. Without notes that is a test of an empty list.
- `each` gives the notes of a range, `beside` the worst one of a line, `next_mark` and `worst_mark` serve the scroll bar. None looks at all notes. `find`, by an id, does.

**In the view.** A level is told by its form: wave, dashes, dots under the text, disc, triangle, ring, dot beside it, three widths in the scroll bar. Changes have a place of their own at the edge, so an error does not hide them. A line of a folded block shows the worst note of the block.
One row draws 32 lines at most, one screen 6,000 parts; past that a line is drawn in one piece. The scroll bar looks up one mark for each 3 points, at each frame.
A screen reader hears the level behind the text of a line, and with F8 the message.

## Hints

- **The list** orders by how well the letters fit: the same word, the start of it, the starts of its parts (`gB` finds `getByte`), then any letters in their order. Alike ones keep the order of the app. A further letter looks only at what fitted before.
- **The box** cuts any text to rows, 16 KB and 400 rows at most, 12 at a time. `from_markdown` takes the signs away and keeps code apart. It draws no bold text and no links.
- Both keep the focus in the editor: the app hands them the keys first. For a reader there are `List.spoken` and `spoken`, to announce.
- `Stops` holds the places of a snippet. They move with what is typed, Tab goes on. When the caret has left the place in use, the snippet is over and Tab is a Tab.

## Language servers

```
        app                         lsp (pure)                    lsp-run (thread)
text change ──> changed ──> one small change ──┐
question ─────> ask ───────────────────────────┴─> take_out ──> stdin ┐
                                                                      server
news <──────── places in the text of now <── hear <── read <── stdout ┘
```

`lsp` has no process, no clock and no thread: bytes and times come from the app, so tests write both sides. `lsp-run` cuts the bytes into messages and reads the JSON on its thread. The app gets at most 32 finished messages a turn, and 1,000 problems get their places in one turn.

**Places.** The protocol counts lines and UTF-16 units, some servers UTF-8. The client keeps one number for the old text, the units of its last line. With it, any row of edits becomes one change in the places that the server knows, and no copy of the text is needed. A text that is no UTF-8 or has a lone CR would have other lines at the server: it is not given out, and the app hears `Unfit`. The same goes for a text over 16 MB, which has to be written as JSON in one turn of the app.

**Late answers.** Each question knows its byte and what was typed since.

| Answer | Counts when |
|---|---|
| Problems | They are for the last version that was sent, and nothing was typed since |
| Items for completion | Only text behind the caret changed since |
| Names, asked with the protocol's semantic tokens | Nothing changed since. Numbers for an older text are kept, as the next changes build on them |
| All others | Nothing changed since |

`fits` says whether edits are for the text of now. A server may leave the version out, also for a text that it was not asked about. Then the client puts in the version that this text had when the question was sent. A place in another open text, such as a definition, has no version: it can be a little off when that text has changed meanwhile.

**Fixes.** A server finds fixes only for the problems that come with the question. So the client keeps each problem as the server wrote it, and one change that stands for all edits since. `Actions` sends those that touch the range, with their places of now, 100 at most. Problems in the changed part are left out until the server sends them again.

Problems without a version are taken for the last one. So a slow server that leaves the version out can show an old place until its next message, some milliseconds later.

**Problems that have to be asked for.** TypeScript 7 sends none by itself. So a server that says it can be asked, and has never sent any for a text, is asked after each rest in typing. Once it has sent some it is not asked again: rust-analyzer says that it can be asked, sends them all the same, and gives fewer when asked.

**Names as colors** (`Options.names`, off by default). The server tells what each name stands for; the lexer cannot know that `books` is a parameter.

| The lexer says | The server says | Color |
|---|---|---|
| A name of any kind, or nothing | A kind of name | The server's |
| Constant | Variable | Constant |
| Comment, string, number, keyword, sign | Anything | The lexer's |

- **No wait, no flicker.** The lexer colors at once as always. Names stand in a tree of gaps as the notes do, so an edit moves those behind it in one step. They stay until the next answer, also while the server starts again. A whole word has one color, so a letter typed into a name has the color of the name.
- **Asked** after a rest in typing, one question for the whole text at a time. A server that sends only what has changed is asked for that. From any other the part on screen is asked first. Refused three times in a row: not before the next change. No answer in 10 s: from then on only the part on screen. A server that cannot give a part is asked for all again after the next change, with twice the time, 80 s at most.
- **Laid over** by `Code.name`, before each frame, for the lines on screen. It writes into the same tokens that the lexer wrote, so the view knows nothing of it, and a program that does not call it does not hold it. A line over 4 KB keeps the colors of the lexer.

**Changes that a server wants** come from a fix, a new name or the format. The demo makes all of them as one step of undo or none: not when the text has changed since, not when they overlap, and not when they touch another file, as it has one. A new name first shows each place with its line, and whatever closes that box ends it: Enter changes only what is on screen. News comes one by one (`Client.take_one`), so what came together with a change moves with it.

**What a bad server can do.**

| It | Then |
|---|---|
| Sends a message over 8 MB | It is passed over without being stored |
| Sends faster than the app reads | About 16 MB wait at most, then nothing more is read |
| Sends a list with more than 20,000 elements | The rest is left out. A list for completion then counts as partial. Edits are never cut |
| Does not read | At 64 MB that wait for it, it gets nothing new, and changes gather to one. If that lasts 10 s it is stopped |
| Refuses the start | Stopped, with its reason, then as below |
| Never answers | 10 s for a question, 60 s for the start |
| Ends | Its marks go. Started again after 1, 2, 4, 8 s. After five ends in a row it stays ended |
| Writes what is no message | Stopped, then as above |
| Writes without end at the side | Read and thrown away but for the last 4 KB |
| Sends wrong places, turned around or far behind the end | Cut to the text |
| Sends edits that overlap | None is made |
| Wants files made, renamed or deleted too | None of its edits is given to the app, and such a fix is not in the list. The client has said that it cannot do that |
| Calls for new questions after each answer | It gets one a second, and after a change one as always |

**Safety.** `Spec` names the program. A bare name is looked up in the folders of `PATH` outside of the project, a relative path never. A folder that holds the home of the user is not taken for a project, else no program of the user would be found. The demo takes the nearest folder with `.git` as the root, else the highest one below the home with a file such as `package.json`. The server gets a `PATH` without folders of the project too. Edits of other files and commands are handed to the app, which decides.

- Blood 0.0.28 cannot wait for a pipe and a channel at once. So the thread looks each millisecond while something happens. When nothing has for three seconds, it looks 50 times a second as long as an answer is awaited, else after an eighth of the time that the server was silent, each second at least. Something to send wakes it at once, and so do more than 4 KB at the side, else a long log would fill that pipe and stop the server.
- The app need not look for news: the thread rings `lsp_run.Bell`, and `Client.due` with `Server.due` say how long the app can sleep. The bell rings when there is something where there was nothing, so after each turn `due` is 0 as long as the thread has more. The demo rings `host.Doorbell`.
- Not built: work with several folders, files that the server wants to watch, progress, kinds of names that only one server has, the modifiers of names such as `readonly`.

## Diff

```
two texts ──> find ──> blocks, pairs ──> Diff (tree of rows) ──> row, each, row_of_old, row_of_new
                ^                          ^        ^
                └── only near an edit ── edited   Reader <── bytes of a patch
```

**Lines.** A line is what lies between two `\n`, as in `text`. So `"a\n"` has two lines and the last is empty. Only `write_patch` changes to the way patches count.

### Finding changes

1. **Run along equal bytes.** Where the texts part, look at 128 lines of each side, from 32 lines before. Too few? Eight times as many.
2. **32 equal lines in a row end the look.** Then step 1 goes on. So a file of a million lines costs little more than reading it once. After the first look that was too small, the equal end of both texts is cut off too.
3. **In a look** each line gets a number: a hash table, and the bytes are always compared. Lines the other side does not have are changed for sure and leave the search.
4. **Anchors.** Lines that occur once on each side, the longest rising chain of them, and the same again between two of them (patience diff, by Bram Cohen).
5. **Without anchors** the greedy search from both ends (Myers, "An O(ND) Difference Algorithm and Its Variations", 1986). After at most 1,000 rounds, fewer in large ranges, it takes the farthest point and goes on from there. So time grows with the size of the texts, not with its square. The answer stays right but can be larger.
6. **Tidy.** A block of only added or only removed lines slides to the best border: after an empty line, at little indent. It does not start at a closing bracket, `/>`, `</` or the word `end`. If it can touch the next block, they become one. In a rewrite, one or two equal lines of brackets between two large blocks join them.

These rules are our own, and so is all the code. Nothing comes from git's xdiff.

Why anchors: the same code with and without step 4, on 2,496 changed files from Pierre's history and 1,974 from Blood's. "Largest" rounds were 3,000 for this comparison.

| | Pierre: lines, blocks, time | Blood: lines, blocks, time |
|---|---:|---:|
| Myers only | 337,207, 23,084, 321 ms | 106,827, 12,807, 47 ms |
| Anchors, then Myers | 327,073, 21,069, 109 ms | 107,001, 12,751, 46 ms |
| The same, at most 1,000 rounds (used) | 327,203, 21,049, 56 to 70 ms | 107,003, 12,750, 42 to 48 ms |
| `git diff`, default | 336,673, 22,702 | 109,804, 12,994 |
| `git diff --patience` | 327,017, 21,089 | 106,934, 12,777 |
| `git diff --histogram` | 331,365, 20,281 | 107,296, 12,632 |
| `git diff --minimal` | 320,321, 22,829 | 106,866, 12,793 |
| Blood's own `diff` package | 326,431, 21,463, 37 to 43 ms | 106,788, 12,859, 29 to 32 ms |

Blood's `diff` is 1.5 to 2.5 times faster where many lines differ, and about 9 times slower on a large file with few changes. It has no rows, no pairs of like lines and no update near an edit.

**Blanks.** `Space` says which blanks do not count. The texts are then compared without them, line for line, so all else stays the same.

### Inside a line

- `marks` cuts two lines into words (or characters) and uses the same search. Equal ends come off first. If more than 4 KB are left, they get one mark, so a very long line costs one pass over its bytes. Below that the search has at most about 64,000 steps, so it is exact for about 350 words or characters in both lines together, and only good for more.
- One blank or sign between two replaced parts joins them. Lines with less than a quarter in common get no marks (`alike` is false).
- **Pairs.** For each block, a table finds the pairs of like lines with the highest sum of likeness, in order. Likeness: shared groups of three bytes, as 256 bits a line, from the first 200 bytes. A block with over 4,096 old times new lines has no table: lines pair by place.

### Rows

One tree from `text`, with three sums: old lines, new lines, rows. Items are equal lines, a fold, a change, a gap in a patch, or old lines a stream has not reached.

- One column and side by side differ only in the rows a change has. `restyle` builds the tree again: 0.2 ms for 1,000 changes.
- Side by side puts pairs next to each other. Lines between two pairs share rows from the top.
- `expand` opens a fold from its top or its bottom, or all of it. Folds only close in `restyle`.
- The rows of a patch have the line numbers of the real file. `File.old_at` and `new_at` lead from there to the lines the patch has.

### Edits

`edited` looks at 32 equal lines on both sides of the edit, and at changes that lie closer. It replaces only changes that differ, so no other row moves, opens or closes.

- **Long lines.** If those lines hold over 1 MB on both sides together, it looks at the edited lines only, without the equal ones around.

- **A new diff may differ.** Equal lines can be matched in more than one way, and the edit sees only its surroundings. In 112,500 random edits 9% had other blocks than a new diff, with 0.5% more changed lines in all. Each was right. `refresh` gives what a new diff gives, and leaves equal parts alone.
- **A change of over 8,000 lines, or of over 1 MB** (both sides together, so a line of over 0.5 MB) is only counted while you type in it, and `edited` gives false. Rows and numbers are right. Call `refresh` when there is time.

- **Either side, many at once.** `edited_all` takes all changes of a step, of the new text or of the old one. Over 64 of them: a whole new diff if both texts hold under 1 MB together, else the lines are only counted.
- **What changed.** `take_log` tells which rows were replaced since the last call, so a view measures those again and no others.
- **Outside the drawing thread.** `Diff.fresh` gives a copy to fill in steps. `Fresh.run` compares and touches nothing else. `take` puts the result in, unless a text has changed since.

### Streams

`Diff.stream` starts with an empty new text. `grow` compares only the lines that are not settled. Old lines that were not reached are one `Wait` row, so they never look removed.

- A match far below needs proof: skipped old lines may be at most three times the equal lines that follow, plus the new lines before them.
- The line that still grows counts as equal while the old line starts with it.
- `finish` makes the diff equal to a new one, in a test for each of 120 random streams. Until then blocks near the end may change.
- Most calls take about a microsecond, but one that looks at a long unsettled end takes longer. Where nearly all lines are alike and few match in order, one call took 76 ms: 50,000 lines of 2 kinds, pieces of 20 bytes. For such texts call `grow` outside the drawing thread.

### Patches

- `Reader` takes a patch in any pieces, down to one byte, and shows a line while it still arrives.
- It reads several files, new, deleted, renamed and copied files, modes, names in quotes, CR LF, plain `diff -u`. Binary and combined (`diff --cc`) files are marked and not read.
- Damage marks the file `Broken` and keeps the lines before it. The next file is read as usual. A line right after a full hunk that the hunk does not count is damage too; `-- `, the signature of a mail, is not.
- **Limit the size of patches from strangers.** On a hostile patch memory is many times its size: about 0.9 KB for each file without lines, about 4 KB for each with some.
- `write_patch` writes what `git apply` takes. It does not write binary files.

## Diff view

```
bytes of a patch ──> diff.Reader ──> Sheet: rows + old Code + new Code ──┐
two texts ────────────────────────> Sheet ───────────────────────────────┴──> Review ──> show
                                                       one tree: rows, files, points ──┘
```

- **Colors come from whole texts.** A `Sheet` holds the old and the new text as two `Code`s. A line gets its colors there, never from the row alone. A patch has only parts of the text: each part starts with fresh colors.
- **One tree for the height.** One item for each file, with its rows and its points. So a frame, a scroll to anywhere and "next change" find their file without a look at the others.
- **What moves stays put.** Before each change `Review` notes the line below the head of the file at the top, and puts it back after. In the free room behind a file it is the next head that stays. This holds for pieces of a patch, a growing text, folds, layouts and fonts. Closing a file keeps its head in place.
- **Room for numbers.** While a text arrives, line numbers have room for four digits from the start. So the code moves to the right only when a file has 10,000 lines or more: once for each further digit.
- **Heavy work in steps.** `Review.work(engine, bytes)` does rulers, marks inside lines, then colors, only for the screen and 400 points below it. The place of a line never depends on it. Reading a patch is cut by the size of the pieces the app gives.
- **Comparing two texts is one step.** `Sheet.of` needs no window and no engine, so an app can run it in another thread (a test does). Below 10,000 lines it fits into a frame.
- **The drawing is that of `view`:** runs, tabs, wide letters, long lines, selection and scroll thumb come from the same code (`Slot`, `Part`, `Ruler`, `listen`).
- **Not only color says what changed:** a plus or minus sign and the numbers do too. Changed words have a ground one step further from the ground of the text. In the core themes text on it has 4.5 or more contrast. Themes of others: not checked.
- **Line breaks.** When the break of a changed line is not that of its partner, `CR LF` or `LF` stands behind it. A changed last line without a break says so. From two whole texts a break added at the end is one more, empty line, as in `text`, with "line break at the end" behind it: counted as +1 -0, where git counts +1 -1.
- **Selection** belongs to one side of one file. Copied text comes from that text, so it has no signs, numbers or lines of the other side. A click on a number gives `Wish.Line`, with Shift as the end of a range: the place for a comment.

Taken from others, as ideas: fold bars that open from both ends and heads that stay on top (GitHub), one scroll view over all files with real editor lines (Zed), marks that join words and stay away from lines that are not alike (Pierre).

| Not there | Now |
|---|---|
| Lines hidden between two parts of a patch | Cannot be opened: the patch does not have them |
| Editing the old side | Not built. Its text changes only when a change is accepted |
| Editing a patch | Its files are read only, and the head says so: the lines between its parts are not known |
| Moved blocks, the layout chosen by the width | Not built |
| Another layout | All files at once: 2 ms for 1,000 files on the M4 |

### Edits inside a diff

```
event ──> Review.on ──> Editor + Pane of the file ──> changes ──> Diff.edited_all, rulers, blocks, marks, hits
                        (the pane draws nothing)                  └──> rows, heights; the place at the top stays
```

- **It is the editor.** With `Review.edits` each file whose texts are both there has a `Pane` and an `Editor`: many carets, undo, brackets, input methods and keys work as they do there. A point on screen becomes one in the pane by its line and row. `Brush` of `view` draws carets and selections in the rows of the diff.
- **Rows without a new line** are passed over: the caret goes from new line to new line. Up and Down jump over a fold. A key, a hit or a caret in a fold shows that one line; the rest stays folded.
- **Accept** puts the new lines into the old text, **reject** the old ones into the new text: one change, the selected lines, or a file. Each is one step of undo of the file, together with what was typed. `Reply.decisions` tells the app. In a patch the texts stay as they are, `applied` is false, and the app only hears of it.
- **Buttons** stand at the end of the first line of a change. Below 600 points they would cover code, so there `bar.blood` puts them into a bar of 44 points below the rows, also in a narrow window. Accept and Reject act on the selected lines or the change at the caret if these can be seen, else on the first change on screen: the mark at the left edge shows which. Undo there takes back the last step of any file and shows its place: `steps.blood` has the order of the steps, each `Editor` the steps themselves. With a caret, the key for undo stays in its file. A review in a list of blocks has no bar.
- **A deleted file** is read only, but reject puts it back: its text is there again, with colors, and can be edited. An undo deletes it again.
- **The end of a text** has no line break. Lines that come behind it bring one, those that go take it along, CR and LF. All changes that reach the end in one step are one edit: each line keeps its bytes, also with mixed line breaks.
- **Too large for a frame:** the rows are right at once, but show the lines as removed and added. `work` copies the texts in steps, `take_job` gives the comparison to the app, which runs it where it wants, and `took_job` puts the result in. The demo has one thread for it. A result for older texts is thrown away.
- **Another writer,** such as an agent, uses `Review.change`: the steps of undo of the user stay, and so does the view.
- **A draft** of an input method that a click in another file ends goes into its own file first: `Reply.settled` has that file and its changes. The click means what was on screen before.

### Heights: wrap and blocks

Without wrap and blocks all rows have one height and `Heights` is empty. Else each file has one more tree of runs, as for the rows of `view`.

- A pair is as high as its taller side. Both halves are cut at the same width, that of the narrower one.
- A row that is not measured counts as one line. What is on screen, and a screen above and below, is measured before it is drawn; the rest in `work`, in steps. The byte at the top edge stays where it is meanwhile, also when the layout, the width or the font changes.
- **Blocks.** `put_block(id, Anchor { file, side, line }, high)` gives room under a line, for a comment. The app draws in it (`show_with`). It goes with its line through edits, undo and layouts, and waits while a fold or a closed file hides the line. When the line is deleted it goes to the last line that took its place.
- **Undo brings a block back.** Each byte of a text has a home, a place in memory that no edit changes and an undo uses again (`Text.home`). A block knows the home of the first byte of its line. When that byte goes, the block keeps the old home too (`Sheet.lost`, 4,096 at most in a file, the oldest go first). When the byte comes back, so does the block. Only what a change has touched is looked at.

### Find in a diff

`look_for` has one `Find` for each side of each file, from one query. Files on screen come first. Hits in equal lines count once, in the new text; in the old text only those in removed lines count. How many each row has stands in one more `Runs`, so a key counts only the rows that it changed, however many changes there are. The first count of a file goes in steps, as part of the search. `find_next` goes in the order of the rows in one column, over all files, and opens files and folds on the way.

## Chat

`monacula.chat` takes the bytes of Markdown answers and shows them as one list of parts.

```
bytes ──> Split: fences ──> Part: text ──> markdown.Flow ─┐
                       ├──> Part: code ──────────> Pane ──┤
                       ├──> Part: diff ──────────> Review ├──> Chat.settle: places, colors ──> draw
                       └──> a row of the app ─────────────┘
```

**Nothing shown is taken back.** What can still change its place waits:

| Waits | Until |
|---|---|
| A line that may become a fence, also behind the sign of an item, and the line breaks before it | It is a fence, or is none |
| A line of a diff that begins with `--- ` | The next line, or the one after it, says if it is a name |
| Bytes of half a letter | The letter is complete |
| The last word of code, where lines wrap | A blank, a line break, the next Chinese or Japanese letter, or 64 bytes |
| The color of a name | The name is complete: `Code.hold` |

Signs such as `:` may change their color in the last line, as only the next word says what they are. Marks inside the changed lines of a diff come once, when the change is complete. All else stays as it is.

**The place is a part and an offset,** not points from the start of the list. So what grows, comes or is measured above the screen cannot move it, and nobody has to correct a sum. While the list follows, it is laid out from its end up. It follows again when the reader scrolls down to the end. While the button of the mouse is down it holds its place. "Show all" keeps the rows on screen where they are, and "Show less" the bar when the block begins above the screen, so the reader stays at the block. Another width keeps the line at the top edge, also in a diff.

**Only what is seen costs time.** A frame asks the parts from the top edge on until the screen is full. Heights are kept; after another width the parts on screen come first, the others in steps of 1 ms. Sums over all answers are needed for the thumb only.

**Colors far away go.** The 96 blocks seen last keep theirs; the others get them again in the frame that shows them. A block over 32 KB keeps its colors: to make them again could be seen.

- One node takes all events. Else a drag would end at the edge of a block.
- The selection is two bytes of two parts. A pane hears its piece when it comes on screen. Inside one diff the diff selects by itself, one side; with other parts it is taken as a whole.
- The copy of all is the source again, but for carriage returns and the indent of a block inside of a list.
- Fences after CommonMark, also in items of a list and right behind the sign of one: `1. ```sh`. More than CommonMark: the lines and the closing fence of such a block may stand further left, as models write them. Not in quotes: `> ``` ` stays text.
- The language is the first word behind the fence, else a name of a file there.
- **Patches of models.** `diff.Options.loose`: a patch may begin anywhere, its counts may be wrong, a line without a sign is text that did not change. What can only be a head ends a part. `--- x` can also be a removed line: it is a name when `+++ y` follows, and if the part still wants lines by its counts, `@@` after that. So a patch with right counts reads the same with and without the option, from `git diff`, `diff -u`, `diff -r` or Subversion, in a test. On 1 Jan 2027 also 158 real patches with 1,792 files, from `git show` with five sets of options and from `diff -ru`.
- `Review.in_block` is a review as high as its rows, in a list that scrolls. It shows no line numbers, as those of a model can be wrong.

Tests: `chat/still_tests.blood` lets random answers arrive in random pieces, up to three at once, with and without wrap and limit, and compares what is drawn with the frame before, letter by letter: letter, color, place. Between the pieces it scrolls, opens blocks and changes the width. It looks twice after each piece: at what the next frame shows, and when nothing is left to do. At the end all is as if it had come in one piece. Each text is one that has to stay from its first frame on. The source of Markdown in a block of code is looked at without its colors: a later `](` colors the words before it. With each of these broken on purpose it fails: half words, half letters, names colored early, colors that come a frame late, a place counted from the start, the rows of a cut diff. Places after "Show all", "Show less" and another width are in `chat_tests`. `bench/frames.ts` does the same with the pixels of a real window.

### Text while it arrives

`markdown/flow.blood` and its neighbors lay out a text that only grows. Nobody edits it, so all signs are hidden, and the lines of a paragraph are joined. A page (`Page`) is another thing: it stands on a `Pane`, one row for each line, with all letters on it.

```
Flow.grow ──> blocks: paragraph, heading, row of a table ... ──> heights, for all
   │ reads on from the last open block
   └──> Reader.arrive ──> what may be shown ──> Leaf: words with places, only near the screen ──> Flow.draw
```

**What is shown is a function of the bytes so far, and more bytes only add to it.** So each doubt is settled before the first letter is seen:

| In the text | Shown until it is clear |
|---|---|
| `**`, `*`, `_`, `~~`, a back quote, `[`, `![`, `<tag`, an address | The words before it. All behind it waits for the closing sign, or for the end of the paragraph, and then stands as it is written |
| The last word | It waits for the blank behind it, as it may belong in the next row. Chinese and Japanese: the last letter |
| A line of signs only, `- [`, `12.`, ```` ``` ```` or `<` at the start | Nothing. An item with its first letter is an item for good |
| A line of code, of HTML, a row of a table | Nothing until its end |
| The head of a table | Nothing until the line `\|---\|` and the first row are there. They fix the columns; longer cells that come later wrap |
| `\` at the end of a line | Nothing until another line follows |

Where Markdown lets a later line change an earlier one, the answer reads it in another way, because the earlier one is seen already:

| In the text | CommonMark, GitHub | In an answer |
|---|---|---|
| `---` or `===` below text | Makes the text a heading | A rule |
| `[words][name]`, and `[name]: address` somewhere below | A link | Text as it is written |
| A table whose head does not begin with `\|` | A table | Text |
| `~5 minutes ~` | Struck out at GitHub | Text: models write `~` for "about" |
| A row with more cells than the head | The others are left out | The last cell has the rest |

- A paragraph that grows can only get more rows. All else changes its height once, from nothing to what it is.
- Heights are true from the start: a block is laid out once when it comes, then only its height stays, under 80 bytes for each block. Words get their places again when they come near the screen. A text that grows where nobody looks keeps the places of its last 64 blocks at most. Only rows on screen are drawn.
- **Columns** are fixed by the head and the first row, and numbers grow. So a column of numbers (right-aligned, or a first cell like `$5`, but not the first column) has room for `100,000`. A word that is a little too long goes into the free room beside its column. A number that is still too long is cut behind a `,` or `.` in it: `1,20` over `0` would be another number.
- A text behind a block of code goes on with the lists that are open, so an item stands where its first line stands.
- **The copy is Markdown, not plain text.** So one rule holds for text, code and diffs, all of an answer gives its source back, and a link keeps its address. Inside of one style it is only the letters: a word is a word. A style that is cut is closed: `**bold**`. An end of the selection beside hidden signs goes to the next letter that is seen, or to the blank before it, so no `**` and no half of a link is left alone. The signs of a block, `#` or `-`, come with it when the selection goes over more than one block and starts at its first letter. A table that is cut is no table any more, and letters that look like a sign, as `10.` in the middle of a text, are copied as they are.
- The copy with colors has the same as HTML: headings, bold, lists, tables, links, without RTF. Only addresses of `https`, `http` and `mailto` go along.
- **Links are never opened here.** A click gives the address as it is written to `take_link`, and the app says what may be opened.
- `Prose` is a service, so an app that draws the text itself provides `Prose.Own`, and its program leaves out the code that reads and lays out a page. Of the 166 KB 18 KB stay, for what draws and selects.
- Limits: the open paragraph is read anew with each piece, so one of 12 KB takes 0.16 ms for a piece on the EPYC, one of 48 KB 1 ms. In one of more than 256 KB all behind that place stands as it is written, and what came before keeps its look. Pictures show their text. `&amp;` stays as written.

Tests: `markdown/arrive_tests` ends random paragraphs at each byte and wants all that is shown to stay with its style. `flow_tests` does that with whole texts, letter by letter with its place, and wants at the end the same as in one piece. `copy_tests` selects from any letter to any other, reads the copy again and wants the letters that were selected, no more. `chat/hand_tests` sends any events of mouse and keys while answers arrive, and copies after each.

## Copy with colors

`ui` 0.0.28 writes only plain text, files and pictures to the clipboard, so this has own native code, in a package of its own.

```
Code, parts, theme ──> rich.each ──┬─> html ──┐
                                   └─> rtf ───┴─> rich_copy.put ──> clipboard of macOS or Windows, all forms at once
```

- **Text stays text.** Only `&`, `<`, `>`, CR and zero need care in HTML, only `\`, `{`, `}` and what is not ASCII in RTF. The name of the font keeps letters, digits, blanks and `-`. A test reads random hostile texts back: equal letters, equal colors.
- **What changes:** CR LF becomes one line break. A zero and broken bytes become U+FFFD. macOS reads no U+FFFD in RTF and shows `?`, and it drops some signs for the direction of text there (seen: U+202A, U+202E).
- **Styles** sit only on the parts, never around all of them: a part inside could not take an underline of the whole away.
- **Colors on macOS** need the second table of RTF, `expandedcolortbl`. With the first alone they come out brighter.
- **macOS ends a `pre` with a line break** when it reads the HTML. The RTF has none.
- **Many carets.** The plain text is letter by letter that of a plain copy. By it the editor knows its pieces when they come back.
- **Too large:** a form over `most` is empty and not put. There is still the plain text.
- **Colors are those of now.** Text that was never lexed is plain, so call `Code.work` with the lines first. The demo gives it 1 MB.
- **Windows:** the owner is the active window of the thread, as with `ui`. `HTML Format` holds places in bytes, made in `windows_html`.
- **Linux:** the program that owns the selection has to answer for it, and that is `ui`. It stays plain text.
- **Web:** the page fills the `copy` event with both forms.
- **Diff view:** `Sheet.code` gives the text of a side. `Review.selection` says what is selected, `Review.color_selection` colors it also where nobody has looked. It is `Code.color`: the lines of the parts first, then those above them that are not done, and nothing below. True means that the colors stay.

All three forms, median of 400 runs, of 40 for the last line. TypeScript, colored before:

| Copy | EPYC 9645 | Apple M4 |
|---|---:|---:|
| 50 lines, 1 KB | 0.04 ms | 0.07 ms |
| 1,000 lines, 51 KB | 2.2 ms | 1.2 ms |
| 10,826 lines, 529 KB | 19 ms | 12 ms |

`.deps/times .deps/texts rich` prints them. Both packages make the demo 42 KB larger (6.12 to 6.16 MB, release, Linux on x86-64).

## Files

**A save beside the file,** the usual way. A kill at any moment leaves the old file or the new one.

1. Follow links. Put the text back into its encoding and line breaks. A letter that does not fit: refuse, and say where.
2. Take the lock of the file and hold it to the end. So of two Monaculas one waits, then sees what the other has saved.
3. Look: is it the file that was opened, and still what it was? If not: refuse, unless the user said `over`.
4. Write a new file beside it, with the owner, rights, attributes and tags of the old one. Flush.
5. Look again, rename, flush the folder. A name that must be new is given with a link, which refuses a name that is taken.

If another program keeps the lock for more than 2 s, as a script that locks itself, a save beside goes on without it. A save in place is refused.

**A save in place,** when a new file would break something: hard links, another owner, no rights in the folder, attributes that cannot be copied, a list of rights that forbids to remove the file.
First a copy of the old and the new text goes to the folder of the drafts and is flushed. Then the file is read once more: if it is not the old text any more, nothing is written. After a kill the file can be a mix: `mend`, at the next start, writes the new text to its end. It does so only if each byte of the file is from the old or the new text. Else somebody else has written there: file and copy stay as they are. They also stay when the copy is damaged and the file is not the old text. The app is told.

**Drafts.** A draft is one file that only grows: the whole text, then each change with a check sum. It is written 1 s after the last key, and at the latest 4 s after the first one. A new draft takes over when the changes are longer than twice the text and 1 MB. Only then the old one goes.

- The window's thread copies the changed bytes, a thread of the `Keeper` writes and flushes them.
- Each file that is saved has a thread of its own (`lanes.blood`), and its saves come one after the other. So a disk that hangs stops no draft, and no save of a file elsewhere.
- At the start a draft is dropped if its file has the same text. Each such file is looked at on a thread of its own, for 250 ms at most. After that the draft is shown, so a file that hangs hides no other draft, and no save waits for it.
- A change names the whole text it goes on from. If that one did not reach the disk, the change is refused and the whole text comes next.
- Paths are kept whole, so a draft finds its file from any folder.
- A lock on the draft says that its process lives. So a second Monacula leaves it alone, and a kill sets it free.
- A draft goes only after a save that the disk has confirmed, or by `drop`. If it has later text than the save, it stays.
- When a draft cannot be kept, the next try copies the whole text again. So each one waits twice as long as the one before, 32 s at most. A change is tried after the usual time.
- A draft cut off in the middle gives all up to its last whole change. One that is damaged, or that a newer Monacula has written in a way we do not know, stays there, and the app is told.
- **Cut off or damaged?** A draft that was cut off before its text was whole may go, as nobody was told that it is safe. So each length has a check sum of its own: a wrong one does not look like a file that ends too early. And a byte that is not zero stands behind each record: where that stands as zero, and only zeros follow, the record was never finished. So damage inside an older record is told too when the power went during a later one. Files of the first format have neither: there each doubt counts as damaged.
- The folder is open only to its user. The drafts are not encrypted.

### Drafts in a browser

A page may not wait for a disk, and has no threads that share memory. So the cut is where the threads of the desktop have theirs: `Job` goes to the one that keeps drafts, `News` comes back. In a browser both go as bytes (`post.blood`) between the page and a worker, each with its own program.

```
desktop   Guard ─> Keeper.start   ── Job, News in memory ──> thread: Shelf ─> Drawer.Disk ─> files
browser   Guard ─> Keeper.by_post ── Job, News as bytes  ──> worker: Shelf ─> Pages       ─> private store of the site
```

- **The rules are written once.** When to write is in `Guard`, which draft counts and when one goes is in `Shelf`, the records are in `draft.blood`. `Drawer` is the little that `Shelf` asks of a place: names, make, take, read, add, flush, drop.
- **The worker opens first, then calls.** In the private store a file is opened with a wait, but read and written without one. So `worker.ts` asks the program which file the next job makes (`Desk.wants`), opens it, and the program runs without a break.
- **The lock** is the open file itself: a browser gives it to one holder, and a kill frees it. A tab that goes away holds it a moment longer, so the next one tries for 1.5 s before it says "in another tab". Letters do not wait for that.
- **A draft that goes is emptied first.** In a browser a file has to be closed before its name can go, and in between another tab can open it. So that tab finds no text, and nobody gets a text that has an owner.
- **Each time a tab is shown,** it looks for drafts that have become free, and counts those in other tabs.
- **A deleted file takes writes without an error,** at least in Chromium. So after each write, and each 10 s, the worker looks if the name is still there. If not: `News.Lost`, and the guard writes the whole text again. Chromium never comes back from closing such a file, so before each close the worker looks too.
- **A worker that dies, or gives no answer for 10 s,** is started again. The time doubles with each one that was silent, for a disk can just be slow. What was under way is `NotKept`. The drafts that the app has already are not told twice.
- **The first change of a text goes out at once** (`Pace.at_once`), and so does each other one that needs a new file, for WebKit makes none while a page goes away. Not after a draft was refused: then each key would copy the whole text.
- **A page that goes away** writes at once when it is hidden, and lets go of its drafts when it is left. Coming back to it loads it anew, for another tab may have its drafts by then.
- All time comes from the page: `std.perf.now_ns` is 0 as WebAssembly.

What a user can count on: [docs/browser.md](docs/browser.md).

### The app in a browser

The same `State`, messages, keys and drawing. Only what stood around them on the desktop, the loop with its disk, clock, clipboard and windows, is another one.

```
desktop   window.blood: loop, disk, threads, panels ──> on ──────────> State ──> draw ──> ui ──> graphics card
browser   web/app: events, clipboard, files, worker ──> on_browser ──> State ──> draw ──> ui ──> paint.ts, a 2D canvas
```

- **What differs stands in three files:** `app/browser.blood` has the table of keys and which commands make sense, `app/promise.blood` the words about what is safe, `app/reach.blood` the files. `State.browser` says that the app is in a page, and with it `platform` whose keys are used, for a page learns that only when it runs.
- **The page is that of the demo.** The app is one more `Site` for `web.blood`, so pointer, touch, input methods, words for a screen reader, zoom and colors are the same code. `web/app/page.ts` adds the worker with the drafts, picked and dropped files and the title. What it does in its own way goes through one value, `Own` in `page.ts`.
- **Time** comes with each call: `State.now` is that of the page. So a step of coloring or search cannot look at a clock. The page looks at its own between two steps and goes on for 6 ms, then it lets the browser draw.
- **Keys.** The program has the table, and the page asks it for each key before it takes it from the browser (`web_takes`). Copy, cut and paste stay with the browser: it gives a page the clipboard only inside those events.
- **Who has the keys.** Tab belongs to the text, and Escape, then Tab, leaves the page, if Escape had nothing to close (`web_closes`). The page tells when the keys go elsewhere (`web_focus`), and then no caret blinks. What is typed before the program is there stays in the hidden field and goes in first.
- **Widths.** `ui` counts each letter of a button as 7 points in a program without a window. `fit_words` gives it the width that the browser measures, as spacing between letters.
- **Lines.** A canvas draws each text in one line, so the app breaks the words of a box itself and puts dots into a long name: `app/fit.blood`, by the middle width of a letter. Below 720 points the status bar has only the words that count most.
- **Layers.** A box over the text comes as a layer of its own, so `paint.ts` draws boxes and texts layer by layer.
- **Each text has a draft,** also one that is in its file. So a tab comes back after a reload, with its file, and nothing has to keep a list of tabs.

#### Files of the user

Only the page reaches them, by handles of the File System Access API, and each call is a wait. So open, look and save are jobs (`files/reach.blood`): the program says the next deed, the page does it and tells how it went.

```
save   Take (ask for the right, lock the file for other tabs) ─> See ─> Read, if size and time do not settle it
       ─> Write (a new file beside it) ─> See, Read as before: the last look ─> Swap (it takes the name) ─> See
open   Ask ─> See ─> Read          look   See ─> Read          download   Hand
```

- **The rules are written once.** What counts as changed (`Was.glance`, `Was.meet`), when a save may replace a file (`clash`), encodings and line breaks are the functions that `open`, `look` and `save` use on a disk. `web/app/files.ts` decides nothing.
- **The app sees no difference.** The end of a job is the same `Answer` or `News` that a thread of the desktop gives. So the questions about a changed or missing file are the same ones.
- **A path is `/NUMBER/NAME`.** The page gives the number, the same one in all tabs, for it compares the handles (`isSameEntry`) and keeps them in IndexedDB. A path without a number is a copy or a download. A browser never tells the folder.
- **A job starts in the key or the click that means it,** or the browser would not ask the user. So `Site.tell` sends a save out at once.
- **`Gate`** is whether the browser lets the page at the file of a text. A look never asks, only a save or the button does.
- **"Save as" empties a file before we have it.** So that save goes ahead whatever it finds, no text looks at its file while the dialog is open, and a text whose file is suddenly empty counts as the last one: it asks, and does not load the empty file. `Doc.emptied` is the file that was picked for this text and has nothing yet: the words of a failed save say so, and the empty file is no news of others.
- **A letter that does not fit** is looked for before that dialog. "Save as UTF-8" belongs to the order of the save (`Todo.Save.utf8`), not to the text: the encoding of the text changes when the save has worked, and its first file is not touched. The same on the desktop.
- **A download is not sure** (`Saved.sure`), as a save on the desktop that the disk did not confirm: the draft stays. Its `was` is not touched, so after a reload the text is unsaved again.
- **One window, one tab at least.** Behind the last tab comes an empty one.

### What is left

- **Programs that take no lock,** which is most of them. Beside the file: a change between the last look and the rename is lost. That is the time of two calls to the system. In place: a change while we write and flush the file is lost or mixed with ours.
- **A disk that hangs.** No news comes from a save on it, and later saves of the same file wait. `finish` waits for it, and `Ready` at the start can come late or never. If the folder of the drafts is on it, no draft is written: `Guard.is_open` stays true, and `Guard.waited` tells for how long.
- A kill does not prove a power cut: after a kill the system still writes what it holds. For that there is a disk in memory which forgets what was not flushed. It knows the rules of flush and rename, not the faults of real drives. No machine lost its power for a test.
- macOS writes its own time and an empty name into the mark of a downloaded file (`com.apple.quarantine`) when Monacula saves it. The flags and the id stay. A small C program with the same steps keeps all of it. The cause is not known.
- A disk without locks, as some on a network: a save works, but two at the same time can lose a change or mix a file in place, and what a killed one leaves there stays. A folder for drafts there is refused, and the app is told. No test has such a disk.
- On Windows only the unit tests ran, with two threads that save one file: no kills, no two processes, no times.
- Names of files must be UTF-8.
- The first draft of a text, and each save, copy the whole text on the window's thread: [docs/speed.md](docs/speed.md#files).

## For everyone

### Input methods

Letters of an input method and of a dead key come as `Compose` with the text so far, then `Type`. An emoji from its window should come as `Type` alone (not tried).

```
Compose ──> Draft in the pane, drawn at the caret with a line below, the text does not know it
Type ─────> Wish.Replace of the draft's place: one change, one step of undo
Compose "" ──> the draft is gone
click, key, loss of focus ──> Pane.finish: the draft is taken as it is, nothing scrolls, then the event goes on
```

- **In the line.** The line of the caret is drawn from a small text of its own (`Composed`) with the draft in it, so the rest of the line, wrap, selection and marks move as they will when it is taken. In a line of 16 KB or more the draft lies over the text.
- **Under edits.** The draft goes in the place of a range that follows each change, so a stream or another view may edit meanwhile.
- **The list of words** stands at `Pane.caret_rect`. `Pane.tell_host` gives it to the system once a turn. `ui` 0.0.28 does that only for its own fields of one line, and without it macOS sends no dead keys and no signs with Option.
- **Afterwards** `tell_host` makes the system forget the letters, also when the focus is gone. Else the next field would get them once more.
- **Limit:** the part that is chosen right now has no thicker line. `ui` drops where it starts.
- **Limit:** the accents of a held key. macOS puts the accent in the place of the letter that is already there, but `ui` 0.0.28 drops the place ([#2937](https://github.com/anomalyco/blood/issues/2937)): the text would get "e" and "é". So the demo sets `ApplePressAndHoldEnabled` to off for itself, and a held key repeats. An app of your own has to do the same (`host/native/user.m`).

### Screen readers

`ui` makes its tree from nodes, and painted text is none. So with `Pane.read_aloud` the view adds nodes that are not painted:

| View | A reader gets |
|---|---|
| Editor | A text field: language, lines, the text around the caret as its value, caret and selection. The value moves in steps of 50 lines and is 12 KB at most, so a file of any size costs the same |
| Text to read, block in a chat | Its language, one node for each line on screen: "12: let a", "3 lines folded" behind a closed fold, and the button "Copy code" |
| Diff | One node for each row on screen: "removed 4: ...", "changed 5: ..., now 5: ...", "8 unchanged lines", and the heads of the files. The buttons: "Accept change, 2 added, 1 removed, line 8". While the text is edited: the field of the editor |

`take_words` gives words for the last move: the letter, word or line, "selected", names of signs. Deleted letters are said once the text has lost them. The app says them with `ui.Window.a11y_announce`. That is needed because `ui` does not tell a reader that the caret of a field has moved. `ui` also cannot answer for a part of a field (letters, lines, frames of a range), so commands of a reader that ask for those get nothing.

`ui` does not say that a reader is on. The demo asks macOS (`host/user.blood`). On Linux and Windows it does not ask yet, and on Linux no reader gets anything: [the plan](#linux).

What a person has to listen to: [docs/voiceover-test.md](docs/voiceover-test.md). Not done yet.

### Keys

`view/acts.blood` has a table for macOS, with the Control keys of its text fields, and one for Linux and Windows. `Platform.here()` picks. `Pane.keys` goes before the table, so an app can change or free any key. `diff_view.Review.keys` is the same for diffs.

- Shift with a move selects. Option or AltGr with a letter is never a shortcut: it is how many keyboards type a sign.
- Tab goes to the next tab stop in an editor, or moves the selected lines; Shift and Tab moves lines back. Control, Shift and M (on Linux and Windows also Control and M; `ui` gives Control there as `cmd`) lets it go to the next field instead, and back. In all other views Tab always moves on.
- Not in the table of macOS: Control and O, Control and L.
- **Russian, Greek and other keyboards without Latin letters, on macOS.** `ui` 0.0.28 names the key of Command and F by its letter in the layout, so no key with Command was found. The demo replaces one method of `NSEvent`, so that `ui` gets the letter that macOS itself uses with Command. An app of your own has to do the same (`host/native/user.m`).
- In a diff, text can be selected without a mouse only as a whole side.
- A word for a double click, Option and arrows and `find` is the same: letters are what `\w` is in `regex`. The mark that ends an emoji such as U+26A0 U+FE0F is such a letter too, but no part of a word here.

### Blink

`Pane.beat` gets the time and says when the caret changes next. It stays on for one beat after each key, click and edit, and for good after a minute without any. With `off: 0` it does not blink and asks for nothing. The demo takes the times of macOS and `off: 0` for a user who wants less motion.

| Demo on the M4 for 10 s, nobody does anything, 60 Hz, 2 runs | Frames | CPU |
|---|---:|---:|
| The caret blinks | 19 | 78, 81; later 76 ms (one run) |
| It does not | 0 | 3.1, 3.4; later 3.4, 3.8 ms |

`ui` draws the whole window for a blink: 1.6 to 1.7 ms on the main thread each.

### Contrast

`Theme.sharpen(least)` moves the text, all kinds, the caret and the line numbers away from the ground until they reach a contrast (WCAG). The demo uses 7 when the user asks macOS for more contrast. Of the 71 themes of the add-on 2 have text below 4.5 on the ground, 10 a caret below 3, and 4 text on the selection below 4.5. The theme remembers `least`, so a later `wear` or `refit` keeps it. After `sharpen(7.0)` a test finds text and caret at 6.9 or more in all of them, text on the selection at 4.4 or more.

### Text from right to left

`view/turn.blood`. Lines go from left to right, as in code. A stretch of Hebrew or Arabic takes the columns it has, but mirrored. Numbers in it keep their order. Signs of code and quotes end a stretch, so two strings in a list stay in their order. Caret, click and selection use the same places as the drawing. A line without such letters pays one look at its bytes, 32 at a time.

- Arabic letters join, so a word is drawn as a whole. Inside of it the caret goes by even steps, not by the real letters: `ui` gives those places only with the window at hand.
- Left and Right go through the text, not over the screen: in a stretch they move the other way.
- Of a stretch that is wider than the pane all is read, as the letters on screen may be anywhere in it. A line that is not wrapped starts at its left, so a long paragraph shows its end first.
- Only the first 4 KB of a row are looked at. Behind them each word stands where it would in text from left to right.
- No full rules of Unicode (UAX #9): no marks for direction, no stretch in another stretch.

Hebrew and Arabic cost more to draw, as each letter is painted alone in its cell. A look for such letters reads the first 4 KB of each long line.

## Themes

```
page: kind, length ──┐
Theme: kind -> ink ──┴─ at each frame ──> color, font, line below
```

- **Tokens hold kinds, never colors.** A frame looks each color up. So another theme is only another argument to `view.read`: the next frame is all new, and no token changes. A test does it in a file of 100,000 lines and compares two frames.
- **All colors are opaque.** See-through ones are laid over the ground when a theme is read. So a part looks the same whatever lies below, and a selection covers the line of the caret.
- **A theme needs only two colors.** `Theme.plain` mixes all parts from the ground and the text color. The themes of the core and of both add-ons start there and set what they know.
- **The color of the text has one home:** the ink of the kind `none`. `theme.text()` reads it, `recolor_text` changes it together with all kinds that looked the same. The gutter is `None` until a theme gives it a color, so it follows the ground.
- `paint("string", ink)` takes along what looked the same below it (`string.special`), not what had its own color (`string.escape`).
- `error` and `warning` are for notes. Info and hint take the colors of the line numbers, changes those of the kinds `diff.plus` and `diff.minus`.
- **Contrast in the core themes,** checked by tests with the WCAG formula. All kinds, comments too: 4.5 or more on the ground, on the line of the caret and on added and removed lines. On a selection, a match or a bracket: 3 or more. Blood in a style has its own numbers: see below. Line numbers: 3.5 or more, which is lower on purpose. Themes of the add-on keep the colors of their authors, and some are lower: for these, `Theme.sharpen` (see "For everyone").
- **A style** (`style.blood`) is a list of inks for the kinds of one language. `Theme.wear` works it out once for that theme; a frame asks for the inks of a language (`inks_in`). So one theme paints a diff with files of many languages. `Code.lang_at` gives the language of a line, also in a fence.
- **Blood wears a style in every theme,** as `Theme.plain` puts it on. `Style.theme` has its exact colors, on its own ground. In another theme an ink keeps the contrast it had at home, at most 4.5; 0.7 of that on the line of the caret and on the lines of a diff; 0.6 on a match, a bracket, and a selection without an ink of its own. The grey signs and comments of the website have 3.55 at home, on purpose lower than our own themes. A test holds the first style to 3.5 on the ground, 2.4 on those lines, 2.1 on a match and 4.5 on a selection, in all 71 themes. More would turn the red into pink and the signs into text. Who needs more: `Theme.sharpen`, which `wear` and `refit` keep.
- **A selection can have an ink** (`Theme.select_ink`, `Style.select`): then all letters on it have this one color. The website has `::selection { background: #dc1f3a; color: #fff }`, a contrast of 4.9, so its style has the same on every ground.
  - **Which one counts:** the language of each line, as for the inks. So in Markdown a fence of Blood is red and the text around it has the selection of the theme, and in a diff each file has its own. A style without a selection takes that of the theme.
  - **On top:** with an ink the selection lies over matches and brackets, as its ink is made for its own ground. Without one the order is as before. So in Blood the current hit, which `show_range` selects, is red and not in the color of `find_here`. Lines below errors and the caret as a line take the ink too, as red on red cannot be seen; the steps of a wave stay where they are. A block caret stays on top of all. A bar caret keeps its color: in some themes that is about as bright as the red (contrast 1.0 in `github-light-default`), but one of its two points lies beside the selection.
  - **A match in such a selection** has a line of 1 point around it in the ink of the selection, the current one a line of 2 points that lies half outside, so that one letter stays readable. Where the selection or the row cuts a match, that side stays open. Not in a row with text from right to left: there a match can be in parts, and each has all its sides. The same in a diff. `Part.outline` draws it, after the ink and before the caret. See the [picture](docs/found.png).
  - **In a diff** the red is apart from removed lines in all 71 themes. From changed words too with focus. Without focus the two grounds can be close (contrast 1.03 in `catppuccin-frappe`): there the one ink of the letters tells more than the ground.
  - **At its edges** `split` cuts a run between two characters. Each part starts at its own column, so no letter moves. Only a word of Arabic that is cut has other forms of its letters there, as under a block caret.
  - **Without focus** 160 of 255 parts of its ground are left over that of the theme, and the ink goes to white or black until it has 4.5.
- **`themes/data.blood` is made by a program** that reads the files with `zed-theme`, so there is one way to turn a Zed theme into ours. A theme is 95 numbers. A program holds only those it names.
- **`zed-theme`** allows comments and trailing commas, as Zed does. Only text that is no JSON at all gives an error. A part that is missing, of the wrong type or cannot be seen on the ground is mixed instead. The same holds for a kind in the color of the ground. A file gives 256 themes at most. Kinds without a color take the one of a parent, then of a related kind (`namespace` from `type`), then of the text.
- **`vscode-theme`** gives each kind up to three scopes that VS Code has for such text (`scopes.blood`), as long as they are there: many themes have rules such as `markup.inserted.diff`. The rule with the longest scope counts, of equal ones the last, for color and font apart. `editor.selectionForeground` is the ink of a selection, also in the color of the ground, as themes with much contrast have it; themes of Zed have no such color. Rules for text inside other text (`source.js string`, `a - b`) are left out: a kind does not know what it is in. The color of the text is that of a rule for `source`, then `editor.foreground`; one from a rule without a scope only if both are missing. Colors of semantic tokens go on top if the theme turns them on, for names only. A theme made of several files, as Dark+ is, needs them from the caller: `read_with` asks a function for each `include`, by a name relative to the first file, and opens nothing itself. `files.blood` then makes one file of them: of two equal colors the including file counts, its rules come last, as in VS Code. At most 8 files, which also ends a file that includes itself. A missing one, a ninth, or a `tokenColors` with the path of a TextMate file is an error with that name.

Zed's own fields that we have no place for are left out: more players, the look of the window, terminal colors.

All 71 themes by name add 40 KB to a program, the reader for Zed files 120 KB, one or none nothing. The first frame with another theme costs as much as any other: it lays out three panes in 0.08 ms on the M4.

Not built: copy as rich text (`ui` 0.0.28 puts only plain text, files and PNG on the clipboard).

## In a real window

`bench` runs the demo app in a window on macOS and sends keys, mouse and trackpad events to it. Those start inside the app, so the keyboard, the trackpad and the way through the system are not in the times. The end is `presentedTime`, which macOS reports, not light from the screen.

Measured: [docs/speed.md](docs/speed.md#in-a-real-window).

**The least that is possible.** The screen takes a frame at a refresh and shows it at the next one. So an event at any time is seen 1 to 2 refreshes later: 16.7 to 33.3 ms, 25 on average, if drawing took no time.

**Where the time goes,** for a single key in the app with a window of 1440 x 840, on battery with Low Power Mode:

| Whose | What | Before | Now |
|---|---|---:|---:|
| macOS | until the program hears of the key | 0.2 ms | 0.2 ms |
| ours | the text, the rows, the list of what to draw | 1.5 | 1.5 |
| `ui` | hands the list to the graphics card | 0.4 | 0.4 |
| graphics card | draws | 8.7 | 7.5 |
| screen | until a refresh takes the frame | 6.3 | 1.4 |
| screen | one refresh more, until it is seen | 16.7 | 16.7 |
| | All, the median | 34.5 | 27.8 |

One run each, commit `5a6dd1f`. In 4 later runs the card took 4 ms, and all 27.4 to 29.3. Each row is a median of its own, so they do not add up. Ours is 1.5 ms. The rest of the way belongs to the card, to `ui` and to the screen.

**`ui` by itself** draws after each batch of input, and lets the graphics card show a frame when it is done. Two things cost time there:

- The card has to be done with a frame before the refresh that takes it. Else the next refresh takes it. In a large window the card needs 4 to 8 ms for a single frame, as it runs slowly when there is little to do, so almost half of all single keys were seen one refresh later: 18 of 40, and 0 of 40 with the loop below. A small program of `ui` without our code shows the same: with 7.2 ms of work for the card none of 141 frames sent in the last 6 ms before a refresh was taken by it, with 0.4 ms of work 110 of 163.
- Finished frames wait in line, up to three. One frame too many, and all that follow are seen one refresh later, as long as each refresh takes one and brings a new one. So a single late frame could make a whole run of scrolling 16.7 ms slower.

**The loop of the demo and the app,** in `host`. `Pace.next` does what `ui.app.Runner.next` does, from its public parts, with two steps more:

```
refresh                                      12% before   refresh
   |---------------------------|------------------|----------|
   sleep ...                   read input, draw   sent       takes the newest frame
```

1. **The newest frame wins** (`newest`). `ui` 0.0.28 has a field for a frame that must be shown together with a native view: `pending_onscreen.sync_surfaces`. Then it hands the frame to the window in a transaction of macOS. The loop sets it for every frame. Measured: then a frame is in time if it was *sent* before the refresh, even if the card works on it for up to about 7 ms more, and a newer frame takes the place of one that waits. So no line builds up.
2. **Sleep first, then read** (`rest`). After a frame the loop sleeps until the last moment at which the next one is still in time, and only then reads the input. Two events between two frames are in one frame.

- The next frame is planned to be sent 12% of a refresh (2 ms at 60 Hz) before the one that takes it. With 4% or 8% keys are seen 1 to 4 ms sooner, but with a new theme at each refresh 14 and 7 of 113 refreshes had no new frame, with 12% none in the same row of runs.
- How long a frame takes is a guess from the last ones: their middle, and three times how far they stray from it, as the timers of TCP do it. The time counts from before the input is fetched: macOS looks through the menus for each key with Command, and that alone made every second refresh late when it was not counted.
- A frame after a pause starts at once. So does each one while frames need about 90% of a refresh of CPU time or more, and those of the first three refreshes after a new window size. When the loop waited there, 34 of 179 refreshes had no new frame, without it 1 of 178.
- Else no frame starts before the one before it is taken. It would take the place of that one, and the work would be for nothing. What the program does before its first frame is not part of the guess: it takes far longer than a frame, and so the loop did not wait for some tens of frames.
- The times of the refreshes come from a small Objective-C file (`host/native`), on a thread of its own. On the main thread the link told the time when that thread woke up, not that of the refresh.
- On Linux, Windows and before macOS 14 the refreshes are not known, and the loop draws as `ui` does. The field changes nothing there. `demo --plain` does so everywhere.
- `sync_surfaces` is public, but not made for this. When `ui` changes it, frames come as in `ui` by itself, and only the delay grows.
- **No tearing:** a frame is taken whole at a refresh, as before, and every shown time falls on one. Nobody has looked at it with a camera.

**In some runs every delay is one refresh longer,** with each kind of loop, also for single slow keys. It is not ours: a second program, 100 lines of Metal without `ui` or Monacula, ran beside the demo in 6 runs of 5 seconds. In 3 both were at the usual delay, in the other 3 both were one refresh later. Alone on the screen that program was late in 2 of 6 runs. So macOS shows the frames of all programs later then. What switches it, we do not know.

**The floor.** With 60 refreshes a second a key cannot be seen in less than 25 ms on average, whatever draws it. Only a screen with more refreshes brings it down: with 120 it would be 12.5. Steady scroll is at 32.8 and a fling at 32.4, because there the input comes at a fixed place between two refreshes.

Not measured: a drag of the window corner by hand (events of our own do not start it, so the program sets the size), full screen, 120 Hz screens, a move to another screen. The loop knows the refreshes of one window only. Sleep and wake of the Mac were not tried.

Checks of the parts, from programs that are not in this repo:

| What | Result |
|---|---|
| Line by line equal to Pierre's stream records | 15,052 of 15,052 texts |
| Each line alone, last to first, from its stored state, junk after it | 15,052 of 15,052 |
| Paused each 100 bytes, text as one line | 3,464 of 3,464 |

## App

`app` shows each file as a tab, in one window or several. A `Doc` is a text with a `Code`, a `Pane` and an `Editor`, a `Win` the list of its tabs and the one that is seen; one engine for all.

```
keys, mouse ──> on (state.blood, acts.blood) ──> Todo, Ask ──> the loop (window.blood)
                 no window, no file, no wait                     │
                                                                 ├─ Disk: one thread for each file that is read or looked at
                                                                 ├─ Hunt: one thread that lists the files for quick open
                                                                 ├─ Desk: door for other starts, dropped files; menu bar, dot, icon (macOS)
Doc <── State.keep (keep.blood) <── Answer, News <───────────────┴─ files.Keeper: threads for drafts, saves, and what is left from before
```

- **No typed letter is lost.** Each change of a text goes to its `files.Guard`, so it is in a draft on the disk at most 5 seconds later. To quit asks nothing: it waits until the drafts are written, and the next start brings the texts back. When drafts cannot be written, or the disk does not answer for 5 seconds, a box names the texts that would be lost. A yes is only for these. To close one window with unsaved text asks: Save, Discard, Cancel.
- **The thread of the window reads and writes no file.** A disk that hangs stops the reads, saves and drafts on it, not the saves of files elsewhere. At the end the app waits 2 seconds for its threads, then it goes: before that the drafts are safe, or the user has said yes.
- **Tabs are our own** (`tabs.blood`, `row.blood`), on all systems. Those of macOS join windows, and `ui` 0.0.28 switches them off for its own. Each would be a whole window with its picture: ten files take 320 MB as ten windows and 54 MB as ten tabs, and a window is drawn with each message. Linux and Windows would need own ones all the same. What it costs: no tab can be dragged into another window; a command moves it into a new one.
- **A file becomes a tab** of the window in front, so ten files from the Finder do not fill the screen. With `"open": "window"` each has a window. With one tab there is no row of tabs. Files that are asked for together stand in that order, whichever the disk gives first, and the last one is seen.
- **Ctrl and Tab goes by last used.** While Ctrl is held the order stays. `ui` tells of a lone key only to the text in focus, so the app asks the system each 16 ms, only as long as it is held. Wayland does not answer: there a rest of 0.6 seconds counts as let go.
- **The tabs come back** (`past.blood`). The memory has a list of the windows, their tabs and the key of each draft, written at most once a second when it has changed. Started without a file, all of them come back, the one that was seen first. While that one is not here, the next one behind it is in front, else the last one before it, in whatever order the files come. A file that the disk calls by another name than the list, as behind a link, counts as the same one. Started with a file, only the unsaved ones, beside it. The list is written again only after it was read and all drafts of before were found. A file that the disk has not given yet, or could not give, stays in it at its place, so a start without that disk loses nothing. A strip names these files, and the user can forget them. One that is missing beside other files of its folder was deleted: it goes without a word.
- **Closing** a window asks once, with the names of all its unsaved texts. It closes only when all of them are on the disk. The answer is only for the texts that the question has named: if another one has unsaved words by then, nothing happens and a new question names all.
- **What is not safe stands in the status bar.** If a draft fails or takes over 3 seconds, it says that the last text is only in memory, and why. It speaks of a draft only when there is one. Without a folder for drafts (no `HOME`) files are saved all the same.
- **News never takes the keys.** What comes by itself (not saved, changed outside, a wrong name) stands in a strip above the text with its answers. Words about files of before wait in `State.notices` until each is read. A box over the text comes only when the user asks for something.
- **A command first ends the text of an input method.** Letters typed before a new field is there go into its words. The focus moves with the message, so a letter right after Escape is for the text, also when the app was busy.
- **Changed outside.** Each file is looked at every 2 seconds, behind another tab every 10, and at once when its tab or its window comes to the front. Without own text the new one is loaded: only the lines that differ change, so caret and scroll stay. The same when the user takes the own text back by undo. With own text the user picks: keep mine, load theirs, compare. Until then nothing is saved. To load theirs is one step of undo. A text whose file is gone counts as own text, for it may be the only one left: no new file replaces it unasked, not at the next start either. The answer of a look counts only if the file was not read or saved meanwhile (`Doc.turn`).
- **Opened again,** a file comes to the front. Its unsaved text stays.
- **A mark in the title,** on macOS the dot in the red button, says that the text is not that of the file. Texts up to 1 MB are compared after each change, by length and checksum: undo takes the mark away.
- **No right to write** is asked with `access`. To open the file for writing would wake all that watch it.
- **Files from the system.** The delegate of `ui` 0.0.28 has no `application:openURLs:`. `files.m` adds it to that class before it is made, and sends an event so that the loop wakes.
- **No empty page.** A file on the command line is read on its thread, and the first frame waits for it, at most 200 ms. After that the window says "Opening". `host.expected` knows the width of Menlo before there is a window, and the measured width replaces it if they differ. For a file from the system the first window is declared hidden until the file is there. When macOS says that there is no file (`applicationOpenUntitledFile:`), the text is empty.
- **Drafts come after the first frame.** What is typed before that is told to the guard later.
- **A fast start** on macOS: no opening animation, the driver of the graphics card loads while AppKit starts, and a new window is sent to the system at once (`CATransaction flush`). Without the last, a start through `open` often waited half a second, until the first blink of the caret. All in `files.m`. [Times](docs/speed.md#start-of-the-app).
- **It stays without a window** on macOS: the quit policy is `Explicit`. `Quit` of `ui` 0.0.28 does nothing then, so `files.m` makes it `terminate:`. On Linux and Windows it ends with its last window.
- **One table of commands** (`commands.blood`) makes the menus of macOS and the list under Command, Shift and P (Ctrl elsewhere). `State.can` says what works now: the menu shows the rest in grey, the list leaves it out. On macOS a command on a text works only while its window is before the user: with the last window in the Dock, or with "About" in front, it is grey, and Close closes the panel.
- **The menu bar** (`native/menu.m`) is our own. A key goes to the view with the focus first, and to the menu only if that one does not want it. `ui` 0.0.28 reads all waiting events before the app sees a menu command, so keys pressed after the command are held back until it is done. Else letters typed right after Command and N would land in the old text.
- **The menu, the icon in the title and the drop of files** come after the first picture with text: before it they cost 9 to 12 ms.
- **One app for each user** (`door.blood`, `native/door.c`, `native/line.h`). The first start opens a door: a socket in the folder of the drafts with a lock beside it, on Windows a named pipe that only its user may use. A later start hands its paths over and ends, also ten at once. If the first one just ends, the next one takes its place. The folder of the drafts is the name of the app: with another `MONACULA_STATE` there is a second one. The app takes a request before it answers, so a path is not lost. Where the folder cannot be used there is no door: the command then says so and runs the app itself, without one. On macOS the command tries the place before it starts the app (`line_fits`), because an app that `open` starts cannot tell it.
- **The command `monacula`** (`terminal/`) is a tiny C program that speaks through the same door, and starts the app if there is none. With `--wait` the connection stays until the last of its files is closed. It fails if the app goes before, or if a text was not read: so `git commit` stops. A text from a pipe is an edit from the start, so it is in a draft. On Linux it also says in plain words what the computer lacks: AVX2, a library, a Vulkan driver. For that it needs nothing but the C library. On Windows it is a second file, because a program without a black window has no words for a terminal.
- **Quick open** (`hunt.blood`) walks the folder on its own thread, 200,000 files at most, and answers each letter there. The home folder and all above it are read only one level deep. It leaves out what `.gitignore` names. A name that fits goes before a folder that fits as well, and a recent file wins only by its name.
- **Settings and memory** (`settings.blood`, `own.blood`) are two files. The user writes the settings; a menu command changes one value in them and leaves the rest as it is. The app writes the memory: 50 recent files, size and place of the window, and the windows with their tabs. A new file is made only if there is none: one that cannot be read, or a link that leads nowhere, stays, and the user is told. Reads and changes of the settings go one after the other, so the last choice counts. They are read again after each save, as a link can lead to them under any name.
- **The default app** changes only by a command that the user types (`defaults.blood`). It writes down the app of before first.
- **The panels for a path** are own code (`native/panels.*`, `native/portal.c`): `ui.desktop` 0.0.28 cannot be linked on Windows. On macOS and Windows the loop stands still while one is open, so the drafts go out first. On Linux the portal of the desktop shows it, asked through `libdbus` on a thread of its own, and the loop goes on. There is one at a time: a new one takes the place of the last, and the window of that one stays open. Without `libdbus` or a portal there is a box with a field.
- **Under X11 the clipboard belongs to a window,** and `ui` 0.0.28 gives each window its own. So before one closes, another window of the app takes the text over (`leave_clipboard`), and so on until the last one. Without a clipboard manager a cut is lost when the last window closes, as in all programs there.
- **Pictures of a page** (`gallery.blood`, `pictures/`). One `Album` for each text is plain data: what is known of each address, and what hangs in the window. Threads read, measure and decode, two at a time, and two more wait for the web. The thread of the window only hands over pixels that are ready. Sizes come first, 64 files at once from their first 64 KB, so the page has its height early: 200 in 0.07 s on the EPYC.
- **Who may be read.** An address goes through `way_of`, as links do. Then the thread follows all links of the path, and the end has to be in the folder of the text, also followed. Else the user has to click, for this text in this folder. An address whose `..` climb out of the folder waits without a look at the disk: a look alone can wake a drive of the network. The web waits for a click or the setting, also when the bytes were given back and have to come again. `curl` fetches, as for updates: no settings of the user, only `https` behind each redirect too, 30 seconds, 16 MB.
- **Hostile files** meet Blood's own decoder (`image`, without C), behind limits on bytes, pixels and sides. A damaged one gives words. 32 million pixels is the limit of `image.resample`: a higher one for the decoder alone would make room for a picture that never comes.
- **Pixels have the size of their place,** times the scale of the window, so they are sharp and small: exactly so many, or all that the picture has. A size that keeps the form and is rounded a second time came out one pixel smaller for some pictures, and they were made anew without end. In two places the larger one counts. Another size of the window asks for new ones when it has rested for 0.2 seconds. Up to 64 MB stay for pictures that are not near; those seen longest ago go first. A tab that is not seen gives all back.
- **A changed file** shows in its number, length or time. Those near the screen are looked at every 2 seconds.
- **Limit:** a disk that hangs can hold both threads. Then no more pictures come, in no text; all else goes on.
- **Random work** (`session_tests.blood`) types, opens, moves and closes tabs, cuts, saves, closes, changes files as others do, quits and kills, and compares with a simple model of the texts and the disk. A kill is a layer over `Fs` that writes nothing more from a random moment on, with a half last write.
- **Open With** on Windows (`native/open_with.c`) and Linux changes only by a command of the user, adds a name and never a default.
- **`ui` draws all windows for each message**, so only the caret in front blinks.
- **Waiting.** `ui.app.Runner` 0.0.28 looks for events each 16 ms when there is not just one window. `host.Pace` waits before it does, until the system has an event or the app wants a turn (`Pace.due`): `poll` on the sockets of the windows on Linux, `nextEventMatchingMask` without taking the event on macOS, `MsgWaitForMultipleObjectsEx` on Windows. On Linux `ui` repeats a held key only while it looks, so there the long wait starts one second after the last event.
- **Limit:** under Wayland a file that is open already stays where it is: `ui` 0.0.28 cannot raise its window. Under X11 the app asks the window manager itself. `ui` does not name its windows of X11, so `dress_front` gives the window a title of its own for a moment and looks for that. Files cannot be dropped on a window on Linux.
- **Limit:** `ui` 0.0.28 has no word for a tab. A screen reader hears a selectable text that says "queue.ts, tab 2 of 5, not saved".
- **Limit:** on Linux Ctrl and Q closes one window. `ui` 0.0.28 takes the key for itself and tells the app the same as for the close button.

## Tests

```sh
# blood test, all packages
sh tools/test.sh

# fetches Pierre, makes the cases, runs both checkers and the stress inputs,
# tries patches with git
sh tools/gate.sh

# a part of it: our own lexers against the translated ones, also in CI
sh tools/colors.sh 1 3000 1500 10000

# real language servers, into .deps only
sh tools/servers/get.sh && sh tools/servers/build.sh .deps/servers-check && node tools/servers/real.ts

# random work for 1,800 s; prints a seed on failure
sh tools/random.sh .deps/random && .deps/random 1800
```

Cases made by `colors/tools/cases.ts`: every sample of Pierre's tests (as one line, line by line, edited in a live document), up to 8 lines of each sample cut in the middle of a character, and random texts and edits (seed 7, 4 rounds).

| Check | Result |
|---|---|
| `tools/test.sh` | 879 pass on Linux, 1 Jan 2027; on the Mac 592, before `window` and `diff-window` came |
| `chat/still_tests.blood`: answers in random pieces, each frame against the one before, letter by letter | 12,000 chats on the EPYC, 500 on the M4, 1 Jan 2027: nothing moves, nothing changes its color, and text is right from its first frame. Also 250 chats with 101 real answers of a model. It does not see colors that are missing all the time: `chat_tests` and `bench/frames.ts` look at colors |
| `markdown/flow_tests.blood`, `markdown/arrive_tests.blood`: text that is cut at any byte | 30,000 texts and 25,000 times 60 paragraphs on the EPYC, 1 Jan 2027: what is shown stays. Broken on purpose, each found by a test: half words, signs without an end, kinds of lines known too early, a table without its second line, a lost rule, a drag that opens a link, a lost place after another width |
| `markdown/copy_tests.blood`, `chat/hand_tests.blood`: a hand that selects anything at any time | 20,000 texts with 20 selections each, 2,000 chats with 80 events each, EPYC, 1 Jan 2027. Taken away on purpose, each found: the way of either end to the next letter, the check for a part that is not there yet, the limit for a key behind "select all" |
| `bench/frames.ts`: the pixels of a real window under Xvfb, 60 pictures a second, while answers arrive | 2,400 pictures, 1 Jan 2027. The reader has scrolled up, 1 and 8 answers at 500 tokens a second: no pixel differs. At the end of the list: only the marks inside of changed lines come later, once for each diff. Colors or a last line taken away on purpose: it tells. It does not see the 90 points at the right and the 44 at the top there, nor 8 answers at the end |
| `markdown/tools/judge.sh`: our reader against `pkg/md` of Blood, on the 652 examples of CommonMark 0.31.2. Their license asks for more than a notice, so a script fetches them | 8 differ, all on purpose: [the common ones](docs/markdown.md#what-it-reads-in-another-way). `pkg/md` is the judge, so what both read wrong is not found. Examples with `&amp;` and the like are left out |
| The same on 100,000 made-up documents | 19 differ. In 11 an item has the address of a link and then `[ ]` in its second line: `pkg/md` makes a checkbox of it. 3 have properties, 2 a table with a `\|` in its head, one an address over two lines. In 2 the code of two items stands right below each other, and only the judge parts it. An item without text gets a word first, as we read those in our own way |
| `judge long`: 12,000 made-up texts of 200 KB that say the same again and again, to find signs that take longer the more there are of them | The slowest took 97 to 152 ms on the EPYC, busy with other work, and 22 to 34 ms for a quarter as much of the same |
| `tools/random pages`: the real page with made-up widths of letters, against a fresh page and a slow model of the pane | With images also: sizes that come late or never, pictures that fail, clicks on their boxes; what stands on the screen stays, and each byte is reached. 5,159 sessions, 358,624 steps in 300 s on the EPYC, 1 Jan 2027: nothing wrong. With tables also: widths of columns after each edit equal those of a fresh page, each key, paste and delete in a cell keeps the cells of all rows, nothing pasted is lost, one Undo brings all back. 10,318 sessions, 718,541 steps in two runs of 300 s on the EPYC, 1 Jan 2027: nothing wrong. Selections in cells came into it after a review had found that one could take a `\` from its `\|`. It also found a row with the columns of an old table, where only text of an input method made it one. Before, it found a `\\` before a `\|` that made a sign of it, rows that kept the columns of a table whose head was gone, and blanks in a cut cell that went past it. With hidden signs, before that: what is seen, where each caret stands, that Left and Right reach each byte, styles on and off, Tab, deletes of a word (both signs of a pair go or none), clicks on boxes, and that the row with the caret stays when the mouse comes up. 42,574 sessions, 2,966,405 steps in four runs on the EPYC, 30 minutes in all, 1 Jan 2027: nothing wrong. The runs before found a tab in an indented block of code that got narrower when its item moved, and a loose star that becomes a sign, which still happens: in `**a*/ b /*<` the key has to be pressed once more. Earlier ones found that Tab moved a line of a quote below the list, rows of hundreds of blanks that pushed a sign off the page, lines far away that each event laid out again, and a crash at Enter after the number 999999999. With all signs seen: 63,516 sessions, 4,408,606 steps in four runs of 480 s on the EPYC, 1 Jan 2027: nothing wrong. Before that a review found three seeds that failed: an edit above the screen could pull it down to the caret, and End stopped before the last place of a row. And with carets at any byte and line breaks of Windows it found a height that stayed after a draft. All fixed |
| The app's `random pictures`, 150 steps each: files that appear, change, break and go, links out of the folder, pictures of the web, clicks, tabs, a hidden window, answers in any order | 4,000 sessions on the EPYC, 1 Jan 2027, with pictures of at most 40 x 40 pixels: nothing wrong. Those were never made smaller, so a picture that was made anew without end was not seen. Now one in two is up to 2,400 pixels wide or high, at five scales, and all has to come to rest: 300 sessions, nothing wrong. Before that it found two mistakes, now fixed: no file was looked at again while both threads were busy, and a click was undone by an answer asked for before it |
| The app's random work with tabs, 120 steps each: type, open, go from tab to tab, move, close, save, files changed by others, quit, kill | 1,500 sessions on Linux, 1 Jan 2027: nothing wrong. Before that it found three mistakes, now fixed: a file opened while Ctrl and Tab went on was missing in the order of last used, a draft forgot the place of its tab, and a closed tab that came back with another text had its caret inside of a letter. The user also leaves the question of a window and comes back later: when the answer counts for all texts of the window, and not only for those it named, the 11th session fails. Since then a save can hang while the user types, takes it back and closes: 900 more sessions, nothing wrong. Without the rule "a text that differs from the one on its way to the disk is unsaved" one of the first six fails |
| `notes`: random edits, one by one and many at once, against a list where each note moves alone | in each run of the tests |
| `lsp-run`: a server written in shell that answers, refuses, ends at the start or right behind its last message, writes nonsense, says nothing, does not read, writes without end at the side or to the app. Two of these with an app that sleeps until it is due or the bell rings | in each run of the tests, not on Windows |
| `lsp`: any JSON in any answer, for each kind of question | 8 rounds of 400 in each run of the tests: no trap, all places in the text |
| `tools/servers`: the demo without a window and eight real servers, each step compared with what a plain client of its own hears from the same server | Linux, macOS, on Windows two of them, 1 Jan 2027: all equal. See below |
| The demo: random work against a server that keeps its own text, answers late or says no, 39 rounds of 250 steps | in each run of the tests: changes all or none, and at rest the same text, notes and names |
| `lsp`: names under random edits against a list where each moves alone | in each run of the tests |
| Fixes from typescript-language-server, by a program that is not in this repo: one line typed above, then a question for each of the 4 problems | A fix for the 3 that have one, and the fix of a spelling put in at the right place |
| `lsp-run`, 6 s of lists for completion without end, 7.6 MB each, by a program that is not in this repo | 43 MB of memory at most, slowest turn 1.6 ms. With lists of 20,000 items 36 MB and 10.6 ms |
| `files`: open and save with all encodings and line breaks, cut and random bytes; the power goes at each step of a save, also with writes that arrive in part | in each run of the tests: the old bytes or the new ones |
| `files`: a program that saves, killed at a random moment, 1,000 times each way on the EPYC, 100 on the M4 | Beside: no file broken. In place: 160 and 17 files broken right after the kill, all whole again at the next start |
| `files`: two processes that save one file at the same time, in place and beside: 200 pairs each way on the EPYC, 60 on the M4; and 2,000 and 600 lines added each way, each after a look | no file mixed, no line lost. Without the lock: 10 of 40 files mixed in place, 193 of 400 lines lost in place, 10 beside |
| `files`: a program that types, killed at a random moment, 200 times on the EPYC, 40 on the M4 | The oldest lost change was at most 4.0 s old, in the middle 0.9 s; M4 3.8 s and 0.7 s |
| `files`: the same random typing with a cut of the power for both places of drafts, the disk and a model of the browser's store | in each run of the tests: the kept text comes back |
| `files/web/check.ts`: two tabs in each order, closed, frozen, left and crashed tabs, a dead and a hanging worker, cut drafts, deleted, full and refused stores, a private window, and a browser killed while typing | EPYC, 2 Jan 2027: all right in Chromium 161 (61 steps), Firefox 162 and WebKit 27.2 (57 each), with a disk that was really full. 15 kills each: the oldest lost change was at most 3.9 s old. WebKit, 144 kills, three at a time on a busy machine: 4.8 s |
| The app in a browser: random work in two tabs through the letters to a worker, with reloads, kills and dead workers | in each run of the tests, and 400 sessions of 250 steps by hand: each text that was kept is there again |
| `web/app/check.ts`: the app in a page, by keys, mouse and finger, with files of the disk, reloads, two tabs, 50 MB and a browser killed while typing and while saving | EPYC, 2 Jan 2027: all right in Chromium 161 (135 steps), Firefox 162 and WebKit 27.2 (97 each). 5 kills each while typing: the oldest lost letter was 3.9 s old. 9 kills while 20 MB were saved: the old file 3 times, the new one 6 times |
| The app with files of the user in two tabs, against a folder in memory: others write, delete, and the browser forgets what it has allowed, between any two deeds of a save, with reloads and kills | in each run of the tests, and 18,000 sessions of 400 steps by hand: nothing is run over that no one was shown, nothing is called saved that is not. Without the rule `clash` it fails at the first one |
| `files`: 300 saves each way on a disk of 1.6 MB, Linux | 5 and 54 had no room: the old file was whole each time |
| `files`: 17 steps taken out one by one, such as a flush or the lock, by hand | 16 fail a test. The other is a flush in the middle of a save in place: a disk may say only then that it is full |
| VS Code theme files, the same | 8 in each run of the tests: a theme, nothing or an error, never a trap |
| Zed theme files cut, garbled and repeated at random | 20,000 pass, 8 in each run of the tests: themes or an error, never a trap |
| `tools/gate.sh`, on Linux and on the Mac | 1,156 texts whole, streamed, edited and undone, and all colors but those of Blood against Pierre, also of 1,332 cut lines (rule 3): pass. 19,300 stress inputs: no trap, none over 2 s, none given up. A trap, a slow one or more than 1 in 2,000 given up fails the gate |
| Patches in the gate, on Linux | 400 files of Pierre with random edits, some with CR LF, without a last line break, new, deleted or empty: `git apply` gives the right files, and we read git's own patch of them right |
| Patches of real changes, by a program that is not in this repo | 2,496 changed files from Pierre's history and 1,974 from Blood's: `git apply` gives the right file for all |
| Random tests of `diff` with 30 times the rounds, by hand | all pass: rebuilt texts, edits, streams, rows, marks, torn patches |
| 17 places in `diff` broken on purpose, by hand | 13 fail a test. Three change nothing that can be seen. For the last one (the limit for unlike lines) a test was added. 10 more in code changed later: each fails a test |
| `tools/random`: edits, many at once too, undo, streams, scroll, clicks, selection, and what a frame paints, in all languages, three texts at a time with one engine, against a list of bytes, a lexer that goes line by line and columns counted from the start of the line | 351,175 sessions, 24,416,212 steps in 990 s: nothing wrong. Before that it found two mistakes in how the caret is drawn and one in the key Right, now fixed. An earlier version, that saw less, ran 744,355 sessions |
| `tools/random` with changes of several files in one session of three: texts, patches and streams in pieces, folds, layouts, sizes, and what a frame paints, against rows counted from the top | 40,321 sessions, 2,809,144 steps in 100 s: nothing wrong. It found one mistake before: another layout lost half a line of a patch. It did not see a head below a gap that jumped; now it does |
| `tools/random` with wrap, find, folds, signs, pairs, drags and blocks of full height, against rows cut cell by cell, a plain search and brackets counted from the top | 50,976 sessions, 3,548,683 steps in 500 s on Linux, 10,531 sessions in 60 s on the Mac: nothing wrong. After the last changes of the lexers 8,919 in 60 s on the Mac: nothing wrong. With the add-on for languages: 6,367 sessions in 60 s on Linux, 10,504 on the Mac, nothing wrong. All kinds of sessions with editor and diffs, 60 s each, 31 Dec 2026: 5,095 on Linux, 4,536 on the Mac, nothing wrong. Now and then such a run took minutes longer: with 21,382 carets in lines of 30 kB the test walked the line again for each caret and each run of letters. It walks each line once now. A version before the last fixes ran 108,365 sessions. It found mistakes on the way, all fixed now, some only after more than 20,000 sessions |
| `tools/random` with input methods, the keys of both tables, the part that a reader gets, the blink and text from right to left | 11,439 sessions, 795,679 steps in 120 s on Linux: nothing wrong. A version before found one mistake: a draft that went away at the end of a text could leave the scroll place too low. It does not check where text from right to left is drawn; unit tests do |
| `tools/random` with the editor: many carets, each key and command, undo and redo among changes of others, pastes, replacements, folds in the way, against a list of bytes and one caret at a time | 9,387 sessions, 591,220 steps in 90 s on Linux: nothing wrong. Four mistakes put in on purpose were found: an undo that ignores changes of others, a wrong place for "in a comment", folds that follow an undo of many steps in the wrong order, and another main caret after "delete lines". Before that it found two real ones, now fixed: two deletions side by side came back with their letters mixed, and a new width after very many changes scrolled away |
| `tools/random` with edits inside a diff, accept, reject, undo, changes of others, wrap, find and blocks, against a list of all texts so far, lines counted one by one and a plain search | 25,801 sessions of this kind alone and, just before the last fix of the test itself, 35,191 of all kinds, each 100 s on five cores on Linux; 3,987 and 3,120 in 30 s each on the Mac: nothing wrong. It found many mistakes on the way, now fixed: most with drafts of an input method, with heights when lines wrap, and with a CR at the end of a text |
| `tools/random mixed SECONDS`: wrap, edits, layouts, folds, blocks and undo close together, a third of the texts near 1,000 lines | On the EPYC, 31 Dec 2026: 18,643 sessions, 1,300,188 steps in 420 s, and 21,915 with edits in a diff alone in 420 s: nothing wrong. After the review 12,490 in 240 s and 6,963 with edits in a diff in 120 s, and with the final test 20,012 in two runs of 180 s: nothing wrong. Before that it found, or led to, five mistakes, now fixed: lines cut for the old width when very many changes bring one more digit of the line numbers; a line of a diff that kept the height of a block after an undo; the caret of a diff after another width; keys in a wrapped line that was not measured yet; an old width kept while wrap was off. One seed (`mixed one 5012808`) shows a known limit: 22,339 carets in wrapped lines of up to 31 kB take 9 s for a key. In a text a step gets more than 2 s only with carets in wrapped lines over 8 KB; in a diff each caret still gives 0.2 ms more. Three faults of the test itself are fixed: a text that commands had grown to 252 MB took it 4 s (`mixed one 771002492`), so one over 32 MB is replaced now; 29 MB of cut text put in at 200 carets made 5.8 GB (`mixed one 926002056`), so such a step is left out; and it looked for a caret in an Arabic word at the wrong end (`mixed one 20003632`) |
| Frames of `view` with heights counted in rows and in points, the same sessions in both, 1 Jan 2027. Each step is drawn when all rows are counted; a check sum of each rectangle, run of text and color | Tab 4 and always 11 points of free space: 10,000 sessions, 694,933 steps, 3 differ. In two the old one moves the top by a row or a line when the font changes, in the third it takes an old place at the top edge. With free space that comes and goes: 17 of 3,000 differ, all in one way: at the top of the text the old one hides free space that is new, now it is shown |
| 22 places in the row heights broken on purpose, by a script that is not in this repo | 12 fail a test, 6 are found by `tools/random`, two got a test. Two are not seen: a draft in the line at the top edge, and how far above a shown match stands when its row has another height |
| `tools/random` with pages, and alone with `tools/random pages SECONDS`: letters 2.5 to 10.6 points wide, rows 15 to 31 points high, told only when the pane asks; keys, clicks, carets, drafts, folds, edits and other widths, against a page laid out as a whole | On the EPYC, 1 Jan 2027: 5,181 sessions, 356,719 steps in 90 s; on the M4 1,970 in 20 s: nothing wrong. Until the review it threw away all laid out lines after each edit, so it could not see one with the letters of another, nor one left hidden by a fold; with that corrected 5,096 sessions, 354,505 steps in 90 s on the EPYC: nothing wrong. On the way it found lines above that pushed the caret off the screen, a place at the top edge that was lost after a fold, and a height kept from before a fold |
| Frames of `view` and `diff-view` with places as columns and as points, the same sessions in both, 1 Jan 2027. A check sum of each rectangle, run of text and color, each step | 9,489 sessions, 562,204 pictures: none differs, once the old one has three corrections: the ink of a wide letter at the right edge, the place that Down keeps after a jump, and in a diff the double click on the right half of the last letter in a wrapped row, which now selects its word as in the editor. Before the review it found a draft in a line of 16 KB or more drawn again in each row below the caret |
| 14 places in `places.blood`, `page.blood`, `screen.blood` and `line.blood` broken on purpose, by a script that is not in this repo | 10 fail a test, three of these added for it, and 3 are found by `tools/random`, one only after more than 12 s. The last one changes nothing that can be seen |
| 14 places in `find` and the folds broken on purpose, by hand | `find`: unit tests see 6 of 7, the last one only searches more than it has to. Folds: `tools/random` sees 4 of 7, tests were added for the other three |
| 8 places in `diff-view` broken on purpose, by hand | 3 failed a test. Tests were added for four; the last one was code without use, now gone. 8 more after the review: 7 failed a test, one got a test. After the next review 14, by a script that is not in this repo: 13 fail a test, one was code without use, now gone |
| The same with 3 KB and 40 KB as the limit of the states, not 64 MB | 60,196 sessions: each text had the right colors or none. With the edge, 1 Jan 2027: 5,619 sessions, 393,771 steps in two runs of 60 s: each line has the right colors or none |
| 7 places in `code` and `view` broken on purpose, 60 s of `tools/random` each | all 7 found with one first seed, 5 with another. The other two, the rule "Ahead" and the borders of the ruler, were found within 240 s, and a unit test fails for each |
| 60 themes of the package @shikijs/themes 3.4.2, 22 kinds each, against a small matcher with the rules of VS Code, by a program that is not in this repo | 1,224 of 1,320 colors the same. In 27 a kind has the plain color of the text, but not in VS Code; in 69 it has another color |
| `check twin`, our own lexers against the translated ones | The gate runs 390,000 random texts, about 4,700,000 lines, half of them other ones for each commit, also in HTML, Vue, Svelte, Astro and Markdown, each after a text of another language in the same engine: all equal |
| Whole, streamed, edited and undone text, 193 languages, with a larger case set that is not in this repo | 3,672 real, 11,580 broken and 5,790 random texts: all equal |
| 8 places in the code for input methods, readers, keys, blink and text from right to left broken on purpose, by hand | 5 failed a test, tests were added for the other three. 7 more after the review: each fails a test |
| 22 places in `code`, `colors` and `view` broken on purpose, by a script that is not in this repo | each fails a test |

**Real language servers** (`tools/servers`). The program opens a small project of ours, types letter by letter, takes an item, asks about a name and a call, jumps in the file and out of it, makes an error and takes it back, types here and there, takes a fix, renames, is refused after a change, formats, and goes back with one undo each time. Then the server is killed and comes back. A plain client asks a second server for the same text and place. 1 Jan 2027, EPYC and M4, all equal, and so are the two for TypeScript in the Windows job:

| Server | Units | Of its own way |
|---|---|---|
| typescript-language-server 6.1.0, TypeScript 5.9.3 | UTF-16 | Names of a part, no changes in names |
| TypeScript 7.1.2, its own server | UTF-8 | Has to be asked for problems. No fix for a wrong spelling |
| pyright 1.1.414 | UTF-16 | No names, no format |
| basedpyright 1.40.3 | UTF-16 | Names of the whole text only |
| rust-analyzer 2026-12-28 | UTF-8 | Sends changes in names. Problems of the compiler only after a save |
| gopls 0.25.0 | UTF-16 | Names only with the setting `semanticTokens`, so not in the window of the demo |
| clangd 23.1.8, on the M4 21.0.0 of Apple | UTF-8 | Sends changes in names |
| `blood lsp` 0.0.28 | UTF-8 | Problems, hover and definitions. Knows nothing about a file with an error in it |

`bench` also has a check in a real window, on macOS: 38 steps with keys, mouse and trackpad events (type, delete, arrows, words, select, undo, drag, double click, a wide letter, find, Escape, scroll to all four ends). All pass with the `ui` of 0.0.28, with and without the loop of the demo. Copy and paste are not in it: they would change the clipboard of the user.
With the plan `people` it asks the window what the system asks: 16 steps with an input method (letters on their way, the place of the list, taken, undone, cancelled, a click elsewhere and in another pane, a real dead key, Escape behind it, a held key), and with `READER=1` 5 steps in the tree for screen readers. All pass. The dead key needs the ABC or U.S. keyboard; the check changes no setting.
With `VIEW=changes` it does 25 steps in a diff (scroll, layout, a click on a number that opens a comment and one that closes it, a fold and a head, a drag in one half, next and previous change; then in the new text a click, a letter, an input method, a new line, undo, reject and undo, wrap, Escape): all pass, with the loop.

More runs by hand, after `tools/gate.sh`:

```sh
# time of n against 2n bytes, and with 1 MB behind; the gate prints a short run
.deps/build/check/check slope 1 100

# endless loops in Pierre's own lexers: over 3 minutes on 5 to 6 cores
bun colors/tools/hangs.ts .deps/pierre/packages/highlights
```

`check real` takes the same two lexers over 53 real files (`colors/tools/real.sh` fetches them), whole and with parts lost, doubled or put in. `check dense` takes them over short texts of nothing but tokens of one language, for each language with a lexer of our own, one in eight in a fence of Markdown, also behind `>`. It finds what needs two rare neighbors: the gate runs 720,000 for each commit. `check one FILE LANGUAGE` does the same for one text.

## Open questions

1. A trap in a lexer stops the app; none is known (see "What cannot stop the app"). An isolated thread could catch it, at the cost of a copy. Wanted?
2. Mapped files over 64 MB: later, as a second way to open a `Text`.
3. Is the list of the core right? MDX is the last language of wide use there that is translated, and it keeps those of Markdown and TSX in each program.
