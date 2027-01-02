# monacula.colors

Splits code into tokens, line by line, and says which color each kind has in a theme. It knows 42 languages. Take it alone if you have your own text type; otherwise [code](../code/README.md) does these steps for a whole text.

```blood
/// The tokens of one line.
namespace first

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let lang = monacula.colors.Lang.named("ts") ?? monacula.colors.PLAIN
        let theme = monacula.colors.Theme.dark()
        let engine = monacula.colors.Engine.new()
        let states = monacula.colors.States.new()
        let line = "let a = 1 // one"

        // Of the first line. Then it is what `close` has given for the line above.
        let before = monacula.colors.START
        let tokens: Vec<monacula.colors.Token> = []
        engine.open(states, lang, before, line.len())
        engine.put(line)
        while !engine.run(65_536, mut tokens) {}
        let _next = engine.close(mut states)

        let (out, at) = ("", 0u64)
        for t in tokens {
            let red = theme.ink(t.kind()).color.r
            out.push("${line[at..at + t.len()]} : ${t.kind().name()}, red $red\n")
            at += t.len()
        }
        std.sys.Stdio.write_out(out)?
    }
}
```

```text
let  : keyword.declaration, red 199
a  : variable, red 217
=  : operator, red 140
1  : number, red 242
// one : comment, red 139
```

Themes: `Theme.dark()`, `Theme.light()`, your own with `Theme.plain` and `paint`. [More](../examples/theme/README.md#more-to-set).

**Costs:** the program above is 1.40 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come no other packages of ours.

**Limits**

- 150 rarer languages are in [languages](../languages/README.md). `Lang.named("zig")` finds them here too, but this engine shows them plain: ask `lang.is_in_core()`.
- It tells kinds of words, not what a name means: that knows only a language server.
- `States` keeps each state until you say which ones your lines still need: make a list of `states.bound()` times `false`, set `id.index()` to `true` for each state you hold, and call `states.keep(list)`. Do it when `states.is_full()`, at 64 MB. If it is still full after that, leave the other lines plain.
- A line over 16 MB stays plain.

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
    ]
}
```

</details>
