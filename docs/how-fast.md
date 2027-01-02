# How fast it is

**Typing is about as fast as a 60 Hz screen allows, even in a file of 108,000 lines.** On a MacBook Air M4 a letter is on the screen about 27 ms after the key. The best possible there is 25 ms.

## What you feel

All on a MacBook Air M4 with a 60 Hz screen:

| What you do | Time |
|---|---:|
| Type a letter | 27 ms |
| Scroll | no refresh missed |
| Open the app with a file of 108,000 lines | 0.23 s |
| Open a second file in a tab | 0.1 s |
| Find all 116,161 places with `return` in a million lines | 7.5 ms |
| Get a million lines in memory ready to draw | 1.5 ms |
| Color all of these lines | 150 ms |
| See new text of a chat answer | 21 to 27 ms |

| Memory | MB |
|---|---:|
| The app with 1 or 2 files | 51 to 63 |
| The app with 100 files in tabs | 74 |
| Colors for a million lines, on top of the 49 MB of text | 40 |

## Against other editors

Monacula opens large files fastest. With a small file, Sublime Text and gedit start sooner, and Sublime Text shows a letter sooner.

| A small file | Start | Memory | Type a letter |
|---|---:|---:|---:|
| **Monacula** | 306 ms | 111 MB | 18 ms |
| VSCodium | 2,420 ms | 1,140 MB | 26 ms |
| Sublime Text | 224 ms | 136 MB | 11 ms |
| gedit | 278 ms | 25 MB | 21 ms |
| CodeMirror 6 | 537 ms | 375 MB | 23 ms |
| Monaco | 864 ms | 525 MB | 23 ms |

| A file of 100 MB | Open | Type a letter |
|---|---:|---:|
| **Monacula** | 411 ms | 16 ms |
| VSCodium | 2,600 ms | 17 ms |
| Sublime Text | 4,020 ms | 11 ms |
| gedit | 2,870 ms | 81 ms |
| CodeMirror 6 | 931 ms | 25 ms |
| Monaco | 1,420 ms | 16 ms |

- Measured on a Linux server **without a graphics card**. Monacula is made to draw with one, so here the processor does that work. We have not compared editors on a computer with a card.
- VSCodium is VS Code without Microsoft's additions. It does much more than Monacula.
- CodeMirror and Monaco run in Chromium, and the browser counts in their start and memory.
- The very first start took Monacula 842 ms. Only VSCodium was slower.

[All rows](speed.md#against-whole-editors), also for a line of 10 MB.

## Against other libraries

Coloring a large TypeScript file, on the M4:

| Highlighter | Time |
|---|---:|
| **Monacula**, native | 1.02 ms |
| Pierre Highlights, WebAssembly | 1.13 ms |
| **Monacula**, WebAssembly | 1.24 ms |
| Lezer, the parser of CodeMirror | 37.8 ms |
| Shiki, JavaScript engine | 125 ms |

Shiki and Lezer do more work: Shiki also picks theme colors, and Lezer builds a syntax tree.

Comparing two texts, on the M4:

| Diff library | A million lines, 1,000 changes | 500,000 lines, all changed |
|---|---:|---:|
| **Monacula** | 9.53 ms | 35.5 ms |
| Blood's own `diff` | 48.2 ms | 32.4 ms |
| imara-diff, Myers | 58.5 ms | 25.9 ms |
| imara-diff, histogram | 91.5 ms | 43.3 ms |

[More languages and libraries](speed.md#against-others), and [what is not equal](../bench/compare/README.md#what-is-not-equal) in these tests.

## Where it is slow

- **Thousands of carets.** With 10,000 carets a letter takes 32 to 44 ms on the M4, and some refreshes are missed. On a Markdown page, 6,000 carets take about 150 ms on the Linux server.
- **100 MB files.** You can type at once, but the server's processor stays busy for about 3 s to color the whole file.
- **Large files in a browser.** When you open 50 MB, the page freezes for 0.1 to 0.25 s on the server.
- **No graphics card.** The processor has to draw, and that is about 10 of the 16 ms a letter takes on the server.
- **The first start of a new version on a Mac** takes about 0.4 s, because macOS checks the program.
- **macOS itself** sometimes shows all programs one refresh late. A letter then takes about 44 ms.

Not measured: Windows, Intel Macs, 120 Hz screens, and Linux with a graphics card.

## Measure it yourself

Run these in a copy of the [repository](https://github.com/Mark-Life/monacula), on macOS or Linux. You need Blood 0.0.28, Clang, git and curl.

| Command | What it measures | Time |
|---|---|---:|
| `sh bench/all.sh my-numbers.md` | Opening, typing, search, diff | 2 min |
| `sh bench/compare/run.sh my-numbers.md` | Other libraries. Also needs Bun, Cargo and `wasm-ld` | 7 min |
| `sh bench/compare/editors/run.sh my-numbers.md` | Other editors, Linux only. [Needs more](../bench/compare/README.md#whole-editors) | 45 min |

The numbers on this page are from 31 Dec 2026 to 2 Jan 2027. [All measurements](speed.md) has the rest, and how each was made.
