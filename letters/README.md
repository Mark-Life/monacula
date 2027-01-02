# monacula.letters

Letters of all languages and emoji in color, on Linux. There `ui` of Blood 0.0.28 shows a box for most of them. This package takes them from the fonts of the system. On macOS and Windows `ui` has them itself, and this package does nothing. You need it only for a window of your own: [window](../window/README.md) has it inside.

```blood
/// A window with words in four scripts, and an emoji.
namespace first

enum Msg { No }

pub fn main() -> u8 {
    provide {
        std.sys.Host, ui.WindowHost, monacula.host.Refresh,
        monacula.host.Screen.Real, monacula.letters.Fonts
    } {
        let r = ui.app.Runner.open<u64, Msg>()
        defer r.close()
        let (pace, s) = (monacula.host.Pace.new(), 0u64)
        while pace.next(mut r, 1, mut s,
            { _, mut sh => sh.window(1, "Letters", 420.0, 120.0) },
            { _, _, mut v =>
                v.col("all", ui.Box { pad: ui.Insets.all(20.0) }) { mut v =>
                    let words = "hello 你好 नमस्ते مرحبا 👋"
                    monacula.letters.text(mut v, "words", words, ui.StyleId.none())
                }
            }, { mut _s, move _m, mut _c => () }) {}
        0
    }
}
```

| Part | For |
|---|---|
| `Fonts` | The fonts of the system: `main` provides it |
| `dress` | The last step of each frame: each text gets a font with its letters, each emoji its picture. `Pace` of [host](../host/README.md) does it. Call it yourself when you draw with a `ui.Scene` of your own |
| `text` | A line with emoji, or with more than one script |
| `pictures` | The same for what you paint with `paint_text` |
| `width` | The width of a word, in the font that `dress` takes |
| `known` | Fonts with numbers that are there: one that the system lacks becomes its usual one |

**Costs:** the program above is 1.43 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come no other packages of ours, and `ui` of Blood.

**Limits**

- A window that runs by `ui.app.run` or `Runner.next` has no place for `dress`: take `Pace`.
- Without a font for a letter there is a box. Without cairo, emoji are gray.
- One text has one font. `text` cuts a line where its script changes, `View.text` does not.
- What was tried, and on which systems: [Linux](../docs/systems.md#linux).

<details><summary>The <code>package.blood</code> for it</summary>

```blood
Package {
    name: "first"
    entry: "first.main"
    deps: [
        Dep { name: "monacula.view", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "view"
        }, allow_ffi: true }
        Dep { name: "monacula.letters", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "letters"
        }, allow_ffi: true }
        Dep { name: "monacula.host", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "host"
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
