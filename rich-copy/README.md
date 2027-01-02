# monacula.rich_copy

Puts code on the clipboard so that it keeps its colors when it is pasted into a mail or a document.

```blood
/// Copies a line of code with its colors.
namespace first

pub fn main() {
    provide { std.sys.Host, monacula.rich_copy.Clipboard } {
        let lang = monacula.colors.Lang.named("python") ?? monacula.colors.PLAIN
        let code = monacula.code.Code.of(lang, std.bytes.of_str("print(1)"))
        code.color_all(mut monacula.colors.Engine.new())
        let all = [monacula.rich.whole(code)]
        let options = monacula.rich.Options { face: "Menlo" }
        let theme = monacula.colors.Theme.light()
        let r = monacula.rich.of(code, all, theme, options)
        if !monacula.rich_copy.put(r) { std.sys.Stdio.eprintln("no colors here") }
    }
}
```

When `put` gives false, copy the plain text `r.text` with your window: `window.clipboard_write(r.text)`.

**Costs:** the program above is 1.54 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come `code`, `colors`, `notes`, `rich`, `text`.

**Limits**

- macOS and Windows only. On Linux `put` always gives false.
- It only writes. Nothing is read from the clipboard.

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
        Dep { name: "monacula.rich", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "rich"
        } }
        Dep { name: "monacula.rich_copy", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "rich-copy"
        }, allow_ffi: true }
    ]
}
```

</details>
