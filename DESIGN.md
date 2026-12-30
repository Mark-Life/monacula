# Monacula: design

One text tree, Pierre's translated lexers and a custom-drawn view.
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
- Only a loop that could stand still checks the limit. `wat2blood.ts` finds these: all but those that move one variable a fixed step each round. After a call that can run out, the caller leaves too, so no code sees a half answer.
- Natural text stays far below: at most 1.9% of the limit in our 21,042 test texts, 4.4% in large files joined to one line (HTML read as MDX).
- Cost: lexing alone 1 to 4% (Markdown up to 11%). A whole file in `code` takes 2 to 7% longer than before this work. Taking the checks out did not win that back, so the cause of the rest is not known.
- It also ends lines whose time grows with the square of their length. See "Long lines".
- The five loops we know are repaired themselves (RST, AsciiDoc, Marko, JSX with TSRX), so those texts keep their colors.
- A line right at the limit could be plain or not, depending on where it paused. No such text is known.

**11. Tokens are canonical:** they cover the line without its break, neighbours differ in kind, and a token over 16,777,215 bytes is split at that length.

## Long lines

- Colors up to 16 MB in one line. Above that the line is plain. `run` pauses between two tokens, so one slice stays small.
- A line over 4 KB is worked on alone. Its tokens move from step to step and into the page. Nothing copies them.
- An edit or a chunk in a long line lexes the whole line again, in slices. The old tokens, moved by the edit, stay on screen meanwhile.
- Going on from a saved point inside the line would take 0.1 to 0.2 ms, but it is not safe: a lexer looks ahead, so tokens before the edit can change too. Not built.
- A script in HTML or a fence in Markdown cannot pause. One 1 MB script line takes 5 to 9 ms: up to one lost frame.
- `fortran-fixed-form` gives other colors when paused at each token. It runs a line in one go. The colors builder tests all languages for this.
- The view draws only the columns on screen.
- **Some lexers look ahead to the end of the line from many places,** so their time grows with the square of the length. Known: SCSS and Sass after an open `#{`, Stylus after `{`, and HTML, Vue, Svelte and others with many open `<?php`. Only unnatural texts do this. Rule 10 stops them, and the line is plain: 160 KB of `_\#{|` in SCSS took 4.4 s and now takes 23 ms. `check slope` looks for more: in 77,200 random parts none is left, the slowest 128 KB take 14 ms.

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

Microseconds, median of a run. Linux: rs8000 (EPYC 9645, shared), median of 9 runs. Mac: MacBook M4 on AC power, median of 3 runs, before rule 10 and not measured again. Blood 0.0.28, 30 Dec 2026. Code: `.local/blood-code/bench/join`.

| What | Linux | Mac |
|---|---:|---:|
| Chunk of 20 bytes to colors, 100k lines | 1.8 | 0.8 |
| Key at a random place to colors, 10k lines | 4.4 | 2.2 |
| The same, 100k lines | 5.3 | 2.6 |
| Open and color all, 10k lines | 7,335 | 3,213 |
| The same, 100k lines | 74,102 | 31,846 |
| The same, 1M lines | 693,282 | 298,616 |
| 1M lines: open only | 2,117 | 1,523 |
| 1M lines: first colors of a far screen | 647 | 13.8 |
| Backtick in line 3 of 100k: screen right | 506 | 269 |
| The same: slowest step | 895 | 313 |
| The same: whole file | 73,932 | 31,368 |
| 1 MB line: open and color | 6,864 | 3,800 |
| 1 MB line: key in the middle | 7,032 | 4,067 |
| 100 KB line streamed: one chunk | 214 | 117 |
| 200 blocks of 2 KB, 3 streaming: a round | 3.7 | 1.9 |
| Colors of 100k lines | 4.4 MB | 4.4 MB |
| 200 blocks of 2 KB: text and colors | 5.1 MB | 5.1 MB |

Headless frame on the Mac, three panes, 1440 x 900 at 2x: 2.2 to 2.4 ms, slowest 1% 2.2 to 2.8 ms. Describe and lay out is 0.06 to 0.10 ms of it.
Not measured: a real window, the time from a key to the screen.

Checks of the parts, from `.local/blood-code/bench/arch`:

| What | Result |
|---|---|
| Line by line equal to Pierre's stream records | 15,052 of 15,052 texts |
| Each line alone, last to first, from its stored state, junk after it | 15,052 of 15,052 |
| Paused each 100 bytes, text as one line | 3,464 of 3,464 |
| `large.ts` (529 KB), all lines with states | 5.2 to 6.3 ms, 480 to 580 ns a line, 532 states |
| 1M lines of TypeScript, tokens not kept | 0.54 s (median of 60 passes, 1 run) |
| New engine | 4 to 12 us, 196 KB |
| 500 open TypeScript blocks, 20-byte chunk each, one engine | 1.1 to 1.7 us a chunk, 0.7 to 1.1 ms a round |

Repeat:

```sh
export TRACK=join; source ~/workspace/Code/.local/blood-code/tools/env.sh
for p in text colors code view demo; do heavy blood test $p; done
P=$R/bench/port/upstream/highlights; C=$R/bench/colors     # Pierre's sources; cases made by colors/tools/cases.ts
heavy sh code/tools/gate.sh $R/bench/gate                  # whole, streamed, edited and undone over real texts
for f in all fuzz random; do heavy $R/bench/gate/run $C/$f.cases; done
heavy sh colors/tools/check.sh $R/bench/check              # against Pierre
for f in all fuzz random; do heavy $R/bench/check/check cases $C/$f.cases; done
heavy $R/bench/check/check stress 1 100                    # deep nesting, broken bytes
heavy $R/bench/check/check slope 1 100                     # time of n against 2n bytes
heavy bun colors/tools/hangs.ts $P                         # endless loops in Pierre's own lexers
cd $R/bench/join; ./run.sh 5                               # times, into out/run.N.txt
./linux-demo.sh; ./mac.sh                                  # demo, picture
cd $R/bench/fix; python3 -I mut.py                         # breaks the code on purpose, one place at a time
```

`demo --shot FILE.png`, `--time` and `--try` run without a window.

## Tests

| Check | Result |
|---|---|
| `blood test`, 5 packages | 84 pass on Linux. Not run on the Mac since rule 10 |
| Whole, streamed, edited and undone text, 193 languages | 3,672 real, 11,580 broken and 5,790 random texts: all equal |
| 22 places in `code`, `colors` and `view` broken on purpose (`mut.py`) | each fails a test |

## Open questions

1. A trap in a lexer stops the app. An endless loop no longer does (rule 10). An isolated thread could catch it, at the cost of a copy. Wanted?
2. Mapped files over 64 MB: later, as a second way to open a `Text`.
3. Every app that uses `colors` compiles 93,000 generated lines once (12 s here with 3 cores). Split rare languages into a second package?
