# Monacula: design

One text tree, Pierre's lexers (most translated, seven written by hand) and a custom-drawn view.
The text is stored once. Whole, streamed and edited text get equal colors.

## Packages

```
demo ──> view ──> code ──> text      (tree, pieces, undo)
 │        │         └────> colors    (lexers, states, tokens, the theme value and two themes)
 │        └──> ui            ▲
 └──> themes, zed-theme ─────┘       (add-ons: nothing in the core knows them)

diff ──> text                        (changes, rows, patches; no view uses it yet)
```

| Folder | Package | May use | Never |
|---|---|---|---|
| `text` | `monacula.text`, `monacula.text.tree` | `std` | caps, FFI, `colors` |
| `colors` | `monacula.colors`, `monacula.colors.gen` | `std` | caps, FFI, `text` |
| `diff` | `monacula.diff` | `std`, `text` | caps, FFI, a clock, `ui`, changing a text |
| `code` | `monacula.code` | `std`, `text`, `colors` | caps, FFI, a clock, `ui` |
| `view` | `monacula.view` | the three above, `ui` | own C code, changing a text |
| `themes` | `monacula.themes` | `std`, `colors` | being used by the core, caps, FFI |
| `zed-theme` | `monacula.zed_theme` | `std`, `colors` | being used by the core, caps, FFI, a trap on any input |
| `demo` | `monacula.demo` | all, `ui` | - |
| `bench` | `monacula.bench` | all, `ui`, own C code | being used by another package, or a member of the workspace |

## Main types

| Type | Is |
|---|---|
| `text.Text` | The bytes it was opened with, plus typed bytes, plus a tree of pieces. Places are byte offsets |
| `text.Change` | What an edit did: bytes and lines, before and after. `code` needs nothing else |
| `text.tree.Tree` | Tree with three sums, changed in place. Also holds the token pages of `code` |
| `colors.Engine` | Lexer memory for one line at a time |
| `colors.States`, `StateId` | The lexer states of one text, each stored once. Equal ids mean equal states |
| `colors.Token` | 4 bytes: kind and length |
| `code.Code` | A `Text` and its colors |
| `colors.Theme` | An ink for each kind and a color for each part of a view |
| `diff.Block` | Old lines that became new lines. A list of them is a whole diff |
| `diff.Diff` | The rows of a diff view, kept right under edits and streams |
| `diff.Reader`, `File` | A patch as it arrives, and what it says about one file |
| `view.Look` | Font, size, line height, free space, line numbers, shape of the caret |
| `view.Pane` | Scroll, size, selection. The app owns it |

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

**6. A state id belongs to one `States`,** and a `States` to one `Code`. It dies with the text. `Code` calls `States.keep` when `count`, the states in use, has doubled since the last time and is over 1,024. `bound` also counts free places: with it the store grew without end.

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

**10. No lexer runs for ever.** Every loop counts its rounds. A line may take 262,144 rounds plus 32 for each byte. At the limit the lexer leaves, the whole line becomes plain, its state after is `START` and the engine starts anew.
- In the translated lexers only a loop that could stand still checks the limit. `wat2blood.ts` finds these: all but those that move one variable a fixed step each round. After a call that can run out, the caller leaves too, so no code sees a half answer.
- In the lexers written by hand each turn of the main loop is a round. It takes a token or leaves a bracket, a tag or a mode behind. The scans inside it only move forward in the line. Looks ahead for type arguments stop after 256 bytes.
- Natural text stays far below: at most 1.9% of the limit in our 21,042 test texts, 4.4% in large files joined to one line (HTML read as MDX).
- Cost: lexing alone 1 to 4% (Markdown up to 11%). A whole file in `code` takes 2 to 7% longer than before this work. Taking the checks out did not win that back, so the cause of the rest is not known.
- It also ends lines whose time grows with the square of their length. See "Long lines".
- The five loops we know are repaired themselves (RST, AsciiDoc, Marko, JSX with TSRX), so those texts keep their colors.
- A line right at the limit could be plain or not, depending on where it paused. No such text is known.

**11. Tokens are canonical:** they cover the line without its break, neighbours differ in kind, and a token over 16,777,215 bytes is split at that length.

## Lexers written by hand

JSON (with JSONC), JSON5, JSON lines, TypeScript, JavaScript, TSX and JSX. `Hand.of` picks them; all other languages use the translated ones.

