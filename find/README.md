# monacula.find

Finds words or a pattern in a text, in steps so small that a window never waits, and keeps the hits right while you edit. Replaces one hit or all of them.

```blood
/// Finds a word and replaces it everywhere.
namespace first

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let t = monacula.text.Text.of(std.bytes.of_str("a cat, a Cat, a cater"))
        let f = monacula.find.Find.new()
        let query = monacula.find.Query { text: "cat", whole_words: true }
        if !f.set(t, move query) { std.sys.Stdio.eprintln(f.error()); return }

        // One step at a time. The first range is what the user sees now.
        while !f.work(t, [], 65_536) {}
        std.sys.Stdio.write_out("${f.count()} hits\n")?

        let swap = monacula.find.Swap { with: "dog", keep_case: true }
        let r = f.replacing(move swap, [])
        while !r.work(mut f, t, 65_536) {}
        let _ = t.edit_all(r.cuts, r.bytes)

        let out: Vec<u8> = []
        t.read(monacula.text.Range { from: 0, to: t.len() }, mut out)
        std.sys.Stdio.write_out(out)?
        std.sys.Stdio.write_out("\n")?
    }
}
```

```text
2 hits
a dog, a Dog, a cater
```

In an editor give the same two lists to `Editor.replace`, so that one undo takes it all back. With a view: [find and replace](../docs/find.md).

**Costs:** the program above is 0.88 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come `text`.

**Limits**

- One text at a time. It does not search folders.
- A wrong pattern finds nothing: `set` gives false then, and `error` says why.
- Words and patterns over `LONGEST` bytes are not looked for.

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
        Dep { name: "monacula.find", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "find"
        } }
    ]
}
```

</details>
