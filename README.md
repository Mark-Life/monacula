# Monacula

A code highlighter, viewer and editor package in the [Blood](https://github.com/anomalyco/blood) language.
The text is stored once. Whole, streamed and edited text get equal colors.

![The demo: a file, a stream and an editor](docs/demo.png)

## State

Early: not run in a real window yet.

Not built yet: input methods (Chinese, Japanese), caret blink, soft wrap, scroll while you drag outside the pane, exact caret places in right-to-left text.

## Packages

| Folder | Package | Does |
|---|---|---|
| `text` | `monacula.text` | Text tree, edits, undo |
| `colors` | `monacula.colors` | Lexers, states, tokens, themes |
| `code` | `monacula.code` | A text and its colors, kept right under edits and streams |
| `view` | `monacula.view` | Draws it in a Blood `ui` window |
| `demo` | `monacula.demo` | A file, a stream and an editor side by side |

How it works and measured times: [DESIGN.md](DESIGN.md).

## Tests

You need [Blood](https://github.com/anomalyco/blood) 0.0.28 with Clang 16 or newer. The gate also needs `git`, [Bun](https://bun.sh) and network access on its first run.

```sh
sh tools/test.sh   # unit tests of all packages
sh tools/gate.sh   # colors and code against Pierre
```

The gate fetches [Pierre](https://github.com/pierrecomputer/pierre) at a pinned commit, makes its cases from it and builds two checkers. All of it goes into `.deps/`, which git ignores.

| Checker | Compares |
|---|---|
| `code/tools/gate` | Whole, streamed, edited and undone text |
| `colors/tools/checker` | Colors with Pierre's own WebAssembly, and the lexers written by hand with the translated ones |

To make `colors/gen` again: `sh tools/pierre.sh && bun colors/tools/gen.ts .deps/pierre/packages/highlights`.

## Demo picture

On macOS, without a window:

```sh
blood build monacula.demo.main -o .deps/demo
.deps/demo --shot docs/demo.png docs/sample/queue.ts docs/sample/answer.md
```

On Linux, `ui` also needs the Wayland, XCB and xkbcommon headers.

## License

Own code: MIT, see [LICENSE](LICENSE).

The lexers are a translation to Blood of [Pierre Highlights](https://github.com/pierrecomputer/pierre) (`@pierre/highlights`), Copyright 2025 Pierre Computer Company, Apache 2.0.
Those for JSON, TypeScript, JavaScript and JSX are written by hand after the same sources.
Details: [NOTICE](NOTICE) and [licenses/Apache-2.0.txt](licenses/Apache-2.0.txt).
