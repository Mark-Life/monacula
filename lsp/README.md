# monacula.lsp

Talks with a language server: bytes in, bytes out, with no process, thread or clock. It keeps what the server says right for the text as it is now. To start a server too, take [lsp-run](../lsp-run/README.md).

```blood
/// A server says that something is wrong. Here its bytes are made up.
namespace first

/// Its answer to the greeting, which is question 16.
const HELLO: str = """
    {"jsonrpc":"2.0","id":16,"result":{"capabilities":{}}}
    """

const SAID: str = """
    {"jsonrpc":"2.0","method":"textDocument/publishDiagnostics","params":{
    "uri":"file:///p/a.ts","diagnostics":[{"severity":1,"message":"no b here",
    "range":{"start":{"line":0,"character":8},"end":{"line":0,"character":9}}}
    ]}}
    """

pub fn main() fails { std.sys.IoError } {
    provide { std.sys.Host } {
        let now = std.perf.now_ns()
        let text = monacula.text.Text.of(std.bytes.of_str("let a = b"))
        // Full paths: a server knows no other.
        let root = monacula.lsp.uri_of("/p")
        let client = monacula.lsp.Client.new(monacula.lsp.Options { root }, now)
        let doc = client.open(monacula.lsp.uri_of("/p/a.ts"), "typescript")

        // What to write to the server.
        let hello = client.take_out()
        std.sys.Stdio.write_out("${!hello.is_empty()}: a greeting to send\n")?

        // What it has written. `Frames` cuts a stream of bytes into messages.
        for s in [HELLO, SAID] {
            client.hear(monacula.lsp.read(std.bytes.of_str(s)))
            client.sync(doc, text, now)
        }
        let out = ""
        for n in client.take_news() {
            if n is .Notes { notes, .. } {
                for x in notes { out.push("byte ${x.at.from}: ${x.message}\n") }
            }
        }
        std.sys.Stdio.write_out(out)?
    }
}
```

```text
true: a greeting to send
byte 8: no b here
```

Completion, hover, rename, fixes and names are questions for `Client.ask`: [errors, hints and completion](../docs/hints.md).

**Costs:** the program above is 0.51 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come `notes`, `text`.

**Limits**

- One `Client` for each server.
- Call `tick` once a turn, or a server that never answers is waited for without an end.
- Changes over several files are given to you as `News.Apply`. It writes no files.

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
        Dep { name: "monacula.lsp", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "lsp"
        } }
    ]
}
```

</details>
