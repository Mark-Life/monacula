# monacula.hints

A completion list and a box for messages, as an editor shows them beside the caret. What is in them comes from you: a [language server](../lsp/README.md), a model, or your own list.

```blood
/// The list for what has been typed so far.
namespace first

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let words = ["toString", "trim", "trimEnd", "slice"]
        let choices: Vec<monacula.hints.Choice> = []
        for w in words {
            choices.push(monacula.hints.Choice { label: w.clone(), about: "method" })
        }
        let list = monacula.hints.List.of(move choices)

        // After each letter.
        list.filter("tr")
        // For Up, Down, Enter, Tab and Escape.
        let _ = list.press(.Down)

        let .Some(i) = list.chosen() else { return }
        std.sys.Stdio.write_out("${list.len()} fit, chosen: ${words[i]}\n")?
    }
}
```

```text
3 fit, chosen: trimEnd
```

`monacula.hints.list` draws it, at the place that `Pane.rect_of` gives, and `message` draws the box: [errors, hints and completion](../docs/hints.md).

**Costs:** the program above is 0.16 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come `code`, `colors`, `letters`, `notes`, `text`, `view`, and `ui` of Blood.

**Limits**

- It changes no text. Put the chosen word in with `Editor.put`.
- Markdown of a message loses its style: fences stay code, the rest is plain text.

<details><summary>The <code>package.blood</code> for it</summary>

```blood
Package {
    name: "first"
    entry: "first.main"
    deps: [
        Dep { name: "monacula.hints", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "hints"
        }, allow_ffi: true }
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
