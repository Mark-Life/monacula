# Monacula: design

One text tree, Pierre's lexers (most translated, twelve languages by hand) and a custom-drawn view.
The text is stored once. Whole, streamed and edited text get equal colors.

## Packages

```
demo ──> view ──> code ──> text      (tree, pieces, undo)
 │        │         └────> colors    (lexers, states, tokens, the theme value and two themes)
 │        └──> ui            ▲
 └──> themes, zed-theme ─────┘       (add-ons: nothing in the core knows them)

languages ──> colors                 (add-on: the lexers of 152 rarer languages)

diff ──> text                        (changes, rows, patches)
find ──> text                        (hits of words or a pattern)

editor ──> find, view                (add-on: changes the text at all carets, undo, indent, comments)

diff-view ──> diff, view             (add-on: changes of many files; the core does not know it)
```

| Folder | Package | May use | Never |
|---|---|---|---|
| `text` | `monacula.text`, `monacula.text.tree` | `std` | caps, FFI, `colors` |
| `colors` | `monacula.colors`, `monacula.colors.gen` | `std` | caps, FFI, `text` |
| `languages` | `monacula.languages`, `.languages.gen` | `std`, `colors` | being used by the core, caps, FFI |
| `diff` | `monacula.diff` | `std`, `text` | caps, FFI, a clock, `ui`, changing a text |
| `find` | `monacula.find` | `std`, `text`, Blood's own `regex` | caps, FFI, a clock, `ui`, being used by `code` or `view` |
| `code` | `monacula.code` | `std`, `text`, `colors` | caps, FFI, a clock, `ui` |
| `view` | `monacula.view` | the three above, `ui`, `ui.doc`, `regex` for what a letter is | own C code, a clock, changing a text |
| `diff-view` | `monacula.diff_view` | all above, `ui` | own C code, a clock, being used by the core |
| `editor` | `monacula.editor` | `text`, `colors`, `code`, `find`, `view`, `ui` for its events | own C code, a clock, being used by the core |
| `themes` | `monacula.themes` | `std`, `colors` | being used by the core, caps, FFI |
| `zed-theme` | `monacula.zed_theme` | `std`, `colors` | being used by the core, caps, FFI, a trap on any input |
| `demo` | `monacula.demo` | all, `ui`, own C code for the refreshes of the screen and what the user has set in the system | being used by another package but `bench` |
| `web` | `monacula.web` | all, `ui`, `ui.web`; TypeScript in the page | being used by another package, or a member of the workspace |
| `bench`, `bench/times`, `tools/random` | `monacula.bench`, `.bench.times`, `.random` | all, `ui`; only `bench` has own C code | being used by another package, or a member of the workspace |

## Main types

| Type | Is |
|---|---|
| `text.Text` | The bytes it was opened with, plus typed bytes, plus a tree of pieces. Places are byte offsets |
| `text.Change` | What an edit did: bytes and lines, before and after. `code` needs nothing else |
| `text.tree.Tree` | Tree with three sums, changed in place. Also holds the token pages of `code` |
| `colors.Engine` | Lexer memory for one line at a time |
| `colors.States`, `StateId` | The lexer states of one text, each stored once. Equal ids mean equal states |
| `colors.Token` | 4 bytes: kind and length |
| `code.Code` | A `Text` and its colors, its blocks and pairs of brackets |
| `colors.Theme` | An ink for each kind and a color for each part of a view |
| `diff.Block` | Old lines that became new lines. A list of them is a whole diff |
| `diff.Diff` | The rows of a diff view, kept right under edits and streams |
| `diff.Reader`, `File` | A patch as it arrives, and what it says about one file |
| `diff_view.Sheet` | One changed file: its rows, and both texts as `Code` |
| `diff_view.Review` | Many sheets in one scroll view, with the place of the reader. The app owns it |
| `find.Find` | A search in one text: its hits, kept right under edits. The app owns it |
| `editor.Editor` | The steps of undo and what the user has switched on. The app owns it, one for each pane |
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
- In the lexers written by hand each turn of the main loop is a round. It takes a token or leaves a bracket, a tag or a mode behind. The scans inside it only move forward in the line. Looks ahead for type arguments stop after 256 bytes. In CSS, SCSS and Less the look ahead for the end of a statement takes one more round for each byte: it can reach the end of the line. Natural CSS, 1 MB in one line, takes 1.1% of the limit.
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

A program with only the highlighter, stripped. Cold build from an empty cache, AMD EPYC 9645 (shared), 3 runs taking turns, 6 for "core only", median. Other work on the machine doubled some of the build times, not the CPU times:

| App | Program | Build | CPU time of the build |
|---|---:|---:|---:|
| No highlighter | 133,880 B | 0.65 s | 0.9 s |
| All languages in one package, as before | 1,760,976 B | 15.8 s | 32.6 s |
| Core only | 959,016 B | 9.5 s | 17.2 s |
| Core and add-on | 1,911,016 B | 16.9 s | 33.9 s |

Generated lines: 33,387 in the core, 58,778 in the add-on. The lexers written by hand are in these numbers: before Python, shell and CSS the core-only app had 827,696 B.

## Lexers written by hand

JSON (with JSONC), JSON5, JSON lines, TypeScript, JavaScript, TSX, JSX, Python, shell, CSS, SCSS and Less. `Hand.of` picks them; all other languages use the translated ones.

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
                    └───> css.blood      with css_scan: is this a selector or a property?
