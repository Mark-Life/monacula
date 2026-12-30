# Monacula: design

One text tree, Pierre's lexers (most translated, seven written by hand) and a custom-drawn view.
The text is stored once. Whole, streamed and edited text get equal colors.

## Packages

```
demo ──> view ──> code ──> text      (tree, pieces, undo)
          │         └────> colors    (lexers, states, tokens, themes)
          └──> ui
```

| Folder | Package | May use | Never |
|---|---|---|---|
| `text` | `monacula.text`, `monacula.text.tree` | `std` | caps, FFI, `colors` |
| `colors` | `monacula.colors`, `monacula.colors.gen` | `std` | caps, FFI, `text` |
| `code` | `monacula.code` | `std`, `text`, `colors` | caps, FFI, a clock, `ui` |
| `view` | `monacula.view` | the three above, `ui` | own C code, changing a text |
| `demo` | `monacula.demo` | all, `ui` | - |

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
- The view draws only the columns on screen.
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
- Attach input handlers after the container closes. Inside it they do nothing.

Not built: text from an input method while it is composed (Chinese, Japanese), caret blink, soft wrap, scroll while a drag is outside the pane, exact caret places in right-to-left text.

## Measured

Microseconds, median of a run, TypeScript. Linux: AMD EPYC 9645, shared, median of 5 runs, the build before the lexers written by hand and the one with them taking turns, 31 Dec 2026. Mac: MacBook Air M4 on AC power, median of 3 runs, before rule 10 and with the translated lexers, not measured again. Blood 0.0.28. The timing programs are not in this repo.

| What | Linux, before | Linux, now | Mac, before |
|---|---:|---:|---:|
| Chunk of 20 bytes to colors, 100k lines | 1.7 | 1.7 | 0.8 |
| Key at a random place to colors, 10k lines | 5.5 | 3.8 | 2.2 |
| The same, 100k lines | 5.1 | 5.5 | 2.6 |
| Open and color all, 10k lines | 7,365 | 3,389 | 3,213 |
| The same, 100k lines | 78,478 | 39,582 | 31,846 |
| The same, 1M lines | 791,332 | 365,464 | 298,616 |
| 1M lines: open only | 2,380 | 2,297 | 1,523 |
| 1M lines: first colors of a far screen | 703 | 640 | 13.8 |
| Backtick in line 3 of 100k: screen right | 474 | 241 | 269 |
| The same: slowest step | 867 | 495 | 313 |
| The same: whole file | 72,297 | 36,553 | 31,368 |
| 1 MB line: open and color | 6,442 | 5,011 | 3,800 |
| 1 MB line: key in the middle | 6,613 | 5,071 | 4,067 |
| 100 KB line streamed: one chunk | 221 | 150 | 117 |
| 200 blocks of 2 KB, 3 streaming: a round | 3.6 | 2.3 | 1.9 |
| Colors of 100k lines | 4.4 MB | 4.3 MB | 4.4 MB |
| 200 blocks of 2 KB: text and colors | 5.1 MB | 2.9 MB | 5.1 MB |

Headless frame on the Mac, three panes, 1440 x 900 at 2x: 2.2 to 2.4 ms, slowest 1% 2.2 to 2.8 ms. Describe and lay out is 0.06 to 0.10 ms of it.
The first and third row show no gain on Linux: the runs differ by more than it. Their fastest runs went from 1.54 to 1.10 and from 4.77 to 4.56.
Not measured: a real window, the time from a key to the screen.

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
sh tools/test.sh    # blood test, all 5 packages
sh tools/gate.sh    # fetches Pierre, makes the cases, runs both checkers and the stress inputs
```

Cases made by `colors/tools/cases.ts`: every sample of Pierre's tests (as one line, line by line, edited in a live document), up to 8 lines of each sample cut in the middle of a character, and random texts and edits (seed 7, 4 rounds).

| Check | Result |
|---|---|
| `tools/test.sh` | 97 pass on Linux. Not run on the Mac since rule 10 |
| `tools/gate.sh`, on Linux | 1,156 texts whole, streamed, edited and undone, and all colors against Pierre, also of 1,332 cut lines (rule 3): pass. 19,300 stress inputs: no trap, none over 2 s, none given up; each of these fails the gate. Not run on the Mac |
| `check twin`, lexers by hand against translated | 840,000 random texts, 5,137,568 lines, each after a text of another language in the same engine: all equal. The gate runs 35,000 |
| Whole, streamed, edited and undone text, 193 languages, with a larger case set that is not in this repo | 3,672 real, 11,580 broken and 5,790 random texts: all equal |
| 22 places in `code`, `colors` and `view` broken on purpose, by a script that is not in this repo | each fails a test |

More runs by hand, after `tools/gate.sh`:

```sh
.deps/build/check/check slope 1 100    # time of n against 2n bytes
bun colors/tools/hangs.ts .deps/pierre/packages/highlights    # endless loops in Pierre's own lexers: over 3 minutes on 5 to 6 cores
```

## Open questions

1. A trap in a lexer stops the app. An endless loop no longer does (rule 10). An isolated thread could catch it, at the cost of a copy. Wanted?
2. Mapped files over 64 MB: later, as a second way to open a `Text`.
3. Every app that uses `colors` compiles 93,000 generated lines once (12 s here with 3 cores). Split rare languages into a second package?
