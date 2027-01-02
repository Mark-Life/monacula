# monacula.lsp_run

Runs a language server on a thread of its own and connects it with [lsp](../lsp/README.md), so that your window never waits for it. A server that ends is started again.

```blood
/// The problems in a file:     first /full/path/a.ts typescript-language-server --stdio
namespace first

pub fn main() -> u8 fails { std.sys.IoError } {
    provide {
        std.sys.Host, std.sys.Threads.Live, monacula.lsp_run.Bell.Silent
    } {
        let args = std.os.args()
        if args.len() < 2 || !args[0].starts_with("/")
            || args[0].contains("/../") {
            std.sys.Stdio.eprintln("first /FULL/PATH/a.ts SERVER [ARGUMENTS]")
            return 2
        }
        let (path, now) = (args[0].clone(), std.perf.now_ns())
        let text = monacula.text.Text.of(std.sys.Fs.read(path)?)
        let folder = std.path.parent(path) catch { _ => "/" }
        let root = monacula.lsp.uri_of(folder)
        let client = monacula.lsp.Client.new(monacula.lsp.Options { root }, now)
        let doc = client.open(monacula.lsp.uri_of(path), "typescript")
        let spec = monacula.lsp_run.Spec {
            program: args[1].clone(), args: args.slice(2, args.len()), folder
        }
        let server = monacula.lsp_run.Server.new(
            move spec, monacula.lsp_run.Options {}, now
        )

        let late = now + 30_000_000_000
        let (out, waits) = ("", true)
        while waits {
            // Once in each turn of your app. None of these calls waits.
            let now = std.perf.now_ns()
            match server.turn(mut client, now) {
                .Ended { why, again, .. } => if !again {
                    out.push("no server: $why\n")
                    waits = false
                }
                .Fine => ()
            }
            if now > late { out.push("no answer in 30 seconds\n"); waits = false }
            client.sync(doc, text, now)
            for n in client.take_news() {
                if n is .Notes { notes, .. } {
                    for x in notes {
                        let line = text.line_of(x.at.from) + 1
                        out.push("$line: ${x.message}\n")
                    }
                    waits = false
                }
            }
            // A window sleeps here: `server.due` says how long.
            std.sys.Clock.sleep(std.time.millis(5))
        }
        server.close()
        std.sys.Stdio.write_out(out)?
        0
    }
}
```

In an app with a window provide a `Bell` of your own: it is called when there is news. [More](../docs/hints.md).

**Costs:** the program above is 0.95 MB, built on Linux x86-64. An empty one is 0.08 MB. With it come `lsp`, `notes`, `text`.

**Limits**

- The full path of a file must have no `..` in it, or the client misses what the server says about it.
- It brings no server, and looks for none: you name the program.
- A server can read and run what lies in the project. Ask before you start one for a folder that the user does not trust.
- It must be closed: `server.close()`. Blood refuses a program that forgets it.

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
        Dep { name: "monacula.lsp_run", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "lsp-run"
        }, caps: [.Env, .Fs, .Process, .Scheduler] }
    ]
}
```

</details>
