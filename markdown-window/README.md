# monacula.markdown_window

The shortest way to a window with Markdown as a formatted page that can be written on. The file stays plain Markdown.

```blood
/// A Markdown page to write on.
namespace first

const TEXT: str = """
    # A list

    - [ ] **Bold** and [a link](https://example.com)
    - [x] done

    | One | Two |
    |---|---|
    | 1 | 2 |
    """

pub fn main() -> u8 {
    provide {
        std.sys.Host, ui.WindowHost, monacula.host.Refresh,
        monacula.host.User, monacula.host.Screen.Real,
        monacula.letters.Fonts, monacula.markdown.Letters.Live
    } {
        let page = monacula.markdown_window.Page.new(std.bytes.of_str(TEXT))
        let engine = monacula.colors.Engine.new()
        monacula.markdown_window.show("A page", move page, move engine)
    }
}
```

For changes, links and saving, put the `Page` into the `run` of `monacula.window`: it has the calls of `window.Page`, and the window needs `fonts: monacula.markdown.faces()`. After `on`, `page.take_link()` is the address the user wants to open, and `page.bytes()` is the text for the file. To change the text yourself, as after a reload, call `page.edit(range, bytes)`. [What the page can do](../docs/markdown.md).

![The window with the text of the program](../docs/markdown-window.png)

**Costs:** the program above is 4.25 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come `code`, `colors`, `editor`, `find`, `host`, `letters`, `markdown`, `notes`, `text`, `view`, `window`, and `ui` of Blood.

**Limits**

- It opens no links: your app decides. Images stay words: [markdown](../markdown/README.md) can show pictures.
- No switch to the source: the demo and the app have one, made with [markdown](../markdown/README.md).
- One window for each program, as [window](../window/README.md).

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
        Dep { name: "monacula.view", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "view"
        }, allow_ffi: true }
        Dep { name: "monacula.editor", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "editor"
        }, allow_ffi: true }
        Dep { name: "monacula.markdown", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "markdown"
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
        Dep { name: "monacula.markdown_window", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "markdown-window"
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
