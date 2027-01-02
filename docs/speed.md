# How fast it is

**To draw a frame takes 2 to 5 ms of work on a MacBook Air M4, even in a file of a million lines. A 60 Hz screen leaves 16.7 ms for each frame.** Where it is slow: [Limits](#limits). To measure it yourself:

```sh
sh bench/all.sh my-numbers.md
```

You need Blood 0.0.28, Clang, git and curl. The script downloads the test texts, builds one program, runs it three times and prints the first two tables of this page. No window opens. On both machines below it took 2 minutes or less, plus the first build: 40 s on the EPYC.

| Name on this page | Machine |
|---|---|
| M4 | MacBook Air M4, macOS 27.0.1, on power, Low Power Mode off |
| EPYC | AMD EPYC 9645, Linux, one core. It is a shared server with other work on it, so a single row can differ by a factor of 3 between runs |

All numbers of Monacula are with Blood 0.0.28. Each part says when the M4 was measured; where it does not, it was on 31 Dec 2026 or 1 Jan 2027, at the commit of that time. The M4 columns of the next two tables: 2 Jan 2027, commit `0bab8bd`. Where this commit stands, checks and docs had changes on top, the measured code had none. On 2 Jan an app of its owner ran beside the measurements; the load of the whole machine was 1.7 to 5.9 on its 10 cores. The EPYC, if nothing else is said: 31 Dec 2026. The EPYC columns of the next two tables: commit `fad9e64`. The row with 1 MB in one line: 2 Jan, where the version before took 114 µs / 144 µs in the same hour. All else on the EPYC: commit `3b98e8a`, before Markdown, Rust, Go and Blood had lexers of our own. There the table "Edits, wrap and find in a diff" is of commit `3fe1f5b`.

Blood follows its compiler since `bf112fd`, and that costs a few percent. One call less in its loop has won a part of it back. Time for a file, in ms:

| File, machine | Before the new rules | With them | Now |
|---|---:|---:|---:|
| 1.6 MB of Blood, M4 | 4.03 | 4.20 | 4.16 |
| The same, EPYC | 6.58 | 7.03 | 6.77 |
| `std/tasks.blood`, 217 KB, M4 | 0.389 | 0.421 | 0.407 |
| The same, EPYC | 0.542 | 0.597 | 0.585 |

M4: one build of each, 16 rounds in turns, the middle one of the fastest passes. "Now" was the faster one in 13 of 16 rounds, for both files. EPYC: there one build says nothing, as the order of its functions moves it more than this. So each version was linked with its functions in 6 orders, 8 rounds in turns; the number is the median of the 6. For the 1.6 MB the 6 orders took 6.74 to 7.26 ms with the new rules, and 6.71 to 6.87 now. For `tasks.blood` they overlap: 0.581 to 0.603 and 0.581 to 0.602.

## Without a window

Lexers, millions of bytes a second, files of 0.1 to 0.5 MB (Blood 36 KB). More is better:

| Lexer | M4, line by line | M4, whole text | EPYC, line by line | EPYC, whole text |
|---|---:|---:|---:|---:|
| TypeScript | 377 | 513 | 192 | 290 |
| JSON with comments | 828 | 1,788 | 404 | 1,144 |
| CSS | 343 | 605 | 201 | 416 |
| Python | 584 | 1,089 | 334 | 642 |
| Shell | 519 | 914 | 270 | 499 |
| Rust | 467 | 769 | 266 | 463 |
| Go | 500 | 872 | 275 | 489 |
| Blood | 393 | 539 | 184 | 262 |
| Markdown chat with code | 315 | 347 | 150 | 202 |
| HTML | 874 | 1,800 | 262 | 774 |

"Line by line" keeps the state after each line, as an editor needs it. "Whole text" is one call without states. Our own lexers are written by AI agents; "translated" means made by a program from those of Pierre. On the EPYC the row HTML is still of the translated one. The Markdown is an answer of a chat with four fences of code, 100 times.

Our own lexers against the translated ones they replace, EPYC, line by line, old and new in turns, nine rounds, the fastest pass:

| Real files | Times as fast |
|---|---:|
| Rust: 4 files | 1.9 to 2.2 |
| Go: 3 files | 1.9 to 2.1 |
| Blood: 2 files | 2.7 |
| Markdown: 5 documents | 1.9 to 2.5 |
| Markdown: an answer of a chat with fences of code | 1.4 |

The next seven, the same way, but each version in four builds with its functions in other orders, three rounds each. For each build the fastest pass, of the four the middle one:

| Real files | Before | Now | Times as fast |
|---|---:|---:|---:|
| HTML: 3 pages, 1 to 485 KB | 220 to 418 | 588 to 905 | 2.0 to 2.7 |
| HTML: a page that is mostly script | 168 | 188 | 1.1 |
| C: 3 files, 121 to 294 KB | 170 to 269 | 351 to 534 | 2.0 to 2.1 |
| C++: 3 files, 49 to 199 KB | 148 to 201 | 325 to 447 | 2.1 to 2.2 |
| Java: 3 files, 49 to 170 KB | 210 to 260 | 454 to 578 | 2.2 |
| C#: 3 files, 17 to 94 KB | 174 to 209 | 410 to 474 | 2.3 to 2.4 |
| YAML: 5 files, 2 to 300 KB | 184 to 487 | 389 to 1,064 | 2.1 to 2.3 |
| SQL: 3 files, 50 to 122 KB | 134 to 213 | 286 to 423 | 2.0 to 2.1 |

"Before" and "Now" in millions of bytes a second. The page of 1 KB takes 1 to 3 µs now, so its 2.7 is rough. The files are those of `colors/tools/real.sh` and a few more of the same projects. In the same runs TypeScript, JSON, CSS, Python, shell, Rust, Go, Blood and Markdown were 1.00 to 1.05 times as fast as before. Vue, PHP, Kotlin and TOML, all translated at that time: 0.97 to 1.04.

On the M4, 1 Jan 2027, nine rounds in turns, the fastest pass: C 1.8 to 2.0, C++ and Java 2.2 to 2.3, C# 2.1 to 2.4, YAML 2.2, SQL 2.0 to 2.1, HTML 2.0 to 2.1, a page that is mostly script 1.1. All others 0.95 to 1.09.

Twelve more, both machines. EPYC: four builds each, three rounds, the middle build. M4: one build each, nine rounds, the fastest pass. Millions of bytes a second:

| Real files | EPYC before | EPYC now | Times as fast | M4 before | M4 now | Times as fast |
|---|---:|---:|---:|---:|---:|---:|
| Vue: 4 files, 11 to 93 KB | 138 to 186 | 148 to 206 | 1.0 to 1.2 | 223 to 305 | 244 to 338 | 1.1 to 1.25 |
| Svelte: 4 files, 14 to 186 KB | 155 to 189 | 201 to 226 | 1.2 to 1.3 | 252 to 319 | 331 to 384 | 1.15 to 1.3 |
| Astro: 2 KB | 134 | 207 | 1.5 | 207 | 326 | 1.6 |
| PHP: 2 files, 64 and 70 KB | 233 to 238 | 436 to 439 | 1.8 to 1.9 | 336 to 339 | 677 to 681 | 2.0 |
| Kotlin: 2 files, 44 and 152 KB | 294 to 314 | 629 to 647 | 2.1 | 419 to 449 | 917 to 967 | 2.2 |
| Swift: 2 files, 10 and 76 KB | 165 to 350 | 365 to 712 | 2.0 to 2.2 | 230 to 499 | 569 to 1,099 | 2.2 to 2.5 |
| Ruby: 2 files, 67 and 72 KB | 193 to 202 | 464 to 465 | 2.3 to 2.4 | 285 to 293 | 695 to 714 | 2.4 to 2.5 |
| TOML: 8 KB | 257 | 429 | 1.7 | 351 | 643 | 1.8 |
| Lua: 79 KB | 189 | 399 | 2.1 | 282 | 583 | 2.1 |
| Dockerfile: 17 KB | 190 | 385 | 2.0 | 299 | 559 | 1.9 |
| XML: 29 KB | 329 | 532 | 1.6 | 460 | 783 | 1.7 |
| A patch: 21 KB | 480 | 720 | 1.5 | 773 | 1,305 | 1.7 |

In Vue and Svelte the scripts and styles had our own lexers before, so a file that is mostly script gains least: a Vue file with 1,860 lines of script in 2,200 is 1.04 to 1.06 times as fast. The older lexers did not change: 0.95 to 1.01 on the EPYC, 0.96 to 1.02 on the M4. Without `@inline(never)` on `long_space_end` the M4 takes the same time, also for Blood: middle ones of 20 rounds differ by at most 1 µs in 44.

A piece of 20 bytes more of that answer, text and colors: 1.38 µs, before 1.60. In a document of plain Markdown: 0.81 µs, before 1.07. Medians of 6 rounds.

All else, median / slowest 1%. Less is better:

| What | M4 | EPYC |
|---|---:|---:|
| 1,000,000 lines: open, ready to draw | 1.5 ms / 1.6 ms | 1.9 ms / 2.4 ms |
| The same: first colors of a far screen | 8.50 µs / 12.9 µs | 298 µs / 384 µs |
| The same: all colors | 150 ms / 150 ms | 323 ms / 323 ms |
| 100,000 lines: open and all colors | 15.7 ms / 16.1 ms | 32.5 ms / 38.0 ms |
| A key at a random place, text and colors | 1.25 µs / 3.50 µs | 4.00 µs / 13.9 µs |
| Typing at one place, text and colors | 0.45 µs / 0.87 µs | 1.21 µs / 2.55 µs |
| A backtick in line 3: colors of the screen | 132 µs / 141 µs | 224 µs / 427 µs |
| The same: colors of all lines below | 16.1 ms / 16.3 ms | 32.7 ms / 44.3 ms |
| A piece of 20 bytes from a stream, text and colors | 0.50 µs / 1.12 µs | 1.23 µs / 3.25 µs |
| 1 MB in one line: a key in the middle, text and colors | 45.7 µs / 49.4 µs | 56.3 µs / 89.2 µs |
| 16 MB in one line: caret left at its end | 1.45 µs | 2.25 µs |
| The same: describe and lay out a frame | 8.75 µs | 28.9 µs |
| 1,000,000 lines: describe and lay out a frame | 51.6 µs / 65.2 µs | 93.3 µs / 183 µs |
| The same, long lines wrapped | 56.0 µs / 76.5 µs | 129 µs / 247 µs |
| A chat with 500 blocks of code: all heights and places after a piece | 62.0 µs / 70.9 µs | 191 µs / 478 µs |
| Find `return` in 1,000,000 lines, 116,161 hits | 7.5 ms / 8.0 ms | 15.9 ms / 16.9 ms |
| The same with the pattern `\w+\(`, 415,548 hits | 91.8 ms / 96.3 ms | 178 ms / 186 ms |
| One step of that | 196 µs / 221 µs | 349 µs / 497 µs |
| Diff of 10,000 lines, all changed, side by side: two texts to the first picture | 1.0 ms / 1.1 ms | 2.2 ms / 2.6 ms |
| Diff of 1,000,000 lines, one of 20 changed: compare | 99.1 ms / 102 ms | 248 ms / 293 ms |
| A frame at a far place in it | 111 µs / 146 µs | 252 µs / 405 µs |
| Patch of 1,000 files, 15 MB: first picture | 518 µs / 518 µs | 911 µs / 911 µs |

Since `bc9a542` a key costs less. EPYC, 100,000 lines, old and new in turns, four rounds: at a random place 4.0 to 4.4 µs before and 3.1 to 3.6 now, typing at one place 1.27 to 1.32 before and 0.88 to 1.0 now. Opening, all colors and the long lines take the same. On the M4 a key at a random place took 1.95 µs on 31 Dec and takes 1.25 now, typing at one place 0.66 and 0.45.

**One very long line got slower and is fast again.** A letter at the end of 16 MB took 38.4 µs on the M4 on 31 Dec and 89.7 on 2 Jan. The cause: the line keeps the state of the lexer at about 2,000 places, each with room for all our lexers. With each new lexer these grew, from 824 to 1,464 bytes, and every letter moved them all. Now one place takes 104 bytes, and a letter moves none. EPYC, 2 Jan 2027, commit `ea153ce` and now in turns, medians of 3 rounds, µs:

| One line of plain TypeScript | 1 MB before | 1 MB now | 16 MB before | 16 MB now |
|---|---:|---:|---:|---:|
| A letter at its end | 8.6 | 3.6 | 106 | 3.3 |
| A letter in the middle, always at one place | 8.0 | 2.5 | 103 | 4.2 |
| The same with its colors | 156 | 18.7 | 446 | 54.1 |
| A letter anywhere in the line | 12.2 | 6.3 | 246 | 39.1 |
| The same with its colors | 114 | 43.0 | 1,089 | 221 |
| A frame | 12.8 | 11.9 | 17.3 | 11.8 |
| All colors when opened | 12.5 ms | 12.1 ms | 202 ms | 145 ms |

The colors of a letter at the end took 12.7 µs in 1 MB before and 19.9 now, and 255 and 3.9 in 16 MB. That depends on how far the last kept place is: in ten lines of about 1 MB, one some hundred bytes longer than the other, a letter with its colors took 213,000 to 1,141,000 instructions before and 74,000 to 289,000 now. **What stays:** a change that makes more or fewer tokens in the middle moves the tokens behind it. In 16 MB the slowest such letter took 1.3 ms, before 3.2. The M4 was not measured again yet: its numbers on this page are from before this. `bench/work.sh` [counts the work of a letter](checks.md#work-counted) in CI, so this cannot come back unseen.

Memory: a new lexer engine takes 133 KB, once for all texts. A million lines, 48.9 MB, need 39.7 MB more for their colors.

"Slowest 1%" is the slowest of all where something ran fewer than 100 times: whole files, compares, all of a search.

### Many carets, and replace

`times editor`: 100,000 lines of TypeScript, 10,000 carets, ms, medians of 5 to 11. M4: 2 Jan 2027, commit `e5ad62a`, the middle one of three runs; EPYC: one run.

| What | M4 | EPYC |
|---|---:|---:|
| A letter | 0.65 | 1.7 |
| Its colors, a step | 0.29 | 0.93 |
| A frame | 0.09 | 0.25 |
| Backspace | 1.9 | 4.7 |
| Left | 2.4 | 5.6 |
| Undo | 2.4 | 9.0 |
| Redo | 2.7 | 9.1 |
| Paste, a line for each | 1.6 | 5.3 |
| A bracket with the one that closes it | 2.5 | 7.8 |
| Tab | 4.2 | 12.1 |
| Down | 9.5 | 17.5 |
| Shift and a word | 8.1 | 18.4 |
| Comments | 9.4 | 23.0 |
| Enter | 9.3 | 27.1 |
| A drag over columns of 10,000 rows | 4.0 | 6.9 |
| All same words | 0.94 | 3.7 |
| Undo past 9,000 changes of others | 0.91 | 2.1 |
| These changes, told at once | 0.08 | 0.17 |
| The same, told one by one, for all of them | 544 | 1009 |

A letter at 10,000 carets with its first step of colors and a frame takes 2.7 ms on the EPYC. In instructions, with the colors of all these lines: 61% are colors, as each of the 10,000 lines is read and lexed again, 36% the change of the text with its undo, 3% the frame. Lines close to each other are now read together: 98.3 million instructions before, 79.7 now. A step of colors went from 0.78 to 0.70 ms, old and new in turns, the rest takes the same.

With 10,000 carets a slow command misses a refresh of 16.7 ms on the EPYC, on the M4 none here does; its colors and the frame come on top.

Replace all, 100,000 hits in 100,000 lines, ms, medians of 9, M4 / EPYC:

| Replace all | All steps before | Slowest step | The change | Undo |
|---|---:|---:|---:|---:|
| Words | 1.2 / 1.6 | 0.78 / 1.3 | 3.9 / 10.0 | 4.8 / 12.9 |
| Words, upper and lower case kept | 7.5 / 12.5 | 1.1 / 2.6 | 4.1 / 11.0 | 4.8 / 14.6 |
| A pattern with a group | 37.0 / 90.7 | 0.98 / 1.7 | 4.6 / 12.8 | 4.9 / 16.3 |

One caret, 10,000 lines, M4: a letter through `Editor`, with undo, 1.8 µs, a bracket 2.0 µs, text and pane without colors. The same runs.

### Edits, wrap and find in a diff

`times reviews`: two texts of 100,000 lines with 1,000 changes, side by side, then a patch of 1,000 files, 15 MB. Milliseconds, median / slowest 1%, the middle one of three runs, M4 2 Jan 2027, EPYC 31 Dec 2026:

| What | M4 | EPYC |
|---|---:|---:|
| A letter, rows | 0.02 / 0.03 | 0.05 / 0.12 |
| The same with colors and the frame | 0.13 / 0.25 | 0.33 / 0.67 |
| The same, long lines wrapped | 0.18 / 0.30 | 0.42 / 0.76 |
| The same, not wrapped, a search on, 11,745 hits | 0.16 / 0.23 | 0.33 / 0.60 |
| 20,000 changes, with colors and the frame | 0.22 / 0.32 | 0.47 / 0.86 |
| The same, a search on, 13,787 hits | 0.24 / 0.34 | 0.52 / 0.84 |
| Reject all 1,000 changes, with the frame | 1.6 / 1.6 | 5.6 / 6.3 |
| Undo of it, with the frame | 1.0 / 1.1 | 3.5 / 5.5 |
| Reject all 20,000 changes, with the frame | 12.1 / 12.2 | 29.5 / 35.5 |
| Undo of it, with the frame | 4.4 / 4.5 | 13.6 / 17.3 |
| Paste 100,000 other lines: right rows, with the frame | 4.2 / 4.5 | 6.6 / 6.9 |
| The comparison after it, in another thread | 25 / 25 | 52 / 57 |
| Its result comes in, with the frame | 1.1 / 1.2 | 3.0 / 3.4 |
| Patch of 1,000 files: wrap on, with the frame | 0.90 / 1.0 | 2.3 / 3.1 |
| One step that counts the other rows, with the frame | 0.79 / 0.85 | 1.7 / 2.5 |
| All of these steps | 98 / 101 | 235 / 252 |
| The same, wrapped: a frame three lines on | 0.10 / 0.26 | 0.24 / 0.65 |
| Find `return` in it, 26,900 hits, all steps with their frames | 34 / 123 | 107 / 404 |
| One step of it, with the frame | 0.18 / 0.94 | 0.55 / 2.9 |
| To the next hit, with the frame | 0.11 / 0.21 | 0.33 / 0.68 |

Many carets where long lines wrap: 30,000 carets in 20 MB with lines of 31 KB, Down in one call, EPYC 9645, middle of 3: 0.10 s in code (0.30 s before), 0.18 s with Japanese in it (0.60 s), 0.50 s with joined emoji (5.4 s). End: 0.10 s (0.60 s). On the M4, 2 Jan 2027, Down takes 0.05, 0.11 and 0.27 s. `times FOLDER crowd`.

A letter in one wrapped line of 1 MB, M4, charging, 1 Jan 2027, medians of 5 runs in turns: 36.7 µs before places were points, 39.0 µs since then, 38.9 µs now. The 2.4 µs are paid once after another width or place, when the rows are laid out anew. 200,000 letters one after the other at one width: 26.3 and 26.8 µs. Left as it is.

A frame three lines on, against the version without edits, 10 rounds in turns, medians in µs:

| Diff | M4 before | M4 now | EPYC before | EPYC now |
|---|---:|---:|---:|---:|
| 100,000 lines | 104.9 | 100.6 | 228 | 213 |
| 1,000,000 lines | 108.5 | 103.2 | 249 | 212 |

A piece of 20 bytes of a patch that arrives, without its frame, takes longer: 0.66 µs on the M4, before 0.58.

### A language server

`.deps/servers-check --times` (`tools/servers/times.blood`): the demo without a window, 20,000 lines of TypeScript, 5,000 problems of the server. EPYC, 3 runs, in turns with the version before names; the middle run of each:

| A key at a random place, with all that the client does in that turn | Median | Slowest 1% |
|---|---:|---:|
| Before | 8.4 µs | 37 µs |
| Now | 8.2 µs | 38 µs |
| Now, with 80,000 names of the server as colors | 72.1 µs | 136 µs |

The M4, on power, 3 runs, now: 5.0 µs / 23 µs, and with the names 43.3 µs / 62 µs.

Most of the last row is laying the names over each line on screen again. The slowest turn while 80,000 names and 5,000 problems come takes 2.3 to 2.5 ms.

At rest, a window of the demo under X11 with typescript-language-server connected, 20 s, three runs before and four now, one of them with names on, EPYC with a Vulkan driver without a graphics card:

| Wakes a second | Before | Now |
|---|---:|---:|
| Thread of the window | 153 to 164 | 5 to 10, one turn |
| Thread of the server | 51 | 1 |
| Threads that draw, all together | 729 to 810 | 0 |

The same on the M4, on power, two runs each, 15 s. From `top`:

| In 15 s | Before | Now |
|---|---:|---:|
| Wakes of the processor | 825, 1,058 | 17, 15 |
| Switches between threads | 2,933, 2,978 | 101, 100 |
| CPU time | 0.20 s | 0.01 s |

### A long chat

`times answers`: `monacula.chat` with 1,000 answers, each of text, two blocks of TypeScript with 24 lines, a diff of 12 lines, a heading, a list and a table. Median / slowest 1%, the middle one of three runs, M4 2 Jan 2027, EPYC 1 Jan:

| What | 1 answer, M4 | 1,000 answers, M4 | 1 answer, EPYC | 1,000 answers, EPYC |
|---|---:|---:|---:|---:|
| A piece of 4 or 12 bytes: text, colors, all places | 1.08 / 2.91 µs | 1.08 / 2.75 µs | 3.27 / 21.0 µs | 3.53 / 16.8 µs |
| Describe a frame | 73.0 / 82.3 µs | 74.2 / 83.5 µs | 140 / 274 µs | 140 / 281 µs |
| Scroll by 60 points | 0.45 / 1.75 µs | 1.45 / 7.91 µs | 0.97 / 11.2 µs | 3.34 / 21.7 µs |
| Another width: the first frame | 12 µs | 1.0 ms | 94 µs | 1.0 ms |
| The same: all heights | 17 µs | 6.2 ms | 98 µs | 18.1 ms |
| Larger letters: all heights | 0.22 ms | 9.9 ms | 8.7 ms | 33.5 ms |
| Read all answers in | 1.2 ms | 25.0 ms | 10.5 ms | 59.9 ms |

The 1.0 ms is the limit for one turn: the heights of what is not on screen come in the turns after it. Most of the last two rows with one answer is the system that loads the fonts.

| Memory, 1 Jan 2027 | Bytes |
|---|---:|
| A finished block of 24 lines, far from the screen | 3,381 |
| A finished diff of 12 lines, far from the screen | 6,416 |
| All 1,000 answers, 2,543,915 bytes of text | 22,015,496 |
| The same when their text was shown as source, before it was a page | 19,751,912 |

On 2 Jan 2027 the M4 counted 3,437, 6,528 and 22,407,496.

One part that gets 8,000 pieces of 4 to 6 bytes, in the same runs. A piece costs the same at the end as at the start, medians:

| The part | First 2,000, M4 | Last 2,000, M4 | First 2,000, EPYC | Last 2,000, EPYC |
|---|---:|---:|---:|---:|
| TypeScript | 0.66 µs | 0.66 µs | 2.14 µs | 2.69 µs |
| TypeScript, lines wrap | 0.70 µs | 0.75 µs | 2.47 µs | 2.59 µs |
| A diff with only added lines | 1.75 µs | 1.70 µs | 3.87 µs | 4.01 µs |
| The same, lines wrap | 2.50 µs | 2.45 µs | 5.84 µs | 6.03 µs |
| Text in short paragraphs | 0.87 µs | 0.91 µs | 2.21 µs | 2.30 µs |
| A list with links | 0.75 µs | 0.79 µs | 1.98 µs | 1.79 µs |
| A table | 0.37 µs | 0.37 µs | 0.86 µs | 0.94 µs |
| One paragraph that never ends, 48 KB at last | 80 µs | 582 µs | 143 µs | 1,004 µs |

Describing a frame of that paragraph costs the same at any length, as only its rows on screen are drawn. EPYC, medians, the middle one of three runs, both builds in turns:

| Pieces that came before | All rows drawn, as it was | Now |
|---|---:|---:|
| 2,000, 12 KB | 289 µs | 60 µs |
| 4,000, 24 KB | 388 µs | 60 µs |
| 8,000, 48 KB | 715 µs | 61 µs |

A copy with colors of a paragraph of 48 KB with 6,000 addresses: 0.53 ms, before 6.4 ms, when each word looked through all links.

### Notes, and the list for completion

`times notes`: 100,000 lines of TypeScript with a note on each line, 50 lines on screen. M4: 2 Jan 2027, commit `e5ad62a`. Middle one of three runs, median / slowest 1%:

| What | M4, 100,000 notes | M4, none | EPYC, 100,000 notes | EPYC, none |
|---|---:|---:|---:|---:|
| A key at a random place, text and pane | 3.0 µs / 4.1 µs | 1.5 µs / 2.0 µs | 11.9 µs / 34.8 µs | 7.9 µs / 21.2 µs |
| Describe a frame | 241 µs / 277 µs | 61 µs / 92 µs | 829 µs / 1.2 ms | 177 µs / 339 µs |
| Next problem, with the scroll to it | 2.3 µs / 2.9 µs | | 10.9 µs / 27.6 µs | |
| Replace all notes of the source, slowest of 11 | 9.5 ms / 10.0 ms | | 26.8 ms / 33.8 ms | |

Replacing 100,000 notes takes longer than a refresh on the EPYC, and more than half of one on the M4. `monacula.lsp` takes 20,000 for a text at most. The notes take 19.1 MB, 191 bytes each.

| A list of 10,000 items | M4 | EPYC |
|---|---:|---:|
| Open it | 1.6 ms / 1.6 ms | 3.2 ms / 3.8 ms |
| The first letter | 0.27 ms / 0.28 ms | 0.67 ms / 0.84 ms |
| Each letter after it | 0.26 ms / 0.37 ms | 0.72 ms / 1.2 ms |
| A letter taken back | 0.44 ms / 0.48 ms | 1.9 ms / 2.4 ms |
| Describe the list | 7.1 µs / 11.3 µs | 65 µs / 185 µs |

What a text without notes pays on the EPYC, against the version before, 40 turns, medians: a key 7.06 µs, before 7.07 µs. A frame 104 µs, before 102 µs; in the median turn it was 0.8% faster than before. Single runs differ by up to 40% here, so this shows no cost, but cannot prove less than 2%.

## A page of Markdown

`.deps/demo --page-time FILE`, a window of 980 x 900 points, 2x, no window on screen. 1 MB is 143 documents of Blood in one file, 999,547 bytes. ms, median / slowest 1%. M4: on power, 2 Jan 2027, commit `0bab8bd`, the middle one of five runs; the 10 MB file, which is the same ten times, one run. EPYC 9645: 1 Jan 2027, one core, no graphics card, so only our part: events, layout and the list of what to draw.

| What | M4, whole frame, 1 MB | M4, whole frame, 10 MB | EPYC, our part, 1 MB |
|---|---:|---:|---:|
| Scroll by 3 rows | 1.14 / 1.8 | 1.15 / 1.8 | 0.14 / 0.32 |
| Scroll by a page | 1.36 / 2.8 | 1.40 / 3.3 | 0.15 / 0.81 |
| A letter in a paragraph | 1.27 / 1.8 | | |
| The caret a word to the right: signs come and go | 1.17 / 1.8 | | |
| From source to page | 1.4 / 2.6 | | 0.73 / 2.7 |
| First page, fonts known | 2.0 / 6.4 | 2.5 / 7.1 | 0.79 / 1.2 |
| First page, the first time | 16 | 17 | 12 |

"First page" leaves out reading the file and opening a window. It changes most from run to run: with known fonts 1.8 to 3.9 ms, the first time 13 to 22 ms. `judge long` of `markdown/tools` reads texts of 200 KB in which the same signs come again and again, 12,000 of them. The slowest took 97 to 152 ms on the EPYC, busy with other work, the same as before signs were hidden, and a quarter of it for a quarter of the text.

| A key: text, reading and layout, without the frame | M4 | EPYC |
|---|---:|---:|
| In a paragraph of about 320 bytes | 0.11 / 0.14 | 0.18 / 0.37 |
| In a heading | 0.12 / 0.13 | 0.18 / 0.37 |
| The caret a word to the right | 0.054 / 0.10 | 0.036 / 0.15 |
| In a paragraph of 10 KB | 0.26 / 0.28 | 0.44 / 0.75 |
| In a paragraph of 100 KB | 2.2 / 2.3 | 5.2 / 7.8 |
| In a table of 1,000 rows, a cell that is not the longest of its column | 0.082 / 0.22 | 0.087 / 0.55 |
| The same, a column gets wider with each key | 0.20 / 0.23 | 0.36 / 0.60 |
| Tab from cell to cell there | 0.062 / 0.070 | 0.045 / 0.11 |
| In a row of 4,000 cells | 0.87 / 0.89 | 1.7 / 1.8 |
| In a row of 64,000 cells | 9.2 / 9.4 | 20 / 22 |
| A fence that comes or goes: what is on screen | 0.22 / 0.25 | 0.44 / 1.9 |
| The same, all lines below, in spare time | 0.84 | 17 |
| In the line of one of 20,000 names of links, made-up widths of letters | | 0.06 to 0.26 |

| 1 MB | M4 | EPYC |
|---|---:|---:|
| All lines read, counted and colored, in spare time | 45 ms in 8 steps | 70 ms |
| Memory of the page | 4.2 MB | 4.1 MB |
| Memory of the text and its colors | 1.5 MB | 1.4 MB |
| 40 far jumps and back by points, the same line at the top: before all is counted | 30 | 27 |
| The same, after it | 40 | 40 |

A key in the window of the app, CPU time of its main thread, EPYC 9645, 2 Jan 2027, `docs/sample/page.md` many times in one file:

| ms for each key | Before | Now |
|---|---:|---:|
| Page, 63 KB (3 runs, 2 now) | 4.2 to 5.0 | 2.1 to 2.2 |
| Page, 1 MB (one run) | 39 | 2.1 |
| The same 63 KB as source (3 runs, one now) | 2.0 to 2.2 | 2.0 |

Very many carets on a page, and one very long paragraph: text, reading and layout, without the frame. The file of 1 MB from above, EPYC 9645, commit `0bab8bd` and now, 3 runs each, ms, lowest and highest median. The row of the long paragraph is from a smaller file and an earlier run, in turns:

| What | Before | Now |
|---|---:|---:|
| A word by an input method, with the work that it leaves for spare time | 15 to 18 | 0.29 to 0.37 |
| A letter at 600 carets | 35 to 37 | 7.7 to 10 |
| A letter at 6,000 carets | 478 to 504 | 140 to 157 |
| Left at 6,000 carets | 157 to 184 | 70 to 84 |
| A letter in a paragraph of 1 MB, in a small file | 18 to 26 | 15 to 16 |

**Still slow:** typing at 6,000 carets on a page takes 9 to 10 refreshes, in code it does not. Each line with a caret is laid out again, also those far from the screen. In a file of 1 MB with one more paragraph of 1 MB a letter takes 42 to 52 ms, as before.

**What tables and images cost on the M4,** 2 Jan 2027, three versions in turns, 5 runs each, the whole frame, ms, median / slowest 1%. Images cost nothing that can be seen; the first scroll over tables does:

| 1 MB | Before tables, `507e517` | Before images, `c175b44` | Now |
|---|---:|---:|---:|
| First page, fonts known | 1.95 / 5.3 | 2.89 / 6.2 | 1.96 / 6.4 |
| First page, the first time | 13.4 | 15.2 | 16.2 |
| Scroll by 3 rows | 1.13 / 1.8 | 1.15 / 1.8 | 1.14 / 1.8 |
| Scroll by a page | 1.30 / 2.1 | 1.37 / 2.9 | 1.36 / 2.8 |
| A letter in a paragraph | 1.31 / 1.9 | 1.27 / 1.8 | 1.27 / 1.8 |

Tables on the EPYC, 1 Jan 2027, the version before them and this one in turns, the middle one of five runs each. A letter in a normal paragraph: 0.19 ms before, 0.16 ms now. The first page of this file holds two tables. With the words of their cells to measure it takes 2.2 ms, before 0.94 ms. A page that starts with a table of 1,000 rows takes 4.0 ms to come up, before 0.53 ms (one run): all its rows are measured once.

| Scroll by a page over tables and text, without the frame: median / slowest 1% / mean | Before | Now |
|---|---:|---:|
| 400 steps, the first 100 over a new part | 0.044 / 0.67 / 0.094 | 0.049 / 1.3 / 0.27 |
| The same again | 0.040 / 0.074 / 0.042 | 0.035 / 0.075 / 0.038 |

So the price is paid once: each new word in a cell is asked for at the font, letter by letter, as words of a paragraph are. Before, tables stood in letters of one width. The median says little here: most steps go over lines that are laid out already, and with another file it can fall on those that are not. How many jumps end at the same line before all is counted hangs on the file too.

Before signs were hidden the same table had 1.7 ms for a letter in 100 KB on the M4, and 31 of 40 jumps. Of 2,010 steps of the caret a word to the right none changed the height of the page; in the file of 10 MB 4 of 2,010 did, where a line wrapped anew.

**Images** on the EPYC, 1 Jan 2027. A page without one: the version before images and this one in turns, 7 runs each, the 1 MB file of above. No clear difference: of 40 medians 24 are lower now and 16 higher, all within the noise of a busy server (from 26% less to 10% more). Memory of the page: the same. The app opens `docs/sample/page.md` and draws it without a window in 1,141 ms before and 1,130 ms now (41 starts each in turns, one core, and nearly all of it is the driver that stands in for a graphics card).

A page with 200 images, 1440 x 1140 pixels each (PNG, every fifth a JPEG, 32 MB in all), in a window of 960 x 760 points, 2x, drawn by software. One step for each refresh at 60 Hz, 1,200 steps, files in the cache of the disk, 4 cores. Made with a program that is not in this repository: the loop of the app without a window on screen. ms, the middle one of three runs:

| 200 images | By 54 points a step | By 700 points a step |
|---|---:|---:|
| Our work on the main thread for a step, with the hand-over of pixels: median / slowest 1% | 0.50 / 3.5 | 0.46 / 5.2 |
| The slowest step of all three runs | 8.3 | 14.0 |
| Pixels of one image into the window, median | 1.2 | 1.3 |
| Steps in which the first picture on screen had no pixels yet | 3 of 1,200 | 7 of 1,200 |
| All 200 sizes known after | 71 | 73 |
| Most pixels held | 62 MB | 62 MB |

Decoding takes 1 to 12 ms an image and making it smaller up to 14, on other threads. After a fix in the size of the pixels, old and new in turns, 3 runs each on a busier server, 2 Jan 2027: no clear difference. The median is 0.5 ms in both, the slowest 1% take 4.3 to 10.2 ms before and 5.5 to 8.0 after. On the M4, 2 Jan 2027, commit `0bab8bd`, in the window of the app with a page of 200 such images, two runs: 1 of 468 refreshes without a new picture in steady scroll, 0 of 1,404 in flings. From scroll to screen 32.8 and 49.5 ms in steady scroll. In the six parts with flings 28.2 to 32.3 ms in four, 46.9 and 49.0 in two: so a part of the second run was in the [slow mode of macOS](#in-a-real-window). A frame took 1.7 to 2.2 ms of CPU, the app 155 MB of memory in all. At rest, a caret that stands still, 15 s: 0.01 s of CPU, and the same with one PNG of 1920 x 1080 on the page.

## In a real window

**Two goals: a key is on the screen as soon as the screen allows, and no refresh is left without a new picture.** M4, 60 Hz, 108,251 lines, a window of 1440 x 840, 4 runs, the lowest and the highest median. "Now" is commit `0bab8bd`, 2 Jan 2027, on power. "Before" is `445d3f8`, 1 Jan, on battery with Low Power Mode on; what became "Now" was measured that day in turns with it, and a single key took 27.4 to 29.3 ms:

| Goal | The least that is possible | Now | Before |
|---|---:|---:|---:|
| From a single key to the screen | 25.0 ms | **25.8 to 27.6 ms** | 34.2 to 35.6 ms |
| Keys 8 ms apart | 24.7 ms | **29.7 to 30.3 ms** | 43.8 to 53.9 ms |
| Steady scroll | 32.8 ms | **32.8 ms** | 49.5 to 66.2 ms |
| Flings | 32.3 ms | **32.3 ms** | 49.0 ms |
| Refreshes without a new picture: keys, scroll and flings | 0 | **0 of 1,364** | 7 of 1,364 |
| The same, another theme at each refresh, the demo | 0 | **1 of 339** | 49 of 113 |

**macOS has a slow mode.** At times it shows the pictures of all programs one refresh later, 16.7 ms, for a part of a run or all of it. Nobody can tell before. Then a single key takes about 44 ms, and keys 8 ms apart 47. Of 12 runs at an earlier commit with this loop or the one before 6 were like that; in the 4 runs of "now" none. Some numbers of "before" may have it too: there it looks the same as pictures that wait in line. The goals are for the usual mode. [More](#limits).

**Why 25 ms is the floor:** the screen takes a picture at a refresh, 60 times a second, and shows it at the next one. A key that comes between two refreshes waits 8.3 ms on average for the first and 16.7 ms more for the second. No program can be faster on this screen. Of the 2 to 4 ms above the floor our code takes 1.5, `ui` 0.4; the rest is the graphics card and a reserve. The way of each millisecond: [DESIGN.md](../DESIGN.md#in-a-real-window).

Not in these numbers: the keyboard, the way of the key through the system, and the light of the screen. The program sends the keys to itself.

One run is 40 single keys, 250 fast ones, 2 s each of steady scroll and flings. The floor of scroll is higher, as its events come at a fixed place between two refreshes. The row with themes is the demo with three panes, 3 runs of 2 s; on 1 Jan in 13 runs the worst had 16 empty ones. "Before" is there one run of 2 s.

In a window of 800 x 500 a single key took 26.9 ms (before 29.2) and keys 8 ms apart 29.6 (35.2), one run each.

**All else on power,** 2 Jan 2027, commit `0bab8bd`, 1440 x 840 (the demo 1440 x 820). Medians in ms, of all runs together or of each run where they differ much, then the refreshes without a new picture in all parts but the single keys:

| What | Runs | Single keys | Keys 8 ms apart | Steady scroll | CPU for a frame, fast keys | Refreshes missed |
|---|---:|---:|---:|---:|---:|---:|
| The demo, three panes | 3 | 27.8 | 29.5 | 32.8 | 2.0 | 0 of 1,023 |
| Diff of 108,251 lines, one of 20 changed | 3 | - | - | 32.8 | 2.0 | 0 of 1,023 |
| Typing in that diff | 2 | 24.9, 28.7 | 30.8, 30.2 | 32.8 | not noted | 0 |
| 10,000 carets, 10,000 lines | 3 | 32.3, 33.4, 43.6 | 40.2, 44.4, 56.5 | 32.8, 49.5, 49.5 | 7.3 | **9 of 679** |
| A page of Markdown, 63 KB, before the change of `9f9184a` | 2 | 30.6 | 37.8 | 32.8 | 6.6 | **3 of 682** |
| The same, 1 MB | 2 | 40.3 | 45.6 | 32.8 | 13.4 | **35 of 682** |
| A page of Markdown, 63 KB, now: commit `9f9184a` | 2 | 27.4 | 29.8 | 32.8 | 2.3 | 1 of 682 |
| The same, 1 MB | 2 | 29.2 | 29.8 | 32.8 | 2.3 | 1 of 682 |
| 10 ms more CPU in each frame | 1 | - | 38.2 | 32.9 | 10.3 | 0 of 227 |
| 12 ms more of the graphics card | 1 | - | 48.5 | 32.8 | 2.2 | 0 of 227 |

Two of the three runs with 10,000 carets scrolled in the slow mode of macOS: 49.5 ms is one refresh more than 32.8.

Right after the start at most 2 pictures are made that no one sees. 100 keys, 8 ms apart, as the first thing the app gets, 3 runs of each: 145 pictures made and 4 not shown, before 141 and none.

The tables from here to "Two windows" are from commit `5a6dd1f`, one or two runs each. Since then the loop waits a little longer when the work goes up and down. In the demo with three panes, 1440 x 820, median / slowest 1%, milliseconds:

| Input | Blood's `ui` by itself | The loop before | Now |
|---|---:|---:|---:|
| Single keys | 34.3 / 46.7 | 35.7 / 43.4 | 27.1 / 43.5 |
| Keys 8 ms apart | 72.9 / 80.9 | 35.5 / 43.5 | 29.7 / 37.8 |
| Flings | 46.9 / 65.7 | 30.3 / 42.8 | 30.3 / 32.4 |
| Very long lines: keys 8 ms apart | not run | 41.5 / 64.8 | 34.0 / 44.7 |
| Very long lines: steady scroll | not run | 41.3 / 58.0 | 33.0 / 41.3 |
| 10 ms more CPU in each frame: steady scroll | not run | 49.6 / 49.6 | 33.0 / 41.3 |
| 12 ms more of the graphics card: steady scroll | 91.1 / 107.8 | 74.4 / 91.1 | 49.5 / 66.1 |
| A page of Markdown, 63 KB: single keys | not run | 35.5 / 43.2 | 32.7 / 43.4 |
| The same: keys 8 ms apart | not run | 45.3 / 67.3 | 39.1 / 55.8 |

Refreshes for which no new picture was ready:

| What | `ui` by itself | The loop before | Now |
|---|---:|---:|---:|
| The window gets another size at each refresh | 5 of 179 | 4 of 180 | 2 of 179 |
| Very long lines: keys 8 ms apart | not run | 3 of 50 | 0 of 50 |
| Very long lines: steady scroll | not run | 2 of 114 | 0 of 114 |
| 12 ms more of the graphics card: keys 8 ms apart | 1 of 50 | 0 of 50 | **1 of 50** |
| A page of Markdown: keys 8 ms apart | not run | 8 of 41 | 0 of 113 |
| The same: steady scroll | not run | 0 of 53 | **2 of 114** |
| A diff of two small files: steady scroll and flings | not run | not run | 0 of 228 |

"Very long lines": one of 1 MB in the editor, and 400 of 64 KB beside it. At rest, with a caret that stands still, the app takes 2 ms of CPU a second, as before.

**A key on a page of Markdown** cost 5 to 6 ms of CPU there, in code 2. Half of it was the heights of all lines below the key, counted again in spare time. Now only the lines around the key are counted, also for a word by an input method. On the EPYC 9645, the app in a window of 1400 x 820 on an X server without a screen, 60 to 100 keys one by one, CPU time of its main thread for each key: see [A page of Markdown](#a-page-of-markdown). On the M4 a frame while typing fast takes 2.3 ms of CPU now, before 6.6 to 13.4: see "All else on power" above.

**Two windows side by side:** single keys 28.0 ms (before 33.6), keys 8 ms apart 31.1 (36.1), and steady scroll 32.9 (49.6). In two runs 1 of 412 refreshes had no new picture, before 2 of 227. At rest, with a caret that stands still, both together take 2 ms of CPU a second.

A frame without a window, with the time of the graphics system, three panes of 1440 x 900 in all at double resolution: 2.2 ms when nothing changes, 2.2 for typing, 2.5 for a new page, 2.4 for another theme, slowest 1% up to 3.1 (the middle one of three runs). Our own part of it is 0.08 to 0.13 ms.

How to run it: [checks.md](checks.md#times-in-a-real-window).

### Answers that arrive

`monacula.chat` in a window of 900 x 760, 20 answers above, 10 s for each run, 3 runs each, 2 Jan 2027, on power; the numbers of 2 of the runs, taken together. The pieces are made by a program, not recorded from a model: 1 to 5 tokens of 1 to 7 bytes, and one in six is late and comes together with the next ones. From piece to screen on the M4, 60 Hz, milliseconds:

| Each answer, answers at once | Pieces | Median | Slowest 1% | Slowest | Frames | CPU for a frame, median / slowest 1% / slowest | Frames over 16 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| 50 tokens a second, 1 | 284 | 27.2 | 33.3 | 37.2 | 284 | 1.7 / 3.2 / 3.4 | 0 |
| 50 tokens a second, 8 | 2,172 | 20.8 | 33.2 | 36.3 | 914 | 1.5 / 2.4 / 3.1 | 0 |
| 500 tokens a second, 1 | 1,000 | 21.0 | 33.2 | 34.0 | 442 | 1.7 / 2.9 / 3.5 | 0 |
| 500 tokens a second, 8 | 8,203 | 20.7 | 22.2 | 37.2 | 1,179 | 1.6 / 2.5 / 3.2 | 0 |

The third run was the same, but for 500 tokens and 8 answers: it fell into the slow mode of macOS, with 37.5 ms. A frame is taken at one refresh and seen at the next, so if it took no time at all the medians would be 20.7 to 26.8 ms.

On the EPYC, under Xvfb without a graphics card, one run each, until the window system has the frame: median 0.7 to 1.2 ms, slowest 1% 1.6 to 5.3 ms, the slowest of 5,832 pieces 37.9 ms. No frame took the main thread over 16 ms, the slowest 2.7 ms.

Flicker and jumps, from a film with 60 pictures a second, 10 s each, on the EPYC, by `sh bench/film.sh`. [frames.ts](../bench/frames.ts) compares all but the 90 points at the right and the 44 at the top, and when scrolled up all but the 14 at the right:

| Each answer, answers at once, the reader | Pictures | With something new | Complete text that changed |
|---|---:|---:|---:|
| 50 tokens a second, 1, at the end | 600 | 112 | 1 |
| 500 tokens a second, 1, at the end | 600 | 214 | 3 |
| 500 tokens a second, 1, scrolled up | 600 | 0 | 0 |
| 500 tokens a second, 8, scrolled up | 600 | 0 | 0 |

The 4 are the marks inside of changed lines, once for each diff. There is no film of the M4. With 8 answers at the end of the list each one grows in the middle of the picture, so the film cannot tell a jump from news: there only `chat/still_tests.blood` looks.

How much of a text waits until it is clear: 101 real answers of a model with Markdown, 155 KB, in pieces of 5 bytes. After a piece the median is 6 bytes, in one of ten cases 62 or more, at most 337. Long waits are addresses, and heads and rows of tables. The answers are private, so they are not in this repository.

## Start of the app

M4, 60 Hz, on power, 2 Jan 2027, commit `0bab8bd`, each way 20 starts in one go, 8 for the large file, the program and the file already in memory. Milliseconds until the window server has the window, with its text, on the screen; the light of the screen comes up to one refresh later:

| Start | Median | Slowest |
|---|---:|---:|
| The program itself, small file | 163 | 182 |
| The program itself, 108,251 lines | 177 | 199 |
| Through `open`, small file | 229 | 257 |
| Through `open`, 108,251 lines | 232 | 237 |
| A second file through `open`, the app runs: a tab | 99 | 110 |
| The same, from the moment when macOS asks the app | 41 | 44 |
| A second file as a window | 104 | 113 |
| The same, from the moment when macOS asks the app | 49 | 52 |

On 31 Dec the program itself took 146 to 162 ms and a start through `open` 215, with fewer parts in it. The goal of 150 ms is missed by 13.

The page for Markdown did not make it slower: main and the page's branch in turns, 1 Jan 2027, medians of the program itself 157 to 176 before and 154 to 174 after. Fonts of the page are loaded with the first page. The program for macOS has 8,039,184 bytes now, the download 4,074,015.

Where the time goes, small file:

| Done after | The program itself | Through `open` |
|---|---:|---:|
| The program starts | 0 | 33 |
| `main` | 22 | 73 |
| AppKit is ready | 92 | 149 |
| The window is made, hidden | 115 | 161 |
| Metal | 117 | 163 |
| Fonts | 123 | 165 |
| macOS names the file | - | 189 |
| The file is read and colored | 27 | 192 |
| The first frame is drawn | 143 | 199 |
| The window is ordered to the front | 150 | 212 |
| It is on the screen | 163 | 229 |

- **The rare languages cost nothing here:** on 31 Dec with the core languages only 145 and 214 ms, which is within the noise.
- **The first start of a new build is slower,** 407 to 429 ms (four single starts): macOS checks a program that it has not seen. The first start after a reboot is not measured.
- Most of the time is AppKit's own: 70 of the 163 ms are between `main` and "AppKit is ready".
- What helped: a flush after the window is ordered to the front (`open`: 726 to 239 ms, medians of 12), and one frame less before it (the program itself: 176 to 142 ms, medians of 12).

**Left alone,** the caret does not blink any more, CPU time in 15 s:

| Windows | Before saving came | Now |
|---|---:|---:|
| 1 | 10 ms | 10 ms |
| 2 | 430 and 440 ms | 20 and 20 ms |

The app waits for the system itself now, where `ui.app.Runner` looks for events each 16 ms. In the first minute after a key the caret blinks: 120 ms with one window, 180 to 190 ms with two, before 110 to 120 and 450 to 570 ms.

**With the menu bar, settings, icon and terminal command** a start through `open` takes about 13 ms longer, all else the same. Main before it and the branch in turns, blocks of 6 starts, 10 blocks before and 13 after, for the second file 7 and 10, median and range of the blocks in ms, 31 Dec 2026:

| Until it is on the screen | Before | After |
|---|---:|---:|
| The program itself | 140 (125 to 154) | 142 (137 to 155) |
| Through `open`, from the call | 224 (214 to 246) | 237 (225 to 245) |
| A second file, from the call | 105 (93 to 123) | 107 (80 to 120) |
| The same, from the moment when macOS asks the app | 48 (42 to 52) | 54 (48 to 66) |

**The 13 ms did not come again.** On 1 Jan 2027, the same M4, on power, bundles in turns, blocks of 5 starts through `open`, median and range of the blocks: 234 ms (218 to 245, 5 blocks) for main before that branch, 230 (219 to 238, 5 blocks) now. Now without the icon 224 (224 to 229, 3 blocks), without the kind "any file" 227 (216 to 232, 3 blocks). So neither costs anything that can be seen beside the noise, and both stay. CPU at rest is the same: 20 ms in 15 s with one window, 20 to 30 with two.

**A second file as a tab.** The same M4, 1 Jan 2027, on power, main and the branch with tabs in turns, 5 blocks of 8 starts each, median of the block medians and their range in ms. "On the glass" is the time that macOS gives for the picture itself; the rows above it end when the window server has the window:

| | Main, a window | Now, a window | Now, a tab |
|---|---:|---:|---:|
| macOS asks the app, until the window server has the window | 44 (41 to 45) | 42 (33 to 46) | - |
| The same, until the app begins to paint its picture | not measured | 12 (12 to 12) | 5 (5 to 6) |
| The same, until it is on the glass | not measured | 44 (40 to 45) | 36 (32 to 40) |
| From the call of `open` to the glass | not measured | 106 (104 to 110) | 100 (93 to 103) |

The app itself needs 5 ms for a tab. The rest is the screen, as with each typed letter (34 ms): a picture is taken at one refresh and seen at the next. The 54 ms of the day before did not come again. The start is as before: the program itself 166 ms (157 to 171) for main and 163 (157 to 169) now, through `open` 230 (226 to 231) and 234 (227 to 237).

**100 tabs,** each a file of 1,536 lines, in the window in front on the same Mac, one run for each row unless it says more:

| | 1 or 2 tabs | 10 tabs | 10 windows | 100 tabs |
|---|---:|---:|---:|---:|
| Memory, as macOS counts it | 51 to 63 MB | 54 MB | 320 MB | 73, 74 MB |
| CPU in 15 s at rest | 10, 20 ms | 20 ms | 50 ms | 50, 60 ms |
| From the key for the next tab to the glass, 60 times, median / slowest | 35 / 49 ms | - | - | 36 / 43 ms |

Main with one file: 63 and 64 MB, and 10 and 20 ms of CPU at rest.

**Quick open** on the EPYC 9645, all files already in memory: the recent files stand there after 0.3 ms, 31,852 files are read in 53 and 55 ms, and each letter is answered in 0.15 to 1.8 ms, on its own thread.

How to run it: [app/README](../app/README.md#how-long-the-start-takes).

## In a browser

The demo as WebAssembly, part "Code", 1440 x 900, without a window. EPYC, 1 Jan 2027, the version before (commit `559079f`, only this part, with all languages) and this one in turns. A letter and the wheel: 3 pages with 150 events each, the script and the calls to the canvas together, median / slowest 1%. What the browser does after that is not in it. First picture: from the first byte of the page, median of 15 pages.

| Browser | | A typed letter | Wheel, 3 lines | First picture |
|---|---|---:|---:|---:|
| Chromium 161 | before | 2.9 / 4.6 ms | 2.5 / 3.7 ms | 98 ms |
| | now | 3.6 / 5.5 ms | 3.0 / 5.0 ms | 105 ms |
| Firefox 162 | before | 6 / 11 ms | 5 / 10 ms | 123 ms |
| | now | 6 / 12 ms | 6 / 11 ms | 107 ms |
| WebKit 27.2 of Playwright | before | 4 / 6 ms | 3 / 6 ms | 99 ms |
| | now | 4 / 7 ms | 4 / 6 ms | 130 ms |

- Firefox and WebKit count whole milliseconds only. WebKit of Playwright is not Safari.
- The letter costs more because more text is on screen: the stream has a block of Blood now. With the old text both versions take the same.
- The first picture of Chromium: in another run of 21 pages it was 100 ms now and 104 ms before, so there is no difference that we can see. In WebKit it was slower, by 20 to 30 ms. Cause: WebKit first shows a frame with the bar alone, and our picture waited for the next one. Since `e890331` the first picture does not wait. 21 pages in turns, before and after: WebKit 149 and 125 ms, Chromium 111 and 112, Firefox 135 and 134.
- The review of this version added edits by a phone and Tab. Measured against the version just before the review, 15 pages and 450 letters in turns, nothing changed: a letter 3.9 and 3.8 ms in Chromium, 7 and 7 ms in Firefox, 5 and 5 ms in WebKit.
- Over a line with a delay of 50 ms and 64 Mbit/s, made by Chromium: 666 ms now, 864 ms before. The program is smaller, and the page asks for it before its script is there.

| First view | Before | Now |
|---|---:|---:|
| Program | 4,427,747 bytes, with gzip 1,619,452 | 3,405,837 bytes, with gzip 1,260,092 |
| `page.js` | 11,998 bytes, with gzip 5,401 | 20,961 bytes, with gzip 9,381 |

With selecting by a finger and the faster key: program 3,407,662 bytes, with gzip 1,260,397; `page.js` 24,938, with gzip 10,892. The part "Changes" has grown most, by its bar: from 3,637,484 to 3,655,258 bytes, with gzip from 1,351,275 to 1,358,971.

On the M4, 2 Jan 2027, commit `0bab8bd`, by `web/check.ts`, from a server on the same Mac, one run:

| Browser | A typed letter | Wheel, 3 lines | First picture |
|---|---:|---:|---:|
| Chromium of Playwright | 2.8 / 3.7 ms | 3.0 / 4.9 ms | 48 ms |
| WebKit of Playwright | 4 / 6 ms | 3 / 5 ms | 52 ms |

## Very long lines

M4, 2 Jan 2027, commit `e5ad62a`, one line of TypeScript, caret at its end, the middle one of three runs, medians. The first look is one single time in each run:

| Line | First look | Left key | A letter, text and pane | Its colors | Describe a frame |
|---|---:|---:|---:|---:|---:|
| 1 MB, plain | 122 µs | 1.3 µs | 8.2 µs | 10.0 µs | 7.4 µs |
| 1 MB, tabs | 341 µs | 2.6 µs | 10.9 µs | 9.9 µs | 10.6 µs |
| 1 MB, one letter in five has an accent | 955 µs | 5.1 µs | 15.9 µs | 9.9 µs | 19.0 µs |
| 1 MB, Chinese | 840 µs | 4.6 µs | 14.9 µs | 25.0 µs | 18.4 µs |
| 1 MB, joined emoji | 3.2 ms | 16.5 µs | 38.2 µs | 10.0 µs | 53.1 µs |
| 16 MB, plain | 1.6 ms | 1.4 µs | 89.7 µs | 129 µs | 8.4 µs |
| 16 MB, tabs | 5.4 ms | 2.6 µs | 103 µs | 129 µs | 11.0 µs |
| 16 MB, one letter in five has an accent | 15.2 ms | 5.6 µs | 99.1 µs | 141 µs | 20.2 µs |
| 16 MB, Chinese | 13.6 ms | 6.7 µs | 100 µs | 110 µs | 24.8 µs |
| 16 MB, joined emoji | 50.2 ms | 16.3 µs | 119 µs | 142 µs | 53.1 µs |

These are from before a letter stopped moving what is kept along the line. On the EPYC a letter in 16 MB then went from 106 to 3.3 µs. [More](#without-a-window).

## Against others

Run it yourself: `sh bench/compare/run.sh my-numbers.md`. Versions, licenses, rules and what is not equal: [bench/compare](../bench/compare/README.md).

EPYC, Bun 1.4.4, git 2.47.3, 1 Jan 2027. The machine has other work on it: read a gap under 25% as none. The M4 comes [below](#the-same-on-the-m4).

| Color a whole text | TypeScript | JSON | CSS | HTML | Cold: load and color 31 KB of TypeScript |
|---|---:|---:|---:|---:|---:|
| Monacula, native | 1.61 ms | 0.21 ms | 0.96 ms | 0.32 ms | 0.44 ms |
| Monacula, WebAssembly in Bun | 2.28 ms | 0.29 ms | 1.30 ms | 0.46 ms | 12.0 ms |
| Pierre Highlights 0.7.0, WebAssembly in Bun | 2.34 ms | 0.31 ms | 1.56 ms | 0.45 ms | 11.2 ms |
| Lezer 1.5.8, of CodeMirror, in Bun | 78.5 ms | 18.1 ms | 67.8 ms | 52.5 ms | 42.6 ms |
| Shiki 4.8.3, Oniguruma, in Bun | 942 ms | 59.8 ms | 1294 ms | 254 ms | 376 ms |
| Shiki 4.8.3, JavaScript, in Bun | 394 ms | 52.5 ms | 540 ms | 200 ms | 794 ms |
| highlight.js 11.13.0, in Bun | 261 ms | 112 ms | 140 ms | 122 ms | 34.0 ms |

The native program has its code in itself: its cold time has no loading in it.

| Tokens that came out | TypeScript | JSON | CSS | HTML |
|---|---:|---:|---:|---:|
| Monacula | 59,455 | 25,785 | 58,631 | 47,753 |
| Pierre Highlights 0.7.0 | 59,455 | 25,785 | 58,631 | 47,754 |
| Lezer 1.5.8 | 63,020 | 25,635 | 63,272 | 42,532 |
| Shiki 4.8.3 | 56,323 | 27,773 | 74,884 | 43,196 |

| 108,000 lines of TypeScript, for an editor | Open, all colors | A key in the middle | A backtick in line 3, all colors |
|---|---:|---:|---:|
| Monacula, native | 28.7 ms | 0.83 µs | 28.0 ms |
| Monacula, WebAssembly in Bun | 46.7 ms | 1.48 µs | 45.2 ms |
| Pierre Highlights 0.7.0, WebAssembly in Bun | 92.1 ms | 1.44 µs | 56.4 ms |
| Lezer 1.5.8, of CodeMirror, in Bun | 676 ms | 0.32 ms | 86.9 ms |

| Diff of two texts, time and lines in the answer | 100,000 lines, 3 changed | 1,000,000 lines, 1,000 changes | 500,000 lines, each one changed |
|---|---:|---:|---:|
| Monacula, native | 0.18 ms, 5 | 16.4 ms, 3,511 | 91.7 ms, 1,000,000 |
| Package `diff` of Blood 0.0.28 | 0.14 ms, 5 | 143 ms, 3,511 | 95.4 ms, 999,976 |
| imara-diff 0.2.0, histogram | 10.3 ms, 5 | 357 ms, 3,511 | 105 ms, 999,976 |
| imara-diff 0.2.0, Myers | 8.85 ms, 5 | 259 ms, 3,511 | 70.0 ms, 1,000,000 |
| git, histogram, with reading the files | 63.3 ms, 5 | 1005 ms, 3,511 | 548 ms, 999,976 |
| git, Myers, with reading the files | 64.9 ms, 5 | 932 ms, 3,511 | 447 ms, 1,000,000 |

- **Our lexers come from Pierre, and as WebAssembly they are as fast as Pierre's.** What makes the first row faster is the native program. The key for Monacula and Pierre is of 2 Jan 2027, medians of 4 rounds in turns. In the same rounds, before / now / Pierre: TypeScript 2.45 / 2.59 / 2.58 ms, JSON 0.31 / 0.29 / 0.32, CSS 1.37 / 1.34 / 1.48. The column HTML is of the same day, 20 rounds as WebAssembly, 0.56 / 0.46 / 0.45, and 10 native, 0.38 and 0.32. In HTML a search of 16 bytes at a time looked for the end of each name, and most names have under 5 letters. So the first 16 bytes are now read one by one. That costs something where all names are long: a page made only of names with 27 to 32 letters takes 14% more instructions than before, one of short values without quotes 6% more.
- **For one key we are level with Pierre in the same Bun, and our native program is 1.7 times as fast.** As WebAssembly a key went from 1.74 to 1.48 µs. Two parts of that were ours, not the compiler's: five lists made anew for each key, and in `bench/compare/engines.ts` a new array and a new view of the memory for each letter. Lezer needs 0.3 ms. All are far below one refresh of the screen. The file `compare.wasm` is 1,431,530 bytes, before 1,427,170.
- A whole document opens 2 times as fast as Pierre in the same Bun, 3.2 times native.
- The diff of many changes in a long text is where we win most. For a text with each line changed, imara-diff with Myers is the fastest.

### The same on the M4

On power, Bun 1.5.0, git 2.54.0 of Apple, 2 Jan 2027, one run of the script, 4 minutes:

| Color a whole text | TypeScript | JSON | CSS | HTML | Cold: load and color 31 KB of TypeScript |
|---|---:|---:|---:|---:|---:|
| Monacula, native | 1.02 ms | 0.16 ms | 0.62 ms | 0.27 ms | 0.17 ms |
| Monacula, WebAssembly in Bun | 1.24 ms | 0.22 ms | 0.81 ms | 0.42 ms | 3.64 ms |
| Pierre Highlights 0.7.0, WebAssembly in Bun | 1.13 ms | 0.19 ms | 0.74 ms | 0.29 ms | 3.53 ms |
| Lezer 1.5.8, of CodeMirror, in Bun | 37.8 ms | 9.59 ms | 29.0 ms | 19.6 ms | 13.5 ms |
| Shiki 4.8.3, Oniguruma, in Bun | 406 ms | 23.7 ms | 713 ms | 108 ms | 166 ms |
| Shiki 4.8.3, JavaScript, in Bun | 125 ms | 13.0 ms | 243 ms | 58.0 ms | 627 ms |
| highlight.js 11.13.0, in Bun | 63.1 ms | 24.3 ms | 35.0 ms | 28.9 ms | 12.4 ms |

| 108,000 lines of TypeScript, for an editor | Open, all colors | A key in the middle | A backtick in line 3, all colors |
|---|---:|---:|---:|
| Monacula, native | 15.9 ms | 0.33 µs | 15.8 ms |
| Monacula, WebAssembly in Bun | 21.0 ms | 0.75 µs | 20.4 ms |
| Pierre Highlights 0.7.0, WebAssembly in Bun | 30.4 ms | 0.54 µs | 23.2 ms |
| Lezer 1.5.8, of CodeMirror, in Bun | 372 ms | 0.20 ms | 41.6 ms |

| Diff of two texts, time and lines in the answer | 100,000 lines, 3 changed | 1,000,000 lines, 1,000 changes | 500,000 lines, each one changed |
|---|---:|---:|---:|
| Monacula, native | 0.11 ms, 5 | 9.53 ms, 3,511 | 35.5 ms, 1,000,000 |
| Package `diff` of Blood 0.0.28 | 0.09 ms, 5 | 48.2 ms, 3,511 | 32.4 ms, 999,976 |
| imara-diff 0.2.0, histogram | 3.80 ms, 5 | 91.5 ms, 3,511 | 43.3 ms, 999,976 |
| imara-diff 0.2.0, Myers | 3.79 ms, 5 | 58.5 ms, 3,511 | 25.9 ms, 1,000,000 |
| git, histogram, with reading the files | 22.4 ms, 5 | 326 ms, 3,511 | 183 ms, 999,976 |
| git, Myers, with reading the files | 21.6 ms, 5 | 286 ms, 3,511 | 148 ms, 1,000,000 |

- **In WebAssembly Pierre was a little ahead here,** at commit `e5ad62a`; HTML and the key are faster since, and not measured here again yet: 9 to 16% in TypeScript, JSON and CSS, 45% in HTML, and a key takes us 0.75 µs against its 0.54. Opening a whole document we are 1.4 times as fast.
- The native program is the fastest in all rows of the first two tables.
- Diffs: with each line changed, imara-diff with Myers is the fastest again, then the package `diff` of Blood. With many changes in a long text we win by 5 times and more.

## Against whole editors

Linux on the EPYC 9645, 4 cores, **no graphics card**, commit `da96271`, 2 Jan 2027, with other work on the server (load 1.8 to 12, mostly near 4.6). `CORES=8-11 sh bench/compare/editors/run.sh` fetches VSCodium 1.143, Sublime Text 4215, gedit 48.1, CodeMirror 6.0.2 and Monaco 0.58 in Chromium 162, and looks at all from outside in the same way. The middle one of three rounds. Times of a key are seen from outside, so the drawing is in them. [Rules, versions, licenses and what is not equal](../bench/compare/README.md#whole-editors).

| What | Monacula | VSCodium | Sublime Text | gedit | CodeMirror 6 | Monaco |
|---|---:|---:|---:|---:|---:|---:|
| The very first start to the text, caches empty, one run, ms | 1,030 | 2,990 | 660 | 247 | 516 | 796 |
| Until the picture is complete, ms | 1,030 | 5,990 | 660 | 247 | 564 | 1,660 |
| Start to the text after that, a small file, ms | 268 | 1,860 | 209 | 270 | 429 | 942 |
| Until the picture is complete, with its colors, ms | 268 | 4,540 | 209 | 270 | 500 | 1,780 |
| Until it rests, ms | 250 | 5,530 | 753 | 251 | 501 | 2,010 |
| Memory with that file, MB | 109 | 1,150 | 130 | 22 | 376 | 532 |
| A letter, ms | 16 | 27 | 11 | 19 | 21 | 22 |
| Page down, ms | 13 | 44 | 29 | 11 | 44 | 53 |
| **100 MB:** start to the text, ms | 384 | 2,180 | 3,790 | 2,750 | 903 | 1,400 |
| Until the picture is complete, ms | 384 | 2,520 | 3,790 | 2,750 | 993 | 1,400 |
| Until it rests, ms | 3,010 | 5,010 | 3,760 | 82,100 | 1,260 | 1,760 |
| Memory, MB | 308 | 785 | 432 | 1,050 | 505 | 550 |
| A letter at the top, ms | 14 | 16 | 10 | 81 | 25 | 15 |
| Page down, ms | 14 | 22 | 28 | 39 | 76 | 28 |
| To the end of the file: first change, ms | 14 | 27 | 18 | 170 | 35 | 31 |
| To the end of the file: last change, ms | 14 | 27 | 135 | 327 | 35 | 31 |
| A letter at the end, ms | 14 | 14 | 13 | 126 | 36 | 14 |
| **One line of 10 MB:** start to the text, ms | 281 | 1,730 | 685 | 342 | 499 | 813 |
| Until the picture is complete, ms | 691 | 3,020 | 685 | 342 | 499 | 966 |
| Until it rests, ms | 752 | 16,500 | 752 | did not | 6,530 | 13,300 |
| Memory, MB | 148 | 3,400 | 221 | 133 | 557 | 1,900 |
| A letter at its start, ms | 16 | 171 | 173 | did not | 77 | 172 |
| To its end: first change, ms | 9 | 100 | 35 | did not | 35 | 88 |
| To its end: last change, ms | 10 | 101 | 447 | did not | 36 | 89 |
| A letter at its end, ms | 9 | did not | 369 | did not | 56 | did not |
| **Size on disk,** MB | 16 | 632 | 71 | 16 | 709 | 721 |

"Did not": not within 120 s, or the letter cannot be seen.

Where others win:

- **Sublime Text answers a key fastest:** 11 ms against our 16, and it starts sooner with a small file, 209 ms against 268. Without a graphics card a program stands in for one, and about 10 of our 16 ms are its drawing. So this says little of a computer with a card. We have not run the others on one.
- **The very first start,** when no program has filled its caches yet: we take 1,030 ms and come fifth of six. Only VSCodium is slower. One run each, 841 ms in a run before. Most of it is the stand-in, which makes its programs for drawing ready.
- **gedit needs the least memory,** 22 MB against 109, and starts a small file as fast as we do. In ours is that stand-in too.
- **A letter in the 100 MB file** is a little faster in Sublime Text at the top, 10 ms against 14, and the same in VSCodium, Monaco and here. Those three show that file without colors.
- In the line of 10 MB our text stands there after 0.28 s, but its colors are complete only after 0.69. gedit has its last picture after 0.34, CodeMirror after 0.50, and Sublime Text takes as long as we do.
- We work on behind the text for 2.8 to 3.5 s after the start with 100 MB, to color all of it. CodeMirror and Monaco rest sooner. We look only each 0.25 s, so with a small file our 250 is the first look: it says that the app rests about when its text is there, not that it rests before.

Where we win: the 100 MB file stands there after 0.38 s, the next one is CodeMirror with 0.90. In a line of 10 MB a letter takes the same as anywhere. In CodeMirror, the next one, it takes about five times as long, and VSCodium and Monaco do not show the end of the line. gedit did not answer in it within 2 minutes. A jump to the end is complete in one picture here, while Sublime Text goes on for 0.12 s in the 100 MB and 0.41 in the long line.

**What changed since commit `9f8b724`,** without a graphics card: a letter took 32 ms, a page 29, a start 318. The ground of a window is now two triangles and no longer two rectangles, one below the other, and a start looks for no driver of a card that is not there. Old and new in turns on the same cores: a letter 24 to 30 ms and 14 to 15, a later start 339 and 264 ms (middle of 9). The same at a later commit of that day: a letter 28 to 29 and 16 to 19 ms, a later start 323 and 286 (middle of 7).

**The very first start** is about as it was: 812 ms before and 766 now, the middle of 12 in turns, on another hour of the same day. The triangles cost about 0.1 s there, once, and the app makes them ready in the first pause of 0.3 s. Return pressed 0.02 s after the text has its last change after 58 ms before and 45 now (middle of 8, caches empty each time). Pressed just when that pause ends it is slower, 39 ms before and 75 now.

## Files

Real files, each flushed to the disk, median of 7, ms. M4: 2 Jan 2027, commit `e5ad62a`, the middle one of three runs. EPYC with ext4:

| Size | Open, M4 | Open, EPYC | Save, M4 | Save, EPYC | Save in place, M4 | Save in place, EPYC |
|---|---:|---:|---:|---:|---:|---:|
| 1 KB | 0.01 | below 0.01 | 8.4 | 3.6 | 7.7 | 3.3 |
| 1 MB | 0.61 | 0.41 | 10.6 | 6.9 | 11.6 | 13.4 |
| 10 MB | 2.6 | 4.0 | 15.6 | 36 | 19 | 69 |
| 100 MB | 24 | 44 | 68 | 246 | 147 | 635 |

The disk of the M4 is not even: in the slowest run 100 MB took 282 ms to save, 480 in place, and a first draft 129. In one more run that day, at `0bab8bd`, a save took 86 and a first draft 59.

A save runs on a thread of its own. The window waits only for the copy of the text: below 1 ms for 10 MB, 2.2 ms on the M4 for 100 MB. On the EPYC 100 MB took 17 ms in this run and 76 ms in one before.

Drafts of a text of 100 MB, the same runs:

| | M4 | EPYC |
|---|---:|---:|
| First draft: the window waits | 2.2 | 18 |
| First draft: on the disk | 42 | 216 |
| Each later one: the window waits | 0.00 | 0.00 |
| Each later one: on the disk | 4.0 | 1.2 |
| Found again at the next start | 21 | 86 |

Run it: `sh files/tools/check.sh .deps/files-check && .deps/files-check times`.

### The app in a browser

All of the app over the line: 2.23 MB with gzip, of it 2.15 MB the program and 0.06 MB the worker for drafts. EPYC 9645, Linux, no window, browsers of Playwright 1.66, folder on the same machine, 1100 x 700, 2 Jan 2027, `bun web/app/check.ts`:

| | Chromium 161 | Firefox 162 | WebKit 27.2 |
|---|---:|---:|---:|
| First picture, first visit, one run | 125 ms | 173 ms | 178 ms |
| First picture after that, median of 7 | 58 ms | 118 ms | 76 ms |
| A letter, the program and the drawing | 0.9 + 0.4 ms | 1 + 1 ms | 1 + 1 ms |
| A file of 50 MB is there after | 308 ms | 239 ms | 524 ms |
| Opening it, the page does not answer for | 205 ms | 109 ms | 253 ms |
| To its end, ten letters, until the draft is written | 36 ms | under 30 ms | 36 ms |
| The first letter after it came back, as all of it goes into a new draft | 52 ms | under 30 ms | 50 ms |
| The oldest letter lost in 5 kills was typed | 3.9 s before | 3.2 s before | 2.7 s before |

- Firefox and WebKit give whole milliseconds only. WebKit of Playwright is not Safari.
- "Does not answer" is the longest time in which the page took no other event. The file goes once more in whole to the worker, for its draft.
- Over a line with a delay of 50 ms and 64 Mbit/s, made by Chromium, without a cache: first picture after 573 ms, median of 7.
- The demo draws as before, main and the branch in turns, 4 rounds of 100 letters and 100 turns of the wheel on one core. A letter: 3.9 to 4.2 and 3.8 to 5.0 ms in Chromium, 8 to 10 and 8 to 9 ms in Firefox. The wheel: 3.1 to 3.2 and 3.0 to 3.8 ms, 9 to 10 and 8 to 11 ms.
- The desktop app of Linux grew by 19 KB with it, and by 3 KB more with the files of the user, to 8.75 MB.

Files of the user, Chromium 161, all of the browser on one core, 2 Jan 2027. From the key until the mark "not saved" is gone: the file is read once more, compared, written and closed.

| Save | Median | Of |
|---|---:|---:|
| 1 KB | 39 ms | 20 |
| 1 MB | 59 ms | 10 |
| 50 MB | 475 ms, the page does not answer for 92 ms | 5 |

### Drafts in a browser

From the change until the text is flushed in the private store, and how long the page itself is busy, for it draws in the same thread. EPYC 9645, Linux, no window, all of the browser on one core, median of 7, ms, 2 Jan 2027:

| Text | | Chromium 161 | Firefox 162 | WebKit 27.2 |
|---|---|---:|---:|---:|
| 5 MB | first draft: the page is busy | 5.3 | 3 | 5 |
| | first draft: safe | 22 | 80 | 36 |
| | one key after it: the page is busy | 0.2 | below 1 | 1 |
| | one key after it: safe | 4.0 | 12 | 7 |
| 50 MB | first draft: the page is busy | 20 | 15 | 43 |
| | first draft: safe | 113 | 143 | 157 |
| | one key after it: the page is busy | 0.2 | below 1 | below 1 |
| | one key after it: safe | 5.8 | 11 | 7 |

Firefox and WebKit give whole milliseconds only. The worker's program is 156 KB, 59 KB with gzip, and its script 4 KB. In WebKit a new draft seems to wait for the page: while it drew a field with 2 MB of text at each key, on a busy machine, one took up to 0.8 s. Run it: [browser.md](browser.md#for-developers).

## Program size

An app that only colors a file, M4, build from an empty cache, 3 runs, median:

| App | Program | Build | CPU time of the build |
|---|---:|---:|---:|
| No highlighter | 0.19 MB | 0.3 s | 0.5 s |
| Core, 42 languages | 0.96 MB | 2.3 s | 10.0 s |
| Core and add-on, 192 languages | 1.87 MB | 3.6 s | 21.0 s |

The seven lexers of HTML, C, C++, Java, C#, YAML and SQL came later. They add 174 KB to a program with the whole core (one checker with the old and the new `colors`, Linux x86-64: 2,197,208 to 2,370,840 bytes). 
Twelve more came after them (Vue, Svelte, Astro, PHP, Kotlin, Swift, Ruby, TOML, Lua, Dockerfile, XML, patches). In the same change a program with only the core lost the translated lexers that one of our own stands in for. Linux x86-64, built on the EPYC without the headers for a window:

| Program | Before | Now | More |
|---|---:|---:|---:|
| [print](../examples/print/README.md): colors only | 1,394,024 bytes | 1,556,352 bytes | 12% |
| [show](../examples/show/README.md): a window with a file | 3,438,864 | 3,599,976 | 5% |
| The demo, with all languages and the translated lexers | 6,663,112 | 7,014,912 | 5% |

An app with only a chat, [chat](../examples/chat/README.md), is smaller than one that shows a file. 1 Jan 2027, with what a window needs:

| Program | Linux x86-64 | M4 |
|---|---:|---:|
| [chat](../examples/chat/README.md): answers with text as a page, code and diffs | 3,746,504 bytes | 3,709,009 bytes |
| The same when the app draws the text: `Prose.Own` | 3,599,256 | not built |
| [show](../examples/show/README.md) | 3,869,880 | 3,824,833 |

The editor app, [app](../app/README.md), on Linux x86-64, 2 Jan 2027: 7,630,248 bytes before images on pages, 8,594,808 with them: 13% more, 0.5 MB more in a download with gzip. Nearly all of it is the decoder for nine formats. `markdown` itself adds 23 KB, seen in the demo.

A project outside of this repository that shows a file in a window, as in the [README](../README.md#five-minute-start): Linux x86-64, built on an AMD EPYC 9645, a machine without the headers for a window, so all are a bit smaller than a program that opens one. `sh tools/outside.sh main show listed languages themes print`:

| Project | Packages fetched, with those of `ui` | Program |
|---|---:|---:|
| [show](../examples/show/README.md) | 21 | 3,336,384 bytes |
| The same; `languages`, `themes`, `lsp` and `diff` are in `package.blood` and not used | 25 | the same file, byte for byte |
| The same, with all 192 languages | 22 | 4,385,600 bytes |
| The same, with all 71 themes to choose from | 22 | 3,377,344 bytes |
| [print](../examples/print/README.md): colors only, no `ui` | 5 | 1,293,992 bytes |

On an Apple M4, macOS 27, 31 Dec 2026, in the same order: 3,609,877, 3,609,879, 4,617,770, 3,659,415 and 1,294,118 bytes.

## How it is measured

- Each number in the first tables is the middle one of three runs. A run gives the median and the slowest 1% of 20 to 4,000 single times, but fewer for work on whole files: 9 for 100,000 lines, 5 for a search, 3 for the compare of a million lines, 1 for all colors of a million lines and for the patch.
- The texts are the test files of Pierre, for the lexers also one file each of [click](https://github.com/pallets/click), [nvm](https://github.com/nvm-sh/nvm), [serde_json](https://github.com/serde-rs/json) and [Go](https://github.com/golang/go), and four of Monacula. For the larger texts they are repeated until they have the length. So a million lines hold few different states, and the caches of the processor know the text well.
- "Describe and lay out a frame" ends where the graphics system begins.
- In a window the program sends keys and scrolling to itself. The end is the time that macOS gives for the frame. So the keyboard, the way through the system and the light of the screen are not in it.
- Builds that are compared run in turns, never one after the other. Without that, a difference of a few percent says nothing.

## Limits

- One MacBook and one server. No Intel Mac, no Windows, no Linux with a screen, no 120 Hz.
- **The order of the code in the program matters.** With 97 functions more in `colors`, one build of an earlier version was 8% slower in TypeScript and up to 20% in JSON through `Code`, though the lexers alone were as fast. For the lexers alone the cause is known and mostly gone: [DESIGN.md](../DESIGN.md#our-own-lexers). Through `Code` we tried a fix. On the EPYC Python was 5% faster, shell 4% slower, the others the same. On the M4 all were 0.4 to 1.2% faster (5 languages, 8 rounds in turns). That is too little, so it is not in.
- **One and the same program file, copied, can be up to 20% faster or slower** on the EPYC (JSON). So a smaller difference in one table row says nothing. New copies in each round help.
- **On the EPYC, HTML can take 16% longer in one build than in the next, without a change to its lexer.** The cause is the place of its functions in the program file. A file of 11,328 lines took 1.38, 1.61, 1.62, 1.40 and 1.45 ms in five builds of this project, one after the other in its history (9 rounds in turns): it comes and goes. One program with the same functions in 8 other orders took 1.38 to 1.54 ms, the machine code the same each time. On the M4 there is none of it: 0.93 to 0.94 ms in four of these builds. Blood 0.0.28 gives no say in the order, so we left it.
- **Patterns made to be slow,** such as `a.*?z|a` in 200 KB of `a`: a step of the search takes up to 1.3 ms on the M4 and 2.1 ms on the EPYC (slowest 1%), single ones up to 3 and 12 ms. Run it: `.deps/times .deps/texts hard`.
- **Some runs are one refresh slower as a whole,** 16.7 ms for each delay. A second program, a few lines of Metal without our code, was slower in the same 3 of 6 runs and no other, and alone on the screen in 2 of 6. So it is macOS that shows all programs later then; we do not know why. A table with such runs in it says so, or gives each run. The others have none or leave them out: the delay of each frame is compared with the refreshes, so they can be told apart.
- **Languages without a lexer of our own** use translated ones: MDX, patterns and the 150 of the add-on. In Markdown the tags of HTML, front matter and the marks of a quote with a fence use them too.
