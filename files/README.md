# monacula.files

Opens text files and saves them so that a crash or another program cannot destroy them, and keeps drafts of text that is not saved yet. What it does not understand in a file stays as it was: bytes that are not UTF-8, the kind of line breaks, the last break.

```blood
/// Writes a file, opens it, changes it and saves it again.
namespace first

pub fn main() fails { std.sys.IoError } {
    provide {
        std.sys.Host, monacula.files.ExtrasC, monacula.files.Extras.Real
    } {
        // `safe` holds copies while a file is written. Yours alone.
        let (path, safe) = ("first.txt", "first.safe")
        std.sys.write_text(path, "one\r\n")?
        let opened = match monacula.files.open(path, monacula.files.Wish {}) {
            .Ok(o) => o
            .Err(t) => { std.sys.Stdio.eprintln(t.say()); return }
        }
        // Line breaks are all `\n` in the text. `form` remembers the others.
        let text = opened.text.clone()
        for b in std.bytes.of_str("two\n") { text.push(b) }

        let order = monacula.files.Order {
            path: path.clone(), form: opened.form, was: .Some(opened.was.clone())
        }
        match monacula.files.save(move text, order, safe) {
            .Ok(_) => ()
            // Such as Trouble.Changed: somebody else has written the file.
            .Err(t) => { std.sys.Stdio.eprintln(t.say()); return }
        }
        std.sys.Stdio.write_out("${std.sys.Fs.read(path)?.len()} bytes\n")?
    }
}
```

```text
10 bytes
```

In an app let a `Keeper` do it in the background, with drafts: [files and drafts](../docs/files.md).

**Costs:** the program above is 0.49 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come `text`.

**Limits**

- Text files up to 1 GB. Latin-1 and Windows-1252 only when you ask for them.
- In a browser it keeps drafts only: [what a browser can promise](../docs/browser.md).
- It watches nothing by itself: ask `look` whether a file has changed.

<details><summary>The <code>package.blood</code> for it</summary>

```blood
Package {
    name: "first"
    entry: "first.main"
    deps: [
        Dep { name: "monacula.files", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "files"
        }, allow_ffi: true, caps: [.Fs, .Clock, .Scheduler, .Random] }
    ]
}
```

</details>
