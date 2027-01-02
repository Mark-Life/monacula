# Color code without a window

Prints a file in color in the terminal, or writes it as an HTML page.

```sh
blood build print.main -o .deps/print
.deps/print docs/sample/queue.ts [page.html]
```

The whole program: [main.blood](main.blood). It does not need `ui` or graphics.

## Languages

The core knows 42 languages: TypeScript, JavaScript, TSX, JSX, TSRX, JSON, JSON5, JSON lines, Markdown, MDX, HTML, CSS, SCSS, Less, Vue, Svelte, Astro, Python, Blood, Rust, Go, Java, Kotlin, Swift, C, C++, C#, PHP, Ruby, Lua, shell, SQL, YAML, TOML, XML, diff, Docker, regular expressions, CoffeeScript, HLSL, Sass and Stylus. Any other language shows as plain text, also in a code block in Markdown.

The add-on `monacula.languages` knows 150 more. Use its engine instead of `monacula.colors.Engine`:

```blood
let engine = monacula.languages.Engine.new()
```

It makes your program larger. On an M4, the highlighter alone takes 0.96 MB and builds in 2.3 s with the core, and 1.9 MB and 3.6 s with all languages: [docs/speed.md](../../docs/speed.md#program-size).

## Copy with colors

![Code pasted into a page, from a dark and from a light theme](../../docs/rich.png)

```blood
// True when they have their final colors.
let _ = code.color(mut engine, parts, 1_048_576)

// The result has r.text, r.html and r.rtf.
let options = monacula.rich.Options { face: "Menlo", size_pt: 13.0 }
let r = monacula.rich.of(code, parts, theme, options)

// On Linux it is always plain text.
if !monacula.rich_copy.put(r) { let _ = window.clipboard_write(r.text) }
```

- `parts` are ranges of the text, such as the selections of all carets.
- An app that knows no colors gets the plain text.
- `ground: false` leaves out the ground of the theme.
- HTML or RTF over 4 MB (`most`) is left out.
- `monacula.rich.page` makes a file of it.

For a diff:

| Call | Gives |
|---|---|
| `review.selection()` | the file, the side and the parts |
| `review.color_selection(mut engine, selection, 1_048_576)` | the same as `code.color` |
| `review.sheet(file).code(side)` | the text |

| System | Plain text | HTML | RTF |
|---|---|---|---|
| macOS, Windows | yes | yes | yes |
| Web | yes | yes | no |
| Linux | yes | no | no |
