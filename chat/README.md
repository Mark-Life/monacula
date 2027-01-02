# monacula.chat

Shows the answers of a model while they arrive: formatted text, code in color and diffs in one list. What is on the screen stays where it is, and the whole answer can be selected and copied.

```blood
/// An answer that has arrived in two pieces.
namespace first

enum Msg { Placed(ui.Rect), At(monacula.chat.Event) }

struct State { chat: monacula.chat.Chat, engine: monacula.colors.Engine }

pub fn main() -> u8 {
    provide {
        std.sys.Host, ui.WindowHost, monacula.host.Refresh,
        monacula.host.User, monacula.host.Screen.Real, monacula.letters.Fonts,
        monacula.markdown.Letters.Live, monacula.chat.Prose.Page
    } {
        let engine = monacula.colors.Engine.new()
        let chat = monacula.chat.Chat.new(monacula.colors.Theme.dark())
        let answer = chat.begin()
        for piece in ["Call it **on", "ce**:\n\n```ts\nstart()\n```\n"] {
            chat.push(mut engine, answer, std.bytes.of_str(piece))
        }
        chat.finish(mut engine, answer)

        monacula.window.run(State { chat, engine },
            { s => monacula.window.Spec {
                focus: s.chat.focus("chat")
                fonts: monacula.markdown.faces()
                ..monacula.window.Spec.of("Chat", s.chat.theme())
            } },
            { place => Msg.Placed(place) },
            { s, mut v => s.chat.draw(mut v, "chat") { move e => .At(move e) } },
            { mut s, move m, mut _cmds => match move m {
                .Placed(place) => s.chat.put(mut s.engine, place)
                .At(e) => s.chat.on(mut s.engine, e)
            } },
            { mut s, mut w, wants => s.chat.turn(mut s.engine, mut w, wants) })
    }
}
```

Send each piece of a real answer as a message and `push` it in `on`: [chat](../examples/chat/README.md).

**Costs:** the program above is 3.83 MB, built on Linux x86-64. An empty window is 1.37 MB. With it come `code`, `colors`, `diff`, `diff-view`, `editor`, `find`, `host`, `letters`, `markdown`, `notes`, `rich`, `text`, `view`, `window`, and `ui` of Blood.

**Limits**

- It talks to no model: you bring the bytes.
- Images are shown as links.
- The field for the question is yours: an editor of [window](../window/README.md) beside the list.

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
        Dep { name: "monacula.view", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "view"
        }, allow_ffi: true }
        Dep { name: "monacula.editor", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "editor"
        }, allow_ffi: true }
        Dep { name: "monacula.markdown", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "markdown"
        }, allow_ffi: true }
        Dep { name: "monacula.diff_view", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "diff-view"
        }, allow_ffi: true }
        Dep { name: "monacula.letters", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "letters"
        }, allow_ffi: true }
        Dep { name: "monacula.host", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "host"
        }, allow_ffi: true }
        Dep { name: "monacula.window", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "window"
        }, allow_ffi: true }
        Dep { name: "monacula.chat", source: .Git {
            url: "https://github.com/Mark-Life/monacula.git"
            branch: "main", path: "chat"
        }, allow_ffi: true }
        Dep {
            name: "ui", source: .Blood, allow_ffi: true
            allow_callbacks: ["blood_ui_live_relayout_cb"]
        }
        Dep { name: "ui.app", source: .Blood, allow_ffi: true }
    ]
}
```

</details>
