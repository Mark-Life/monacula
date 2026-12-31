# How fast it is

**Work for a frame or a key takes far less time than one refresh of a screen (16.7 ms), also in a file of a million lines.** Run it yourself:

```sh
sh bench/all.sh my-numbers.md
```

It needs Blood 0.0.28, Clang and git. It fetches the test texts, builds one program, runs it three times and prints the first two tables of this page. No window opens. On both machines here it took about 2 minutes or less, plus the first build: 40 s on the EPYC.

| Name here | Machine |
|---|---|
| M4 | MacBook Air M4, macOS 27.0.1, on power, Low Power Mode off |
| EPYC | AMD EPYC 9645, Linux, one core. A shared server with other work on it: a second run can differ by a third |

All numbers: 31 Dec 2026, Blood 0.0.28, unless a line says something else.

## Without a window

Lexers, millions of bytes a second, files of 0.3 to 0.5 MB. More is better:

| Lexer | M4, line by line | M4, whole text | EPYC, line by line | EPYC, whole text |
|---|---:|---:|---:|---:|
| TypeScript | 380 | 509 | 191 | 279 |
| JSON with comments | 804 | 1,727 | 439 | 1,113 |
| CSS | 347 | 589 | 174 | 343 |
| HTML (translated, not by hand) | 442 | 1,170 | 228 | 639 |

"Line by line" keeps the state after each line, as an editor needs it. "Whole text" is one call without states.

All else, median / slowest 1%. Less is better:

| What | M4 | EPYC |
|---|---:|---:|
| 1,000,000 lines: open, ready to draw | 1.5 ms / 1.5 ms | 2.4 ms / 3.2 ms |
| The same: first colors of a far screen | 8.00 µs / 14.4 µs | 388 µs / 467 µs |
| The same: all colors | 150 ms / 150 ms | 354 ms / 354 ms |
| 100,000 lines: open and all colors | 15.6 ms / 15.9 ms | 40.1 ms / 42.2 ms |
| A key at a random place, text and colors | 1.91 µs / 4.25 µs | 4.65 µs / 15.9 µs |
| Typing at one place, text and colors | 0.66 µs / 1.50 µs | 1.88 µs / 3.92 µs |
| A backtick in line 3: colors of the screen | 127 µs / 135 µs | 230 µs / 442 µs |
| The same: colors of all lines below | 15.4 ms / 16.0 ms | 34.5 ms / 45.0 ms |
| A piece of 20 bytes from a stream, text and colors | 0.62 µs / 1.33 µs | 1.44 µs / 3.66 µs |
| 1 MB in one line: a key in the middle, text and colors | 33.6 µs / 37.1 µs | 75.4 µs / 122 µs |
| 16 MB in one line: caret left at its end | 1.37 µs | 2.79 µs |
| The same: describe and lay out a frame | 6.37 µs | 52.6 µs |
| 1,000,000 lines: describe and lay out a frame | 51.9 µs / 66.7 µs | 97.7 µs / 213 µs |
| The same, long lines wrapped | 60.7 µs / 81.5 µs | 124 µs / 245 µs |
| A chat with 500 blocks of code: all heights and places after a piece | 92.4 µs / 97.1 µs | 212 µs / 390 µs |
| Find `return` in 1,000,000 lines, 116,161 hits | 7.2 ms / 7.8 ms | 14.8 ms / 17.0 ms |
| The same with the pattern `\w+\(`, 415,548 hits | 91.1 ms / 92.9 ms | 186 ms / 199 ms |
| One step of that | 193 µs / 215 µs | 365 µs / 517 µs |
| Diff of 10,000 lines, all changed, side by side: two texts to the first picture | 1.0 ms / 1.1 ms | 2.3 ms / 2.9 ms |
| Diff of 1,000,000 lines, one of 20 changed: compare | 102 ms / 105 ms | 265 ms / 327 ms |
| A frame at a far place in it | 113 µs / 146 µs | 261 µs / 425 µs |
| Patch of 1,000 files, 15 MB: first picture | 484 µs / 484 µs | 1.2 ms / 1.2 ms |

Memory: a new lexer engine takes 133 KB, once for all texts. A million lines, 48.9 MB, need 39.7 MB more for their colors.

"Slowest 1%" is the slowest of all where something ran fewer than 100 times: whole files, compares, all of a search.

## In a real window

M4, 60 Hz, a window of 1440 x 820 with three panes, 108,251 lines in the file and in the editor. From event to screen, median / slowest 1%, milliseconds:

| Input | Blood's `ui` by itself | With the loop of the demo |
|---|---:|---:|
| Single keys | 36.2 / 55.0 | 35.5 / 54.0 |
| Held key, 30 ms apart | 36.4 / 51.3 | 36.4 / 53.2 |
| Keys 8 ms apart | 81.1 / 97.7 | 39.6 / 59.9 |
| Steady scroll, 120 events a second | 81.8 / 91.2 | 49.6 / 57.9 |
| Flings | 59.4 / 94.8 | 46.9 / 55.2 |

