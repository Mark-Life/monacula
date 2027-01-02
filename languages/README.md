# monacula.languages

Colors for 150 languages that the core does not have, such as Haskell, Zig, Elixir and Makefiles. Use its `Engine` in place of `monacula.colors.Engine`, and nothing else changes.

```blood
/// Haskell, which the core does not know.
namespace first

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let lang = monacula.colors.Lang.of_path("Main.hs") ?? monacula.colors.PLAIN
        let code = monacula.code.Code.of(lang, std.bytes.of_str("main = print 1"))
        code.color_all(mut monacula.languages.Engine.new())
        let out = "${lang.name()}, in the core: ${lang.is_in_core()}\n"
        for t in code.tokens(0) { out.push("${t.kind().name()} ") }
        std.sys.Stdio.write_out("$out\n")?
    }
}
```

```text
haskell, in the core: false
function.definition operator function number 
```

## Only a few of them

All 150 make a program about 1.2 MB larger. One alone takes some ten KB: write an engine of your own that names it.

```blood built-here
/// The core and Haskell.
namespace some

struct Engine { core: monacula.colors.Engine = monacula.colors.Engine.new() }

impl monacula.colors.Lexer for Engine {
    fn lend(
        mut e: Engine, f: (mut monacula.colors.Engine) -> bool
    ) -> bool { f(mut e.core) }
    fn more(
        mut m: [u8], mut g: monacula.colors.gen.G, lang: monacula.colors.Lang
    ) {
        match lang.name() {
            "haskell" => monacula.languages.gen.hlHaskell(mut m, mut g)
            _ => monacula.colors.gen.hlPlain(mut m, mut g)
        }
    }
}

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let lang = monacula.colors.Lang.of_path("Main.hs") ?? monacula.colors.PLAIN
        let code = monacula.code.Code.of(lang, std.bytes.of_str("main = print 1"))
        code.color_all(mut Engine {})
        std.sys.Stdio.write_out("${code.tokens(0).len()} tokens\n")?
    }
}
```

```text
4 tokens
```

The names of the lexers are in [gen/dispatch.blood](gen/dispatch.blood).

**Costs:** the program above is 2.61 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come `colors`.

**Limits**

- The 42 languages of the core cannot be left out.
- A language that is not in the list shows as plain text.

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
        Dep { name: "monacula.languages", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "languages"
        } }
        Dep { name: "monacula.code", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "code"
        } }
    ]
}
```

</details>