```
Engine ──> hand.blood ──> json.blood     JSON family
                    └───> js.blood       main loop, one token read ahead
                            ├ js_words   word table (perfect hash) and token flags
                            ├ js_scan    bytes to tokens: regexp or division, templates
                            ├ js_kind, js_types, js_sign    token to kind
                            ├ js_text    strings, templates, doc comments
                            └ js_markup  JSX
```

- They give the same tokens as the translated ones on every text tested. No difference to Pierre is known, so there is no list of exceptions.
- **What differs** (the gain of each part was not measured alone): 16-byte scans for names, blanks, strings and comments; one hash for all words; tokens go straight to `out`, with no record list between; a state has 60 bytes and its open brackets, not 312 bytes or more.
- **State.** One image a line, as before. It starts with a number that no translated image can start with, so an image of another lexer gives a fresh state, never a trap. Equal states stay equal: the new ones are never finer than the old ones, so an edit lexes no line more than before.
- **HTML and CSS in a template** (`` html`...` ``, `` css`...` ``, Angular `template:`): the translated lexers run over that part of the same line. Such a part cannot pause.
- **Scripts inside other languages** (HTML, Vue, Svelte, Markdown, TSRX and others) still use the translated lexers, and are not faster. There one lexer calls the other in the middle of a line, on one memory.
- `Engine.new_translated()` uses the translated lexer everywhere. `check twin` runs both over random mixes of real code and tokens: equal tokens, each line alone from its state, paused, and states not finer.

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

Minified code and JSON in one line gain less: 1.5 to 1.8 times, against 2 to 3.4 times.

## Long lines

- Colors up to 16 MB in one line. Above that the line is plain. `run` pauses between two tokens, so one slice stays small.
- A line over 4 KB is worked on alone. Its tokens move from step to step and into the page. Nothing copies them.
- An edit or a chunk in a long line lexes the whole line again, in slices. The old tokens, moved by the edit, stay on screen meanwhile.
- Going on from a saved point inside the line would take 0.1 to 0.2 ms, but it is not safe: a lexer looks ahead, so tokens before the edit can change too. Not built.
- A script in HTML or a fence in Markdown cannot pause. One 1 MB script line takes 5 to 9 ms: up to one lost frame.
- `fortran-fixed-form` gives other colors when paused at each token. It runs a line in one go. The colors builder tests all languages for this.
- The view draws only the columns on screen, but it counts columns from the start of the line. A key at the end of the line does this three times: once to scroll to the caret, twice to draw. One count over 1 MB takes 0.03 ms for plain ASCII, 2.0 ms with tabs and 3.1 ms with accents on the Mac, and 0.04, 4.0 and 7.2 ms on Linux (31 counts, 3 runs). The times for keys below do not hold this.
- **Some lexers look ahead to the end of the line from many places,** so their time grows with the square of the length. Known: SCSS and Sass after an open `#{`, Stylus after `{`, and HTML, Vue, Svelte and others with many open `<?php`. Only unnatural texts do this. Rule 10 stops them, and the line is plain: 160 KB of `_\#{|` in SCSS took 4.4 s and now takes 23 ms. `check slope` looks for more: in 96,500 random parts none is left, the slowest 128 KB take 20 ms (one run of 30 ms did not repeat). Timings on a busy machine give false alarms: run it alone.

One line of TypeScript with a token every 3 bytes, Linux, median of 3 runs, before and after tokens were moved instead of copied:

| What | 1 MB | 10 MB | 16 MB |
|---|---:|---:|---:|
| Open and color, all slices | 18 → 15 ms | 313 → 153 ms | 647 → 300 ms |
| Key in the middle to colors | 15 → 15 ms | 316 → 150 ms | 657 → 274 ms |
| The call `edit` alone | 1.6 → 0.05 ms | 24 → 0.4 ms | 39 → 0.8 ms |
| Enter in the middle, the call alone | 1.5 → 0.9 ms | 21 → 12 ms | 64 → 19 ms |
| Slowest slice while opening | 1.7 → 1.5 ms | 10 → 3.8 ms | 9.8 → 4.7 ms |

Enter in a line of 10 MB or more still loses a frame or two. A slice of 3 to 5 ms is the first one: it makes the engine memory and copies the line in.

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
ui event ──> Event ──┬─> Pane.apply   scroll, caret, selection
                     └─> Pane.wish ──> Wish ──> app changes the Code ──> Pane.moved
