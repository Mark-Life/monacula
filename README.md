# Monacula

A code editor for macOS, Windows and Linux, and the packages it is made of. Use them to show, color and edit code, diffs, chat answers and Markdown in your own app. The packages are for apps written in [Blood](https://github.com/anomalyco/blood), a programming language.

- **Want the editor?** [What it can do, and how to get it](app/README.md).
- **Building an app?** Start below.

This is a young project, made with the help of AI.

![The demo: a file, an answer that is still arriving, and an editor](docs/demo.png)

## Five-minute start

You need [Blood](https://github.com/anomalyco/blood) 0.0.28 and Clang 16 or newer. On [Linux](docs/demo.md#linux), first install the libraries that open a window. On [Windows](docs/demo.md#windows) you also need the Windows SDK.

Make a new folder with these two files.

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
/// Shows a file: scroll, select, copy.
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

Build it and open a file:

```sh
blood pkg lock          # fetches the packages: about 20 seconds the first time
blood build -o show
./show main.blood
```

A window opens with your code in color. You can scroll, select and copy.

- **Want to type in it?** Write `Page.new` in place of `Page.to_read`. Next: [get each change](examples/edit/README.md), [save the file](docs/files.md).
- **Using another package?** Add a `Dep` for each package you name in your code, even if another package already brings it in.
- **Keep `package.lock` in git.** It holds the exact version you built with. [How to update, or pin one commit](docs/release.md#from-one-commit-to-the-next).

## Packages

Each package page has a small program to copy. The folder `diff-view` holds the package `monacula.diff_view`, and so on. [Compare their sizes](docs/choose.md), or [try them all in one program](docs/demo.md).

### A whole window

| I want to | Take |
|---|---|
| Show a file ([guide](examples/show/README.md)), or edit it ([guide](examples/edit/README.md)) | [`window`](window/README.md) |
| Show a diff, and accept or reject changes ([guide](examples/changes/README.md)) | [`diff-window`](diff-window/README.md) |
| Edit Markdown as a formatted page ([guide](docs/markdown.md)) | [`markdown-window`](markdown-window/README.md) |
| Show chat answers as they arrive ([guide](examples/chat/README.md)) | [`chat`](chat/README.md) |

### Inside a window you already have

These draw with `ui`, Blood's own window package.

| I want to | Take |
|---|---|
| Show code | [`view`](view/README.md) |
| Let the user edit it | [`editor`](editor/README.md) |
| Show changes in one or many files | [`diff-view`](diff-view/README.md) |
| Show or edit Markdown | [`markdown`](markdown/README.md) |
| Show a completion list or an error message ([guide](docs/hints.md)) | [`hints`](hints/README.md) |
| Draw in step with the screen, find code fonts, read the user's system settings | [`host`](host/README.md) |
| Show emoji and the letters of all languages on Linux | [`letters`](letters/README.md) |

### Without a window

| I want to | Take |
|---|---|
| Color a whole text, and keep the colors right as it changes ([guide](examples/print/README.md)) | [`code`](code/README.md) |
| Color text I store myself, line by line | [`colors`](colors/README.md) |
| Turn colored code into HTML or RTF | [`rich`](rich/README.md) |
| Copy code with its colors, on macOS and Windows | [`rich-copy`](rich-copy/README.md) |
| Compare texts, read and write patches | [`diff`](diff/README.md) |
| Find and replace ([guide](docs/find.md)) | [`find`](find/README.md) |
| Store and edit text, with undo | [`text`](text/README.md) |
| Mark errors or changes, and keep the marks in place during edits | [`notes`](notes/README.md) |
| Open and save files safely, and keep drafts ([guide](docs/files.md)) | [`files`](files/README.md) |
| Run a language server, for errors and completion | [`lsp-run`](lsp-run/README.md) |
| Talk to a language server I start myself | [`lsp`](lsp/README.md) |

### More languages and themes

| I want | Take |
|---|---|
| 150 more languages. Without it, all but the 42 built-in ones show as plain text | [`languages`](languages/README.md) |
| 71 well-known themes, such as Dracula ([guide](examples/theme/README.md)) | [`themes`](themes/README.md) |
| To read Zed theme files | [`zed-theme`](zed-theme/README.md) |
| To read VS Code theme files | [`vscode-theme`](vscode-theme/README.md) |

## Limits

- **Systems:** we use it daily on Macs with an Apple chip. Linux, Windows and the browser are tested only by scripts so far: [what works where](docs/systems.md).
- **Versions:** it is tested only with Blood 0.0.28. Names may change before 1.0: [what we promise](docs/release.md#what-a-version-promises).
- **More than one window, or a browser:** `monacula.window` opens a single desktop window. For anything else, use `view` and `editor`.

More: [speed](docs/how-fast.md), [how it works](DESIGN.md), [tests](docs/checks.md), [releases](docs/release.md), [what is new](CHANGELOG.md), [security](SECURITY.md).

## License

Our own code is [MIT](LICENSE). Parts of `colors`, `languages` and `themes` come from others, under MIT or Apache 2.0. If you ship a program with one of these packages, include its `LICENSE`, its `NOTICE` and its `licenses/` folder.

The lexers (the code that splits text into colored parts) are based on [Pierre Highlights](https://github.com/pierrecomputer/pierre), Copyright 2025 Pierre Computer Company, Apache 2.0. All sources: [NOTICE](NOTICE) and [themes/NOTICE.md](themes/NOTICE.md).
