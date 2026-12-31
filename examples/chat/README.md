# Stream an answer with code

One Markdown text that grows at its end. Blocks of code in it have the colors of their language.

```sh
blood build chat.main -o .deps/chat && .deps/chat docs/sample/answer.md
```

The whole program: [main.blood](main.blood). `Page.push` takes bytes, cut at any place, also inside of a letter.

## Each block in a view of its own

The example shows the answer as one text. 
For code in a chat: each block is as high as its text, the app scrolls. A block keeps no scroll place up and down and draws only the part on screen.

```blood
let high = pane.height_for(code, look, width)            // for each block, before a frame; next to nothing when nothing changed
pane.show_part(code, look, from, visible)                // for each block: which points of it can be seen, 0 for none
monacula.view.block(mut v, "code", code, pane, look, theme) { move e => .At(i, move e) }

pane.apply(code, look, e)                                // for each event
list_top += pane.wants()                                 // a key or a drag went past the edge
```

The wheel goes on to your scroll view, a turn sideways stays in the block. The full example, with an answer that arrives: [demo/chat.blood](../../demo/chat.blood).

![An answer with three code blocks, each with a button that copies it](../../docs/chat.png)
