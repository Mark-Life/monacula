# Changelog

What is new in the packages. They all have the same version. Before 1.0, a new minor version may rename or remove public names: this page lists them.

## 0.1.0

Not released yet. For Blood 0.0.28.

### Names that have changed

For those who took a commit from before 2 January 2027:

| Before | Now |
|---|---|
| `diff_view.Review.command` | `Review.run`, as in `editor.Editor` |
| `diff_view.Review.run(act)`, for a menu or a button | `run(act, now)`, which gives a `Reply`: it does what `command` did, and all of the old `run` |
| `diff.Diff.relayout` | `set_layout` |
| `view.Pane.seen` | `seen_lines` |
| `diff.Reader.into_files` | `take` |
| `colors.Lexer.more(mut m, mut g, lang: u32)` | `lang: monacula.colors.Lang`, so `lang.name()` says which |
| `view.seek_in`, `Pane.unfold_line`, `diff_view.word_ground`, `path_of`, `zed_theme.parts.one_ink`, `code.WIDE`, `hints.beside`, `rows`, `Row` | no longer public: nothing outside used them |
| An id in a window built by hand, `ui.key("window").child(key)` | `window.id_of(key)`. The path has one more part, and the old one finds nothing, without an error |
| `host.announce(w, words)` needs `ui.WindowHost` | and `monacula.letters.Fonts` |
| `Pane.tell_host(...)` and `host.announce(w, pane.take_words())` in a window of your own | `host.tell(mut w, code, mut pane, look, place)`: without it no screen reader on Linux reads the text |
| 180 more public names, mostly calls from package to package | their explanation starts with `Inner:`. They work as before, [without a promise](docs/release.md#what-a-version-promises) |

### What is in it

- Linux: screen readers such as Orca read the editor, over AT-SPI2. `host.tell` does it, and `view.Pane.news`, `Pane.answer` and `diff_view.Review.writer` for a host of your own. Nobody has listened yet.
- The app says the title and the chosen answer of a box to a screen reader, on all systems.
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
