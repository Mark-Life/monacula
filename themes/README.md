# monacula.themes

71 well-known themes, such as Dracula, GitHub, Nord and Solarized. Each is a function, so your program holds only those that it names.

```blood
/// A theme by its function, and one by its name.
namespace first

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let one = monacula.themes.dracula()
        let other = monacula.themes.named("github-light") ?? one
        std.sys.Stdio.write_out("${one.name}, ${other.name}\n")?
    }
}
```

```text
Dracula, GitHub Light
```

Give it to what draws: `page.theme = monacula.themes.dracula()`. No text is colored again for that. [Themes](../examples/theme/README.md).

**Costs:** the program above is 0.16 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come `colors`.

**Limits**

- `named` can give any of them, so a program that calls it holds all 71: about 40 KB.
- Where each one comes from and its license: [NOTICE.md](NOTICE.md).

<details><summary>The <code>package.blood</code> for it</summary>

```blood
Package {
    name: "first"
    entry: "first.main"
    deps: [
        Dep { name: "monacula.themes", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "themes"
        } }
    ]
}
```

</details>
