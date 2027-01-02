# monacula.editor

Edits code: typing, undo, many carets, brackets, indent, comments, moving lines. It turns what the view hears into changes of the text. For a whole window there is [window](../window/README.md), which has it inside.

```blood
/// An editor in a window of your own app.
namespace first

struct State {
    code: monacula.code.Code
    pane: monacula.view.Pane = monacula.view.Pane.new()
    editor: monacula.editor.Editor = monacula.editor.Editor.new()
    engine: monacula.colors.Engine = monacula.colors.Engine.new()
    look: monacula.view.Look = monacula.view.Look {}
    theme: monacula.colors.Theme = monacula.colors.Theme.dark()
    clipboard: str = ""
}

enum Msg { At(monacula.view.Event) }

fn State.hear(mut s: State, e: monacula.view.Event) {
    let (look, now) = (s.look, std.perf.now_ns())
    let r = s.editor.on(mut s.code, mut s.pane, look, e, now)
    // The clipboard is for you. Here it is a string.
    match r.need {
        .Copy(text) => s.clipboard = text.clone()
        .Cut(text) => {
            s.clipboard = text.clone()
            let _ = s.editor.cut(mut s.code, mut s.pane, look)
        }
        .Paste => {
            let text = s.clipboard.clone()
            let _ = s.editor.paste(mut s.code, mut s.pane, look, text)
        }
        // The words that the mouse has selected, for the middle button on Linux.
        .Select(_) | .PasteSelected | .Nothing => ()
    }
    let _ = s.pane.work(mut s.code, look, mut s.engine, 65_536)
}

pub fn main() -> u8 {
    provide { std.sys.Host, ui.WindowHost } {
        let lang = monacula.colors.Lang.named("ts") ?? monacula.colors.PLAIN
        let text = std.bytes.of_str("let a = 1 // one\n")
        let s = State { code: monacula.code.Code.of(lang, text) }
        s.hear(.Size(ui.Size { w: 600.0, h: 400.0 }))

        ui.app.run("My editor", 600.0, 400.0, move s,
            { s, mut v =>
                monacula.view.edit(
                    mut v, "text", s.code, s.pane, s.look, s.theme
                ) { move e => Msg.At(move e) }
            },
            { mut s, move m, mut _cmds => match move m { .At(e) => s.hear(e) } })
    }
}
```

What else a good editor needs of its window, such as input methods and a blinking caret: [the editor alone](../examples/edit/README.md#the-editor-alone).

**Costs:** the program above is 3.88 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come `code`, `colors`, `find`, `letters`, `notes`, `text`, `view`, and `ui` of Blood.

**Limits**

- On macOS the window of `ui.app.run` has no bar of its own: its three buttons lie over the top of your content. Leave 32 points free there, or take [window](../window/README.md).
- It asks for the clipboard with `Reply.need` and never touches it. A cut deletes nothing until you call `cut`.
- A change that comes from elsewhere has to be told: `heard`. Else the next undo is wrong.
- It saves no files: [files](../files/README.md).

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
        } }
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
