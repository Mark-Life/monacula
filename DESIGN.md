# Monacula: design for step 2, "join the parts"

Goal: our text tree, Pierre's translated lexers and drawing in one small program.
Gate: the text is stored once, and whole, streamed and edited text get equal colors.

A proof runs already (`bench/arch/proof`): all 20 contract tests pass with the real lexers, a plain byte list as text and a plain list of lines as pages.
In this repository the bodies are stubs, so 17 of the 20 fail today.

## Packages

```
demo ──> view ──> code ──> text      (tree, pieces, undo, snapshots)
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

The signatures in the source files are the contract.

## Main types

| Type | Is |
|---|---|
| `text.Text` | The bytes it was opened with, plus typed bytes, plus a tree of pieces. Places are byte offsets |
| `text.Change` | What an edit did: bytes and lines, before and after. `code` needs nothing else |
| `text.tree.Tree` | Copy-on-write tree with three sums. Also holds the token pages of `code` |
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

**4. Memory grows in `open` only.** Records take 6 bytes and hold at least one byte of text, so `6 n` plus fixed room is always enough. The lexers never grow memory and never run out. Zero pages that are not touched cost little.

**5. An engine holds nothing but the last state.** One engine per thread serves all texts. Call `open`, not `next`, when the text changes.

**6. A state id belongs to one `States`,** and a `States` to one `Code`. It dies with the text. `Code` calls `States.keep` when `bound` has doubled since the last time and is over 1,024.

**7. The state after an unfinished last line is not stored.** Else nearly every chunk of a stream leaves a state behind. The prototype did that: 50 states a block after 100 chunks.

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

**9. A paused line keeps its engine.** `work` puts the engine into `Code.paused` and gives the caller a new one (about 5 us).
It goes on only if the line and the state before it are still the same. Otherwise it is dropped. The proof failed without the second check.

**10. Tokens are canonical:** they cover the line without its break, neighbours differ in kind, and a token over 16,777,215 bytes is split at that length.

## Long lines

- No cut and no color limit. `run` pauses between two tokens, so one slice stays small.
- An edit in a long line lexes the whole line again, in slices. The old tokens, moved by the edit, stay on screen meanwhile.
- Going on from a saved point inside the line would take 0.1 to 0.2 ms, but it is not safe: a lexer looks ahead, so tokens before the edit can change too. Not built.
- A script in HTML or a fence in Markdown cannot pause. One 1 MB script line takes 5 to 9 ms: up to one lost frame.
- `fortran-fixed-form` gives other colors when paused at each token. It runs a line in one go. The colors builder tests all languages for this.
- The view draws only the columns on screen.

| 1 MB in one line | TypeScript |
|---|---:|
| Copy into the engine | 0.3 to 0.6 ms, first time up to 1.8 |
| Whole line, 243 slices of 4 KB, state copied at each pause | 5.4 to 10 ms |
| Slowest slice in a run | 0.06 to 0.6 ms |

## Budget

`Code.work` counts bytes, not time, so tests repeat exactly. The view or app turns time into bytes:

1. After each change: `work(engine, pane.lines(), 64 KB)`. That is about 1 ms.
2. While it gives false and the frame has time left: again.
3. Still false: ask for another turn after the frame.
4. A new file: work for up to 4 ms before the first frame, so a guess is rarely seen.

## Pages in `code`

- A tree item is a page: `a` = tokens, `b` = lines, `d` = page number. Up to 128 lines a page.
- Lines never lexed are one item without a page, so opening costs nothing.
- A page that a snapshot holds is replaced, not changed.

## Drawing

One node with `paint_rect` and `paint_text`, visible lines only. `view.runs` cuts a line into runs. Each run starts at `column x cell`, so columns stay right with Chinese and emoji. While a text is open, bytes from `Code.hold` on are plain. JSON has no hold.

## Measured

rs8000 (EPYC 9645, Linux, shared, one pinned core), Blood 0.0.28, 30 Dec 2026. MacBook: not measured. Code: `.local/blood-code/bench/arch`.

| What | Result |
|---|---|
| Line by line equal to Pierre's stream records | 15,052 of 15,052 texts |
| Each line alone, last to first, from its stored state, junk after it | 15,052 of 15,052 |
| Paused each 100 bytes, text as one line | 3,464 of 3,464 |
| `large.ts` (529 KB), all lines with states | 5.2 to 6.3 ms, 480 to 580 ns a line, 532 states |
| 1M lines of TypeScript, tokens not kept | 0.54 s (median of 60 passes, 1 run) |
| New engine | 4 to 12 us, 196 KB |
| 500 open TypeScript blocks, 20-byte chunk each, one engine | 1.1 to 1.7 us a chunk, 0.7 to 1.1 ms a round |

Not measured: the real tree joined with the engine, `code` with pages, a window, arm64.

Repeat:

```sh
export TRACK=arch; source ~/workspace/Code/.local/blood-code/tools/env.sh; cd $R/bench/arch
heavy bun tools/gen.ts ws/lex/gen --records-only
(cd ws; heavy blood build exp.main -o ../out-exp)
heavy ./out-exp check ../port/ref/all.bin; heavy ./out-exp check ../port/ref/fuzz.bin
heavy ./out-exp long ../port/ref/all.bin 100; heavy ./out-exp order ../port/ref/all.bin 4
heavy bun tools/whole_vs_lines.ts ../port/ref/all.bin
measure ./out-exp time ../corpus/large.ts.txt 176; measure ./out-exp blocks ../corpus/large.ts.txt 176 500
measure ./out-exp edit data/line.ts 176 4096 900000; measure ./out-exp edit data/script.html 78 4096 1000000
(cd proof; BLOOD_DB=$R/db/arch-proof heavy blood test text colors code)
```

## Who owns what

| | Text builder | Colors builder | Joiner, after both |
|---|---|---|---|
| Folder | `text/` | `colors/` | `code/`, `view/`, `demo/`, all files in the root |
| Branch, folder to work in | `text`, `.scratch/text` | `colors`, `.scratch/colors` | `main` |
| `TRACK` | `text` | `colors` | `join` |
| Start from | `bench/text-model/bt` (`tree`, `marks`, `buffer`) | `bench/arch/tools/gen.ts`, `bench/arch/proof/colors` | `bench/arch/proof/code` |

`git worktree add .scratch/text -b text` makes the folder. Commit there. Touch no other folder and no root file.
Public signatures stay as they are. A missing one: add it, and say so in the report. A wrong one: stop and report.
`contract_tests.blood` belongs to the architect. More tests go into other files.

### Text must pass

1. `blood test text`: the 6 contract tests, plus the seeds and mutation checks of the prototype.
2. Tree: copy-on-write switched off must fail a test. `audit` holds after each random step.
3. Speed on `m1.ts` (49 MB), no more than 1.5 times the prototype: random insert 1.2 to 1.8 us, append 20 bytes 0.05 us, find a line 0.6 to 1.1 us, open 1.8 ms.
4. Slowest single append under 1 ms in 100 MB. Node storage must not be one growing array.
5. `parts` allocates nothing (`@budget(max_heap_allocs: 0)`).

### Colors must pass

1. `blood test colors`: the 7 contract tests.
2. The checks of `bench/arch` (`check`, `long`, pause at 1, 7, 100 bytes) on `ref/all.bin` and `ref/fuzz.bin` for all 193 languages, on Linux, and on the MacBook when it is online.
3. The generator takes the path of Pierre's source as an argument and gives the same files twice. The source itself stays out of the repo.
4. No `memory.grow` in generated code. The assertions left in it are listed, each with the reason why it cannot fire.
5. Speed: `large.ts` with states not slower than the prototype (5.2 to 6.3 ms), a new engine 12 us or less. Goal: 4 ms. Without states the same file took 3.3 to 3.4 ms, so look at the state copy after each line first.
6. Two own themes, no copied ones. Every kind has 4.5:1 contrast on the ground.

### Joiner must pass

1. `blood test code`: the 7 contract tests.
2. The random order test over all languages with a sample.
3. Demo: one window, three panes. A picture of all three on macOS.

## Open questions

1. A trap in a lexer stops the app. An isolated thread could catch it, at the cost of a copy. Wanted?
2. Mapped files over 64 MB: later, as a second way to open a `Text`.
3. Every app that uses `colors` compiles 83,000 generated lines once (12 s here with 3 cores). Split rare languages into a second package?
