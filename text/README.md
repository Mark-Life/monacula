# monacula.text

Keeps a text that changes: a file in an editor, or an answer that still arrives. An edit in the middle of a large text costs about as much as one in a small text, and each edit can be undone. Use it alone when you need no colors.

```blood
/// Edits a text and takes the edit back.
namespace first

fn all(t: monacula.text.Text) -> str {
    let out: Vec<u8> = []
    t.read(monacula.text.Range { from: 0, to: t.len() }, mut out)
    std.text.from_utf8_lossy(out)
}

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let t = monacula.text.Text.of(std.bytes.of_str("one\ntwo\n"))

        // Places are bytes. A range goes up to `to`, without it.
        let two = monacula.text.Range { from: 4, to: 7 }
        let done = t.edit(two, std.bytes.of_str("2"))
        let _ = t.push(std.bytes.of_str("three"))
        let _ = t.undo(done.undo)

        std.sys.Stdio.write_out("${all(t)}\n${t.lines()} lines\n")?
    }
}
```

```text
one
two
three
3 lines
```

`done.change` says which bytes and lines went and came. Give it to all that follows the text: notes, a search, a view.

**Costs:** the program above is 0.17 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come no other packages of ours.

**Limits**

- Lines count from 0, and places are bytes, not letters. `units_before` and `at_units` give UTF-16, as language servers want it.
- An undo fits the text right after its own edit, or after an edit that lies elsewhere. For a list of steps take `monacula.editor`.
- It opens no files: see [files](../files/README.md).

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
    ]
}
```

</details>