The screen itself takes 16.7 to 33.3 ms of that: a frame is taken at one refresh and seen at the next. The loop: [DESIGN.md](../DESIGN.md#in-a-real-window).

Refreshes for which no new frame was ready, and the CPU time of the main thread for a frame, with the loop:

| What | Missed | CPU, median / slowest 1% |
|---|---:|---:|
| Steady scroll | 2 of 936 | 2.5 / 3.6 ms |
| Flings | 2 of 864 | 2.3 / 3.3 ms |
| Steady scroll, long lines wrapped | 0 of 468 | 2.8 / 4.6 ms |
| Steady scroll while text streams in | 0 of 234 | 4.4 / 5.1 ms |
| The window gets another size at each refresh | 15 of 1,072 | 5.1 / 6.7 ms |
| Diff of 1,006,725 lines, one of 20 changed: steady scroll | 1 of 702 | 3.0 / 9.3 ms |
| Patch of 1,974 files, 8.5 MB: steady scroll | 0 of 702 | 2.5 / 3.0 ms |
| A line of 1 MB in the editor, 400 lines of 64 KB beside it: steady scroll | **44 of 348** | 5.8 / 10.4 ms |
| Another theme at each refresh | **171 of 344** | 7.5 / 9.2 ms |

A frame without a window, with the time of the graphics system, three panes of 1440 x 900 in all at double resolution: 2.2 ms when nothing changes, 2.2 for typing, 2.4 for a new page, 2.3 for another theme, slowest 1% under 2.6. Our own part of it is 0.08 to 0.11 ms.

How to run it: [README](../README.md#times-in-a-real-window).

## In a browser

The demo as WebAssembly in Chrome without a window, 1440 x 900, about 200 frames, one run. Median / slowest 1% of the script and the calls to the canvas together. What Chrome does after that is not in it:

| What | M4 | EPYC |
|---|---:|---:|
| A typed letter | 2.4 / 3.1 ms | 2.7 / 4.2 ms |
| Wheel, 3 lines | 3.2 / 4.8 ms | 2.7 / 3.7 ms |
| First picture, from the first byte of the page | 81 ms | 109 ms |

## Very long lines

M4, one line of TypeScript, caret at its end, one run, medians:

| Line | First look | Left key | A letter, to its colors | Describe a frame |
|---|---:|---:|---:|---:|
| 1 MB, plain | 104 µs | 1.3 µs | 5.1 µs | 6.2 µs |
| 1 MB, tabs | 341 µs | 2.3 µs | 5.6 µs | 7.7 µs |
| 1 MB, one letter in five has an accent | 891 µs | 5.2 µs | 5.1 µs | 13.8 µs |
| 1 MB, Chinese | 843 µs | 5.0 µs | 23.2 µs | 14.5 µs |
| 1 MB, joined emoji | 3.3 ms | 16.6 µs | 5.9 µs | 37.1 µs |
| 16 MB, plain | 1.6 ms | 1.4 µs | 61.1 µs | 6.9 µs |
| 16 MB, tabs | 5.1 ms | 2.5 µs | 60.3 µs | 9.2 µs |
| 16 MB, one letter in five has an accent | 13.8 ms | 5.2 µs | 58.8 µs | 14.7 µs |
| 16 MB, Chinese | 12.3 ms | 6.8 µs | 38.8 µs | 18.0 µs |
| 16 MB, joined emoji | 47.5 ms | 16.0 µs | 60.9 µs | 36.8 µs |

## Against others

**[Pierre](https://github.com/pierrecomputer/pierre) 0.7.0,** the source of our lexers, as WebAssembly in Bun 1.5.0. M4, 30 Dec 2026, one run, another program than ours. So read a gap under 10% as none:

| | Pierre | Monacula |
|---|---:|---:|
| TypeScript, whole text | 370 MB/s | 509 MB/s |
| JSON | 1,205 MB/s | 1,727 MB/s |
| CSS | 415 MB/s | 589 MB/s |
| HTML | **1,373 MB/s** | 1,170 MB/s |
| 100,000 lines: open and color | 31 ms | 15.6 ms |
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
| Core and add-on, 192 languages | 1.87 MB | 3.3 s | 20.8 s |

## How it is measured

- Each number in the first tables is the middle one of three runs. A run gives the median and the slowest 1% of 20 to 4,000 single times, but fewer for work on whole files: 9 for 100,000 lines, 5 for a search, 3 for the compare of a million lines, 1 for all colors of a million lines and for the patch.
- The texts are the test files of Pierre, repeated until they have the length. So a million lines hold few different states, and the caches of the processor know the text well.
- "Describe and lay out a frame" ends where the graphics system begins.
- In a window the program sends keys and scrolling to itself. The end is the time that macOS gives for the frame. So the keyboard, the way through the system and the light of the screen are not in it.
- Builds that are compared run in turns, never one after the other. Without that, a difference of a few percent says nothing.

## Limits

- One MacBook and one server. No Intel Mac, no Windows, no Linux with a screen, no 120 Hz.
- **The order of the code in the program matters.** With 97 functions more in `colors`, one build was 8% slower in TypeScript and up to 20% in JSON through `Code`, though the lexers alone were as fast. The cause is known, the fix not in yet.
- **Many very long lines** in view cost too much for each frame: the row in bold above.
- On another day the delays in the window were one refresh shorter for steady scroll, with the same builds. We do not know why.
- HTML, Markdown, Rust and all others that are not JSON, TypeScript, JavaScript, Python, shell or CSS use translated lexers. They are slower than those by hand.
