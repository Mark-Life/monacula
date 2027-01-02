# Set a theme and switch it

![One text in six themes](../../docs/themes.png)

Give the page another theme, and the next frame uses it:

```blood
page.theme = monacula.themes.dracula()
```

To try it, run this in a copy of the [repository](https://github.com/Mark-Life/monacula). The space bar switches to the next theme:

```sh
blood build theme.main -o .deps/theme && .deps/theme docs/sample/queue.ts
```

The whole program: [main.blood](main.blood).

## More to set

| You want | Use |
|---|---|
| A built-in theme | `monacula.colors.Theme.dark()` or `.light()` |
| One of 71 well-known themes | the package [themes](../../themes/README.md) |
| Your own theme from two colors | `Theme.plain(name, dark, ground, text)` |
| A theme file from Zed | `monacula.zed_theme.read(file)?` from [zed-theme](../../zed-theme/README.md). Gives all themes in the file |
| A theme file from VS Code | `monacula.vscode_theme.read(file)?` from [vscode-theme](../../vscode-theme/README.md). Gives `None` if the file has no theme |

`file` holds the bytes of the file: you read it yourself.

### Change some colors

```blood
let theme = monacula.colors.Theme.dark()

// The background.
theme.ground = .hex(0x000000)
theme.recolor_text(.hex(0xffffff))

// One kind of token.
let yellow = monacula.colors.Ink { color: .hex(0xf1fa8c), italic: true }
let _ = theme.paint("string", yellow)

// Call it last: it fits the language styles to the new colors.
theme.refit()
```

- All names for `paint`: [names.blood](../../colors/gen/names.blood). It gives `false` for an unknown name.
- A new `ground` does not change the selection or the current line. For a very different background start with `Theme.plain`.
- For more contrast call `theme.sharpen(7.0)`.

### Font and spacing

```blood
let look = monacula.view.Look {
    size_pt: 14.0, line_height: 1.6, numbers: false, pad_y: 8.0, caret: .Block
}
```

`monacula.window` picks the system's code fonts and measures them. There you can set everything above, but not the font.

For your own fonts use `monacula.view` directly:

```blood
// Your fonts, in the order you gave them to the window.
look.face = ui.FACE_USER
look.bold = ui.FACE_USER + 1
look.italic = ui.FACE_USER + 2
look.bold_italic = ui.FACE_USER + 3
// The width of one character.
look.cell = window.measure_text("MMMMMMMMMM", look.size_pt, look.face, "") / 10.0
pane.restyle(code, old_look, look)
```

- Measure `cell` again after each change of font or size. Otherwise the caret is not where the letters are.
- `restyle` keeps the same line at the top.
- Bold and italic show only if you set a font for them.

Full example: [host/fonts.blood](../../host/fonts.blood).

### VS Code themes in several files

Some themes, such as Dark+, include a second file. `read` then fails with `Elsewhere` and the file's name. Use `read_with` to load it from the folder of the first file:

```blood
let one = monacula.vscode_theme.read_with(file, { name =>
    .Some(std.sys.Fs.read(std.path.join(folder, name)) catch { _ => return .None })
})?
```

## A style for one language

![One Blood file in four styles over the same theme](../../docs/blood.png)

A style changes the colors of one language and leaves the rest of the theme alone. Blood code has the colors of the Blood website in every theme, until you choose another style:

```blood
// Also: website() and vs_code(). For a menu: Style.for_blood().
theme.wear(monacula.colors.BLOOD, monacula.colors.Style.compiler())

// No style: the colors of the theme.
theme.wear(monacula.colors.BLOOD, monacula.colors.Style {})
```

Your own style, here for Rust:

```blood
let rust = monacula.colors.Lang.named("rust") ?? monacula.colors.PLAIN
theme.wear(rust, monacula.colors.Style {
    name: "Mine"
    // An Ink for dark themes and one for light themes.
    rows: [monacula.colors.Row { kind: "keyword", dark: red, light: dark_red }]
    // Optional: the background and text color of selected code.
    select: .Some(monacula.colors.Select {
        ground: .hex(0xffd60a), ink: .hex(0x000000)
    })
})
```

- Colors that are hard to read on your background get lighter or darker.
- Comments in the website style are pale. If they are hard to read, choose another style or call `theme.sharpen`.
