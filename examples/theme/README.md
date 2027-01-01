# Set a theme and switch it

Shows a file, and the space bar switches to the next theme.

```sh
blood build theme.main -o .deps/theme && .deps/theme docs/sample/queue.ts
```

The whole program: [main.blood](main.blood). A theme is a value: give the page another one, and the next frame uses it.

## More to set

![One text in six themes](../../docs/themes.png)

The core has one dark and one light theme. All others are in add-ons, which add nothing to an app that does not use them.

```blood
// There is also Theme.light().
let theme = monacula.colors.Theme.dark()

// The background. The gutter follows, unless it has its own color.
theme.ground = .hex(0x000000)

// The text, and every kind of token that had the same color.
theme.recolor_text(.hex(0xffffff))
let yellow = monacula.colors.Ink { color: .hex(0xf1fa8c), italic: true }
let _ = theme.paint("string", yellow)

// From the add-on.
let theme = monacula.themes.dracula()

// All themes in a Zed file.
let all = monacula.zed_theme.read(file)?

// The theme in a VS Code file. `None` if the file has no theme.
let one = monacula.vscode_theme.read(file)?

let look = monacula.view.Look {
    size_pt: 14.0, line_height: 1.6, numbers: false, pad_y: 8.0, caret: .Block
}
look.face = ui.FACE_USER  // your fonts, in the order you gave them to the window
look.bold = ui.FACE_USER + 1
look.italic = ui.FACE_USER + 2
look.bold_italic = ui.FACE_USER + 3
look.cell = window.measure_text("MMMMMMMMMM", look.size_pt, look.face, "") / 10.0
```

`cell` is the width of one character. Measure it again after each change of the font or its size, or letters and caret drift apart. Without fonts of their own, bold and slanted text look like plain text. The demo does both: `faces` and `with_faces` in [host/fonts.blood](../../host/fonts.blood).

`monacula.window` does this for you, with the fonts for code of the system: there `Page` and `Changes` set the faces and `cell` themselves, and yours are lost. For your own fonts use `view` directly, as the demo does.

The other parts keep their colors when you change the ground. For a very different ground start with `Theme.plain(name, dark, ground, text)`, which mixes them from your two colors.

Give the view another theme and the next frame shows it. No line is lexed again. After a change of the font or the spacing call `Pane.restyle`: the line at the top stays there.

Where each theme comes from, and which were left out: [themes/NOTICE.md](../../themes/NOTICE.md).

A VS Code theme can take colors from a second file (`include`), as Dark+ does. The package opens no files, so you give it that one. The name is relative to the folder of the first file. `read` alone gives the error `Elsewhere` with that name:

```blood
let one = monacula.vscode_theme.read_with(file, { name =>
    .Some(std.sys.Fs.read(std.path.join(folder, name)) catch { _ => return .None })
})?
```

To make `themes/data.blood` again: `sh tools/pierre.sh && sh themes/tools/gen.sh`.

## A style for one language

![One Blood file in four styles over the same theme](../../docs/blood.png)

The lexer for Blood follows the compiler of Blood 0.0.28. `from`, `layer` or `default` is a keyword only where the compiler takes it as one. Types, constants, enum cases, module paths, effect words and attributes have kinds of their own.

A style is a short list of inks for one language. It lies over your theme: ground and caret stay. Blood wears the look of its website in every theme, with its selection: white letters on red, where found words have a line around them.

```blood
// Also: website() and vs_code(). For a menu: Style.for_blood().
theme.wear(monacula.colors.BLOOD, monacula.colors.Style.compiler())

// No style: the colors of the theme.
theme.wear(monacula.colors.BLOOD, monacula.colors.Style {})

// A theme with the background of the website, #0a0a0a.
let whole = monacula.colors.Style.website().theme(true)

let rust = monacula.colors.Lang.named("rust") ?? monacula.colors.PLAIN
theme.wear(rust, monacula.colors.Style {
    name: "Mine"
    rows: [monacula.colors.Row { kind: "keyword", dark: red, light: dark_red }]
})

// Or only its selection.
let select = monacula.colors.Select { ground: .hex(0xffd60a), ink: .hex(0x000000) }
theme.wear(rust, monacula.colors.Style { select: .Some(select) })

// One color for selected text, in all languages without such a style.
theme.select_ink = .Some(.hex(0xffffff))
```

The next frame shows it, and no line is lexed again. It works in the view, the editor, a diff with files of many languages, blocks of a chat, fences in Markdown and copied code. An ink that is weaker on your ground than on its own one gets lighter, or darker. After you change the ground or an ink by hand, call `theme.refit()`. Both `wear` and `refit` keep the contrast that `theme.sharpen` asked for.

The signs and comments of the website are grey on purpose: contrast 3.5 on your ground, 2.1 or more on a match. On its selection all letters are white, with 4.9. For more, choose another style or call `theme.sharpen`.

`sh colors/tools/roles.sh` compares the kinds with the compiler's own highlighter on 6,416 files of the Blood repository, and fails if a difference or its count is not in [differences.txt](../../colors/tools/roles/differences.txt).
