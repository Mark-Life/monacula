# monacula.code

A text together with its colors, which stay right while it is edited or still arrives. This is the heart of every view here, and enough for a program without a window: a web server, a terminal, a tool.

```blood
/// Colors a text, edits it, and looks again.
namespace first

fn kinds(c: monacula.code.Code, line: u64) -> str {
    let out = ""
    for t in c.tokens(line) { out.push("${t.kind().name()} ") }
    out
}

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let lang = monacula.colors.Lang.of_path("a.ts") ?? monacula.colors.PLAIN
        let code = monacula.code.Code.of(lang, std.bytes.of_str("let a\nlet b\n"))

        // Keep one engine for all texts: a new one costs time.
        let engine = monacula.colors.Engine.new()
        code.color_all(mut engine)
        std.sys.Stdio.write_out("${kinds(code, 1)}\n")?

        let start = monacula.text.Range { from: 0, to: 0 }
        let _ = code.edit(start, std.bytes.of_str("/* "))
        code.color_all(mut engine)
        std.sys.Stdio.write_out("${kinds(code, 1)}\n")?
    }
}
```

```text
keyword.declaration variable 
comment 
```

- A text that arrives in pieces: `Code.stream(lang)`, then `push` for each piece and `finish` at the end.
- In a window do not call `color_all`: `Pane.work` of [view](../view/README.md) colors what is on screen first, in small steps.
- As HTML: [rich](../rich/README.md). In a terminal: [print](../examples/print/README.md).

**Costs:** the program above is 1.48 MB, built on Linux x86-64. An empty window is 1.36 MB. With it come `colors`, `notes`, `text`.

**Limits**

- The engine has to know the language: see [colors](../colors/README.md). If not, all is plain, without an error.
- It draws nothing.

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
        Dep { name: "monacula.colors", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "colors"
        } }
        Dep { name: "monacula.code", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "code"
        } }
    ]
}
```

</details>
