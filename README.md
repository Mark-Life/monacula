# Monacula

A fast, light code editor for macOS, Windows and Linux, and the packages it is made of.
With the packages you can color, show and edit code, diffs, chat answers and Markdown in your own app, written in the [Blood](https://github.com/anomalyco/blood) language. It is a young project, made with the help of AI.

- **To use the editor:** [what it can do, and how to get it](app/README.md).
- **To use the packages:** start below.

![The demo: a file, a text that is still arriving, and an editor](docs/demo.png)

## Five-minute start

You need Blood 0.0.28 and Clang 16 or newer. To open a window, [Linux](docs/demo.md#linux) also needs four commands first, and [Windows](docs/demo.md#windows) needs its SDK. Make two files in a new folder.

`package.blood`:

```blood
Package {
    name: "show"
    entry: "show.main"
    deps: [
        Dep { name: "monacula.letters", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "letters"
        }, allow_ffi: true }
        Dep { name: "monacula.colors", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "colors"
        } }
        Dep { name: "monacula.code", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "code"
        } }
        Dep { name: "monacula.view", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "view"
        }, allow_ffi: true }
        Dep { name: "monacula.host", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "host"
        }, allow_ffi: true }
        Dep { name: "monacula.window", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "window"
        }, allow_ffi: true }
        Dep {
            name: "ui", source: .Blood, allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
        Dep { name: "ui.app", source: .Blood, allow_ffi: true }
    ]
}
```

`main.blood`:

```blood
/// Shows a file: scroll, select, copy.     show FILE
namespace show

pub fn main() -> u8 {
    provide {
        std.sys.Host, ui.WindowHost, monacula.host.Refresh,
        monacula.host.User, monacula.host.Screen.Real, monacula.letters.Fonts
    } {
        let .Some(path) = std.os.args().get_cloned(0) else {
            std.sys.Stdio.eprintln("show FILE")
            return 2
        }
        let .Ok(bytes) = try std.sys.Fs.read(path) else {
            std.sys.Stdio.eprintln("cannot read ${path}")
            return 2
        }
        let lang = monacula.colors.Lang.of_path(path) ?? monacula.colors.PLAIN
        let code = monacula.code.Code.of(lang, bytes)
        let page = monacula.window.Page.to_read(move code)
        monacula.window.show(path, move page, monacula.colors.Engine.new())
    }
}
```

Then:

```sh
blood pkg lock          # finds the newest commit and writes it to package.lock
blood build -o show
./show main.blood
```

A window opens with your file in it. You can scroll, select and copy. Next:

| I want to | Guide |
|---|---|
| Show a file | [show](examples/show/README.md) |
| Show chat answers as they arrive, with text, code and diffs | [chat](examples/chat/README.md) |
| Show a diff, and accept or reject changes | [changes](examples/changes/README.md) |
| Edit text and react to changes | [edit](examples/edit/README.md) |
| Set a theme and switch it | [theme](examples/theme/README.md) |
| Color code without a window | [print](examples/print/README.md) |
| Find and replace; show errors and completion; open and save files | [find](docs/find.md); [hints](docs/hints.md); [files](docs/files.md) |
| Edit Markdown as a page | [markdown-window](markdown-window/README.md), [what it can do](docs/markdown.md) |

The first `pkg lock` fetches all and takes some 20 seconds. Write a `Dep` for each package whose names you use, also when another one brings it along. Before you build on it, name a release or a commit in place of `branch`: [how](docs/release.md#from-one-commit-to-the-next).

## Packages

**[Which one to take](docs/choose.md)**: by what you want to do, with the size of the smallest program. The folder `diff-view` holds the package `monacula.diff_view`, and so on. The page of each package has a program to copy.

| Folder | What it does |
|---|---|
| [`window`](window/README.md) | Opens a window with code in it, in a few lines |
| [`diff-window`](diff-window/README.md) | The same for a diff |
| [`markdown-window`](markdown-window/README.md) | The same for a Markdown page |
| [`chat`](chat/README.md) | Shows a model's answers as they arrive: formatted text, code and diffs in one list |
| [`text`](text/README.md) | Stores the text, with edits and undo |
| [`colors`](colors/README.md) | Splits code into tokens and gives them colors |
| [`code`](code/README.md) | Keeps a text together with its colors and notes while it changes |
| [`view`](view/README.md) | Draws code in a Blood `ui` window |
| [`editor`](editor/README.md) | Edits at every caret, with undo, brackets, indent and comments |
| [`markdown`](markdown/README.md) | Markdown as a page to write on, with its pictures, as fast as code: [how](docs/markdown.md) |
| [`diff`](diff/README.md) | Compares texts by line and word, and reads and writes patches |
| [`diff-view`](diff-view/README.md) | Shows changes in many files, in one column or side by side: edit, accept, reject, find |
| [`find`](find/README.md) | Finds words or a pattern in small steps, and keeps the hits right while you edit |
| [`notes`](notes/README.md) | Marks on a text, such as errors or changes, that move along when you edit |
| [`host`](host/README.md) | Draws one frame for each screen refresh, finds fonts for code, and reads the user's system settings |
| [`letters`](letters/README.md) | On Linux: letters of all languages and emoji in color, from the fonts of the system. Elsewhere it does nothing |
| [`languages`](languages/README.md) | Colors for 150 rarer languages |
| [`themes`](themes/README.md) | 71 well-known themes, such as Dracula |
| [`zed-theme`](zed-theme/README.md) | Reads Zed theme files |
| [`vscode-theme`](vscode-theme/README.md) | Reads VS Code theme files |
| [`hints`](hints/README.md) | A completion list and a box for messages |
| [`lsp`](lsp/README.md) | Speaks the protocol of language servers; bytes in, bytes out |
| [`lsp-run`](lsp-run/README.md) | Runs a language server on its own thread |
| [`files`](files/README.md) | Opens and saves files safely, and keeps drafts of unsaved text |
| [`rich`](rich/README.md) | Turns colored code into HTML and RTF |
| [`rich-copy`](rich-copy/README.md) | Puts that on the clipboard, on macOS and Windows |

These folders are not packages for your app: [app](app/README.md) is the editor, `demo` has all parts in one program ([how to run it](docs/demo.md)), `web` is the demo for a browser, [site](site/README.md) is the public site, and `bench` measures speed.

## Limits

- We work with it every day on macOS, arm64. Linux, Windows and Chrome are checked by scripts, without a real screen: [what works where](docs/systems.md).
- We have only tried Blood 0.0.28. Names may still change before 1.0: [what we promise](docs/release.md#what-a-version-promises).
- `monacula.window` opens one window. In a browser, or in your own event loop, use `view` and `editor` directly, as the demo does.
- The core knows 42 languages, and `languages` adds 150. Any other language shows as plain text.
- Where it is slow: [docs/speed.md](docs/speed.md#limits).

More: [how it works](DESIGN.md), [how fast it is](docs/speed.md), [tests](docs/checks.md), [what is new](CHANGELOG.md), [releases](docs/release.md), [security](SECURITY.md).

## License

Our own code is under MIT: see [LICENSE](LICENSE).

The lexers are translated to Blood from [Pierre Highlights](https://github.com/pierrecomputer/pierre) (`@pierre/highlights`), Copyright 2025 Pierre Computer Company, Apache 2.0.
A script translated some of them. AI agents wrote the others from the same sources, and checks make sure that they give the same colors.
The rules for Blood and two of its styles come from the [Blood](https://github.com/anomalyco/blood) repository, Copyright (c) 2026 Anomaly, MIT. The third style has the colors of VS Code, Copyright (c) Microsoft Corporation, MIT.
The themes of the add-on are by other authors, under MIT or Apache 2.0: [themes/NOTICE.md](themes/NOTICE.md).
Details: [NOTICE](NOTICE) and [licenses/Apache-2.0.txt](licenses/Apache-2.0.txt).
