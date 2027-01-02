# Tests and times

## Tests

This page shows how to run the tests and take the times yourself. You need [Blood](https://github.com/anomalyco/blood) 0.0.28 with Clang 16 or newer. `tools/gate.sh` also needs `git`, [Bun](https://bun.sh) and, on its first run, the network.

```sh
# Unit tests of all packages.
sh tools/test.sh

# Compares colors with Pierre, Blood with its compiler, and patches with git.
sh tools/gate.sh

# Compares our own lexers with the translated ones: a short run with
# seed 1. The gate does a longer one, with other texts for each commit.
sh tools/colors.sh 1 3000 1500 10000

# Builds the parts without a window for this machine, as WebAssembly, and for
# other systems. The gate does this too.
sh tools/layers.sh

# Builds the examples and uses each one in a window, on Linux with Xvfb. On other
# systems only `print`.
sh tools/examples.sh

# Builds and runs the program on the page of each package, and compares its size
# with the table in docs/choose.md. Then opens those with a window, on Linux.
bun tools/readmes.ts
sh tools/readmes.sh .deps/readmes

# Makes new projects outside the repo that take the packages from GitHub.
sh tools/outside.sh main

# Lists the public names of each package, and those without an explanation.
bun tools/surface.ts

# Checks that each package is complete, and that each link leads somewhere.
bun tools/release.ts

# Random edits in all languages for 60 s.
sh tools/random.sh .deps/random && .deps/random 60

# Random work on texts and files, with quit and kill: 100 sessions from seed
# 1000, on Linux.
blood test app -k 'random work' -k 'files in two tabs' --seeds 1000:100

# Random pictures on pages: 100 sessions, on Linux.
blood test app -k 'random pictures' --seeds 1000:100
```

[This job](../.github/workflows/linux.yml) runs `colors.sh`, `examples.sh`, `readmes.ts`, `readmes.sh`, `outside.sh`, `surface.ts`, `release.ts`, a minute of `random.sh` with other texts for each commit, and the last two lines on a fresh Ubuntu 24.04. The examples there:

![Four of the examples in windows under Linux](examples.png)

[app.yml](../.github/workflows/app.yml) makes the downloads of the app and uses each of them in a window: [its checks](#the-app).

`sh rich-copy/tools/check.sh` on macOS: code with colors goes to a clipboard of its own and comes back as macOS reads it. Yours is left alone.

The random test edits, undoes, streams, scrolls, selects and draws, and compares with a slow simple model. With `pages` before the seconds it runs only pages, whose letters and rows have any size. It prints the seed of each session: `.deps/random one SEED` runs that one again.

The gate fetches [Pierre](https://github.com/pierrecomputer/pierre) and [Blood](https://github.com/anomalyco/blood) at pinned commits, makes its cases from them and builds four checkers. All of it goes into `.deps/`, which git ignores.

| Checker | Compares |
|---|---|
| `code/tools/gate` | Whole, streamed, edited and undone text |
| `colors/tools/checker` | Colors with Pierre's own WebAssembly, and our own lexers with the translated ones |
| `colors/tools/roles` | Colors of Blood with the highlighter of its compiler |
| `diff/tools/gate` | Our patches with `git apply`, and git's patches with the real files |

To make `colors/gen` and `languages/gen` again: `sh tools/pierre.sh && bun colors/tools/gen.ts .deps/pierre/packages/highlights`.

`bun web/check.ts` uses the demo in Chromium, Firefox or WebKit: [docs/demo.md](demo.md#web). The job runs it in Chromium.

`bun web/app/check.ts` uses the app in one of them, with real files, downloads, reloads, two tabs and a browser that is killed while somebody types or while it saves: [docs/browser.md](browser.md#for-developers). The job runs it in Chromium. The random work of the app's own tests also goes through the letters between a page and its worker: `blood test app -k "in a browser loses nothing" --seeds 1000:200`. With files that others change, and a browser that forgets what it has allowed: `-k "files in two tabs"`. For a disk that is really full, give a folder on a small one: `SMALL=FOLDER bun web/app/check.ts`.

`bun site/check.ts` checks the public site after its build: every link and anchor, the sizes, that each name of a package in the code of the docs exists, then the pages in a browser with mouse, keys, phone size and the contrast of each text: [site](../site/README.md). The job `Site` runs it in Chromium on the pages of today and on the pages as they will be with a release, and compiles all examples.

To make `themes/data.blood` again: `sh tools/pierre.sh && sh themes/tools/gen.sh`.

What can be lost when a program is killed while it writes. The check makes its own files:

```sh
sh files/tools/check.sh .deps/files-check
.deps/files-check saves 300   # kills a program at random moments while it saves
.deps/files-check rivals 100  # two programs save one file at the same time
.deps/files-check drafts 100  # kills a program at random moments while it types
```

## The app

[app.yml](../.github/workflows/app.yml) builds the app for all three systems, unpacks each file, types into it, saves and compares the bytes. A tag `app-v0.1.0` makes a draft of a release from them; a person publishes it: [release.md](release.md#the-app).

| Check | |
|---|---|
| `sh app/check.sh PROGRAM`, `pwsh app/check.ps1 PROGRAM` | type, save, compare the bytes, kill the app, start again, settings, quick open, the list of commands; on Linux also tabs |
| `sh app/linux/check.sh FOLDER`, `pwsh app/windows/check.ps1 FOLDER`, `sh app/mac/check.sh APP` | ten starts at once, `--wait`, `git commit`, a pipe, dialogs, "Open With"; on macOS also tabs, a start right after the end, `kill`, settings |
| `sh app/linux/keys.sh PROGRAM` | an input method of our own that is slow, hangs, goes or comes late: each letter once and in its place |
| `bash app/update.sh` | builds 9.0.1 and 9.0.2, and updates one to the other over a server on this computer; then a 9.0.3 that does not start, and the way back |
| `pwsh app/windows/setup.ps1 SETUP` | installs, installs again while it runs, removes |
| `sh app/linux/clean.sh FILE` | in a Debian 13 with nothing installed: first the messages, then a window |

On macOS `app/mac/check.sh` and `app/update.sh` type into the window in front, and the terminal needs the right to do so. With `HANDS=1` a copy of the app presses its own keys: no right is needed, and it also runs over `ssh`.

`name.blood` holds the name, the command, the id and the version. The scripts read them from there. `built.sh` puts the commit into the next build. [NEWS.md](../app/NEWS.md) says what is new in each version.

The icon is drawn by `bun app/icon/draw.ts`.

## Times without a window

The main table of [docs/speed.md](speed.md) for your machine, about 2 minutes, macOS or Linux:

```sh
sh bench/all.sh my-numbers.md
```

Beside other programs, about 7 minutes: `sh bench/compare/run.sh`. [Its rules](../bench/compare/README.md).

The app beside whole editors, Linux only, about 45 minutes, no window on your screen: `CORES=8-11 sh bench/compare/editors/run.sh`. [Its rules](../bench/compare/README.md#whole-editors).

One part alone:

```sh
# fetches the texts
sh bench/texts.sh
sh bench/times.sh .deps/times

# or: table, lines, memory, open, view, find, hard, folds, blocks, answers,
# people, editor, crowd, key, notes, all
.deps/times .deps/texts lexers

# a file of your own
.deps/times .deps/texts file python FILE

# edits, wrap and find in diffs
.deps/times .deps/texts reviews

# diffs; patches of your own may follow
.deps/times .deps/texts changes
```

## Work, counted

`sh bench/work.sh` counts the instructions of a letter and of opening a file under Valgrind, and fails when one is over its limit. A busy machine gives the same numbers, so the job for Linux runs it on each change. Cases: a letter at the end and in the middle of one line of 4 MB, at one place, far apart and at 10,000 carets in 108,000 lines; a frame; opening these lines up to the first picture; all colors of 400 KB. A limit stands 14 to 22% above its count in that job. A case that fails or counts nothing fails too. If a change costs more on purpose, set it anew there.

## Times in a real window

On macOS. A window opens, takes the focus and gets keys and scrolling from the program itself. Each run stops after 60 s at most.

```sh
sh bench/build.sh .deps/stock

# do keys, mouse and trackpad do the right thing?
sh bench/run.sh ".deps/stock|check"

# an input method; with READER=1 the tree for screen readers
sh bench/run.sh ".deps/stock|people"
F="fling 1,fling 1,fling 1,fling 1"
FILE=a-long-file.ts sh bench/run.sh ".deps/stock|single 30,fast 250,steady 4,steady 4,$F,$F,resize 3" >.deps/times.txt
bun bench/report.ts .deps/times.txt

# the picture above
STREAM=docs/sample/answer.md sh bench/run.sh ".deps/stock|shot docs/demo.png"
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
