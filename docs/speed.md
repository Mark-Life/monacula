# How fast it is

**A new picture takes 2 to 5 ms of work on a MacBook Air M4, also in a file of a million lines. A refresh of the screen has 16.7 ms.** Slower: many very long lines, see [Limits](#limits). Run it yourself:

```sh
sh bench/all.sh my-numbers.md
```

It needs Blood 0.0.28, Clang, git and curl. It fetches the test texts, builds one program, runs it three times and prints the first two tables of this page. No window opens. On both machines here it took about 2 minutes or less, plus the first build: 40 s on the EPYC.

| Name here | Machine |
|---|---|
| M4 | MacBook Air M4, macOS 27.0.1, on power, Low Power Mode off |
| EPYC | AMD EPYC 9645, Linux, one core. A shared server with other work on it: from one run to the next a single row can differ by a factor of 3 |

All numbers of Monacula: 31 Dec 2026, Blood 0.0.28, commit `5c646c6`. After it only texts changed. The table of diffs against others is older.

## Without a window

Lexers, millions of bytes a second, files of 0.1 to 0.5 MB. More is better:

| Lexer | M4, line by line | M4, whole text | EPYC, line by line | EPYC, whole text |
|---|---:|---:|---:|---:|
| TypeScript | 383 | 515 | 201 | 292 |
| JSON with comments | 793 | 1,734 | 458 | 1,198 |
| CSS | 350 | 596 | 200 | 393 |
| Python | 592 | 1,052 | 274 | 549 |
| Shell | 513 | 880 | 280 | 521 |
| HTML, translated | 443 | 1,192 | 244 | 738 |
| Rust, translated | 217 | 402 | 125 | 248 |
| Markdown chat with code, translated | 227 | 337 | 112 | 209 |

"Line by line" keeps the state after each line, as an editor needs it. "Whole text" is one call without states. "Translated" means made by a program from the lexers of Pierre; the others are written by hand. The Markdown is an answer of a chat with four fences of code, 100 times.

All else, median / slowest 1%. Less is better:

| What | M4 | EPYC |
|---|---:|---:|
| 1,000,000 lines: open, ready to draw | 1.5 ms / 1.5 ms | 2.4 ms / 2.8 ms |
| The same: first colors of a far screen | 8.12 µs / 13.2 µs | 414 µs / 491 µs |
| The same: all colors | 147 ms / 147 ms | 298 ms / 298 ms |
| 100,000 lines: open and all colors | 15.4 ms / 15.6 ms | 33.7 ms / 40.6 ms |
| A key at a random place, text and colors | 1.91 µs / 3.95 µs | 4.17 µs / 15.7 µs |
| Typing at one place, text and colors | 0.66 µs / 1.41 µs | 1.29 µs / 2.66 µs |
| A backtick in line 3: colors of the screen | 126 µs / 135 µs | 223 µs / 435 µs |
| The same: colors of all lines below | 15.4 ms / 16.0 ms | 29.9 ms / 36.7 ms |
| A piece of 20 bytes from a stream, text and colors | 0.58 µs / 1.29 µs | 1.28 µs / 2.84 µs |
| 1 MB in one line: a key in the middle, text and colors | 34.0 µs / 37.2 µs | 76.9 µs / 108 µs |
| 16 MB in one line: caret left at its end | 1.33 µs | 1.92 µs |
| The same: describe and lay out a frame | 6.45 µs | 16.1 µs |
| 1,000,000 lines: describe and lay out a frame | 49.3 µs / 66.1 µs | 129 µs / 198 µs |
| The same, long lines wrapped | 60.2 µs / 80.4 µs | 123 µs / 239 µs |
| A chat with 500 blocks of code: all heights and places after a piece | 87.6 µs / 92.8 µs | 167 µs / 297 µs |
| Find `return` in 1,000,000 lines, 116,161 hits | 7.2 ms / 7.7 ms | 15.4 ms / 18.7 ms |
| The same with the pattern `\w+\(`, 415,548 hits | 89.0 ms / 91.0 ms | 176 ms / 193 ms |
| One step of that | 187 µs / 213 µs | 349 µs / 507 µs |
| Diff of 10,000 lines, all changed, side by side: two texts to the first picture | 1.0 ms / 1.1 ms | 2.1 ms / 2.6 ms |
| Diff of 1,000,000 lines, one of 20 changed: compare | 101 ms / 104 ms | 279 ms / 351 ms |
| A frame at a far place in it | 112 µs / 145 µs | 285 µs / 451 µs |
| Patch of 1,000 files, 15 MB: first picture | 482 µs / 482 µs | 1.0 ms / 1.0 ms |

Memory: a new lexer engine takes 133 KB, once for all texts. A million lines, 48.9 MB, need 39.7 MB more for their colors.

"Slowest 1%" is the slowest of all where something ran fewer than 100 times: whole files, compares, all of a search.

## In a real window

M4, 60 Hz, a window of 1440 x 820 with three panes, 108,251 lines in the file and in the editor. From event to screen, median / slowest 1%, milliseconds:

| Input | Blood's `ui` by itself | With the loop of the demo |
|---|---:|---:|
| Single keys | 36.9 / 51.9 | 36.0 / 53.9 |
| Held key, 30 ms apart | 34.9 / 44.5 | 33.8 / 63.4 |
| Keys 8 ms apart | 72.8 / 81.4 | 38.1 / 59.9 |
| The same while text streams in | 72.9 / 80.9 | 53.5 / 71.6 |
| Steady scroll, 120 events a second | 81.7 / 91.2 | 49.6 / 57.9 |
| Flings | 59.4 / 86.5 | 46.9 / 59.4 |
| Steady scroll over very long lines | 74.6 / 91.2 | 49.5 / 74.5 |

The screen itself takes 16.7 to 33.3 ms of that: a frame is taken at one refresh and seen at the next. The loop: [DESIGN.md](../DESIGN.md#in-a-real-window).

Refreshes for which no new frame was ready, and the CPU time of the main thread for a frame:

| What | Missed, `ui` by itself | Missed, with the loop | CPU, with the loop, median / slowest 1% |
|---|---:|---:|---:|
| Keys 8 ms apart | 0 of 226 | 1 of 226 | 2.2 / 2.9 ms |
| Steady scroll | 0 of 936 | 0 of 936 | 2.3 / 3.3 ms |
| Flings | 0 of 864 | 1 of 864 | 2.2 / 3.0 ms |
| The window gets another size at each refresh | 6 of 359 | 5 of 357 | 5.1 / 6.6 ms |
| Another theme at each refresh | 0 of 346 | **171 of 346** | 7.2 / 9.0 ms |
| Long lines wrapped: keys 8 ms apart | 0 of 113 | 0 of 113 | 2.5 / 3.2 ms |
| Long lines wrapped: steady scroll | 0 of 234 | 0 of 234 | 2.4 / 3.1 ms |
| Long lines wrapped: flings | 0 of 432 | 4 of 432 | 2.4 / 3.4 ms |
| Text streams in: keys 8 ms apart | 0 of 113 | 5 of 113 | 4.0 / 5.3 ms |
| Text streams in: steady scroll | 0 of 234 | 1 of 234 | 3.9 / 4.3 ms |
| Text streams in: flings | 0 of 432 | 4 of 431 | 4.0 / 5.0 ms |
| Diff of 1,006,725 lines, one of 20 changed: steady scroll | 0 of 468 | 0 of 467 | 3.2 / 9.7 ms |
| The same: flings | 0 of 432 | 1 of 431 | 2.5 / 3.1 ms |
| Patch of 1,974 files, 8.5 MB: steady scroll | 0 of 468 | 0 of 468 | 2.6 / 3.1 ms |
| The same: flings | 0 of 432 | 1 of 432 | 1.9 / 2.6 ms |
| Very long lines: keys 8 ms apart | 0 of 226 | **46 of 226** | 6.4 / 12.5 ms |
| Very long lines: steady scroll | 0 of 468 | **42 of 468** | 5.5 / 10.0 ms |

"Very long lines": one of 1 MB in the editor, and 400 of 64 KB beside it.

**The loop pays for the shorter delay with missed refreshes.** `ui` by itself has up to three frames that wait, and they cover for a slow one. The loop starts each frame as late as fits, so one that takes longer than the last is too late.

A frame without a window, with the time of the graphics system, three panes of 1440 x 900 in all at double resolution: 2.2 ms when nothing changes, 2.2 for typing, 2.5 for a new page, 2.4 for another theme, slowest 1% up to 2.7 (the middle one of three runs). Our own part of it is 0.08 to 0.13 ms.

How to run it: [README](../README.md#times-in-a-real-window).

## In a browser

The demo as WebAssembly in Chrome without a window, 1440 x 900, about 200 frames, the second of two runs. Median / slowest 1% of the script and the calls to the canvas together. What Chrome does after that is not in it:

| What | M4 | EPYC |
|---|---:|---:|
| A typed letter | 2.4 / 4.0 ms | 2.9 / 4.1 ms |
| Wheel, 3 lines | 3.0 / 5.2 ms | 2.8 / 4.4 ms |
| First picture, from the first byte of the page | 87 ms | 123 ms |

## Very long lines

M4, one line of TypeScript, caret at its end, one run, medians. The first look is one single time:

| Line | First look | Left key | A letter, text and pane | Its colors | Describe a frame |
|---|---:|---:|---:|---:|---:|
| 1 MB, plain | 224 µs | 1.4 µs | 5.0 µs | 5.8 µs | 6.3 µs |
| 1 MB, tabs | 341 µs | 2.6 µs | 7.7 µs | 5.6 µs | 8.4 µs |
| 1 MB, one letter in five has an accent | 948 µs | 5.3 µs | 12.7 µs | 5.7 µs | 14.3 µs |
| 1 MB, Chinese | 811 µs | 4.8 µs | 11.8 µs | 22.2 µs | 13.8 µs |
| 1 MB, joined emoji | 3.2 ms | 16.2 µs | 34.6 µs | 5.6 µs | 36.2 µs |
| 16 MB, plain | 1.7 ms | 1.4 µs | 38.8 µs | 60.2 µs | 7.5 µs |
| 16 MB, tabs | 5.5 ms | 2.5 µs | 51.9 µs | 60.3 µs | 8.6 µs |
| 16 MB, one letter in five has an accent | 15.2 ms | 5.6 µs | 47.2 µs | 58.3 µs | 15.0 µs |
| 16 MB, Chinese | 13.2 ms | 6.7 µs | 49.7 µs | 39.2 µs | 17.9 µs |
| 16 MB, joined emoji | 51.4 ms | 16.1 µs | 67.0 µs | 60.3 µs | 36.6 µs |

## Against others

**[Pierre](https://github.com/pierrecomputer/pierre) 0.7.0,** the source of our lexers, as WebAssembly in Bun 1.5.0. M4, 30 Dec 2026, one run, another program than ours. So read a gap under 10% as none:

| | Pierre | Monacula |
|---|---:|---:|
| TypeScript, whole text | 370 MB/s | 515 MB/s |
| JSON | 1,205 MB/s | 1,734 MB/s |
| CSS | 415 MB/s | 596 MB/s |
| HTML | **1,373 MB/s** | 1,192 MB/s |
| 100,000 lines: open and color | 31 ms | 15.4 ms |
| A backtick in line 3: color all below | 23 ms | 15.4 ms |
| Edit again and again at one place | 0.61 µs | 0.66 µs |

**Diffs,** EPYC, milliseconds. Git 2.47.3 reads the files too, less the 2.7 ms it needs for two empty ones. imara-diff 0.2.0 is in Rust, histogram and its clean-up:

| Texts | Monacula | git | imara-diff | Blood's `diff` |
|---|---:|---:|---:|---:|
| 100,000 lines, 3 changed | 0.17 to 0.26 | 67 | 22 | 0.13 to 0.19 |
| 1,000,000 lines, 1,000 changes | 16 to 17 | 907 | 428 | 129 to 143 |
| 500,000 lines, each one changed | 75 to 85 | 437 | 119 | **36 to 42** |

This table and that of Pierre come from programs that are not in this repo.

## Program size

An app that only colors a file, M4, build from an empty cache, 3 runs, median:

| App | Program | Build | CPU time of the build |
|---|---:|---:|---:|
| No highlighter | 0.19 MB | 0.3 s | 0.5 s |
| Core, 40 languages | 0.96 MB | 2.1 s | 9.9 s |
| Core and add-on, 192 languages | 1.87 MB | 3.4 s | 20.9 s |

## How it is measured

- Each number in the first tables is the middle one of three runs. A run gives the median and the slowest 1% of 20 to 4,000 single times, but fewer for work on whole files: 9 for 100,000 lines, 5 for a search, 3 for the compare of a million lines, 1 for all colors of a million lines and for the patch.
- The texts are the test files of Pierre, for the lexers also one file each of [click](https://github.com/pallets/click), [nvm](https://github.com/nvm-sh/nvm) and [serde_json](https://github.com/serde-rs/json). For the larger texts they are repeated until they have the length. So a million lines hold few different states, and the caches of the processor know the text well.
- "Describe and lay out a frame" ends where the graphics system begins.
- In a window the program sends keys and scrolling to itself. The end is the time that macOS gives for the frame. So the keyboard, the way through the system and the light of the screen are not in it.
- Builds that are compared run in turns, never one after the other. Without that, a difference of a few percent says nothing.

## Limits

- One MacBook and one server. No Intel Mac, no Windows, no Linux with a screen, no 120 Hz.
- **The order of the code in the program matters.** With 97 functions more in `colors`, one build was 8% slower in TypeScript and up to 20% in JSON through `Code`, though the lexers alone were as fast. The cause is known, the fix not in yet.
- **Many very long lines** in view: with the loop 1 in 5 refreshes has no new frame for fast keys and 1 in 11 for steady scroll. `ui` by itself misses none, but shows them later. A frame there takes too much CPU time.
- **Another theme at each refresh:** the loop of the demo misses every second one, `ui` by itself none. Such a press with Command also goes through the menus of macOS, which takes time. We did not measure how much of it that explains.
- **Patterns made to be slow,** such as `a.*?z|a` in 200 KB of `a`: a step of the search takes up to 0.8 ms on the M4 and 2.1 ms on the EPYC (slowest 1%), single ones up to 0.9 and 11.5 ms. Run it: `.deps/times .deps/texts hard`.
- On another day the delays in the window were one refresh shorter for steady scroll, with the same builds. We do not know why.
- **Languages without a lexer by hand** use translated ones: HTML, Markdown, Rust and all others that are not JSON, TypeScript, JavaScript, Python, shell or CSS. Line by line Rust and Markdown reach under 60% of the speed of TypeScript.
