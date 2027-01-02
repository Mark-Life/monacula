# monacula.diff

Says what changed between two texts, by line and by word, and reads and writes patches as git does. The rows are ready to be shown in one column or side by side, also while the new text still arrives.

```blood
/// The changed lines of two texts, then the same as a patch.
namespace first

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let (a, b) = (std.bytes.of_str("one\ntwo\n"), std.bytes.of_str("one\n2\n"))
        let old = monacula.text.Text.of(a.clone())
        let new = monacula.text.Text.of(b.clone())

        let d = monacula.diff.Diff.of(old, new, monacula.diff.Options {})
        let out = ""
        d.each(0) { row =>
            match row.kind {
                .Old => out.push("line ${row.old} is gone\n")
                .New => out.push("line ${row.new} is new\n")
                _ => ()
            }
            true
        }
        std.sys.Stdio.write_out(out)?

        let path = std.bytes.of_str("a.txt")
        let head = monacula.diff.Head { old_path: path.clone(), new_path: path }
        let patch: Vec<u8> = []
        let blocks = monacula.diff.compare(a, b, .Exact)
        monacula.diff.write_patch(mut patch, head, a, b, blocks, 3)
        std.sys.Stdio.write_out(patch)?
    }
}
```

```text
line 1 is gone
line 1 is new
diff --git a/a.txt b/a.txt
--- a/a.txt
+++ b/a.txt
@@ -1,2 +1,2 @@
 one
-two
+2
```

Lines count from 0. A row has a number only for the sides it stands on: on the other one it is `NO_LINE`, so look at `kind` first. To read a patch: `read_patch`. [More calls](../examples/changes/README.md#the-parts).

**Costs:** the program above is 0.21 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come `text`.

**Limits**

- It draws nothing: that is [diff-view](../diff-view/README.md).
- Two texts only, no merge of three.
- Patches of binary files are recognized, not read.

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
        Dep { name: "monacula.diff", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "diff"
        } }
    ]
}
```

</details>
