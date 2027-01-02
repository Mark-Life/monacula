# monacula.markdown

Markdown in two forms: a page to write on, where the marks hide (`Page`), and a text to read that may still arrive (`Flow`). Take it directly inside an app of your own. For a whole window there is [markdown-window](../markdown-window/README.md), for answers of a model [chat](../chat/README.md).

```blood
/// Markdown to read.
namespace first

struct State {
    text: monacula.text.Text
    flow: monacula.markdown.Flow = monacula.markdown.Flow.new()
    press: monacula.markdown.Press
    theme: monacula.colors.Theme = monacula.colors.Theme.light()
    size: ui.Size = ui.Size { w: 0.0, h: 0.0 }
}

enum Msg { Placed(ui.Rect) }

pub fn main() -> u8 {
    provide {
        std.sys.Host, ui.WindowHost, monacula.host.Refresh,
        monacula.host.User, monacula.host.Screen.Real,
        monacula.letters.Fonts, monacula.markdown.Letters.Live
    } {
        let words = "# Hello\n\nSome **bold** words and\n\n1. a\n2. list\n"
        let kind = monacula.markdown.Type {}
        let s = State {
            text: monacula.text.Text.of(std.bytes.of_str(words))
            press: monacula.markdown.Press.none(kind)
        }
        monacula.window.run(move s,
            { s => monacula.window.Spec {
                fonts: monacula.markdown.faces()
                ..monacula.window.Spec.of("Hello", s.theme)
            } },
            { place => Msg.Placed(place) },
            { s, mut v =>
                let inks = monacula.markdown.Inks.of(s.theme)
                let select = monacula.view.color(s.theme.select)
                let box = ui.Box { w: .Fixed(s.size.w), h: .Fixed(s.size.h) }
                v.stack("text", box) { mut v =>
                    s.flow.draw(mut v, s.press, inks, select, 0.0)
                }
            },
            { mut s, move m, mut _cmds => match move m {
                .Placed(r) => {
                    s.size = ui.Size { w: r.w, h: r.h }
                    s.flow.measure(mut s.press, s.text, r.w)
                    s.flow.show(mut s.press, s.text, 0.0, r.h.to_f64())
                }
            } },
            { mut s, mut w, _wants =>
                // Widths of words need the window, so this is the first place.
                if s.press.is_ready() { return monacula.window.Next {} }
                s.press = monacula.markdown.Press.of(s.press.kind(), w.host_handle())
                s.flow.measure(mut s.press, s.text, s.size.w)
                // True: nothing more comes.
                s.flow.grow(mut s.press, s.text, true)
                s.flow.show(mut s.press, s.text, 0.0, s.size.h.to_f64())
                monacula.window.Next { draw: true }
            })
    }
}
```

[Markdown as a page](../docs/markdown.md): keys, tables, and the calls for a page inside your app.

**Costs:** the program above is 1.72 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come `code`, `colors`, `editor`, `find`, `letters`, `notes`, `text`, `view`, and `ui` of Blood.

**Limits**

- It loads no pictures. Ask for the addresses and give them to the page: [pictures](../docs/markdown.md#images).
- It opens no links: `Page.take_open` and `Flow.link` give you the address.
- A `Flow` needs its blocks of code from you, as [chat](../chat/README.md) does it: alone it shows them as text.
- No text from right to left.

<details><summary>The <code>package.blood</code> for it</summary>

```blood
Package {
    name: "first"
    entry: "first.main"
    deps: [
        Dep { name: "monacula.text", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "text"
        } }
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
        Dep {
            name: "ui", source: .Blood, allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
        Dep { name: "ui.app", source: .Blood, allow_ffi: true }
    ]
}
```

</details>
