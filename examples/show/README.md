# Show a file

Opens a window with one file in it. You can scroll, select, copy and fold.

```sh
blood build show.main -o .deps/show && .deps/show docs/sample/queue.ts
```

The whole program: [main.blood](main.blood). What it needs: [package.blood](package.blood). For a project of your own, see the [five-minute start](../../README.md#five-minute-start).

## More to set

`monacula.window.show` is enough for one text. An app with more in its window calls `monacula.window.run`, as [edit](../edit/README.md) does. `Page.look` is a `Look`, and `Page.pane` is a `Pane`:

```blood
// Wrap long lines, show fold arrows, and draw lines in the indent.
let look = monacula.view.Look { wrap: true, folds: true, guides: 2 }

pane.toggle_fold(code, look, line)  // like a click on the arrow
pane.fold_all(code, look)
pane.open_all(code, look)
pane.show_range(code, look, range)  // scrolls there, selects it, opens folds
```

`copy: true` shows a button that copies the whole text: `Pane.wish` returns `CopyAll`, and `monacula.view.whole_text(code)` is the text. Double-click and drag to select by word, triple-click and drag to select by line. While the user drags outside the pane, `pane.pulls` is true: then call `pane.pull(code, look, seconds)` about 60 times a second.

Call `Pane.work` before each frame, as the demo does. In small steps, it colors the text, counts rows, and finds the end of a long fold and the bracket that matches the one at the caret.
