# Monacula

Packages in the [Blood](https://github.com/anomalyco/blood) language that color, show and edit code and diffs.
A text is stored once, and whole, streamed and edited text get equal colors. A young project, made with the help of AI.

![The demo: a file, a stream and an editor](docs/demo.png)

## Five-minute start

You need Blood 0.0.28 and Clang 16 or newer. For a window, [Linux](docs/demo.md#linux) needs four commands before, and [Windows](docs/demo.md#windows) its SDK. In a new folder make two files.

`package.blood`:

```blood
Package {
    name: "show"
    entry: "show.main"
    deps: [
        Dep { name: "monacula.colors", source: .Git { url: "https://github.com/Mark-Life/monacula.git", branch: "main", path: "colors" } }
        Dep { name: "monacula.code", source: .Git { url: "https://github.com/Mark-Life/monacula.git", branch: "main", path: "code" } }
        Dep { name: "monacula.view", source: .Git { url: "https://github.com/Mark-Life/monacula.git", branch: "main", path: "view" }, allow_ffi: true }
        Dep { name: "monacula.host", source: .Git { url: "https://github.com/Mark-Life/monacula.git", branch: "main", path: "host" }, allow_ffi: true }
        Dep { name: "monacula.window", source: .Git { url: "https://github.com/Mark-Life/monacula.git", branch: "main", path: "window" }, allow_ffi: true }
        Dep { name: "ui", source: .Blood, allow_ffi: true, allow_callbacks: ["blood_ui_live_relayout_cb"] }
        Dep { name: "ui.app", source: .Blood, allow_ffi: true }
    ]
}
```

`main.blood`:

```blood
/// Shows a file: scroll, select, copy.     show FILE
namespace show

pub fn main() -> u8 {
    provide { std.sys.Host, ui.WindowHost, monacula.host.Refresh, monacula.host.User, monacula.host.Screen.Real } {
        let .Some(path) = std.os.args().get_cloned(0) else { std.sys.Stdio.eprintln("show FILE"); return 2 }
        let .Ok(bytes) = try std.sys.Fs.read(path) else { std.sys.Stdio.eprintln("cannot read ${path}"); return 2 }
        let lang = monacula.colors.Lang.of_path(path) ?? monacula.colors.PLAIN
        let code = monacula.code.Code.of(lang, bytes)
        monacula.window.show(path, monacula.window.Page.to_read(move code), monacula.colors.Engine.new())
    }
}
```

Then:

```sh
blood pkg lock          # takes the newest commit and writes it into package.lock
blood build -o show
./show main.blood
```

A window opens with your file in it. It scrolls, selects and copies. Next:

| I want to | Example with its guide |
|---|---|
| Show a file | [show](examples/show/README.md) |
| Stream chat answers: text as a page, code and diffs | [chat](examples/chat/README.md) |
| Show a diff, accept and reject | [changes](examples/changes/README.md) |
| Edit text and hear of changes | [edit](examples/edit/README.md) |
| Use a theme and switch it | [theme](examples/theme/README.md) |
| Only colors, without a window | [print](examples/print/README.md) |
| Find and replace; errors and completion; open and save | [find](docs/find.md); [hints](docs/hints.md); [files](docs/files.md) |
| Edit Markdown as a page | [markdown](docs/markdown.md) |

## Packages

The package of the folder `diff-view` is `monacula.diff_view`, and so on. A package that you do not use adds nothing to your program: [measured](docs/speed.md#program-size).

| Folder, package | Does |
|---|---|
| `window` | The shortest way to a window with code in it |
| `diff-window` | The same for changes |
| `chat` | Answers of a model while they arrive: text as a page, blocks of code and diffs in one list |
| `text` | Text tree, edits, undo |
| `colors` | Lexers, states, tokens, themes |
| `code` | A text, its colors and notes, kept right under edits and streams |
| `view` | Draws it in a Blood `ui` window |
| `editor` | Changes the text at all carets, undo, brackets, indent, comments |
| `markdown` | Markdown as a page to write on, as fast as code: [how](docs/markdown.md) |
| `diff` | Line and word diffs, rows for a diff view, patches |
| `diff-view` | Changes of many files, in one column or side by side: edit, accept, reject, find |
| `find` | Finds words or a pattern, in small steps, kept right under edits |
| `notes` | Marks on a text, such as errors or changes, that move with its edits |
| `host` | A loop with one frame for each refresh, fonts for code, what the user has set in the system |
| `languages` | 152 rarer languages |
| `themes` | 71 well-known themes, Dracula first |
| `zed-theme` | Reads Zed theme files |
| `vscode-theme` | Reads VS Code theme files |
| `hints` | A list for completion and a box for messages |
| `lsp` | Talks to language servers; bytes in, bytes out |
| `lsp-run` | Runs a language server on a thread of its own |
| `files` | Opens and saves files without damage, keeps drafts of unsaved text |
| `rich` | Code with its colors as HTML and as RTF |
| `rich-copy` | Puts that on the clipboard of macOS and Windows |

Not for use as packages: `demo` has all parts in one program ([how](docs/demo.md)), [app](app/README.md) is a light text editor, `web` is the demo in a browser, `bench` takes the times.

## Limits

- Daily work is done on macOS, arm64. Linux, Windows and Chrome are checked by scripts, without a real screen. The start above, `window`, `diff-window` and the examples have run only on Linux so far: [what works where](docs/systems.md).
- Only Blood 0.0.28 is tried. Names may still change before 1.0: see the [changelog](CHANGELOG.md).
- `monacula.window` opens one window. In a browser, or in a loop of your own, use `view` and `editor` directly, as the demo does.
- 40 languages are in the core, 152 more in `languages`. All others show as plain text.
- What is slow: [docs/speed.md](docs/speed.md#limits).

More: [how it works](DESIGN.md), [how fast it is](docs/speed.md), [tests](docs/checks.md), [releases](docs/release.md).

## License

Own code: MIT, see [LICENSE](LICENSE).

The lexers are a translation to Blood of [Pierre Highlights](https://github.com/pierrecomputer/pierre) (`@pierre/highlights`), Copyright 2025 Pierre Computer Company, Apache 2.0.
Those for JSON, TypeScript, JavaScript, JSX, Python, shell, CSS, SCSS, Less, Rust, Go, C, C++, Java, C#, YAML, SQL, HTML, Vue, Svelte, Astro, PHP, Kotlin, Swift, Ruby, TOML, Lua, Dockerfile, XML, patches, Blood and the text of Markdown are written by hand after the same sources.
The rules for Blood and two of its styles come from the [Blood](https://github.com/anomalyco/blood) repository, Copyright (c) 2026 Anomaly, MIT. The third has the colors of VS Code, Copyright (c) Microsoft Corporation, MIT.
The themes of the add-on are by other authors, under MIT or Apache 2.0: [themes/NOTICE.md](themes/NOTICE.md).
Details: [NOTICE](NOTICE) and [licenses/Apache-2.0.txt](licenses/Apache-2.0.txt).
