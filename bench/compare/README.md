# Monacula beside other programs

```sh
sh bench/compare/run.sh my-numbers.md
```

macOS or Linux, no window, about 7 minutes. It needs Blood 0.0.28, Clang, `wasm-ld`, git, curl, [Bun](https://bun.sh) and Cargo. It fetches the texts and the other programs in fixed versions into `.deps`, builds, runs three rounds and prints the tables of [docs/speed.md](../../docs/speed.md#against-others).

| Program | Version | License | Fixed by |
|---|---|---|---|
| [Pierre Highlights](https://github.com/pierrecomputer/pierre) | 0.7.0 | Apache-2.0 | `bun.lock` |
| [Lezer](https://lezer.codemirror.net), the parser of CodeMirror | 1.5.8 for TypeScript | MIT | `bun.lock` |
| [Shiki](https://shiki.style) | 4.8.3 | MIT | `bun.lock` |
| [highlight.js](https://highlightjs.org) | 11.13.0 | BSD-3-Clause | `bun.lock` |
| [imara-diff](https://github.com/pascalkuthe/imara-diff) | 0.2.0 | Apache-2.0 | `imara/Cargo.lock` |
| `diff` of [Blood](https://github.com/anomalyco/blood) | 0.0.28 | MIT | comes with Blood |
| git | the one you have: the table names it | GPL-2.0, only run, nothing of it is here | |

## Rules

1. **Same text.** All read the same files: `bench/texts.sh` for colors, and sources of Blood with changes from a fixed seed for diffs.
2. **Same work.** Coloring ends when each token has its kind. An edit ends when all colors that it changes are right. A diff ends when the changed lines are known. A table says how many tokens came out, and the diffs how many lines, so you see who did less. highlight.js gives no tokens.
3. **Warm.** 0.3 s of the same work first, then 0.5 s or 15 runs, whichever is longer: the median. Diffs: the median of 7.
4. **Cold.** A new process, from before the library is loaded to the first colored text. The native program has its library in itself, so its clock starts with the first call.
5. **The best of the other side.** Pierre gives raw records, its fastest form, and gets bytes. Shiki runs with both of its engines. git and imara-diff run with histogram and with Myers. Text that a program wants as a string is a string before the clock starts.
6. **Three rounds,** in each one program after the other. The tables have the middle one.
7. **One process at a time,** free to use other cores: Bun cleans up and compiles there.

## What is not equal

- highlight.js can only give HTML, so it also writes that.
- Shiki also picks the color of a theme for each token.
- Lezer makes a tree, which an editor uses for more than colors.
- After an edit Lezer keeps what is still right of its tree, and its text stays cut at the edited line, so nothing is joined. It does not say which colors changed: we ask it for those of the line with the key, and for all behind the backtick. An editor asks for those on screen.
- imara-diff runs with its clean-up of the blocks (`postprocess_lines`), as git does.
- Lezer reads the JSON without comments: a comment is an error for it, and it goes on.
- git is a process that reads files. The time of `git diff` for two empty files is taken off.
- "Native" is not in Bun. To compare code with code, look at the row "WebAssembly in Bun".

Programs that we may not publish numbers of, or that cannot be fetched in a fixed version, are left out.

## Whole editors

```sh
sh bench/compare/editors/run.sh my-numbers.md
```

Linux x64, about 45 minutes, 3 GB in `.deps/editors`. Nothing is installed and nothing shows on your screen: all runs on an X server of its own. It needs Blood, Bun, curl, unzip, xz, Xvfb, openbox, and a C compiler with the headers of X11 and XTEST (`libxtst-dev`). `ONLY="monacula sublime"` picks some, `ROUNDS=1` is quicker, `CORES=8-11` keeps the editors on these cores: the published table has that, and its numbers depend on it.

| Editor | Version | License | Fixed by |
|---|---|---|---|
| [VSCodium](https://vscodium.com): VS Code without the parts of Microsoft | 1.143.17232 | MIT | SHA-256 in `fetch.sh` |
| [Sublime Text](https://www.sublimetext.com) | build 4215 | its own: free to try, says nothing of numbers | SHA-256 in `fetch.sh` |
| [gedit](https://gedit-text-editor.org), only on Debian 13 with GTK 3 | 48.1 | GPL-2.0-or-later, only run, nothing of it is here | SHA-256 in `gedit.txt` |
| [CodeMirror](https://codemirror.net), its basic setup | 6.0.2 | MIT | `bun.lock` |
| [Monaco](https://microsoft.github.io/monaco-editor/) | 0.58.0 | MIT | `bun.lock` |
| [Chromium](https://www.chromium.org), for the last two | 162.0.8254.0, revision 1785341 | BSD-3-Clause | SHA-256 in `fetch.sh` |

**Left out: Zed.** Its [terms](https://zed.dev/terms) of 18 Nov 2026 call performance information about its products confidential. Its source is free, but a build of that is not what people download. VS Code of Microsoft has terms of its own, so VSCodium stands for it.

How it is measured:

1. **From outside, the same for all.** [watch.c](editors/watch.c) starts the program, presses keys with XTEST, as a keyboard would, and reads the middle of the screen over and over. It knows nothing of the program.
2. **Start:** from `exec` until the letters of the last picture stand there, in any color. **Complete:** the last change. A jump to the end has both too: the first change and the last one.
3. **Until it rests:** the last quarter of a second in which the program and all its processes took more than 30% of one core.
4. **A key:** from the press until the picture has changed at least 5 points wide, so a caret that blinks does not count. The median of 10 or 20, each after a pause. All rows start left of the watched part, so a letter at the start of a row moves what is in it.
5. **Memory:** PSS of all its processes, 10 s after it rests. Memory that two processes share counts once.
6. **Same files:** 200 rows of JavaScript, the same up to 100 MB, and one row of 10 MB between 60 short ones. Long lines wrap nowhere.
7. **Each start has a home of its own,** as it was after one start before: caches are full, and nothing that was typed comes back. That start before, with an empty home, has its own row: one run, with the files in the cache of the disk. Files are in the cache of the disk. Three rounds, one program after the other, the middle one counts.
8. **Updates, reports, AI and sync are off** where there is a setting. No account, no extensions, else all as it comes. `run.sh` has each setting.

What is not equal:

- **No graphics card.** Here all draw with the processor, each in its own way. Monacula draws through Vulkan, so Mesa's `lavapipe` stands in for the card and does all its work on the processor: the longest way of all. Chromium and VSCodium run with `--disable-gpu` and paint with Skia. Sublime Text and gedit paint with the processor anyway. With a card the times of a key say something else.
- An X server without a screen has no refresh. Programs that wait for one wait for a clock.
- VSCodium does much more: it looks for mistakes in the code, has extensions and a terminal. CodeMirror and Monaco are parts for a page, and their start has the start of a browser in it.
- VSCodium and Monaco cut very long rows off and offer "Show more". At the end of the 100 MB only Monacula shows colors.
- The size of gedit is without GTK, which the system has. That of Monacula is without Mesa and the fonts of the system. CodeMirror and Monaco count with their browser, which is nearly all of it.
- Chromium runs without its sandbox, else nobody may read its memory.
