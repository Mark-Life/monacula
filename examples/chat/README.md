# Show an answer as it arrives

You pass in Markdown in pieces of any size. The window shows formatted text, code in color, and diffs. Once something is on the screen it stays there, and nothing jumps.

```sh
blood build chat.main -o .deps/chat && .deps/chat docs/sample/reply.md
```

The whole program: [main.blood](main.blood). What it needs: [package.blood](package.blood).

![An answer with a diff, a list and a table, dark and light](../../docs/chat.png)

## What your app does

```blood
let chat = monacula.chat.Chat.new(theme)

// An answer begins.
let a = chat.begin()

// For each piece. It may be cut anywhere, even inside a character.
chat.push(mut engine, a, bytes)

// The answer is complete.
chat.finish(mut engine, a)

// Its place in the window.
chat.put(mut engine, place)
chat.draw(mut v, "chat") { move e => .At(move e) }

// For each event.
chat.on(mut engine, e)

// The address of a link the user clicked. Your app decides whether to open it.
chat.take_link()

// Once per turn: fonts, clipboard, and dragging past the edge.
chat.turn(mut engine, mut w, wants)
```

`main` provides two things for the text, and gives the window its fonts:

```blood
provide { ..., monacula.markdown.Letters.Live, monacula.chat.Prose.Page } { ... }
monacula.window.Spec {
    fonts: monacula.markdown.faces(),
    ..monacula.window.Spec.of(title, theme)
}
```

Several answers can arrive at once, each with its own number. To load old answers of a session, add them before the first `put`: that is fastest.

## What the reader gets

- At the end of the list, the view follows the answer. If you have scrolled up, it stays where it is.
- You never see Markdown marks: headings, bold, lists, quotes, links, checkboxes and tables are formatted. A piece that is not clear yet waits, such as `**bo`, half a link or the head of a table: [the rules](../../DESIGN.md#text-while-it-arrives).
- A block of code shows as code from its first line. Half a fence, half a character, and half a word at the end of a wrapped line wait for the rest.
- A name gets its color when it is complete. In a diff, the marks inside changed lines come when that change is complete.
- You can select across text and blocks. Command and A, then Command and C, copies the Markdown. A few words of one style are copied as just those words. A diff between other parts is selected as a whole.
- Command, Shift and C copies with colors, bold text and links: call `chat.take_rich(mut engine)` before `turn` and give it to `monacula.rich_copy.put`. Without that it copies the plain text. [demo/chat.blood](../../demo/chat.blood) does it.

## More to set

| Field or call | Does |
|---|---|
| `chat.wrap = true` | Long lines of code go on in the next row. Else a block scrolls sideways |
| `chat.limit = 20` | A block with more rows gets a bar: "Show all 84 lines" |
| `chat.look` | Font, size, line height of code. Text is a little larger and follows the size |
| `chat.restyle()` | Call it after a change of these three. Without `turn`: `chat.set_fonts(window.host_handle())` |
| `chat.set_theme(theme)` | Other colors |
| `chat.parts(a)` | The parts of an answer: `kind()`, `code()`, `info()`, `is_open()`. Their numbers stay, a complete part never changes |

Diffs of models are often torn: no names, no line numbers, wrong counts. They are shown all the same, without line numbers.

## Your own rows and text

```blood
let question = chat.add_own(40.0)  // a row of your own, 40 points high
chat.set_high(key, points)         // its height, as soon as you know it
chat.draw_with(mut v, "chat", { move e => .At(move e) }, { mut v, key =>
    my_row(mut v, key)
})
```

To draw the text too, provide `monacula.chat.Prose.Own` in place of `Prose.Page`, without `Letters.Live`. `draw_with` asks for its rows then, and your program is 147 KB smaller. Text of your own is not part of the selection on screen, but it is in the copy.

For one block in a list of your own there is `monacula.view.block`, with `Pane.height_for` and `Pane.show_part`.
