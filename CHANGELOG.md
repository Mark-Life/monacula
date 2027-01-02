# What is new

The editor and the packages each have their own numbers. Before 1.0, a new middle number of the packages may rename or remove public names: this page lists them.

A version is out when it is among the [releases](https://github.com/Mark-Life/monacula/releases). Until then its tag does not exist: take `branch: "main"`.

## The editor, 0.1.0

The first release of Monacula, a light code editor for macOS, Windows and Linux. It is young: please keep a copy of what matters, and [tell us](https://github.com/Mark-Life/monacula/issues) what goes wrong.

![Files in tabs](docs/app.png)

**What it can do**

- Opens files in tabs, up to 1 GB each. Colors for 192 languages, 73 themes, and your own font.
- Keeps unsaved text. Quit without saving, or after a crash, start again: your tabs and your text are back.
- Many carets, find and replace with patterns, quick open, and a list of all commands with their keys.
- Shows Markdown as a page that you can write on, with tables, checkboxes and pictures.
- `monacula FILE:12` in a terminal, and `monacula --wait` as the editor of git.
- Looks for a new version, and asks before it installs one. It sends nothing about you: [how it works](docs/updates.md).

[All keys and settings](app/README.md).

**What it cannot do yet**

- No list of the files in a folder, no git, no completion or errors from a language server, no extensions.
- macOS only on Apple chips, from version 15. Windows and Linux only on Intel and AMD, with a processor from about 2013 or newer.
- On Linux it does not talk to screen readers.
- On Windows and Linux we have tested it only by script, on machines without a real screen. Do you have one? 15 minutes of your time help us: [Windows](docs/windows-test.md), [Linux](docs/linux-test.md).

**The first start**

The files have no signature of Apple or Microsoft. That costs money, and we do not have one yet. So your system warns you, once:

| | File | What you do |
|---|---|---|
| **macOS** | `Monacula-macos-arm64.zip` | Move Monacula to Applications and open it. macOS says that it cannot check it: click **Done**. Then System Settings, Privacy & Security, at the bottom **Open Anyway** |
| **Windows** | `Monacula-Setup.exe`, or the `.zip` to try it without installing | "Windows protected your PC": **More info**, then **Run anyway**. If that button is missing, Smart App Control blocks it, and there is no way around |
| **Linux** | `Monacula-linux-x64.tar.gz` | No question. Unpack it and run `./monacula` |

`SHA256SUMS` has the sum of each file. New versions that the app installs itself carry our own signature, and the app checks it.

## The packages, 0.1.0

The parts of the editor, for your own program in Blood 0.0.28: 26 packages that color, show and edit code, diffs, chat answers and Markdown.

- **Start:** [five minutes to a window with code](README.md#five-minute-start), then [which package to take](docs/choose.md). The page of each package has a whole program to copy, with its size and limits.
- **Take them** by this tag, in `package.blood`:

```blood
Dep { name: "monacula.code", source: .Git {
    url: "https://github.com/Mark-Life/monacula.git"
    tag: "v0.1.0", path: "code"
} }
```

- **What we promise:** from 0.1.0 to 0.1.1 your program still builds. 0.2.0 may rename or remove names, and this page will say what to write instead. Names whose explanation starts with `Inner:` are not for you: [all of it](docs/release.md#what-a-version-promises).
- **Licenses:** ours is MIT. The lexers come from Pierre Highlights, Apache 2.0. Each package brings the notices that it needs: hand them on with your program.
- **Where it is slow, and how fast it is:** [docs/speed.md](docs/speed.md). **What works where:** [docs/systems.md](docs/systems.md).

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
- `markdown.read`, `HTML_TAG`, `IMAGE`, `MONO`, `STRIKE`

Do not use a public name if its doc comment starts with `Inner:`. Such names [may change in any version](docs/release.md#what-a-version-promises).