```

- They give the same tokens as the translated ones on every text tested. No difference to Pierre is known, so there is no list of exceptions.
- **What differs** (the gain of each part was not measured alone): 16-byte scans for names, blanks, strings and comments; one hash for all words; tokens go straight to `out`, with no record list between; a state has 16 bytes and its open brackets, 60 or more inside a template, markup or a list of parameters. The translated ones have 312 bytes or more; they are saved without their zeros (`image.blood`).
- **State.** One image a line, as before. It starts with a number that no translated image can start with, and a translated image holds the number of its language. So an image of another lexer gives a fresh state, never a trap. Equal states stay equal: the new ones are never finer than the old ones, so an edit lexes no line more than before.
- **HTML and CSS in a template** (`` html`...` ``, `` css`...` ``, Angular `template:`): the translated lexers run over that part of the same line. Such a part cannot pause.
- **Scripts, styles and fences** are guests: `guest.blood`. A `<script>` or `<style>` in HTML, Vue or Svelte, and a fence in Markdown or MDX, is a text of its own for Pierre too: its state starts clean and is dropped at the end. So from the line after the opening one a lexer by hand takes the whole lines. The state of the host waits in the image beside that of the guest.
- **Not guests,** so lexed as before: a body that starts in the line of its tag, a fence behind `>`, and scripts in other hosts (TSRX, Astro and others).
- **A guest can make the states of a host finer** in rare cases: 98 states in 1,130,411 random lines. An edit there may lex a few lines more. The colors are the same. `check twin` allows 1 in 2,000.
- **Markdown and HTML themselves are translated.** In our chat text about half of the time goes to the lexers of its fences.
- `Engine.new().translated()` uses the translated lexer everywhere. `check twin` runs both over random mixes of real code and tokens: equal tokens, each line alone from its state, paused, and states not finer.

One pass over all lines with states, AMD EPYC 9645 (shared), both builds taking turns, 7 rounds of 80 passes. Microseconds:

| File | Fastest, before → after | Median, before → after |
|---|---:|---:|
| TypeScript, 529 KB | 4,808 → 2,370 | 6,485 → 2,940 |
| TypeScript, 31 KB | 331 → 142 | 532 → 209 |
| JavaScript, 328 KB | 3,621 → 1,746 | 4,690 → 2,141 |
| TSX, 674 KB | 8,816 → 4,111 | 11,382 → 5,208 |
| The same as JSX | 9,872 → 4,982 | 12,750 → 6,319 |
| Minified JavaScript, 45 KB (marked 18.0.11) | 495 → 321 | 734 → 489 |
| Minified JavaScript, 122 KB (highlight.js 11.9.0) | 1,414 → 833 | 1,839 → 1,124 |
| JSONC, 299 KB | 1,976 → 639 | 2,370 → 736 |
| The same as JSON5 | 2,045 → 609 | 2,612 → 810 |
| JSON, 34 KB | 242 → 79 | 303 → 141 |
| JSON in one line, 160 KB (mime-db 1.54.0) | 301 → 170 | 417 → 232 |
| HTML, 485 KB, not changed | 2,537 → 2,432 | 3,068 → 2,788 |

The same on a MacBook Air M4, AC power, Low Power Mode off, 7 rounds, median of the medians:

| File | Before → after | Times faster |
|---|---:|---:|
| TypeScript, 529 KB | 3,071 → 1,468 | 2.1 |
| TypeScript, 31 KB | 214 → 92 | 2.3 |
| JavaScript, 328 KB | 2,310 → 1,144 | 2.0 |
| TSX, 674 KB | 5,220 → 2,531 | 2.1 |
| Minified JavaScript, 45 KB | 358 → 231 | 1.5 |
| Minified JavaScript, 122 KB | 899 → 527 | 1.7 |
| JSONC, 299 KB | 1,308 → 389 | 3.4 |
| JSON, 34 KB | 164 → 54 | 3.0 |
| JSON in one line, 160 KB | 240 → 110 | 2.2 |

Minified code and JSON in one line gain less: 1.5 to 1.8 times, against 2 to 3.4 times.

**Python, shell, CSS and guests.** One pass over all lines with states, 5 rounds, the build before and this one taking turns, MiB/s, median. The gain has two parts: the smaller images, which all translated lexers have too, and the lexers by hand.

| File | Before | Now | Times |
|---|---:|---:|---:|
| Python, standard library | 89 | 233 | 2.6 |
| Shell | 105 | 269 | 2.6 |
| CSS, large / small | 57 / 46 | 192 / 165 | 3.4 / 3.6 |
| Markdown: chat with fences | 61 | 128 | 2.1 |
| Markdown: a TypeScript fence | 46 | 99 | 2.1 |
| Markdown: Pierre's docs / a readme / Blood's docs | 234 / 141 / 195 | 458 / 231 / 286 | 2.0 / 1.7 / 1.5 |
| HTML, large / small | 161 / 142 | 294 / 228 | 1.8 / 1.6 |
| HTML around one TypeScript file / one CSS file | 42 / 49 | 107 / 129 | 2.6 / 2.6 |
| Rust, translated, 15 rounds | 83 | 109 | 1.3 |
| Blood, translated, 15 rounds | 94 | 118 | 1.3 |
| TypeScript, lexer not changed: 5, 15 and 15 rounds | | | 0.90, 0.97, 0.94 |

Two programs with the same lexers but other code around them differed by 10% in Rust: 1.3 and 1.5 times the speed before. So a difference of this size, as in TypeScript, can come from where the code lies in the program. Not proven.

Against the translated lexers with the same small images, the ones by hand are 1.6 to 1.8 times as fast in Python, 1.7 in shell, 1.7 to 1.8 in CSS.

Through `Code`, microseconds, median of each of 2 runs, `bench/times`, part `file`:

| File | 20-byte chunk to colors, before | Now | Key at a random place, before | Now |
|---|---:|---:|---:|---:|
| Markdown, 60 KB chat with fences | 1.78, 2.24 | 1.43, 1.32 | 2.99, 3.86 | 2.53, 2.61 |
| Python | 1.57, 1.55 | 0.95, 1.13 | 3.29, 3.21 | 2.35, 2.39 |
| Shell | 1.72, 1.63 | 1.11, 0.95 | 2.69, 2.77 | 2.03, 2.19 |

## Long lines

A line of 1 to 16 MB costs what is on screen, not its length. Three things do this. Each keeps marks along the line, and an edit repairs only the marks near it.

| Marks | Where | What they save |
|---|---|---|
| Ruler: the width of each part of about 4 KB | `view/ruler.blood`, in the pane | Counting columns from the start of the line for each caret, click, scroll and frame |
| Rests: the lexer state each 8 KB | `code/long.blood`, `colors/rest.blood` | Lexing the whole line again after a key |
| Token marks: each 1,024 tokens | `code/moved.blood`, in the page | Walking all tokens to find those on screen |

**Rulers.** A tab makes the width of all text after it depend on its place. So a part holds two numbers: the columns before its first tab, and those after it. Parts end only between two characters as the reader sees them. Lines from 16 KB on get a ruler when they first come on screen: that costs one walk over the line. The pane must hear of each change (`Pane.moved`); if it missed one, it measures again. After many changes at once (`Code.edit_all`) it hears of each, and measures the line once, at the last one.

**Rests.** Only the lexers written by hand can rest: JSON, JSONC, JSON5, JSON lines, TypeScript, JavaScript, TSX, JSX, Python. Shell, CSS, SCSS and Less cannot: they look back over more than a name, or ahead to the end of a statement. Why it is safe for the others:

1. All they know between two tokens is in the rest: the saved state, one token read ahead, and the pen.
2. *Ahead.* An open search runs over blanks, letters, digits and `_ $ . : -` only. Any other byte stops it. Looks for type arguments end after 256 bytes. So a lexer that stopped at byte `p` has seen nothing behind the first stopping byte after `p + 256`, plus 16. A change behind that leaves the rest at `p` right.
3. *Back.* The same holds for searches to the left: none goes past the nearest stopping byte before the first byte not lexed yet. So a window that starts there is as good as the whole line.
4. After a change the lexer goes on from the last right rest. At an old rest behind the change it compares: with an equal state, and a stopping byte since the change, all that follows is as before. It stops, and the old tokens stay.

Tests break each of the rules 2 to 4 on purpose: then `code/rest_tests.blood` fails. A new lexer by hand must keep them, or `Engine.line_start` must refuse it.

**What still costs the length of the line:**

- **All other languages,** and scripts, styles and fences inside another. The translated lexers read as far as they like, so there is no safe place to go on. An edit lexes the line again, in slices. The old tokens, moved by the edit, stay on screen meanwhile. The same is true for a line with an `html` or `css` template with holes.
- The first look at a line: one walk for the ruler.
- Many flags or accents in a row with no plain letter between them: the caret walks to the nearest letter.
- Enter in the middle: the two halves get new pages.
- **Many changes in one line at once,** such as typing with many carets: one walk for the ruler. 200 places in a line of 1 MB, Linux: 0.3 ms plain, 0.6 ms with accents, 6.5 ms of joined emoji.
- **One very long token,** such as data in a string. A lexer rests only between tokens and does not cut one, so a key inside lexes all of it in one step. A string of 15 MB, Linux, median of 9: 3.2 ms in JSON, 5.1 ms in TypeScript. A string of 1 MB: 0.1 to 0.3 ms.

Other rules:

- Colors up to 16 MB in one line. Above that the line is plain. `run` pauses between two tokens, so one slice stays small.
- A line over 4 KB is worked on alone. Its tokens move from step to step and into the page. Nothing copies them.
- A script in the line of its tag, and a fence of a translated language, cannot pause. One 1 MB script line took 5 to 9 ms: up to one lost frame.
- `fortran-fixed-form` gives other colors when paused at each token. It runs a line in one go. The colors builder tests all languages for this.
- A character of more than 128 bytes, a letter under a heap of accents, is cut there.
- **Some lexers look ahead to the end of the line from many places,** so their time grows with the square of the length. Known: SCSS and Sass after an open `#{`, Less with many `;` in parentheses, Stylus after `{`, Hack with many `${`, and HTML, Vue, Svelte and others with many open `<?php`. Only unnatural texts do this. Rule 10 stops them, and the line is plain: 160 KB of `_\#{|` in SCSS took 4.4 s and now takes 8 ms. `check slope` looks for more: in 96,500 random parts none is left, 39 were given up, the slowest 128 KB take 19 ms. It also puts 1 MB of letters behind the part: the slowest takes 56 ms. Timings on a busy machine give false alarms: run it alone.

One line of TypeScript, caret at its end, microseconds, median, before and after rulers and rests. Linux after: before the last changes to the states; two runs since then gave numbers of the same size. Mac after: MacBook Air M4, the version with folds and wrap, 3 runs. `bench/times`, part `lines`. "Accents": one letter in five has one.

| Line | Key Left, Linux | Mac | Click, Linux | Mac | Letter to colors, Linux | Mac | Frame, Linux | Mac |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 MB, plain | 35.4 → 2.69 | 31.4 → 1.08 | 34.9 → 2.34 | 31.5 → 1.2 | 5,948 → 10.6 | 3,868 → 5.04 | 407 → 18.3 | 274 → 5.79 |
| 1 MB, tabs | 3,390 → 4.23 | 2,044 → 2.25 | 3,306 → 4.14 | 2,039 → 2.45 | 7,164 → 7.54 | 4,067 → 5.12 | 13,892 → 20.7 | 8,353 → 8.04 |
| 1 MB, accents | 5,766 → 2.86 | 3,149 → 3.29 | 5,867 → 2.6 | 3,146 → 3.45 | 6,325 → 6.77 | 4,251 → 5.12 | 23,083 → 15.3 | 12,736 → 10.3 |
| 1 MB, Chinese | 7,231 → 3 | 4,410 → 3.54 | 7,105 → 2.97 | 4,409 → 3.87 | 3,479 → 30.1 | 2,551 → 22.2 | 29,294 → 17.3 | 17,662 → 11.2 |
| 1 MB, joined emoji | 5,451 → 23.3 | 3,200 → 12.4 | 5,346 → 23 | 3,191 → 12.7 | 7,103 → 6.95 | 4,364 → 5.04 | 23,647 → 99 | 12,857 → 28.8 |
| 16 MB, plain | 1,296 → 7.26 | 496 → 1.08 | 1,414 → 9.97 | 495 → 1.12 | 111,202 → 127 | 61,658 → 51.9 | 10,244 → 67.9 | 4,335 → 6.75 |
| 16 MB, tabs | 67,619 → 26.1 | 32,832 → 2.25 | 68,230 → 25.2 | 32,730 → 2.33 | 102,406 → 106 | 62,223 → 52 | 267,965 → 135 | 133,498 → 8.29 |
| 16 MB, accents | 99,035 → 7.82 | 50,454 → 3.45 | 100,952 → 7 | 50,445 → 3.66 | 106,558 → 98 | 63,762 → 51 | 390,114 → 50.5 | 204,386 → 11.1 |
| 16 MB, Chinese | 134,323 → 10.8 | 71,057 → 4.75 | 143,191 → 7.57 | 70,909 → 5.04 | 63,286 → 60.1 | 37,672 → 29.9 | 534,746 → 45.9 | 284,138 → 14.1 |
| 16 MB, joined emoji | 93,611 → 41 | 51,333 → 12.3 | 93,483 → 27.2 | 50,937 → 12.5 | 112,745 → 86.8 | 66,570 → 51.8 | 393,940 → 147 | 207,696 → 29.6 |