```

- `view.read` shows, `view.edit` also takes keys and text. The view never changes a text.
- `Pane.top` and `left` are `f64`: `f32` loses pixels in a file with a million lines.
- Sideways, scrolling stops at the end of the widest line on screen, not of the whole text: the view does not know the other lines. Scrolling up or down never moves the text sideways.
- Attach input handlers after the container closes. Inside it they do nothing.

Bold, italic and both are fonts of their own: `ui` 0.0.28 slants or thickens nothing itself. The app registers the four fonts and names them in `Look`. If it names one, all text looks the same. `ui` draws no lines under text, so the view draws them as rectangles.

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

Not measured: Mac, memory of a `Diff`.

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
- The view does not use yet: marks for find, pairs of brackets, added and removed lines, errors and warnings. The theme has them, so themes need no second version later.
- **Contrast in the core themes,** checked by tests with the WCAG formula. All kinds, comments too: 4.5 or more on the ground, on the line of the caret and on added and removed lines. On a selection, a match or a bracket: 3 or more. Line numbers: 3.5 or more, which is lower on purpose. Themes of the add-on keep the colors of their authors, and some are lower.
- **`themes/data.blood` is made by a program** that reads the files with `zed-theme`, so there is one way to turn a Zed theme into ours. A theme is 91 numbers. A program holds only those it names.
- **`zed-theme`** allows comments and trailing commas, as Zed does. Only text that is no JSON at all gives an error. A part that is missing, of the wrong type or cannot be seen on the ground is mixed instead. The same holds for a kind in the color of the ground. A file gives 256 themes at most. Kinds without a color take the one of a parent, then of a related kind (`namespace` from `type`), then of the text.

Zed's own fields that we have no place for are left out: more players, the look of the window, terminal colors.

| Program with one code view, Linux | Bytes |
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

Not measured: the time to the screen. This machine has only a software GPU, and no window was opened.

The richer view costs a little. One pane of 900 x 700 that scrolls, time to describe and lay out a frame, 10 runs of 3,500 frames each, taking turns with the version before: the fastest tenth of the frames went from 48.3 to 49.0 us (median of the runs). The medians swung from 51 to 72 us before and from 52 to 78 us now, because of other work on the machine, and say nothing. An earlier build of this version, on a calmer machine, had medians of 54.1 us against 52.6.

One line of 2.3 MB with the caret near its end: 543 us a frame before, 520 us now (median of 5 runs taking turns), so no difference that can be told from noise. A block or an underline looks for the width of its character too and takes longer: not measured.

Not built: text from an input method while it is composed (Chinese, Japanese), caret blink, soft wrap, scroll while a drag is outside the pane, a drag by whole words after a double click, exact caret places in right-to-left text.

## Measured

Microseconds, median of a run, TypeScript. Linux: AMD EPYC 9645, shared, median of 5 runs, the build before the lexers written by hand and the one with them taking turns, 31 Dec 2026. Mac: MacBook Air M4 on AC power, macOS 27.0.1, median of 3 runs, 30 Dec 2026, with the translated lexers only, not measured again. Blood 0.0.28. The programs for this table are not in this repo.

| What | Linux, before | Linux, now | Mac, before |
|---|---:|---:|---:|
| Chunk of 20 bytes to colors, 100k lines | 1.7 | 1.7 | 0.8 |
| Key at a random place to colors, 10k lines | 5.5 | 3.8 | 2.2 |
| The same, 100k lines | 5.1 | 5.5 | 2.5 |
| Open and color all, 10k lines | 7,365 | 3,389 | 3,331 |
| The same, 100k lines | 78,478 | 39,582 | 33,011 |
| The same, 1M lines | 791,332 | 365,464 | 307,254 |
| 1M lines: open only | 2,380 | 2,297 | 1,522 |
| 1M lines: first colors of a far screen | 703 | 640 | 13.8 |
| Backtick in line 3 of 100k: screen right | 474 | 241 | 273 |
| The same: slowest step | 867 | 495 | 321 |
| The same: whole file | 72,297 | 36,553 | 32,113 |
| 1 MB line: open and color | 6,442 | 5,011 | 3,803 |
| 1 MB line: key in the middle | 6,613 | 5,071 | 3,771 |
| 100 KB line streamed: one chunk | 221 | 150 | 122 |
| 200 blocks of 2 KB, 3 streaming: a round | 3.6 | 2.3 | 2.0 |
| Colors of 100k lines | 4.4 MB | 4.3 MB | 4.4 MB |
| 200 blocks of 2 KB: text and colors | 5.1 MB | 2.9 MB | 5.1 MB |

The first and third row show no gain on Linux: the runs differ by more than it. Their fastest runs went from 1.54 to 1.10 and from 4.77 to 4.56.

On the Mac a whole file takes about 4% longer to color than before the work on rule 10: the old and the new source took turns, 3 runs each. In Low Power Mode on battery all times are about twice as long.

Headless frame on the Mac, three panes, 1440 x 900 at 2x: 2.2 to 2.4 ms, slowest 1% 2.7 to 4.6 ms. Describe and lay out is 0.06 to 0.11 ms of it.

## In a real window

The times in this part are from before the lexers written by hand.

`bench` runs the demo app in a window on macOS and sends keys, mouse and trackpad events to it. Those start inside the app, so the keyboard, the trackpad and the way through the system are not in the times. The end is `presentedTime`, which macOS reports, not light from the screen.

MacBook Air M4, 60 Hz, AC power, Low Power Mode off, window of 1440 x 820 and in front, a file of 108,251 lines on the left and in the editor. "Changed `ui`" is a local copy of Blood's `ui`, not in this repo: it lets a new frame replace the one that still waits for the screen. "Blood's `ui`" is an unchanged copy, built the same way. 7 runs each, 3 with text streaming, taking turns.

How long an event waits depends on its place between two refreshes. So a run has 8 flings, each at another place. Steady scroll has 2 events a refresh and uses 2 places a run.

Event to screen, ms. p50 and p99 of all events, then the lowest and highest p50 of a block:

| Input | Blocks | Blood's `ui` | Changed `ui` |
|---|---:|---:|---:|
| Single keys | 4 | 38 / 58, 34 to 54 | 31 / 50, 25 to 42 |
| Key repeat, 30 ms apart | 10 | 33 / 47, 31 to 36 | 27 / 51, 25 to 44 |
| Keys 8 ms apart | 4 | 73 / 81, 73 to 73 | 40 / 63, 37 to 56 |
| Steady scroll, 120 events/s | 14 | 73 / 82, 73 to 73 | 29 / 56, 24 to 49 |
| Flings, 60 events/s, 500 points an event at the start | 80 | 37 / 50, 27 to 47 | 28 / 50, 20 to 50 |
| A new page at each refresh | 32 | 39 / 50, 29 to 48 | 30 / 52, 22 to 50 |
| Keys 8 ms apart while text streams | 3 | 86 / 98, 73 to 90 | 52 / 64, 40 to 58 |
| Steady scroll while text streams | 6 | 88 / 98, 73 to 90 | 55 / 64, 40 to 56 |
| Flings while text streams | 24 | 86 / 98, 67 to 95 | 43 / 57, 23 to 54 |

**In some runs every delay is one refresh longer.** With the stream this was so in 2 of 3 runs of both versions. Without it, in 1 of 7 runs of the changed `ui`: steady scroll then took 40 to 49 ms. In an earlier set, with the app not in front, it took 53 ms (3 runs). The cause is not known.

Refreshes without a new frame:

| Case | Blood's `ui` | Changed `ui` |
|---|---:|---:|
| Steady scroll | 0 of 3,276 | 1 of 3,276 |
| Flings | 5 of 4,345 | 304 of 4,330 |
| The same: blocks with one or more | 5 of 80 | 41 of 80 |
| A new page at each refresh | 2 of 970 | 70 of 965 |
| Steady scroll while text streams | 0 of 1,404 | 0 of 1,404 |
| Flings while text streams | 0 of 1,303 | 7 of 1,303 |
| Window size changes at each refresh (time of drawing, 3 runs) | 16 of 535 | 23 of 546 |

303 of the 304 come when the events fall into the second half of the time between two refreshes: there up to 1 refresh in 4 has no new frame.

The price of steady scroll:

| What | Blood's `ui` | Changed `ui` |
|---|---:|---:|
| Frames drawn for 3,276 refreshes | 3,398 | 6,715 |
| CPU time of all threads in a second | 138 ms | 223 ms |

With each frame made heavier on purpose, steady scroll. This is an earlier set with the window in front, 3 runs each, at whatever place between two refreshes a run started. The two versions of `ui` were not built in quite the same way there:

| Extra work a frame | p50, Blood's / changed | Refreshes without a new frame | Refreshes that move by exactly the same distance |
|---|---:|---:|---:|
| None (the runs above) | 73 / 29 ms | 0 / 1 of 3,276 | 81% / 100% |
| 10 ms CPU | 73 / 39 ms | 0 / 0 | 99% / 36% |
| 12 ms GPU | 90 / 61 ms | 6 / 14 of 519 | 78% / 40% |
| 20 ms GPU | 105 / 85 ms | 124 / 144 of 519 | 40% / 18% |

- Main thread CPU for a frame, Blood's `ui`: 1.6 ms while typing and scrolling, 2.0 ms for a new page, slowest 1% 2.0 to 3.1 ms. With a stream 2.4 to 2.7 ms.
- **The change helps** most when input comes faster than the screen refreshes, or while text streams. Blood's `ui` then has up to three frames waiting. For single keys, key repeat and flings it saves about 6 to 10 ms.
- **It does nothing** for window resize.
- **It hurts** even motion in flings and paging, and in steady scroll when a frame takes 10 ms or more. Two frames can fall into one refresh and none into the next. It also draws twice as many frames when input is faster than the screen, for 62% more CPU time. So it needs a limit of one frame a refresh before we use it.
- Every shown time falls on a refresh, with and without the change. Tearing was not checked by eye.

Not measured: a drag of the window corner by hand (events of our own do not start it, so the program sets the size), full screen, 120 Hz screens, a very long line in the window.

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
sh tools/test.sh    # blood test, all 8 packages
sh tools/gate.sh    # fetches Pierre, makes the cases, runs both checkers and the stress inputs, tries patches with git
```

