# monacula.vscode_theme

Reads the color themes of VS Code, so your users can bring their own.

```blood
/// The theme in a file of VS Code.
namespace first

const FILE: str = """
    { // such files have comments
      "name": "Mine", "type": "dark",
      "colors": {"editor.background": "#101010"},
      "tokenColors": [
        {"scope": "keyword", "settings": {"foreground": "#ff8800"}}
      ]
    }
    """

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let found = monacula.vscode_theme.read(std.bytes.of_str(FILE)) catch {
            std.json.Bad { at, .. } => {
                std.sys.Stdio.eprintln("this is no theme: byte $at")
                return
            }
            monacula.vscode_theme.Elsewhere { file } => {
                std.sys.Stdio.eprintln("it also needs $file: call read_with")
                return
            }
        }
        let .Some(t) = found else { return }
        let keyword = monacula.colors.Kind.named("keyword")
        let red = t.ink(keyword ?? monacula.colors.NONE).color.r
        std.sys.Stdio.write_out("${t.name}: keywords have red $red\n")?
    }
}
```

```text
Mine: keywords have red 255
```

Themes such as Dark+ are made of several files. `read_with` asks you for each of them: [how](../examples/theme/README.md#more-to-set).

**Costs:** the program above is 0.33 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come `colors`, `zed-theme`.

**Limits**

- Scopes are matched to our kinds of tokens, so a theme with rules for single languages looks a bit different than in VS Code.
- Old `.tmTheme` files are not read.
- It opens no files: you give it the bytes.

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
        Dep { name: "monacula.vscode_theme", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "vscode-theme"
        } }
    ]
}
```

</details>
