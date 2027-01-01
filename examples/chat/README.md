# Stream an answer with code

Bytes of Markdown come in, in pieces of any size. Out comes a list of parts: text, blocks of code with their colors, diffs. Nothing that is shown is taken back, and nothing jumps.

```sh
blood build chat.main -o .deps/chat && .deps/chat docs/sample/fix.md
```

The whole program: [main.blood](main.blood). What it needs: [package.blood](package.blood).

![An answer with a block of code and a diff, each with a button that copies it](../../docs/chat.png)

## What the app writes

```blood
let chat = monacula.chat.Chat.new(theme)
let a = chat.begin()                                  // an answer begins
chat.push(mut engine, a, bytes)                       // for each piece, cut at any place, also inside of a letter
chat.finish(mut engine, a)                            // it is complete

chat.put(mut engine, place)                           // where it stands in the window
chat.draw(mut v, "chat") { move e => .At(move e) }
chat.on(mut engine, e)                                // for each event
chat.turn(mut engine, mut w, wants)                   // once a turn: fonts, clipboard, a drag past the edge
```

Several answers may arrive at once, each by its number. Old answers of a session come in fastest before the first `put`.

## What the reader gets

- At the end the list follows. Scrolled up it stays where it is, whatever arrives or grows.
- An open fence is code at once. A half fence, a half letter, and a half word where lines wrap wait for the rest.
- A name gets its color when it is complete. In a diff the marks inside of changed lines come once, when that change is complete.
- A selection goes over text and blocks. Command and A, Command and C give back the Markdown. A diff between other parts is selected as a whole.
- Command, Shift and C copies with colors: call `chat.take_rich(mut engine)` before `turn` and give it to `monacula.rich_copy.put`. Without that it copies the plain text. [demo/chat.blood](../../demo/chat.blood) does it.

## More to set

| Field or call | Does |
|---|---|
| `chat.wrap = true` | Long lines of code go on in the next row. Else a block scrolls sideways |
| `chat.limit = 20` | A block with more rows gets a bar: "Show all 84 lines" |
| `chat.look` | Font, size, line height |
| `chat.restyle()` | Call it after a change of these three |
| `chat.set_theme(theme)` | Other colors |
| `chat.parts(a)` | The parts of an answer: `kind()`, `code()`, `info()`, `is_open()`. Their numbers stay, a complete part never changes |

Diffs of models are often torn: no names, no line numbers, wrong counts. They are shown all the same, without line numbers.

## Your own rows and text

```blood
let question = chat.add_own(40.0)                     // a row of your own, 40 points high
chat.own_text = true                                  // you draw the text too, such as rendered Markdown
chat.set_high(key, points)                            // its height, as soon as you know it
chat.draw_with(mut v, "chat", { move e => .At(move e) }, { mut v, key => my_row(mut v, key) })
```

Without `own_text` the text is Markdown as it was written, with colors. Text of your own is not part of the selection on screen, but it is in the copy.

For one block in a list of your own there is `monacula.view.block`, with `Pane.height_for` and `Pane.show_part`.