The first look at a line, one walk for the ruler, ms on Linux and Mac: 1 MB plain 0.176 and 0.112, 16 MB plain 3.41 and 1.61, 16 MB of joined emoji 80.9 and 49.1.

## Memory

Bytes that the packages count, with colors, before and after this work:

| What | Before | Now |
|---|---:|---:|
| 200 chat blocks of 2 KB, in all | 2,937,168 | 1,372,032 |
| One block of 2 KB: text, then colors | 4,736 + 9,928 | 2,096 + 4,768 |
| Colors a line, 10,826 lines | 45.1 | 42.3 |
| Colors a line, 108,251 lines | 39.2 | 39.2 |
| Colors a line, 1,000,001 lines | 39.3 | 39.7 |

- A tree of one item has no nodes. A short text is one item in both trees, and a node takes 528 bytes.
- `States` holds images of up to 64 bytes as they are, for speed. Longer ones are packed: the bits of the bytes that are not zero, then these bytes.
- Typed bytes take room as they come, not 4 KB at once.
- In a large file nearly all of it is tokens: 4 bytes each, about 8 a line. The text itself comes on top, once.
- One engine takes 137 KB. All blocks share it.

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
| A file where each line opens a bracket | A text that needs over 64 MB of states gets no colors: it is plain. See below |
| A window or look with sizes that are zero, below it, huge or no number | The nearest size that can be drawn |
| A pane that missed a change, or has a change of another text | Selection and scroll place are cut to the text |

**When the states do not fit.** The colors are right or there are none, never wrong ones.

1. The store reaches 64 MB: `Code` stops and drops the states that no line uses.
2. Over 48 MB are still in use: the text starts over, without the states of what stood there before.
3. The same again: the text is lexed as plain text, and all its states are dropped.
4. An eighth of the text is taken out: it is tried in colors again.

So size and order of the steps do not change the colors. Only between 48 and 64 MB can they decide whether a text is plain. A TypeScript state has at most about 1.2 KB in deep brackets, so this takes some 50,000 lines that stay over 1,000 brackets deep. Dropping states at that size may take longer than a frame: not measured.

What is left:

