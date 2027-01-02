# monacula.host

What a good editor needs of the window and the system, and `ui` does not give: one frame for each refresh of the screen, the clipboard in the right order, fonts for code, and what the user has set, such as a screen reader or more contrast. You need it only for a window loop of your own: [window](../window/README.md) has it inside.

```blood
/// What the user has set in the system, and the fonts for code.
namespace first

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host, monacula.host.User, monacula.letters.Fonts } {
        let wants = monacula.host.Wants.now()
        std.sys.Stdio.write_out("a screen reader: ${wants.read_aloud}\n")?
        std.sys.Stdio.write_out("more contrast: ${wants.contrast}\n")?
        for f in monacula.host.faces() { std.sys.Stdio.write_out("${f.spec}\n")? }
    }
}
```

| Part | For |
|---|---|
| `Pace` | In place of `ui.app.Runner.next`: the newest keys are in each frame, and nothing runs while nothing happens |
| `Board` | The clipboard: give it `Reply.need` of the editor |
| `faces`, `with_faces` | Fonts for code, and how wide their letters are in this window |
| `Wants`, `announce` | What the user has set, and words for a screen reader |
| `Doorbell` | Wakes a sleeping window from a thread |

A whole loop: [demo/page.blood](../demo/page.blood), `page_window`.

**Costs:** the program above is 0.47 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come `code`, `colors`, `editor`, `find`, `letters`, `notes`, `text`, `view`, and `ui` of Blood.

**Limits**

- `Pace` holds frames back on macOS only. Elsewhere it draws as `ui` does.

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
        Dep {
            name: "ui", source: .Blood, allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
        Dep { name: "ui.app", source: .Blood, allow_ffi: true }
    ]
}
```

</details>
