# Show an answer as it arrives

You pass in the Markdown of a model, in pieces of any size. The window shows formatted text, colored code and diffs. What is on the screen does not jump. To try it, run this in a copy of the [repository](https://github.com/Mark-Life/monacula):

```sh
blood build chat.main -o .deps/chat && .deps/chat docs/sample/reply.md
```

The whole program: [main.blood](main.blood). What it needs: [package.blood](package.blood).

![An answer with a diff, a list and a table, dark and light](../../docs/chat.png)

## How an app is built

The window works as in [Edit text](../edit/README.md#how-an-app-is-built). In place of `Page` there is `monacula.chat.Chat`:

```blood
let chat = monacula.chat.Chat.new(theme)

// An answer begins. `a` is its number: several can arrive at once.
let a = chat.begin()

// For each piece. It may end anywhere, even inside a character.
chat.push(mut engine, a, bytes)

// The answer is complete.
chat.finish(mut engine, a)

// In `on`, when the size changes, and for each event.
chat.put(mut engine, place)
chat.on(mut engine, e)

// In `draw` and in `turn`.
chat.draw(mut v, "chat") { move e => .At(move e) }
chat.turn(mut engine, mut w, wants)
```

Send each piece as a message to `on`, and call `push` there. Add old answers of a session before the first `put`: that is fastest.

The text needs two more services in `main`, and fonts in the window:

```blood
provide { ..., monacula.markdown.Letters.Live, monacula.chat.Prose.Page } { ... }
monacula.window.Spec {
    fonts: monacula.markdown.faces(),
    ..monacula.window.Spec.of(title, theme)
}
```

## Use links and copies

- **Links:** after `on`, `chat.take_link()` returns the address the user clicked. Your app decides whether to open it. Images are shown as links.
- **Copy:** Command and C copies Markdown. On Linux and Windows it is Ctrl.
- **Copy with colors:** Command, Shift and C copies plain text, unless you add this before `chat.turn`. It works on macOS and Windows:

```blood
// `main` also provides monacula.rich_copy.Clipboard.
if chat.take_rich(mut engine) is .Some(r) {
    if !monacula.rich_copy.put(r) { let _ = w.clipboard_write(r.text) }
}
```

## More to set

| Field or call | Does |
|---|---|
| `chat.wrap = true` | Wraps long lines of code. Otherwise a block scrolls sideways |
| `chat.limit = 20` | Cuts a block after 20 rows, with a button: "Show all 84 lines" |
| `chat.look` | Font, size and line height of code. The size of the text follows |
| `chat.restyle()` | Call it after you change one of these three |
| `chat.set_theme(theme)` | Other colors |
| `chat.to_end()` | Scrolls to the end and follows the answer. This is on until the user scrolls up |
| `chat.parts(a)` | The parts of an answer: `kind()`, `code()`, `info()` (the words after the opening fence, such as `ts`), `is_open()` |

## Your own rows

Put a question, a button or anything else between the answers:

```blood
let question = chat.add_own(40.0)  // 40 points high
chat.set_high(question, points)    // when its height changes
// `key` says which row to draw, such as `question`.
chat.draw_with(mut v, "chat", { move e => .At(move e) }, { mut v, key =>
    my_row(mut v, key)
})
```

To draw the text of the answers yourself too, provide `monacula.chat.Prose.Own` in place of `Prose.Page`. `draw_with` then asks for those rows as well. The user cannot select text that you draw. Copying everything still includes the text of the answers.

For a single block of code in a list of your own, use `monacula.view.block`.

## What waits while it arrives

- Unfinished Markdown, such as `**bo`, half a link or the head of a table, is shown once it is clear: [the rules](../../DESIGN.md#text-while-it-arrives).
- The last word waits for the space after it, and a line of code for its end.
- Diffs without file names or line numbers, or with wrong counts, are still shown as diffs, but without line numbers.
