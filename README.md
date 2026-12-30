# Monacula

A code highlighter, viewer and editor package in the [Blood](https://github.com/anomalyco/blood) language.
The text is stored once. Whole, streamed and edited text get equal colors.

![The demo: a file, a stream and an editor](docs/demo.png)

## State

Early. Typing, selection, mouse and trackpad work in a real window on macOS. Not run in a window on Linux yet.

Not built yet: input methods (Chinese, Japanese), caret blink, soft wrap, scroll while you drag outside the pane, a drag by whole words after a double click, exact caret places in right-to-left text.

## Packages

| Folder | Package | Does |
|---|---|---|
| `text` | `monacula.text` | Text tree, edits, undo |
| `colors` | `monacula.colors` | Lexers, states, tokens, themes |
| `code` | `monacula.code` | A text and its colors, kept right under edits and streams |
| `view` | `monacula.view` | Draws it in a Blood `ui` window |
| `demo` | `monacula.demo` | A file, a stream and an editor side by side |
| `bench` | `monacula.bench` | Times the demo in a real window. macOS only, not part of the library |

How it works and measured times: [DESIGN.md](DESIGN.md).

## Tests

You need [Blood](https://github.com/anomalyco/blood) 0.0.28 with Clang 16 or newer. The gate also needs `git`, [Bun](https://bun.sh) and network access on its first run.

```sh
sh tools/test.sh   # unit tests of all packages
sh tools/gate.sh   # colors and code against Pierre
sh tools/random.sh .deps/random && .deps/random 60    # random work in all languages for 60 s
```

The random test edits, undoes, streams, scrolls and selects, and compares with a slow simple model. It prints the seed of each session: `.deps/random one SEED` runs that one again.

The gate fetches [Pierre](https://github.com/pierrecomputer/pierre) at a pinned commit, makes its cases from it and builds two checkers. All of it goes into `.deps/`, which git ignores.

| Checker | Compares |
|---|---|
| `code/tools/gate` | Whole, streamed, edited and undone text |
| `colors/tools/checker` | Colors with Pierre's own WebAssembly, and the lexers written by hand with the translated ones |

To make `colors/gen` again: `sh tools/pierre.sh && bun colors/tools/gen.ts .deps/pierre/packages/highlights`.

## Demo

```sh
blood build monacula.demo.main -o .deps/demo
.deps/demo docs/sample/queue.ts docs/sample/answer.md                    # a window
.deps/demo --shot demo.png docs/sample/queue.ts docs/sample/answer.md    # a picture without a window, macOS
```

On Linux, `ui` also needs the Wayland, XCB and xkbcommon headers.

## Times without a window

```sh
sh tools/pierre.sh    # the texts come with Pierre
sh bench/times.sh .deps/times
.deps/times .deps/pierre/packages/highlights/benchmark/fixtures           # all; or one part: table, lines, memory, open
```

## Times in a real window

On macOS. A window opens, takes the focus and gets keys and scrolling from the program itself. Each run stops after 60 s at most.

```sh
sh bench/build.sh .deps/stock
sh bench/run.sh ".deps/stock|check"                                   # do keys, mouse and trackpad do the right thing?
F="fling 1,fling 1,fling 1,fling 1"
FILE=a-long-file.ts sh bench/run.sh ".deps/stock|single 30,fast 250,steady 4,steady 4,$F,$F,resize 3" >.deps/times.txt
bun bench/report.ts .deps/times.txt
STREAM=docs/sample/answer.md sh bench/run.sh ".deps/stock|shot docs/demo.png"    # the picture above
```

- `FILE` and `STREAM` name the texts. `AT=end` starts at the end of a line, for texts with very long ones. `PROBE_CPU_MS` and `PROBE_GPU_MS` make each frame heavier.
- `check` leaves the clipboard alone. `run.sh` fails if a step fails.
- Eight blocks of `fling` or `page` try eight places between two refreshes. One block alone says little.
- To compare with a changed `ui`: `sh bench/build.sh .deps/changed FOLDER`, where the folder is a changed copy of Blood's `pkg`. Build the other side the same way from an unchanged copy.
- "In front" in the table counts the blocks in which the app was active and its window could be seen. Do not trust the others.

## License

Own code: MIT, see [LICENSE](LICENSE).

The lexers are a translation to Blood of [Pierre Highlights](https://github.com/pierrecomputer/pierre) (`@pierre/highlights`), Copyright 2025 Pierre Computer Company, Apache 2.0.
Those for JSON, TypeScript, JavaScript and JSX are written by hand after the same sources.
Details: [NOTICE](NOTICE) and [licenses/Apache-2.0.txt](licenses/Apache-2.0.txt).
