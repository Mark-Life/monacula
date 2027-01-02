# monacula.notes

Marks on a text that move along when it is edited: errors, warnings, changes, coverage. Each source, such as a compiler or a spell checker, has notes of its own and can replace them without touching the others.

```blood
/// A note stays at its word while the text changes.
namespace first

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let t = monacula.text.Text.of(std.bytes.of_str("let a = b"))
        let n = monacula.notes.Notes.new()
        let at = monacula.text.Range { from: 8, to: 9 }
        n.set("my compiler", monacula.notes.Style {}, [
            monacula.notes.Note { at, level: .Error, message: "no b here" }
        ])

        let start = monacula.text.Range { from: 0, to: 0 }
        let done = t.edit(start, std.bytes.of_str("// c\n"))
        n.moved(done.change)

        let out = ""
        n.each(monacula.text.Range { from: 0, to: t.len() }) { x =>
            out.push("line ${t.line_of(x.at.from)}: ${n.message(x)}\n")
            true
        }
        std.sys.Stdio.write_out(out)?
    }
}
```

```text
line 1: no b here
```

With `monacula.code` you need no `moved`: `Code.set_notes` takes them, and each edit of the `Code` moves them. The view draws them. [Errors, hints and completion](../docs/hints.md).

**Costs:** the program above is 0.21 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come `text`.

**Limits**

- A change that was not told puts all notes at the wrong place: call `moved` after every one.
- It only keeps notes. To get them from a language server: [lsp](../lsp/README.md).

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
        Dep { name: "monacula.notes", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "notes"
        } }
    ]
}
```

</details>
