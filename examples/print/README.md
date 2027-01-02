# Color code without a window

Get colored code as HTML, in the terminal or on the clipboard. It needs no `ui` and no graphics.

```blood
let lang = monacula.colors.Lang.of_path(path) ?? monacula.colors.PLAIN
let code = monacula.code.Code.of(lang, bytes)
code.color_all(mut monacula.colors.Engine.new())

let (all, theme) = ([monacula.rich.whole(code)], monacula.colors.Theme.dark())
let html = monacula.rich.html(code, all, theme, monacula.rich.Options {})
```

To try it, run this in a copy of the [repository](https://github.com/Mark-Life/monacula). It prints a file in color, or writes an HTML page if you name one:

```sh
blood build print.main -o .deps/print
.deps/print docs/sample/queue.ts [page.html]
```

The whole program: [main.blood](main.blood).

## Copy with colors

![Code pasted into a page, from a dark and from a light theme](../../docs/rich.png)

```blood
// Colors up to 1 MB per call. Gives true when all parts are done.
while !code.color(mut engine, parts, 1_048_576) {}

// The result has r.text, r.html and r.rtf.
let options = monacula.rich.Options { face: "Menlo", size_pt: 13.0 }
let r = monacula.rich.of(code, parts, theme, options)

// False on Linux: copy plain text there.
if !monacula.rich_copy.put(r) { let _ = window.clipboard_write(r.text) }
```

- `parts` are ranges of the text, such as the selections of all carets.
- `ground: false` leaves out the background of the theme.
- HTML or RTF over 4 MB is left out. `most` changes the limit.
- `rich_copy` works on macOS and Windows. Apps without colors get the plain text.

To copy from a diff:

| Call | Gives |
|---|---|
| `review.selection()` | the file, the side and the parts |
| `review.color_selection(mut engine, selection, 1_048_576)` | the same as `code.color` |
| `review.sheet(file).code(side)` | the code to give to `rich.of` |

## Languages

Monacula knows 42 languages: TypeScript, JavaScript, TSX, JSX, TSRX, JSON, JSON5, JSON lines, Markdown, MDX, HTML, CSS, SCSS, Less, Vue, Svelte, Astro, Python, Blood, Rust, Go, Java, Kotlin, Swift, C, C++, C#, PHP, Ruby, Lua, shell, SQL, YAML, TOML, XML, diff, Docker, regular expressions, CoffeeScript, HLSL, Sass and Stylus. Any other language shows as plain text.

For 150 more, use the engine of the package [languages](../../languages/README.md). It makes your program about 1.2 MB larger:

```blood
let engine = monacula.languages.Engine.new()
```
