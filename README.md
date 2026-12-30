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

Used with Blood 0.0.28.

```sh
for p in text colors code view demo; do blood test $p; done
```

Two more checkers build outside the package family:

```sh
sh code/tools/gate.sh <work folder>      # whole, streamed, edited and undone text
sh colors/tools/check.sh <work folder>   # against Pierre
```

Both need case files. `colors/tools/cases.ts` makes them with `bun` from a checkout of [Pierre](https://github.com/pierrecomputer/pierre). See the top of each file for usage.

## License

Own code: MIT, see [LICENSE](LICENSE).

The lexers are a translation to Blood of [Pierre Highlights](https://github.com/pierrecomputer/pierre) (`@pierre/highlights`), Copyright 2025 Pierre Computer Company, Apache 2.0.
Details: [NOTICE](NOTICE) and [licenses/Apache-2.0.txt](licenses/Apache-2.0.txt).
