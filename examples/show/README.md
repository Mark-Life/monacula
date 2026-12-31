# Show a file

A window with one text: scroll, select, copy, fold.

```sh
blood build show.main -o .deps/show && .deps/show docs/sample/queue.ts
```

The whole program: [main.blood](main.blood). What it needs: [package.blood](package.blood). For your own project see the [five-minute start](../../README.md#five-minute-start).

## More to set

`Page.look` is a `Look`, `Page.pane` a `Pane`. `monacula.window.show` is enough for one text. An app with more in its window calls `monacula.window.run`, as [edit](../edit/README.md) does.

```blood
let look = monacula.view.Look { wrap: true, folds: true, guides: 2 }    // long lines go on in the next row, signs to fold, lines in the indent

pane.toggle_fold(code, look, line)                                      // by code what a click on the sign does
pane.fold_all(code, look)
pane.open_all(code, look)
pane.show_range(code, look, range)                                      // scrolls there, selects it, opens folds
```

`copy: true` shows a button that copies all of the text: `Pane.wish` gives `CopyAll`, and `monacula.view.whole_text(code)` is the text. A double click and a drag select by words, three clicks and a drag by lines. While the mouse is held outside, `pane.pulls` is true: then call `pane.pull(code, look, seconds)` about 60 times a second.

Call `Pane.work` before each frame, as the demo does. It colors, counts rows, and looks for the end of a long fold and for the bracket that belongs to the one at the caret, in steps.
