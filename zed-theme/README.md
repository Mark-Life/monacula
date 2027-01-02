# monacula.zed_theme

Reads the theme files of the Zed editor, so your users can bring their own.

```blood
/// The themes in a file of Zed.
namespace first

const FILE: str = """
    {"name": "Mine", "themes": [{
      "name": "Mine Dark", "appearance": "dark",
      "style": {
        "editor.background": "#101010", "editor.foreground": "#eeeeee",
        "syntax": {"keyword": {"color": "#ff8800"}}
      }
    }]}
    """

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let all = monacula.zed_theme.read(std.bytes.of_str(FILE)) catch {
            std.json.Bad { at, .. } => {
                std.sys.Stdio.eprintln("this is no theme: byte $at")
                return
            }
        }
        for t in all {
            let keyword = monacula.colors.Kind.named("keyword")
            let red = t.ink(keyword ?? monacula.colors.NONE).color.r
            std.sys.Stdio.write_out("${t.name}: keywords have red $red\n")?
        }
    }
}
```

```text
Mine Dark: keywords have red 255
```

Comments and commas too many in the file are fine. For VS Code: [vscode-theme](../vscode-theme/README.md).

**Costs:** the program above is 0.29 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come `colors`.

**Limits**

- Only colors of code and of the editor are read, not those of panels or the terminal.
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
        Dep { name: "monacula.zed_theme", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "zed-theme"
        } }
    ]
}
```

</details>
