# Tests and times

## Tests

You need [Blood](https://github.com/anomalyco/blood) 0.0.28 with Clang 16 or newer. The gate also needs `git`, [Bun](https://bun.sh) and network access on its first run.

```sh
sh tools/test.sh   # unit tests of all packages
sh tools/gate.sh   # colors and code against Pierre, Blood against its compiler, patches against git
sh tools/colors.sh 1 3000 1500 10000   # the lexers written by hand against the translated ones, short, with seed 1; also in the gate, longer, with other texts for each commit
sh tools/layers.sh  # the parts without a window: here, as WebAssembly, and machine code for other systems; also in the gate
sh tools/examples.sh  # builds the examples and uses each one in a window: Linux with Xvfb, elsewhere only `print`
sh tools/outside.sh main    # fresh projects outside of the repo that take the packages from GitHub
bun tools/surface.ts  # the public names of each package, and those without a line that explains them
bun tools/release.ts  # is each package complete for others, and does each link lead somewhere?
sh tools/random.sh .deps/random && .deps/random 60    # random work in all languages for 60 s
blood test app -k 'random work' --seeds 1000:100    # random work on texts and files, with quit and kill, 100 sessions from seed 1000: Linux
blood test app -k 'random pictures' --seeds 1000:100    # random pictures on pages, 100 sessions: Linux
```

[This job](../.github/workflows/linux.yml) runs `colors.sh`, `examples.sh`, `outside.sh`, `surface.ts`, `release.ts` and the last two lines on a fresh Ubuntu 24.04. The examples there:

![Four of the examples in windows under Linux](examples.png)

[app.yml](../.github/workflows/app.yml) makes the downloads of the app and uses each of them in a window: [its checks](../app/README.md#build-it).

`sh rich-copy/tools/check.sh` on macOS: code with colors goes to a clipboard of its own and comes back as macOS reads it. Yours is left alone.

The random test edits, undoes, streams, scrolls, selects and draws, and compares with a slow simple model. With `pages` before the seconds it runs only pages, whose letters and rows have any size. It prints the seed of each session: `.deps/random one SEED` runs that one again.

The gate fetches [Pierre](https://github.com/pierrecomputer/pierre) and [Blood](https://github.com/anomalyco/blood) at pinned commits, makes its cases from them and builds four checkers. All of it goes into `.deps/`, which git ignores.

| Checker | Compares |
|---|---|
| `code/tools/gate` | Whole, streamed, edited and undone text |
| `colors/tools/checker` | Colors with Pierre's own WebAssembly, and the lexers written by hand with the translated ones |
| `colors/tools/roles` | Colors of Blood with the highlighter of its compiler |
| `diff/tools/gate` | Our patches with `git apply`, and git's patches with the real files |

To make `colors/gen` and `languages/gen` again: `sh tools/pierre.sh && bun colors/tools/gen.ts .deps/pierre/packages/highlights`.

`bun web/check.ts` uses the demo in Chromium, Firefox or WebKit: [docs/demo.md](demo.md#web). The job runs it in Chromium.

`bun site/check.ts` checks the public site after its build: every link and anchor, the sizes, that each name of a package in the code of the docs exists, then the pages in a browser with mouse, keys, phone size and the contrast of each text: [site](../site/README.md). The job `Site` runs it in Chromium, and compiles all examples.

## Times without a window

The main table of [docs/speed.md](speed.md) for your machine, about 2 minutes, macOS or Linux:

```sh
sh bench/all.sh my-numbers.md
```

Beside other programs, about 7 minutes: `sh bench/compare/run.sh`. [Its rules](../bench/compare/README.md).

One part alone:

```sh
sh bench/texts.sh     # fetches the texts
sh bench/times.sh .deps/times
.deps/times .deps/texts lexers               # or: table, lines, memory, open, view, find, hard, folds, blocks, answers, people, editor, crowd, key, notes, all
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

- `VIEW=answers`, with the plan `stream 10`: a chat whose answers arrive, also on Linux. `RATE`, `ANSWERS`, `UP`: see [answers.blood](../bench/answers.blood). On Linux `RATE=500 ANSWERS=1 UP=0 sh bench/film.sh .deps/stock .deps/film.raw` films it and looks for flicker and jumps with [frames.ts](../bench/frames.ts), which also says what it does not see.
- `FILE` and `STREAM` name the texts. `WRAP=1` wraps long lines. `AT=end` starts at the end of a line, for texts with very long ones. `PROBE_CPU_MS` and `PROBE_GPU_MS` make each frame heavier. `PROBE_STRAY_MS` makes scroll events come late, by chance up to so much.
- `SIZE=800x500` sets the size of the window. The second table of `report.ts` says where the time went: until the app hears the event, its own work, layout and list, the hand-over, the graphics card, the refresh.
- The same for a program that knows nothing of it, such as the app. Keys must go to a text, and the file stays unsaved:

  ```sh
  cc -std=c23 -fobjc-arc -O2 -dynamiclib -Ibench/native -o .deps/any.dylib bench/native/probe.m bench/native/input.m bench/native/any.m -framework AppKit -framework Metal -framework QuartzCore
  MONACULA_STATE=.deps/state PLAN="single 40,fast 250,fling 2" DYLD_INSERT_LIBRARIES=.deps/any.dylib .deps/monacula a-long-file.ts >.deps/times.txt
  bun bench/report.ts .deps/times.txt
  ```
- `theme 3` in the plan presses Command and T at each refresh for 3 seconds.
- `STILL=1`: a caret that does not blink. `SHOT=file.png` with `people` keeps a picture.
- `PLAIN=1` draws as `ui` does by itself, without the loop of the demo.
- `VIEW=changes FILE=old STREAM=new` shows a diff, `VIEW=changes FILE=patch` a patch. Its `check` needs `docs/sample/before/queue.ts` and `docs/sample/queue.ts`.
- `check` leaves the clipboard alone. `run.sh` fails if a step fails.
- Eight blocks of `fling` or `page` try eight places between two refreshes. One block alone says little.
- To compare with a changed `ui`: `sh bench/build.sh .deps/changed FOLDER`, where the folder is a changed copy of Blood's `pkg`. Build the other side the same way from an unchanged copy.
- "In front" in the table counts the blocks in which the app was active and its window could be seen. Do not trust the others.
