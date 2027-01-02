# What is new

All packages share one version. Before 1.0, a new minor version may rename or remove public names. This page lists them.

The editor has [its own list](app/NEWS.md).

## 0.1.0

Not released yet. For Blood 0.0.28.

### What you can do

**Code**

- Color 42 languages, and 150 more with [`languages`](languages/README.md).
- Show or edit a file in a window with a few lines: [`window`](window/README.md).
- Edit with multiple carets, and [find and replace](docs/find.md).
- Show completions, and errors from a [language server](lsp/README.md). It can color names too: `lsp.Options.names`.
- Use your users' themes from [Zed](zed-theme/README.md) and [VS Code](vscode-theme/README.md).
- Open and save [files](docs/files.md) safely, and keep drafts of unsaved text.
- [Copy code with its colors](rich-copy/README.md) on macOS and Windows.

**Changes**

- Show a diff or a patch, and let the user edit, accept and reject: [`diff_window`](examples/changes/README.md).
- Read patches as models write them, without file names or line numbers: `diff.Options.loose`.
- Show a diff as one block in your own list: `diff_view.Review.in_block`.

**Chat and Markdown**

- Show a model's answer as it arrives, with text, code and diffs: [`chat`](examples/chat/README.md).
- Let the user edit Markdown on a formatted page, with tables and images: [`markdown_window`](docs/markdown.md).
- Show Markdown that only grows, without the editor: `markdown.Flow`.

**Systems**

- On Linux, all languages and color emoji work with the fonts of the system: [`letters`](letters/README.md).
- On Linux, screen readers such as Orca [read the editor](docs/systems.md#screen-readers-under-linux): `host.tell`. Nobody has listened yet.
- Without a graphics card, draw faster where your app has painted the background already: `view.Look.ground`.
- In a browser, [drafts](docs/browser.md) survive a reload: `files.Keeper.by_post`.

[Which package to take](docs/choose.md).

### What you must change

Only if you took a commit from before 2 January 2027.

| Before | Now |
|---|---|
| `diff_view.Review.command` | `Review.run` |
| `diff_view.Review.run(act)` | `run(act, now)`. It returns a `Reply` |
| `diff.Diff.relayout` | `set_layout` |
| `view.Pane.seen` | `seen_lines` |
| `diff.Reader.into_files` | `take` |
| `colors.Lexer.more(mut m, mut g, lang: u32)` | `lang: monacula.colors.Lang` |
| `Look.wide_face`, `markdown.Type.far` | Remove them. The font for Chinese is found without them |
| `Editor.paste` and `Editor.cut` on a Markdown page | `markdown.Page.paste` and `markdown.Page.cut` |
| A cut deleted the text at once | On `editor.Need.Cut`, copy the text, then call `Editor.cut` or `Review.cut` |
| `view.Event.Up` when the mouse button goes up | Send `Drop { x, y }`. `Up` now means that the drag was cancelled |
| `host.faces` and `markdown.faces` returned another type | They return a `Vec<ui.app.FontSpec>`, as `window.Spec.fonts` takes it |
| `Pane.tell_host`, then `host.announce`, in a window you build yourself | `host.tell(mut window, code, mut pane, look, place)` does both. Without it, screen readers on Linux do not read the text |
| `host.announce` needed `ui.WindowHost` | It also needs `monacula.letters.Fonts` |
| An id in a window you build yourself: `ui.key("window").child(key)` | `window.id_of(key)`. The old id finds nothing and gives no error |

**In `main`,** provide two more services: `monacula.letters.Fonts`, and for a window `monacula.host.Screen.Real`.

**In a `match`,** add the new cases:

| Type | New cases |
|---|---|
| `view.Event` | `Drop`, `Visit`, `Middle` |
| `editor.Need` | `Cut`, `Select`, `PasteSelected` |
| `files.News` | `Lost`, `Elsewhere`. They come only in a browser |

**No longer public:**

- `view.seek_in`, `view.Pane.unfold_line`
- `diff_view.word_ground`, `diff_view.path_of`
- `zed_theme.parts.one_ink`, `code.WIDE`
- `hints.beside`, `hints.rows`, `hints.Row`

Do not use a public name if its doc comment starts with `Inner:`. Such names [may change in any version](docs/release.md#what-a-version-promises).
