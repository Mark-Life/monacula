# monacula.rich

Turns colored code into HTML and RTF: for a web page, a mail, or a copy that keeps its colors.

```blood
/// Code as HTML.
namespace first

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let lang = monacula.colors.Lang.named("python") ?? monacula.colors.PLAIN
        let code = monacula.code.Code.of(lang, std.bytes.of_str("print(1)"))
        code.color_all(mut monacula.colors.Engine.new())
        let theme = monacula.colors.Theme.light()
        let all = [monacula.rich.whole(code)]
        let options = monacula.rich.Options { face: "Menlo" }
        std.sys.Stdio.write_out(monacula.rich.html(code, all, theme, options))?
        std.sys.Stdio.write_out("\n")?
    }
}
```

```text
<meta charset="utf-8"><pre style="margin:0;font-family:'Menlo',monospace;font-size:13px;tab-size:4;white-space:pre;color:#23262d;background-color:#fcfcfd"><span style="color:#1a5fd0">print</span><span style="color:#50576a">(</span><span style="color:#a54a00">1</span><span style="color:#50576a">)</span></pre>
```

`of` gives text, HTML and RTF at once, `page` makes a file of the HTML, and `each` gives the pieces with their colors for a format of your own. [print](../examples/print/README.md) writes a file in color to the terminal.

**Costs:** the program above is 1.51 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come `code`, `colors`, `notes`, `text`.

**Limits**

- Lines that `Code.color_all` or `Code.color` has not colored yet come out plain.
- HTML or RTF over 4 MB is empty. `Options.most` changes that.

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
    ]
}
```

</details>
