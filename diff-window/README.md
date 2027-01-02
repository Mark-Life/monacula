# monacula.diff_window

The shortest way to a window with changes in it, in one column or side by side. The user can read them, and if you want, edit, accept and reject them.

```blood
/// Two versions of a text, side by side.
namespace first

enum Msg { Placed(ui.Rect), At(monacula.view.Event) }

struct State {
    changes: monacula.diff_window.Changes
    engine: monacula.colors.Engine = monacula.colors.Engine.new()
}

pub fn main() -> u8 {
    provide {
        std.sys.Host, ui.WindowHost, monacula.host.Refresh,
        monacula.host.User, monacula.host.Screen.Real, monacula.letters.Fonts
    } {
        let options = monacula.diff.Options { layout: .Two }
        let changes = monacula.diff_window.Changes.new(options.layout)
        let name = std.bytes.of_str("a.ts")
        let head = monacula.diff.Head { old_path: name.clone(), new_path: name }
        let old = std.bytes.of_str("let a = 1\nlet b = 2\n")
        let new = std.bytes.of_str("let a = 1\nlet b = 3\n")
        changes.review.add(monacula.diff_view.Sheet.of(head, old, new, options))

        monacula.window.run(State { changes: move changes },
            { s => monacula.window.Spec {
                focus: s.changes.focus("changes")
                ..monacula.window.Spec.of("Changes", s.changes.theme)
            } },
            { place => Msg.Placed(place) },
            { s, mut v => s.changes.draw(mut v, "changes") { move e =>
                .At(move e)
            } },
            { mut s, move m, mut _cmds => match move m {
                .Placed(place) => s.changes.put(mut s.engine, place)
                .At(e) => { let _ = s.changes.on(mut s.engine, e) }
            } },
            { mut s, mut w, wants => s.changes.turn(mut s.engine, mut w, wants).0 })
    }
}
```

To let the user work on them: `changes.review.edits = true` and `buttons = true`. `on` then says what was accepted: [changes](../examples/changes/README.md).

**Costs:** the program above is 4.22 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come `code`, `colors`, `diff`, `diff-view`, `editor`, `find`, `host`, `letters`, `notes`, `text`, `view`, `window`, and `ui` of Blood.

**Limits**

- A change of very many lines is compared while the window waits. An app with such files runs `Review.take_job` in a thread.
- One window for each program, as [window](../window/README.md).

<details><summary>The <code>package.blood</code> for it</summary>

```blood
Package {
    name: "first"
    entry: "first.main"
    deps: [
        Dep { name: "monacula.diff", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "diff"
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
        Dep { name: "monacula.diff_view", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "diff-view"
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
        Dep { name: "monacula.diff_window", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "diff-window"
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
