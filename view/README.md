# monacula.view

Draws code in a window of Blood's `ui`: colors, line numbers, selection, folds, wrapped lines, error marks. Take it directly when you have an app already and want code in it. For a whole window there is [window](../window/README.md).

```blood
/// A block of code between other things of your app.
namespace first

struct State {
    code: monacula.code.Code
    pane: monacula.view.Pane = monacula.view.Pane.new()
    look: monacula.view.Look = monacula.view.Look { numbers: false }
    theme: monacula.colors.Theme = monacula.colors.Theme.dark()
}

enum Msg { At(monacula.view.Event) }

pub fn main() -> u8 {
    provide { std.sys.Host, ui.WindowHost } {
        let lang = monacula.colors.Lang.named("ts") ?? monacula.colors.PLAIN
        let text = std.bytes.of_str("let a = 1 // one\nlet b = 2\n")
        let s = State { code: monacula.code.Code.of(lang, text) }

        // The width gives the height. Then say which part can be seen: all of it.
        let high = s.pane.height_for(s.code, s.look, 400.0)
        s.pane.show_part(s.code, s.look, 0.0, high.to_f32())
        let engine = monacula.colors.Engine.new()
        while !s.pane.work(mut s.code, s.look, mut engine, 65_536) {}

        ui.app.run("My app", 440.0, 200.0, move s,
            { s, mut v => v.col("all", ui.Box { gap: 12.0, pad: ui.Insets.all(20.0) }) { mut v =>
                v.text("words", "Some code:", ui.StyleId.none())
                monacula.view.block(mut v, "code", s.code, s.pane, s.look, s.theme) { move e =>
                    Msg.At(move e)
                }
            } },
            { mut s, move m, mut _cmds => match move m {
                .At(e) => s.pane.apply(s.code, s.look, e)
            } })
    }
}
```

- After a change of the text call `Pane.moved`, after another font or size `Pane.restyle`, and `Pane.work` before each frame.
- A view that scrolls by itself: `read` in place of `block`, and `.Size` as the first event.
- Fonts: [set a theme and a font](../examples/theme/README.md#more-to-set).

**Costs:** the program above is 3.08 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come `code`, `colors`, `letters`, `notes`, `text`, and `ui` of Blood.

**Limits**

- On macOS the window of `ui.app.run` has no bar of its own: its three buttons lie over the top of your content. Leave 32 points free there, or take [window](../window/README.md).
- It changes no text and touches no clipboard: `Pane.wish` says what the user wants. [editor](../editor/README.md) does it.
- Text from right to left works in code, not on a page.
- On Linux, letters that your font lacks and colored emoji need the window loop of [host](../host/README.md), and come from [letters](../letters/README.md).
- A line over 16 MB has no colors.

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
        Dep { name: "monacula.letters", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "letters"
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
