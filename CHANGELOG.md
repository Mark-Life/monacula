# What is new

The editor and the packages each have their own numbers. Before 1.0, a new middle number of the packages may rename or remove public names: this page lists them.

A version is out when it is among the [releases](https://github.com/Mark-Life/monacula/releases). Until then its tag does not exist: take `branch: "main"`.

## The editor, 0.1.0

The first release of Monacula, a light code editor for macOS, Windows and Linux. It is young: please keep a copy of what matters, and [tell us](https://github.com/Mark-Life/monacula/issues) what goes wrong.

![Files in tabs](docs/app.png)

**What it can do**

- Opens files in tabs, up to 1 GB each. Colors for 192 languages, 73 themes, and your own font.
- Keeps unsaved text. Quit without saving, or after a crash, start again: your tabs and your text are back.
- Many carets, find and replace with patterns, quick open, and a list of all commands with their keys.
- Shows Markdown as a page that you can write on, with tables, checkboxes and pictures.
- `monacula FILE:12` in a terminal, and `monacula --wait` as the editor of git.
- Looks for a new version, and asks before it installs one. It sends nothing about you: [how it works](docs/updates.md).

[All keys and settings](app/README.md).

**What it cannot do yet**

- No list of the files in a folder, no git, no completion or errors from a language server, no extensions.
- macOS only on Apple chips, from version 15. Windows and Linux only on Intel and AMD, with a processor from about 2013 or newer.
- On Linux it does not talk to screen readers.
- On Windows and Linux we have tested it only by script, on machines without a real screen. Do you have one? 15 minutes of your time help us: [Windows](docs/windows-test.md), [Linux](docs/linux-test.md).

**The first start**

The files have no signature of Apple or Microsoft. That costs money, and we do not have one yet. So your system warns you, once:

| | File | What you do |
|---|---|---|
| **macOS** | `Monacula-macos-arm64.zip` | Move Monacula to Applications and open it. macOS says that it cannot check it: click **Done**. Then System Settings, Privacy & Security, at the bottom **Open Anyway** |
| **Windows** | `Monacula-Setup.exe`, or the `.zip` to try it without installing | "Windows protected your PC": **More info**, then **Run anyway**. If that button is missing, Smart App Control blocks it, and there is no way around |
| **Linux** | `Monacula-linux-x64.tar.gz` | No question. Unpack it and run `./monacula` |

`SHA256SUMS` has the sum of each file. New versions that the app installs itself carry our own signature, and the app checks it.

## The packages, 0.1.0

The parts of the editor, for your own program in Blood 0.0.28: 26 packages that color, show and edit code, diffs, chat answers and Markdown.

- **Start:** [five minutes to a window with code](README.md#five-minute-start), then [which package to take](docs/choose.md). The page of each package has a whole program to copy, with its size and limits.
- **Take them** by this tag, in `package.blood`:

```blood
Dep { name: "monacula.code", source: .Git {
    url: "https://github.com/Mark-Life/monacula.git"
    tag: "v0.1.0", path: "code"
} }
```

- **What we promise:** from 0.1.0 to 0.1.1 your program still builds. 0.2.0 may rename or remove names, and this page will say what to write instead. Names whose explanation starts with `Inner:` are not for you: [all of it](docs/release.md#what-a-version-promises).
- **Licenses:** ours is MIT. The lexers come from Pierre Highlights, Apache 2.0. Each package brings the notices that it needs: hand them on with your program.
- **Where it is slow, and how fast it is:** [docs/speed.md](docs/speed.md). **What works where:** [docs/systems.md](docs/systems.md).

## Before 0.1.0

Only for those who took a commit before the first release.

### Names that have changed

Since 2 January 2027:

| Before | Now |
|---|---|
| `diff_view.Review.command` | `Review.run`, as in `editor.Editor` |
| `diff_view.Review.run(act)`, for a menu or a button | `run(act, now)`, which gives a `Reply`: it does what `command` did, and all of the old `run` |
| `diff.Diff.relayout` | `set_layout` |
| `view.Pane.seen` | `seen_lines` |
| `diff.Reader.into_files` | `take` |
| `colors.Lexer.more(mut m, mut g, lang: u32)` | `lang: monacula.colors.Lang`, so `lang.name()` says which |
| `view.seek_in`, `Pane.unfold_line`, `diff_view.word_ground`, `path_of`, `zed_theme.parts.one_ink`, `code.WIDE`, `hints.beside`, `rows`, `Row` | no longer public: nothing outside used them |
| `markdown.read`, `HTML_TAG`, `IMAGE`, `MONO`, `STRIKE` | no longer public: nothing outside used them |
| An id in a window built by hand, `ui.key("window").child(key)` | `window.id_of(key)`. The path has one more part, and the old one finds nothing, without an error |
| 190 more public names, mostly calls from package to package | their explanation starts with `Inner:`. They work as before, [without a promise](docs/release.md#what-a-version-promises) |

### What has come

- A page for each package with a program to copy, and [which one to take](docs/choose.md) with sizes.
- `monacula.markdown_window`: a page of Markdown in a window, in a few lines.
- `window.Page.edit` and `markdown_window.Page.edit`: a change by your app, such as a file that was written by another program.
- `view.Look.ground`: off where the app has painted the ground already. Without a graphics card each layer costs time. A page that fills a window of `window.run` in the same theme does not need it.
- `colors.Lang.is_in_core`: whether the core has colors for a language, or only `monacula.languages`.

- Colors for 42 languages in the core and 150 more in an add-on, equal for whole, streamed and edited text.
- A view, an editor and a view of changes for Blood's `ui`, with find, notes, completion, language servers, themes, files and copy with colors as packages of their own.
- Names colored by a language server, off by default: `lsp.Options.names`, `Client.names`, `Code.name`.
- A cut deletes only what the clipboard has taken: `editor.Need.Cut`, then `Editor.cut` or `Review.cut`.
- `monacula.chat`: answers of a model as they arrive, text as a page, code and diffs in one list that does not jump. `chat.Prose` says who draws the text: `Prose.Page` or the app, `Prose.Own`.
- `monacula.markdown.Flow`: Markdown to read while it arrives, all signs hidden, tables as a grid. `window.Spec.fonts`: more fonts for the window.
- Patches as models write them, without names or numbers: `diff.Options.loose`. A diff as one of many blocks: `diff_view.Review.in_block`.
- `monacula.markdown`: Markdown as a page that can be edited. For it `view` has `Pane.turn_page`, `tell`, `uncounted`, `room`, `area`, `is_dragged`, `composes` and `Ask.draft`, and `editor` has `Editor.put` and `line_break`.
- For a host of your own that talks to a screen reader: `view.Pane.field_text`, `diff_view.Review.field_text`, and `chat.Chat.read_aloud` is public.
- The demo for a browser has changes, a chat, a Markdown page, themes, touch and words for a screen reader. A finger selects, copies and pastes.
- `diff_view.Review` below 600 points has its buttons in a bar below the changes, so they cover no code. With it: undo over all files, and the change before or after. Undo and redo without a caret go through all files too.
- For a finger, which has to know what it touches before the press: `view.Pane.is_text`, `diff_view.Review.under`, `markdown.Page.is_text`, `chat.Chat.is_text`. `editor.Editor.steps` counts the steps of undo and redo.
- `text.Text.line_start`: the first byte of a line, without its end.
- On that page signs hide where no caret is, links and checkboxes can be clicked, and keys make text bold, italic or a link: `Type.signs`, `Page.act`, `take_open`, `pointed`, `is_over`, `heading`, `Book.link`, `Book.style`. For it `view` has `Event.Visit`, `Pane.edges`, `letter_at`, `pointer`, `pin_caret`, `drags_words` and `Laid.home`. A `match` over `view.Event` needs a case for `Visit`.
- Tables on that page stand in columns, and keys go from cell to cell. An app pastes and cuts with `Page.paste` and `Page.cut`, in place of those of `Editor`. `Editor.killed_text` is what `Act.Yank` puts in.
- The app shows Markdown files as a page: Command and E, settings `markdown`, `page_width`, `page_font`.
- Images on that page: alone in a line they are pictures. `Page.show_pictures`, `new_pictures`, `near_pictures`, `take_picture`, `give_picture`, `Picture` and `Want`. The app loads those beside the file; those of the web only after a click, or with `web_images`. `files.fetch` and `files.head` read files that are no text, and `Page.settle` ends the text of an input method on a page.
- `monacula.window` and `monacula.diff_window`: a window with code or changes in a few lines.
- `view.Event.Drop { x, y }`: the mouse lets go there, and a drag ends there. `Event.Up` now means that the drag was broken off. An app that draws with the events of `view` sends `Drop` for a button that goes up, and a `match` over `view.Event` needs a case for it.
- `vscode_theme.read_with`: a theme of several files, such as Dark+. Your closure gives each file that is included; the package opens none by itself.
- Drafts in a browser, kept by a worker in the private store of the site: `files.Keeper.by_post`, `letter`, `heard`, `unheard`, `files.Desk`, `files.Drawer`. [What a browser can promise](docs/browser.md). A `match` over `files.News` needs cases for `Lost` and `Elsewhere`, which come only there.
- The app runs in a page of a browser. It opens copies and cannot save into files yet, and is not published: [docs/browser.md](docs/browser.md).
- The app looks for new versions, asks, and replaces itself, with the way back if the new one does not start: [docs/updates.md](docs/updates.md). An installer for Windows. Its own list of what is new: [app/NEWS.md](app/NEWS.md).
- Linux: letters of all languages and emoji in color from the fonts of the system, the wheel to the side, input methods under X11, the middle button, dropped files, light or dark as the desktop has it, and a title bar under GNOME: [docs/systems.md](docs/systems.md#linux). It comes with the new package `monacula.letters`, and these change:
  - On Linux `view` counts the cells of Hindi, Tamil and their neighbors by their width, and an emoji always has two.
  - `main` provides `monacula.letters.Fonts` beside `monacula.host.Refresh`. `Pane.tell_host`, `Review.tell_host`, `host.faces` and `markdown.faces` need it.
  - `host.faces` and `markdown.faces` give a `Vec<ui.app.FontSpec>`, and `window.Spec.fonts` takes one.
  - `Look.wide_face` and `markdown.Type.far` are gone: nobody has to name a font for Chinese any more.
  - `host.Board.ask`, `window.Page.turn` and `markdown_window.Page.turn` need `monacula.host.Screen`. A layer of your own for it has to have `select`, `selected`, `open` and `frame`.
  - A `match` over `view.Event` needs a case for `Middle`, and one over `editor.Need` for `Select` and `PasteSelected`.
