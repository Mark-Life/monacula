# Only colors, without a window

Prints a file with colors in the terminal, or writes it as a page.

```sh
blood build print.main -o .deps/print && .deps/print docs/sample/queue.ts [page.html]
```

The whole program: [main.blood](main.blood). It needs no `ui` and no graphics.

## Languages

The core has 40: TypeScript, JavaScript, TSX, JSX, JSON, JSON5, JSON lines, Markdown, MDX, HTML, CSS, SCSS, Less, Vue, Svelte, Python, Blood, Rust, Go, Java, Kotlin, Swift, C, C++, C#, PHP, Ruby, Lua, shell, SQL, YAML, TOML, XML, diff, Docker, regular expressions, CoffeeScript, HLSL, Sass and Stylus. All others show as plain text, also inside a Markdown fence.

The add-on has the rest. Use its engine in place of `monacula.colors.Engine`:

```blood
let engine = monacula.languages.Engine.new()
```

The highlighter alone, core against all: a program of 0.96 MB, not 1.9, built in 2.3 s, not 3.6, on an M4: [docs/speed.md](../../docs/speed.md#program-size).

## Copy with colors

![Code pasted into a page, from a dark and from a light theme](../../docs/rich.png)

```blood
let _ = code.color(mut engine, parts, 1_048_576)                                     // true when they have their final colors
let r = monacula.rich.of(code, parts, theme, monacula.rich.Options { face: "Menlo", size_pt: 13.0 })     // r.text, r.html, r.rtf
if !monacula.rich_copy.put(r) { let _ = window.clipboard_write(r.text) }             // on Linux always the plain text
```

`parts` are ranges of the text, such as the selections of all carets. An app that knows no colors still gets the plain text. `ground: false` leaves out the ground of the theme. HTML or RTF over 4 MB (`most`) is left out. `monacula.rich.page` makes a file of it. For a diff: `review.selection()` has the file, the side and the parts, `review.color_selection(mut engine, selection, 1_048_576)` does the same as `code.color`, `review.sheet(file).code(side)` is the text.

| System | Plain text | HTML | RTF |
|---|---|---|---|
| macOS, Windows | yes | yes | yes |
| Web | yes | yes | no |
| Linux | yes | no | no |
