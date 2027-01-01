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

Not compared: whole editors in a browser, such as Monaco and CodeMirror. Programs that we may not publish numbers of, or that cannot be fetched in a fixed version, are left out.
