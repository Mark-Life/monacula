# monacula.diff_view

Shows changes in many files: in one column or side by side, with folds, comments under lines and find. The user can edit the new text, and accept or reject changes. Take it directly inside an app of your own; for a whole window there is [diff-window](../diff-window/README.md).

```blood
/// A patch in a window of your own app.
namespace first

const PATCH: str = """
    --- a/a.ts
    +++ b/a.ts
    @@ -1,2 +1,2 @@
     let a = 1
    -let b = 2
    +let b = 3
    """

struct State {
    review: monacula.diff_view.Review
    engine: monacula.colors.Engine = monacula.colors.Engine.new()
    theme: monacula.colors.Theme = monacula.colors.Theme.dark()
}

enum Msg { At(monacula.view.Event) }

pub fn main() -> u8 {
    provide { std.sys.Host, ui.WindowHost } {
        let look = monacula.view.Look {}
        let review = monacula.diff_view.Review.new(look, monacula.diff.Options {})
        review.push(std.bytes.of_str(PATCH))
        review.finish()
        review.apply(.Size(ui.Size { w: 600.0, h: 300.0 }))
        let s = State { review: move review }
        while !s.review.work(mut s.engine, 65_536) {}

        ui.app.run("Changes", 600.0, 300.0, move s,
            { s, mut v => monacula.diff_view.show(mut v, "changes", s.review, s.theme) {
                move e => Msg.At(move e)
            } },
            { mut s, move m, mut _cmds => match move m {
                .At(e) => { s.review.apply(e); let _ = s.review.work(mut s.engine, 65_536) }
            } })
    }
}
```

With `review.edits = true` give events to `on`, not to `apply`: it returns what was changed, accepted or rejected. [All calls](../examples/changes/README.md#the-parts).

**Costs:** the program above is 3.48 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come `code`, `colors`, `diff`, `editor`, `find`, `letters`, `notes`, `text`, `view`, and `ui` of Blood.

**Limits**

- On macOS the window of `ui.app.run` has no bar of its own: its three buttons lie over the top of your content. Leave 32 points free there, or take [diff-window](../diff-window/README.md).
- `apply` only reads. An accept or reject needs `on` or `run`.
- It touches neither clipboard nor files: the `Reply` says what to do.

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
        Dep { name: "monacula.diff_view", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "diff-view"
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