- **Out of memory** ends the app: Blood gives no way to catch it. A text needs its own size, colors about as much again, a 16 MB line 150 MB of engine memory while it is lexed.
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
line ──> cuts: where its rows start ──> how many rows ──┐
folds: lines that are hidden ───────────────────────────┴──> tree of runs: lines, rows ──> row of a line, line of a row
```

`Look.wrap` cuts lines at the width of the view. Without wrap and folds there is no tree: each line is one row.

- **Where a row ends** (`cuts.blood`): after a blank or before a Chinese or Japanese letter, else beside a sign, else anywhere between two characters. Rows after the first stand two cells right of the indent of their line, at most at half the width. One cell on the right stays free: for a blank, the second half of a wide letter, or the caret.
- **A line of 16 KB or more** is cut at fixed columns, not at words. Then its ruler gives any row of it at once, and a key moves no list of rows.
- **The tree** has one item for each run of lines with equal numbers of rows. So the n-th row and the row of a line take log time, also with a million lines.
- **Another width** makes all lines a guess of one row. The lines on screen and a screen above and below are measured in the same event. `Pane.work` counts the rest in steps. Only the scroll thumb moves meanwhile.
- **What stays:** the byte that starts the row at the top edge. Going to another width and back gives the same place, as long as nothing scrolls in between.
- **While a window changes its size** the demo leaves the rest for later: each size makes all rows new again. Three panes with 108,251 lines each, M4: 18 ms on the main thread for a frame before, 5 now, and 5 without wrap.
- The caret has one place at a border of two rows: the start of the lower one. In a long line a tab can be wider than a row: Up goes past the rows that have no character. A click behind the end of a row takes the last place before it, a drag the end.

A million lines, 48.9 MB, one pane, `times view`, us, median / slowest 1%. M4: as above, middle one of three runs. EPYC 9645: shared, one run:

| What | M4, no wrap | M4, wrap | EPYC, no wrap | EPYC, wrap |
|---|---:|---:|---:|---:|
| Scroll by 3 rows | 0.7 / 0.9 | 1.1 / 1.7 | 0.8 / 2.3 | 1.4 / 4 |
| A key, text and pane | 2.9 / 4.7 | 7.1 / 12 | 5.2 / 17 | 13 / 34 |
| Describe a frame | 50 / 64 | 59 / 82 | 89 / 200 | 114 / 213 |
| Another width: the event | - | 30 / 46 | - | 63 / 100 |
| Until all rows are counted | - | 67,000 / 155,000 | - | 106,000 |
| One line of 16 MB: a key | - | 47 / 54 | - | 76 |
| One line of 16 MB: describe a frame | - | 410 / 471 | - | 548 |

Marks cost what is seen of them. A hundred lines of 14,000 bytes with a mark on each 11th, no wrap: a frame takes 145 us without marks and 219 with them on the M4, 289 and 402 on the EPYC; to collect the marks 27 and 43 us.

In a window, M4, 60 Hz, three panes with 108,251 lines each, two runs with and two without wrap, taking turns:

| What | No wrap | Wrap |
|---|---:|---:|
| Single keys, event to screen, p50 | 33.6, 34.2 ms | 33.2, 33.8 ms |
| Fast typing, p50 / p99 | 34.8, 35.1 / 43.5, 43.2 ms | 35.5, 35.5 / 43.5, 43.5 ms |
| Steady scroll: refreshes missed | 1 and 0 of 234 | 0 and 1 of 234 |
| Fling: refreshes missed | 0 and 0 of 234 | 0 and 0 of 234 |
| Steady scroll: main thread for a frame, p50 / p99 | 1.5 / 2.2 ms | 1.7 / 2.6 ms |

### Mouse

`view.Drag` holds what a click selected and where the mouse is. `Pane` and `diff_view.Review` both use it, so a drag feels the same in both: by letters, after a double click by words, after three clicks by lines, and what the click selected always stays.

Held outside of the text the mouse pulls at it: 60 points a second at the edge, 12 more for each point further out, 6,000 at most. The view has no clock. While `pulls` is true the app calls `pull` about 60 times a second, with the seconds since the last call.

### Blocks in a scroll view

A chat has hundreds of texts in one scroll view. `block` draws one of them in a box of its full height, but only the part on screen is described. The app asks for the heights (`height_for`), places the blocks, and tells each pane its part (`show_part`). The pane never scrolls by itself: `wants` says how far a key or a drag went past the edge.

500 blocks of 60 lines, 700 points wide, wrapped, Linux, AMD EPYC 9645, shared, `times blocks`, us, two runs (the machine was busier in the second); M4 as below, three runs:

| What | Median | Slowest 1% | M4, median | Slowest 1% |
|---|---:|---:|---:|---:|
| A chunk in the last block, its colors, heights and places of all | 146, 265 | 241, 379 | 89 | 99 |
| Scroll: heights and places of all | 109, 195 | 170, 248 | 65 | 74 |
| Another width: all rows counted anew | 1,255, 2,141 | 1,462, 2,231 | 841 | 860 |
| Describe a frame of one block | 96 | 179 | 29 | 44 |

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

1M lines, 48.7 MB, Linux, AMD EPYC 9645, shared, `times folds`, us; M4: MacBook Air on AC power, Low Power Mode off, middle one of three runs:

| What | Median | Slowest 1% | M4, median | Slowest 1% |
|---|---:|---:|---:|---:|
| Describe a frame of one pane, 480 x 900 | 99 | 231 | 56 | 64 |
| The same with signs and guide lines | 135 | 237 | 82 | 92 |
| Fold or open a block | 23 | 120 | 16 | 58 |
| A block that holds all lines: one step | 741 | 1,605 | 353 | 606 |
| The same, until it is folded | 149,000 | 237,000 | 67,000 | 110,000 |
| All blocks: one step, the last one | 755, 1,915 | 1,131, 2,584 | 362, 1,313 | 444, 1,445 |
| All blocks, until they are folded | 150,000 | 159,000 | 70,000 | 72,000 |
| One letter over all of the text, 209,701 folds closed: the pane | 454 | 520 | 218 | 226 |
| The other bracket, a million lines away: one step | 495 | 816 | 205 | 226 |

Bold, italic and both are fonts of their own: `ui` 0.0.28 slants or thickens nothing itself. The app registers the four fonts and names them in `Look`. If it names one, all text looks the same. `ui` draws no lines under text, so the view draws them as rectangles.

## Systems

`text`, `colors`, `languages`, `code`, `diff`, `find`, `themes` and `zed-theme` hold no system code. `tools/layers.sh` runs them here and as WebAssembly without a single import, over whole, edited, undone and streamed text in all languages, a search, diffs and patches: both must give the same number. For Windows x86-64, Linux arm64 and macOS arm64 it stops at machine code: the linker needs files of those systems.

- **Keys.** `ui` gives Ctrl as `cmd` on Linux and Windows, `view/acts.blood` has a table for them. The page takes that table too, `keys.ts` turns the keys of a Mac into it.
- **Double click.** Windows tells of a mouse move after each press, so a word just selected must stay when the mouse has not moved: `view.Drag` does that.
- **Fonts.** `ui` on Linux knows one font for letters that the first one lacks, without Chinese. `Look.wide_face` names a font for wide letters; the demo sets it on Linux only.
- **Web.** `web.blood` runs the demo as it is and gives the page what `ui` would draw: boxes, texts, clips. `paint.ts` draws them on a 2D canvas, `keys.ts` turns keys of the browser into those of `ui`. WebAssembly has no clock, so `State.color` also stops after 12 steps. `ui` draws again only after an event that reaches the demo; text, size and letters come from the page past `ui`, so each ends with a message. Moves and wheel wait for the next picture, and any other event first sends what waits.

- **Windows.** Blood links with VCRUNTIME140.dll, which not every Windows has. The job puts static libraries under the names the linker looks for, so the demo needs only what Windows brings, and stops if that DLL is back.

What `ui` 0.0.28 does not have on Linux: emoji (most show as empty boxes, a few simple ones without color), scrolling sideways, screen readers, input methods under Wayland. In the page there are no elements for screen readers or for the search of the browser.

The page in Chrome without a window and without a graphics card, AMD EPYC 9645, shared, 1440 x 900, 200 frames, one run, not under the rules of the other times:

| What | Program | Drawing | Together | 99% |
|---|---:|---:|---:|---:|
| A typed letter | 1.0 ms | 1.4 ms | 2.4 ms | 3.4 ms |
| Wheel, 3 lines | 0.8 ms | 1.7 ms | 2.5 ms | 3.6 ms |

"Drawing" is the time of the calls to the canvas. What Chrome does after them, until the picture is on screen, is not measured.

From the first byte of the page: program loaded after 40 ms, first picture after 108 ms, with the server on the same machine (30 to 60 and 77 to 148 ms over all runs). `demo.wasm` is 3.6 MB, 1.36 MB with gzip, with all 192 languages and 71 themes; `page.js` 12 KB.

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

48.9 MB, a million lines of TypeScript, steps as in the demo (1 MB of words, 128 KB for a pattern), Linux, AMD EPYC 9645, shared, `times find`:

| Search | Hits | A new search | One step, median | Slowest 1% | All of it | After one edit |
|---|---:|---:|---:|---:|---:|---:|
| A word that is not there | 0 | 14 us | 136 us | 222 us | 6.4 ms | 6 us |
| `return` | 116,161 | 178 us | 303 us | 447 us | 15 ms | 11 us |
| `e` | 4,146,399 | 566 us | 971 us | 1.4 ms | 47 ms | 32 us |
| Pattern `return` | 116,161 | 273 us | 104 us | 159 us | 53 ms | 45 us |
| Pattern `\w+\(` | 415,548 | 450 us | 324 us | 436 us | 156 ms | 109 us |
| Pattern `".*?"`, on the slow way of `regex` | 22,701 | 197 us | 26 us | 52 us | 53 ms | 19 us |
| Pattern `a\|a.*\x01`, made to be slow | 2,164,284 | 609 us | 594 us | 847 us | 323 ms | 222 us |
| `return` in one line of 16 MB | 45,660 | 35 us | 285 us | 361 us | 4.4 ms | 11 us |
| Pattern `\w+\(` in one line of 16 MB | 165,909 | 290 us | 26 us | 46 us | 30 ms | 18 ms, in steps |

On the M4 (AC power, Low Power Mode off, middle one of three runs) all of it takes: a word that is not there 3.3 ms, `return` 7.4, `e` 28, pattern `return` 25, `\w+\(` 93, `".*?"` 32, the slow one 170. One step: 0.02 to 0.6 ms, the slowest 1% under 0.7.

Patterns made to be slow, in 200 KB of `a` (one line, or lines of 4 KB) and in 180 KB of names, one step, the slowest 1%, `times find`:

| Pattern | EPYC, one run | M4, middle of three |
|---|---:|---:|
| `a\|a.*z`, `a(.*z)?`, `(a*)*b\|a`, `\w(\w*\()?` | up to 1.3 ms | up to 0.4 ms |
| `\w(.{0,900}Z)?` | up to 1.1 ms | up to 0.7 ms |
| `a.*?z\|a`, `(?m)a$\|a.*z\|a` | up to 1.7 ms | up to 0.7 ms |

Single steps took up to 8 ms on the EPYC, which is shared, and up to 4 ms on the M4.

"A new search" is `Find.set`: it reads the pattern and frees the old hits. Four million hits take 33 MB, `return` 1.3 MB.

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
- **Columns:** a drag stands for one selection in each row. Rows that end before the columns are left out, unless all do.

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

### Measured without a window

100,000 lines of TypeScript, 10,000 carets, ms, median of 11, Linux, AMD EPYC 9645, shared, `times editor`:

| What | ms |
|---|---:|
| A letter, and the next | 1.7, 2.1 |
| A step of colors, a frame | 0.9, 0.25 |
| Backspace, Left | 4.3, 5.0 |
| Undo, Redo | 8.8, 8.7 |
| Paste, a line for each | 5.4 |
| A bracket with the one that closes it | 6.8 |
| Tab | 12 |
| Down, Shift and a word | 17, 17 |
| Comments | 22 |
| Enter | 25 |
| A drag over columns of 10,000 rows | 7.9 |
| All same words | 3.7 |
| Undo past 9,000 changes of others (10 runs) | 2.2 |
| These changes, told at once with `heard_all` (5 runs) | 0.18 |
| The same, told one by one, for all of them (5 runs) | 971 |

Undo of five letters at 10,000 carets, each a step of its own, holds 4.4 MB. Enter, comments and moves by rows or words miss a frame of 16 ms at 10,000 carets.

100,000 hits in 100,000 lines, ms, median of 9, steps of `1_048_576`:

| Replace all | All steps before | Slowest step | The change | Undo |
|---|---:|---:|---:|---:|
| Words | 1.5 | 0.9 | 10.0 | 13.0 |
| Words, upper and lower case kept | 11 | 2.1 | 10.0 | 15.2 |
| A pattern with a group | 73 | 1.6 | 10.5 | 14.4 |

Patterns made to be slow, such as `(a)(.*?x)?` on lines of 3,900 letters, one run each: a step took 0.5 to 2.3 ms in the middle, the slowest 7.8.

One caret, 10,000 lines, us, this version and the one before taking turns, median of 40 runs:

| What | Before | Now |
|---|---:|---:|
| A key, text and pane without colors | 4.60 | 4.62 |
| The same through `Editor`, with undo | none | 4.96 |
| One scroll event | 1.19 | 1.22 |
| Describe a frame of one pane | 78.8 | 78.0 |

So the pane is as fast as before. Undo, indent and brackets add about 0.3 us to a key.

`Pane.wish` in `view` stays for a small field without this package. It is simpler: one caret, no undo, and Tab puts in a fixed number of blanks.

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

### Measured

AMD EPYC 9645 (shared), Linux, Blood 0.0.28, 31 Dec 2026. Texts are Blood source files put together. Ours: texts in memory, three runs of 7 rounds (six for the first row), lowest and highest median. Git 2.47.3: `git diff --no-index --numstat`, median of 5, less 2.7 ms for two empty files. Git's time holds reading the files too. imara-diff 0.2.0 (Rust, Apache-2.0): in memory, histogram and its clean-up, median of 7. Milliseconds:

| Text | `compare` | git | imara-diff | Blood's `diff` |
|---|---:|---:|---:|---:|
| 100,000 lines, 3 changed | 0.17 to 0.26 | 67 | 22 | 0.13 to 0.19 |
| 100,000 lines, 10,000 of them other code | 4.1 to 5.1 | 70 | 19 | 2.7 to 3.3 |
| 1,000,000 lines (50 MB), 1,000 changes | 16 to 17 | 907 | 428 | 129 to 143 |
| 1,000,000 lines, a blank added to 30% | 398 to 454 | 1,097 | 587 | 188 to 208 |
| 500,000 lines, each one changed | 75 to 85 | 437 | 119 | 36 to 42 |
| Noise: 300,000 lines of 31 kinds | 178 to 192 | 1,714 | not run | 14 to 16 |
| Noise: 1,000,000 lines of 2 kinds | 541 to 580 | not run | not run | 46 to 49 |

On noise Blood's `diff` gives up and replaces nearly all. On 200,000 lines of 2 kinds imara-diff's histogram took 16 s, so we stopped it there.

After opening, microseconds, median and slowest 1% (3,000 edits, highest of three runs):

| What | 100,000 lines, one change | 10,000 lines rewritten | 1,000,000 lines, 1,000 changes |
|---|---:|---:|---:|
| Key at a random line | 14 / 29 | 15 / 429 | 15 / 30 |
| Key at a random change | 6 / 16 | 222 / 457 | 16 / 32 |
| 60 rows from anywhere | 0.1 / 0.2 | 0.6 / 2.7 | 0.6 / 1.1 |
| The row of a line | 0.02 / 0.03 | 0.05 / 0.2 | 0.1 / 0.1 |
| `marks` of one pair | - | 3 / 14 | 0.2 / 0.6 |

- The 100,000 lines as a stream in pieces of 20 bytes: 0.8 us a piece, slowest 1% 23 us, `finish` 0.7 ms (one run).
- Worst cases we made, one run: `marks` of two lines of 4,000 random bytes 1.3 to 1.7 ms, slowest 2.1 ms (a screen of 60 such pairs: about 0.1 s); of 200 random letters 0.3 ms. A key in one of 40 lines of 150 KB: slowest 0.9 ms, and only counted once the changed lines pass 1 MB. A key in a line of 20 MB: only counted, slowest 11 us; in a short line beside it 4 us, slowest 20 us.
- Hostile patches, one run: 200,000 header lines without a hunk (3.6 MB) 85 ms and 177 MB; 200,000 files with one changed line each 0.7 s and 758 MB.
- The largest real patch we made, Blood 0.0.20 to 0.0.28: 149 MB, 6,556 files, 2.9 million lines. Read whole or in pieces of 64 KB in 0.27 to 0.40 s, in pieces of 100 bytes in 0.62 to 0.79 s. Peak memory 373 MB whole, with the patch itself in it, and 403 MB in pieces. Added and removed lines equal git's own count.

MacBook Air M4, AC power, Low Power Mode off, three runs, the middle one. `compare`, milliseconds:

| Text | `compare` | Blood's `diff` |
|---|---:|---:|
| 100,000 lines, 3 changed | 0.12 | 0.1 |
| 100,000 lines, 10,000 of them other code | 1.9 | 1.2 |
| 1,000,000 lines (50 MB), 1,000 changes | 9 | 48 |
| 1,000,000 lines, a blank added to 30% | 130 | 61 |
| 500,000 lines, each one changed | 27 | 17 |
| Noise: 300,000 lines of 31 kinds | 82 | 8.6 |

One run there: a key at a random line of the million 8 us, slowest 1% 12; 60 rows from anywhere 0.3; `marks` of two lines of 4,000 random bytes 0.5 to 0.6 ms; 200,000 header lines without a hunk 72 ms, 200,000 files with one changed line 96 ms.

Memory of the rows: see "Diff view".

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
- **Selection** belongs to one side of one file. Copied text comes from that text, so it has no signs, numbers or lines of the other side. A click on a number gives `Wish.Line`, with Shift as the end of a range: for comments later.

Taken from others, as ideas: fold bars that open from both ends and heads that stay on top (GitHub), one scroll view over all files with real editor lines (Zed), marks that join words and stay away from lines that are not alike (Pierre).

| Not there | Now |
|---|---|
| Editing in the new side | Later. `Diff.edited` and `Code.edit` are ready; remembered marks of the file must go with an edit |
| Lines hidden between two parts of a patch | Cannot be opened: the patch does not have them |
| Soft wrap | Not built. `Cuts` already cuts a line at any width, but a file here is a list of rows of one height: each sheet needs a second tree, screen rows for each row of the diff (side by side the higher of the two halves), kept right under `expand`, edits and streams, and `Review` needs heights and places from it |
| Moved blocks, the layout chosen by the width | Not built |
| Another layout | All files at once: 2 ms for 1,000 files on the M4, 6 ms on the EPYC |

### Measured without a window

Work, description and layout of a frame of 1440 x 900 points, no graphics. `bench/times changes`, three runs, the median of their medians and of their slowest, milliseconds. M4: MacBook on power, Low Power Mode off. EPYC 9645: shared, with other work on it. 31 Dec 2026:

| What | M4 | EPYC 9645 |
|---|---:|---:|
| 10,000 lines, a word more in each: two texts to the first picture | 1.1 / 1.1 | 2.1 / 3.1 |
| 10,000 lines in turned order: the same | 2.0 / 2.2 | 4.2 / 5.1 |
| The 30 frames after that, 30 lines further each time | 0.2 / 0.3 | 0.4 / 0.9 |
| 1,000,000 lines, one of 20 changed, nothing folded: compare | 105 / 108 | 223 / 289 |
| In it: a frame at a far place | 0.11 / 0.14 | 0.21 / 0.34 |
| Patch of 1,000 files, 15 MB: first picture | 0.5 / 0.5 | 0.9 / 0.9 |
| A frame that also reads 128 KB of it | 0.3 / 0.5 | 0.6 / 1.2 |
| A frame at a far place in it | 0.2 / 0.3 | 0.5 / 0.7 |
| Close or open one file | 0.08 / 0.09 | 0.1 / 0.2 |
| The other layout for all of them | 2.0 / 2.1 | 5.8 / 6.2 |
| A piece of 20 bytes, colors and frame, reader in the middle | 0.07 / 0.08 | 0.1 / 0.6 |

The first two rows are side by side; "slowest" is of 15 openings. In 3,000 pieces of 20 bytes no line on screen moved.

| Memory, as the packages count it | Bytes |
|---|---:|
| 1,000,000 lines, both texts 98.0 MB: all | 182.6 MB |
| Of it the rows | 4.6 MB |
| Patch of 1,000 files, 15.0 MB, read to its end with the reader at the top | 36.1 MB |

### Measured with graphics

MacBook with M4, on power, Low Power Mode off, 60 Hz. Before the last changes of the diff view (line breaks, room for numbers, places between files); not measured again with these texts.

`demo --diff-time`, no window, each frame waits for the graphics system. Median / slowest 1% of 250 frames, milliseconds, middle one of three runs for the first column, one run for the second:

| Frame | 10,825 lines, each changed | Patch of 1,974 files, 8.5 MB |
|---|---:|---:|
| Nothing changed | 2.5 / 3.1 | 2.2 / 2.8 |
| 3 lines further | 2.7 / 3.3 | 2.2 / 3.0 |
| A page further | 2.8 / 3.5 | 2.3 / 3.1 |
| The other layout | 2.5 / 3.1 | 2.8 / 4.8 |

Of these, 2.1 to 2.7 ms are the graphics system. The first frame of a new window took 10 to 28 ms, nearly all of it there too.

In a window, `bench/run.sh` with `VIEW=changes`, 4 seconds each of steady, fling and page scrolling, twice, one run for each text:

| Text | Refreshes missed | Main thread for a frame, median / slowest 1% |
|---|---:|---:|
| 1,006,725 lines, one of 20 changed | 1 of 1,404 | 1.9 to 2.6 / 3.2 to 9.5 ms |
| Patch of 1,974 files | 1 of 1,404 | 1.6 to 2.1 / 2.1 to 3.8 ms |

This was before the window used the loop of the demo. With it, in a text of 100,000 lines with one in ten changed, 2 runs: steady scroll takes 49 ms (p50) from event to screen, 73 without it. 4 of 696 refreshes had no new frame, 0 without it. Flings: 34 and 36 ms, 3 and 0 of 864.

The 9.5 ms are in the first block of steady scrolling; its cause was not looked for. No refresh was missed there.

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
- **Limit:** the accents of a held key. macOS puts the accent in the place of the letter that is already there, but `ui` 0.0.28 drops the place ([#2937](https://github.com/anomalyco/blood/issues/2937)): the text would get "e" and "é". So the demo sets `ApplePressAndHoldEnabled` to off for itself, and a held key repeats. An app of your own has to do the same (`demo/native/user.m`).

### Screen readers

`ui` makes its tree from nodes, and painted text is none. So with `Pane.read_aloud` the view adds nodes that are not painted:

| View | A reader gets |
|---|---|
| Editor | A text field: language, lines, the text around the caret as its value, caret and selection. The value moves in steps of 50 lines and is 12 KB at most, so a file of any size costs the same |
| Text to read, block in a chat | Its language, one node for each line on screen: "12: let a", "3 lines folded" behind a closed fold, and the button "Copy code" |
| Diff | One node for each row on screen: "removed 4: ...", "changed 5: ..., now 5: ...", "8 unchanged lines", and the heads of the files |

`take_words` gives words for the last move: the letter, word or line, "selected", names of signs. Deleted letters are said once the text has lost them. The app says them with `ui.Window.a11y_announce`. That is needed because `ui` does not tell a reader that the caret of a field has moved. `ui` also cannot answer for a part of a field (letters, lines, frames of a range), so commands of a reader that ask for those get nothing.

`ui` does not say that a reader is on. The demo asks macOS (`demo/user.blood`). On Linux and Windows it does not ask yet, and `ui` has no reader support on Linux.

What a person has to listen to: [docs/voiceover-test.md](docs/voiceover-test.md). Not done yet.

### Keys

`view/acts.blood` has a table for macOS, with the Control keys of its text fields, and one for Linux and Windows. `Platform.here()` picks. `Pane.keys` goes before the table, so an app can change or free any key. `diff_view.Review.keys` is the same for diffs.

- Shift with a move selects. Option or AltGr with a letter is never a shortcut: it is how many keyboards type a sign.
- Tab goes to the next tab stop in an editor, or moves the selected lines; Shift and Tab moves lines back. Control, Shift and M (on Linux and Windows also Control and M; `ui` gives Control there as `cmd`) lets it go to the next field instead, and back. In all other views Tab always moves on.
- Not in the table of macOS: Control and O, Control and L.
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

`Theme.sharpen(least)` moves the text, all kinds, the caret and the line numbers away from the ground until they reach a contrast (WCAG). The demo uses 7 when the user asks macOS for more contrast. Of the 71 themes of the add-on 2 have text below 4.5 on the ground, 10 a caret below 3, and 4 text on the selection below 4.5. After `sharpen(7.0)` a test finds text and caret at 6.9 or more in all of them, text on the selection at 4.4 or more.

### Text from right to left

`view/turn.blood`. Lines go from left to right, as in code. A stretch of Hebrew or Arabic takes the columns it has, but mirrored. Numbers in it keep their order. Signs of code and quotes end a stretch, so two strings in a list stay in their order. Caret, click and selection use the same places as the drawing. A line without such letters pays one look at its bytes, 32 at a time.

- Arabic letters join, so a word is drawn as a whole. Inside of it the caret goes by even steps, not by the real letters: `ui` gives those places only with the window at hand.
- Left and Right go through the text, not over the screen: in a stretch they move the other way.
- Of a stretch that is wider than the pane all is read, as the letters on screen may be anywhere in it. A line that is not wrapped starts at its left, so a long paragraph shows its end first.
- Only the first 4 KB of a row are looked at. Behind them each word stands where it would in text from left to right.
- No full rules of Unicode (UAX #9): no marks for direction, no stretch in another stretch.

### Measured

One pane of 480 x 900 points, 100,000 lines, `bench/times people`, median of 400 in microseconds. EPYC 9645: one run, other work on the machine. M4: middle of three runs, on power.

| | EPYC | EPYC, wrap | M4 | M4, wrap |
|---|---:|---:|---:|---:|
| Describe a frame, no reader | 90 | 69 | 45 | 46 |
| The same, a reader is on | 96 | 89 | 63 | 64 |
| Describe a block, no reader | 77 | 68 | 45 | 45 |
| The same, a reader is on | 102 | 83 | 66 | 56 |
| A letter of an input method, pane only | 1.5 | 5.0 | 1.0 | 3.5 |
| Describe a frame with a draft | 82 | 72 | 48 | 46 |
| 50 rows of Hebrew, 481 bytes each, wider than the pane | 1208 | | 654 | |
| The same, 2,401 bytes each | 1614 | | 952 | |

Hebrew costs more because each letter is painted alone, in its cell.

Against the version before, `bench/times view`, taking turns, 3 rounds on the EPYC, other work on the machine, medians in microseconds:

| | Before | Now |
|---|---:|---:|
| A million lines: describe a frame | 84, 98, 82 | 82, 83, 85 |
| A million lines: key, text and pane | 4.4, 6.4, 4.3 | 5.4, 5.2, 5.9 |
| A million lines: one step of counting rows after a new width | 1016, 994, 946 | 876, 896, 858 |
| 1 MB line, wrap: key, text and pane | 28, 36, 25 | 34, 29, 28 |
| 1 MB line, wrap: Down | 41, 43, 40 | 46, 45, 45 |
| 16 MB line, wrap: key, text and pane | 63, 76, 70 | 99, 80, 76 |
| Lines of 14 KB, no wrap: describe a frame | 266, 255, 248 | 307, 270, 277 |

The last one is a look for letters from right to left in the first 4 KB of each such line.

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
- No view uses yet: errors and warnings. The theme has them, so themes need no second version later.
- **Contrast in the core themes,** checked by tests with the WCAG formula. All kinds, comments too: 4.5 or more on the ground, on the line of the caret and on added and removed lines. On a selection, a match or a bracket: 3 or more. Line numbers: 3.5 or more, which is lower on purpose. Themes of the add-on keep the colors of their authors, and some are lower: for these, `Theme.sharpen` (see "For everyone").
- **`themes/data.blood` is made by a program** that reads the files with `zed-theme`, so there is one way to turn a Zed theme into ours. A theme is 91 numbers. A program holds only those it names.
- **`zed-theme`** allows comments and trailing commas, as Zed does. Only text that is no JSON at all gives an error. A part that is missing, of the wrong type or cannot be seen on the ground is mixed instead. The same holds for a kind in the color of the ground. A file gives 256 themes at most. Kinds without a color take the one of a parent, then of a related kind (`namespace` from `type`), then of the text.

Zed's own fields that we have no place for are left out: more players, the look of the window, terminal colors.

| Program with one code view, Linux, when themes came | Bytes |
|---|---:|
| Before themes | 2,590,352 |
| Now, no add-on | 2,592,392 |
| Now, both add-ons named as dependencies, not used | 2,592,392 |
| Dracula in place of the dark theme | 2,588,776 |
| All 71 by name | 2,630,024 |
| The reader for Zed files | 2,709,976 |

| Another theme in the demo, 100,032 lines of TypeScript open, Linux, 3 runs of 40 switches | Microseconds |
|---|---:|
| Get the theme, ask all three panes for coloring work | 26 to 28 |
| Describe and lay out the next frame, three panes | 442 to 445 |
| The same frame while nothing changes | 305 to 314 |

On the M4 with graphics, 108,251 lines open, 250 switches, 3 runs: 2.4 ms for the first frame with another theme, slowest 1% 3.1. A frame in which nothing changes takes 2.2.

The richer view costs a little. One pane of 900 x 700 that scrolls, time to describe and lay out a frame, 10 runs of 3,500 frames each, taking turns with the version before: the fastest tenth of the frames went from 48.3 to 49.0 us (median of the runs). The medians swung from 51 to 72 us before and from 52 to 78 us now, because of other work on the machine, and say nothing. An earlier build of this version, on a calmer machine, had medians of 54.1 us against 52.6.

One line of 2.3 MB with the caret near its end: 543 us a frame before, 520 us now (median of 5 runs taking turns), so no difference that can be told from noise. A block or an underline looks for the width of its character too and takes longer: not measured.

Not built: copy as rich text (`ui` 0.0.28 puts only plain text, files and PNG on the clipboard).

## Measured

Microseconds, median, TypeScript, the build before rulers, rests and the new store of states and the one with them taking turns, 31 Dec 2026. Linux: AMD EPYC 9645, shared, with other work on it, 11 runs each. Mac: MacBook Air M4, AC power, Low Power Mode off, macOS 27.0.1, 3 runs each; "now" there is the version with wrap, find and folds. Blood 0.0.28. The program is `bench/times`.

| What | Linux, before | Now | Mac, before | Now |
|---|---:|---:|---:|---:|
| Chunk of 20 bytes to colors, 100k lines | 1.38 | 1.38 | 0.58 | 0.62 |
| Key at a random place to colors, 10k lines | 3.45 | 3.63 | 1.7 | 1.75 |
| The same, 100k lines | 4.37 | 4.51 | 1.95 | 2.04 |
| Open and color all, 10k lines | 3,495 | 3,537 | 1,736 | 1,731 |
| The same, 100k lines | 34,561 | 34,262 | 16,865 | 17,137 |
| The same, 1M lines | 329,881 | 345,666 | 160,377 | 162,746 |
| 1M lines: open only | 1,985 | 1,956 | 1,526 | 1,523 |
| 1M lines: first colors of a far screen | 368 | 349 | 8.83 | 8.79 |
| Backtick in line 3 of 100k: screen right | 229 | 232 | 147 | 147 |
| The same: slowest step | 436 | 453 | 175 | 182 |
| The same: whole file | 31,676 | 34,819 | 16,518 | 17,180 |
| 10k lines: the pane follows one scroll event | 0.04 | 1.05 | 0.00 | 0.75 |
| 10k lines: a key, text and pane without colors | 2.13 | 3.85 | 1.16 | 2.87 |
| 10k lines: describe a frame of one pane | 68.1 | 69 | 38.1 | 39.3 |
| 1 MB line: open and color | 4,810 | 5,873 | 2,531 | 3,225 |
| 1 MB line: key in the middle | 4,909 | 77.9 | 2,496 | 33.5 |
| 1 MB line: slowest step | 709 | 55 | 266 | 30 |
| 100 KB line streamed: one chunk | 134 | 18.6 | 82.2 | 12.1 |

What got slower: the pane checks its numbers and its place on each event, also in files without a long line. That takes up to 2 us, against 65 to 95 us for a frame. A 1 MB line takes a fifth to a third longer to open, for the rests. A whole file on Linux: no difference that can be told from noise. 10,000 and 100,000 lines, 400 runs in each round: the fastest runs differ by -3 to +2%. A million lines, one run a round: 292 and 293 ms in the last 5 rounds, with the machine calmer, 5% apart over all 11. 

Wrap, find and folds came later. On the M4, old and new version taking turns, 3 rounds: a whole file takes 3% longer (400 runs in each round: 1,671 and 1,722 us in the median, the fastest 1,651 and 1,708), a scroll event 0.7 and 0.75 us, a key in text and pane 2.75 and 2.87. The lexers are the same code, and with the old loop around them it was as slow, so we do not know the cause; the program is larger. On the EPYC there is no difference that can be told from noise in files of 10,000 and 100,000 lines. A million lines took 266 to 284 ms before and 315 to 331 now, one run a round and the new one always second; on the M4 it is 3%.

Headless frame on the Mac, three panes, 1440 x 900 at 2x: 2.2 to 2.4 ms, slowest 1% 2.7 to 4.6 ms. Describe and lay out is 0.06 to 0.11 ms of it.

## In a real window

The times in this part are from before the lexers written by hand, but for those of very long lines.

`bench` runs the demo app in a window on macOS and sends keys, mouse and trackpad events to it. Those start inside the app, so the keyboard, the trackpad and the way through the system are not in the times. The end is `presentedTime`, which macOS reports, not light from the screen.

MacBook Air M4, 60 Hz, AC power, Low Power Mode off, window of 1440 x 820 and in front, a file of 108,251 lines on the left and in the editor, 31 Dec 2026. Blood's `ui` 0.0.28 with and without the loop of `demo/pace.blood`: one program, `PLAIN=1` turns the loop off. They took turns.

**The least that is possible.** The screen takes a frame at a refresh and shows it at the next one. So an event at any time is seen 1 to 2 refreshes later: 16.7 to 33.3 ms, 25 on average, if drawing took no time.

**`ui` by itself** draws after each batch of input. With input faster than the screen up to three frames wait in line.

**The loop of the demo.** `Pace.next` does what `ui.app.Runner.next` does, from its public parts. After a frame it sleeps, and only then reads the input:

```
refresh            40%        60%                 refresh
   |----------------|----------|---------------------|
   sleep ...        read, draw |                     takes the frame
                               last moment to send a frame
```

- `ui` 0.0.28 has to send a frame 40% of a refresh before the one that takes it. A frame sent later than about 10 ms after a refresh missed the next one. So the next frame starts as late as fits: its CPU time (like that of the last one) and 15% more before that moment.
- A frame after a pause starts at once. So does one with more than 90% of a refresh of CPU time, as no frame can wait then, and one for a new window size, which `ui` hands over together with the window.
- The times of the refreshes come from a small Objective-C file (`demo/native`), on a thread of its own. On the main thread the link told the time when that thread woke up, not that of the refresh. A version that did that started frames at wrong times and left out up to two refreshes in five.
- On Linux, Windows and before macOS 14 the refreshes are not known, and the loop draws as `ui` does. `demo --plain` does so everywhere.

Event to screen, ms. p50 / p99 of all events. 4 runs each, with the stream 3:

| Input | Least, p50 | Blood's `ui` | With the loop |
|---|---:|---:|---:|
| Single keys | 25 | 33 / 41 | 33 / 42 |
| Key repeat, 30 ms apart | 25 | 33 / 41 | 34 / 41 |
| Keys 8 ms apart | 25 | 73 / 81 | 35 / 43 |
| Steady scroll, 120 events/s | 32 | 73 / 82 | 33 / 41 |
| Flings, 60 events/s | 26 | 34 / 47 | 34 / 43 |
| A new page at each refresh | 26 | 37 / 49 | 34 / 43 |
| Keys 8 ms apart while text streams | 25 | 73 / 81 | 36 / 45 |
| Steady scroll while text streams | 32 | 73 / 82 | 33 / 41 |
| Flings while text streams | 26 | 72 / 80 | 37 / 55 |

Refreshes without a new frame, and the price of steady scroll:

| Case | Blood's `ui` | With the loop |
|---|---:|---:|
| Steady scroll | 0 of 912 | 1 of 912 |
| Flings | 1 of 1,728 | 3 of 1,728 |
| A new page at each refresh | 2 of 1,727 | 9 of 1,728 |
| Flings while text streams | 0 of 1,296 | 8 of 1,295 |
| Flings, each event up to 4 ms late, 6 runs | 2 of 2,598 | 29 of 2,597 |
| Window size changes at each refresh (time of drawing) | 8 of 708 | 9 of 708 |
| Frames drawn in steady scroll, for 912 refreshes | 976 | 959 |
| CPU time of all threads in a second of it | 127 ms | 121 ms |

With each frame made heavier. 2 runs each, 6 with 10 ms CPU, 3 with 20 ms CPU:

| Extra work a frame | Steady scroll: p50, `ui` / loop | No new frame | Flings: p50, `ui` / loop | No new frame |
|---|---:|---:|---:|---:|
| 10 ms CPU | 75 / 57 | 0 / 1 of 1,368 | 47 / 53 | 0 / 2 of 2,592 |
| 14 ms CPU | 90 / 57 | 0 / 0 of 456 | 57 / 57 | 0 / 1 of 864 |
| 20 ms CPU | 73 / 73 | 119 / 119 of 683 | 70 / 72 | 221 / 223 of 1,287 |
| 12 ms GPU | 82 / 65 | 0 / 0 of 456 | 86 / 70 | 2 / 0 of 856 |
| 20 ms GPU | 99 / 90 | 93 / 146 of 452 | 101 / 87 | 175 / 256 of 833 |

- **The loop halves the delay** when input comes faster than the screen refreshes, or while text streams. The CPU time is about the same.
- **It changes nothing** for single keys, key repeat, flings and paging without a stream.
- **The price:** it leaves out a few more refreshes, up to 1 in 90 when events come at uneven times. When two events fall between two frames, one frame shows both. `ui` hides this with the frames that wait.
- **Limit: a frame that keeps the GPU busy for longer than a refresh.** Then the loop leaves out a third of the refreshes, `ui` a fifth. The loop cannot see how long the GPU takes.
- Main thread CPU for a frame, Blood's `ui`: 1.3 to 2.1 ms while typing and scrolling and for a new page, slowest 1% 1.6 to 3.2 ms. With a stream 2.2 to 2.4 ms.
- Every shown time falls on a refresh. Tearing was not checked by eye.

**In some runs every delay is one refresh longer,** with the loop and without it. Each way was started 10 times for a short run: 1 of 10 with the loop and 1 of 10 without, in the same round, one after the other. With 10 ms of extra CPU it was 3 of 6 with the loop and 1 of 6 without, which is why flings look slower in that row: in runs that were not hit they take 44 to 47 ms both ways. With late events it was 1 of 6 against none of 6. The tables hold all runs of their sets, hit or not. The cause is not known. We cannot rule out that the loop makes it a little more likely.

**Two changed copies of `ui`,** not in this repo, on the same day in an earlier set of 4 runs. "Newest wins" lets a new frame replace the one that waits. "One a refresh" also holds the input, like the loop:

| p50, ms | Newest wins | One a refresh |
|---|---:|---:|
| Single keys | 27 | 40, in a run that was not hit 26 |
| Steady scroll | 32 | 41, in a run that was not hit 32 |
| Flings | 28 | 41, in a run that was not hit 26 |
| CPU time in a second of steady scroll | 225 | 144 |

So a change in `ui` could still save 6 to 7 ms on single keys and flings, as it can send a frame later.

**Correction.** This part once said that "newest wins" leaves out 304 of 4,330 refreshes in flings. That was mostly our bench: its events came up to 7 ms early or late, because macOS wakes a sleeping program late to save power. With exact timers it is 0 of 1,728, and 30 of 863 when each event is up to 4 ms late.

**Very long lines.** The editor holds a caret at the end of a line of 1 MB, the file pane shows column 65,000 of 400 lines of 64 KB each. Blood's `ui`, 2 runs each, before and after taking turns, 31 Dec 2026, before the loop of the demo and the exact timers, the rest as above:

| Input | Event to screen p50 / p99, before | Now | CPU a frame, before | Now | Refreshes without a new frame, before | Now |
|---|---:|---:|---:|---:|---:|---:|
| Single keys | 42 / 69 | 37 / 42 | 10.9 ms | 2.4 ms | - | - |
| Key repeat, 30 ms apart | 73 / 82 | 33 / 42 | 7.8 ms | 2.3 ms | - | - |
| Keys 8 ms apart | 70 / 101 | 73 / 81 | 24.2 ms | 2.7 ms | 58 of 176 | 0 of 178 |
| Steady scroll, 120 events/s | 72 / 81 | 73 / 81 | 8.0 ms | 2.6 ms | 0 of 348 | 0 of 348 |
| Flings, 60 events/s | not known | not known | 7.7 ms | 2.2 ms | 0 of 432 | 0 of 432 |

The flings came to the end of the file early, so most of their delays cannot be told.

Not measured: a drag of the window corner by hand (events of our own do not start it, so the program sets the size), full screen, 120 Hz screens, a move to another screen. The loop knows the refreshes of one window only. Sleep and wake of the Mac were not tried.

Checks of the parts, from programs that are not in this repo:

| What | Result |
|---|---|
| Line by line equal to Pierre's stream records | 15,052 of 15,052 texts |
| Each line alone, last to first, from its stored state, junk after it | 15,052 of 15,052 |
| Paused each 100 bytes, text as one line | 3,464 of 3,464 |
| New engine | 4 to 12 us, 196 KB |
| 500 open TypeScript blocks, 20-byte chunk each, one engine, with the translated lexer | 1.1 to 1.7 us a chunk, 0.7 to 1.1 ms a round |

## Tests

```sh
sh tools/test.sh    # blood test, all 12 packages
sh tools/gate.sh    # fetches Pierre, makes the cases, runs both checkers and the stress inputs, tries patches with git
sh tools/random.sh .deps/random && .deps/random 1800    # random work for 1,800 s; prints a seed on failure
```

Cases made by `colors/tools/cases.ts`: every sample of Pierre's tests (as one line, line by line, edited in a live document), up to 8 lines of each sample cut in the middle of a character, and random texts and edits (seed 7, 4 rounds).

| Check | Result |
|---|---|
| `tools/test.sh` | 397 pass on Linux and on Windows. On the Mac those of `view`, `diff-view` and `demo`, before the last ones came: 150 |
| Zed theme files cut, garbled and repeated at random | 20,000 pass, 8 in each run of the tests: themes or an error, never a trap |
| `tools/gate.sh`, on Linux and on the Mac | 1,156 texts whole, streamed, edited and undone, and all colors against Pierre, also of 1,332 cut lines (rule 3): pass. 19,300 stress inputs: no trap, none over 2 s, one given up (Hack). A trap, a slow one or more than 1 in 2,000 given up fails the gate |
| Patches in the gate, on Linux | 400 files of Pierre with random edits, some with CR LF, without a last line break, new, deleted or empty: `git apply` gives the right files, and we read git's own patch of them right |
| Patches of real changes, by a program that is not in this repo | 2,496 changed files from Pierre's history and 1,974 from Blood's: `git apply` gives the right file for all |
| Random tests of `diff` with 30 times the rounds, by hand | all pass: rebuilt texts, edits, streams, rows, marks, torn patches |
| 17 places in `diff` broken on purpose, by hand | 13 fail a test. Three change nothing that can be seen. For the last one (the limit for unlike lines) a test was added. 10 more in code changed later: each fails a test |
| `tools/random`: edits, many at once too, undo, streams, scroll, clicks, selection, and what a frame paints, in all languages, three texts at a time with one engine, against a list of bytes, a lexer that goes line by line and columns counted from the start of the line | 351,175 sessions, 24,416,212 steps in 990 s: nothing wrong. Before that it found two mistakes in how the caret is drawn and one in the key Right, now fixed. An earlier version, that saw less, ran 744,355 sessions |
| `tools/random` with changes of several files in one session of three: texts, patches and streams in pieces, folds, layouts, sizes, and what a frame paints, against rows counted from the top | 40,321 sessions, 2,809,144 steps in 100 s: nothing wrong. It found one mistake before: another layout lost half a line of a patch. It did not see a head below a gap that jumped; now it does |
| `tools/random` with wrap, find, folds, signs, pairs, drags and blocks of full height, against rows cut cell by cell, a plain search and brackets counted from the top | 50,976 sessions, 3,548,683 steps in 500 s on Linux, 10,531 sessions in 60 s on the Mac: nothing wrong. With the add-on for languages: 6,367 sessions in 60 s on Linux, 10,504 on the Mac, nothing wrong. A version before the last fixes ran 108,365 sessions. It found mistakes on the way, all fixed now, some only after more than 20,000 sessions |
| `tools/random` with input methods, the keys of both tables, the part that a reader gets, the blink and text from right to left | 11,439 sessions, 795,679 steps in 120 s on Linux: nothing wrong. A version before found one mistake: a draft that went away at the end of a text could leave the scroll place too low. It does not check where text from right to left is drawn; unit tests do |
| `tools/random` with the editor: many carets, each key and command, undo and redo among changes of others, pastes, replacements, folds in the way, against a list of bytes and one caret at a time | 9,387 sessions, 591,220 steps in 90 s on Linux: nothing wrong. Four mistakes put in on purpose were found: an undo that ignores changes of others, a wrong place for "in a comment", folds that follow an undo of many steps in the wrong order, and another main caret after "delete lines". Before that it found two real ones, now fixed: two deletions side by side came back with their letters mixed, and a new width after very many changes scrolled away |
| 14 places in `find` and the folds broken on purpose, by hand | `find`: unit tests see 6 of 7, the last one only searches more than it has to. Folds: `tools/random` sees 4 of 7, tests were added for the other three |
| 8 places in `diff-view` broken on purpose, by hand | 3 failed a test. Tests were added for four; the last one was code without use, now gone. 8 more after the review: 7 failed a test, one got a test |
| The same with 3 KB and 40 KB as the limit of the states, not 64 MB | 60,196 sessions: each text had the right colors or none |
| 7 places in `code` and `view` broken on purpose, 60 s of `tools/random` each | all 7 found with one first seed, 5 with another. The other two, the rule "Ahead" and the borders of the ruler, were found within 240 s, and a unit test fails for each |
| `check twin`, lexers by hand against translated | The gate runs 85,000 random texts, 1,130,411 lines, also in HTML, Vue, Svelte and Markdown, each after a text of another language in the same engine: all equal |
| Whole, streamed, edited and undone text, 193 languages, with a larger case set that is not in this repo | 3,672 real, 11,580 broken and 5,790 random texts: all equal |
| 8 places in the code for input methods, readers, keys, blink and text from right to left broken on purpose, by hand | 5 failed a test, tests were added for the other three. 7 more after the review: each fails a test |
| 22 places in `code`, `colors` and `view` broken on purpose, by a script that is not in this repo | each fails a test |

`bench` also has a check in a real window, on macOS: 36 steps with keys, mouse and trackpad events (type, delete, arrows, words, select, undo, drag, double click, a wide letter, scroll to all four ends). All pass with the `ui` of 0.0.28, with and without the loop of the demo. Copy and paste are not in it: they would change the clipboard of the user.
With the plan `people` it asks the window what the system asks: 15 steps with an input method (letters on their way, the place of the list, taken, undone, cancelled, a click elsewhere and in another pane, a real dead key, a held key), and with `READER=1` 5 steps in the tree for screen readers. All pass. The dead key needs the ABC or U.S. keyboard; the check changes no setting.
With `VIEW=changes` it does 13 steps in a diff (scroll, layout, a click on a number, a fold and a head, a drag in one half, next and previous change): all pass, with and without the loop.

More runs by hand, after `tools/gate.sh`:

```sh
.deps/build/check/check slope 1 100    # time of n against 2n bytes, and with 1 MB behind; the gate prints a short run
bun colors/tools/hangs.ts .deps/pierre/packages/highlights    # endless loops in Pierre's own lexers: over 3 minutes on 5 to 6 cores
```

## Open questions

1. A trap in a lexer stops the app; none is known (see "What cannot stop the app"). An isolated thread could catch it, at the cost of a copy. Wanted?
2. Mapped files over 64 MB: later, as a second way to open a `Text`.
3. Markdown, Rust, Go and Blood by hand: next? Is the list of the core right?