Cases made by `colors/tools/cases.ts`: every sample of Pierre's tests (as one line, line by line, edited in a live document), up to 8 lines of each sample cut in the middle of a character, and random texts and edits (seed 7, 4 rounds).

| Check | Result |
|---|---|
| `tools/test.sh` | 153 pass on Linux. Not run on the Mac with the lexers written by hand |
| Zed theme files cut, garbled and repeated at random | 20,000 pass, 8 in each run of the tests: themes or an error, never a trap |
| `tools/gate.sh`, on Linux | 1,156 texts whole, streamed, edited and undone, and all colors against Pierre, also of 1,332 cut lines (rule 3): pass. 19,300 stress inputs: no trap, none over 2 s, none given up; each of these fails the gate. Not run on the Mac |
| Patches in the gate, on Linux | 400 files of Pierre with random edits, some with CR LF, without a last line break, new, deleted or empty: `git apply` gives the right files, and we read git's own patch of them right |
| Patches of real changes, by a program that is not in this repo | 2,496 changed files from Pierre's history and 1,974 from Blood's: `git apply` gives the right file for all |
| Random tests of `diff` with 30 times the rounds, by hand | all pass: rebuilt texts, edits, streams, rows, marks, torn patches |
| 17 places in `diff` broken on purpose, by hand | 13 fail a test. Three change nothing that can be seen. For the last one (the limit for unlike lines) a test was added. 10 more in code changed later: each fails a test |
| `check twin`, lexers by hand against translated | 840,000 random texts, 5,137,568 lines, each after a text of another language in the same engine: all equal. The gate runs 35,000 |
| Whole, streamed, edited and undone text, 193 languages, with a larger case set that is not in this repo | 3,672 real, 11,580 broken and 5,790 random texts: all equal |
| 22 places in `code`, `colors` and `view` broken on purpose, by a script that is not in this repo | each fails a test |

`bench` also has a check in a real window, on macOS: 36 steps with keys, mouse and trackpad events (type, delete, arrows, words, select, undo, drag, double click, a wide letter, scroll to all four ends). All pass, with both versions of `ui`. Copy and paste are not in it: they would change the clipboard of the user.

More runs by hand, after `tools/gate.sh`:

```sh
.deps/build/check/check slope 1 100    # time of n against 2n bytes
bun colors/tools/hangs.ts .deps/pierre/packages/highlights    # endless loops in Pierre's own lexers: over 3 minutes on 5 to 6 cores
```

## Open questions

1. A trap in a lexer stops the app. An endless loop no longer does (rule 10). An isolated thread could catch it, at the cost of a copy. Wanted?
2. Mapped files over 64 MB: later, as a second way to open a `Text`.
3. Every app that uses `colors` compiles 93,000 generated lines once (12 s here with 3 cores). Split rare languages into a second package?
