# monacula.window

The shortest way to a window with code in it: the clipboard, fonts, input methods, screen readers, the blinking caret and one frame for each refresh of the screen are done for you. For a diff, a Markdown page or a chat there is the same: [diff-window](../diff-window/README.md), [markdown-window](../markdown-window/README.md), [chat](../chat/README.md).

```blood
/// An editor in a window.
namespace first

pub fn main() -> u8 {
    provide {
        std.sys.Host, ui.WindowHost, monacula.host.Refresh,
        monacula.host.User, monacula.host.Screen.Real, monacula.letters.Fonts
    } {
        let lang = monacula.colors.Lang.named("ts") ?? monacula.colors.PLAIN
        let text = std.bytes.of_str("let a = 1 // one\n")
        let code = monacula.code.Code.of(lang, text)
        // To show a text that nobody may change: Page.to_read.
        let page = monacula.window.Page.new(move code)
        let engine = monacula.colors.Engine.new()
        monacula.window.show("A text", move page, move engine)
    }
}
```

`show` ends when the window is closed. To hear of changes, save, or show more than one thing, call `run` with your own state. `page.edit(range, bytes)` is for changes by your app, as after a reload: [how an app is built](../examples/edit/README.md#how-an-app-is-built).

**Costs:** the program above is 3.99 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come `code`, `colors`, `editor`, `find`, `host`, `letters`, `notes`, `text`, `view`, and `ui` of Blood.

**Limits**

- One window for each program.
- It takes the fonts for code of the system. For your own fonts, or a loop of your own, use [view](../view/README.md), [editor](../editor/README.md) and [host](../host/README.md).
- On Linux and Windows a window [needs something of the system first](../docs/demo.md#linux).

<details><summary>The <code>package.blood</code> for it</summary>

```blood
Package {
    name: "first"
    entry: "first.main"
    deps: [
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
        Dep { name: "monacula.editor", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "editor"
        }, allow_ffi: true }
        Dep { name: "monacula.letters", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "letters"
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

</details>
