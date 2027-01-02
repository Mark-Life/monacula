# Which package to take

Find what you want to do. Each package has a page with a small program that you can copy, and it brings what it needs with it.

## A whole window, in a few lines

| I want to | Take | Smallest program |
|---|---|---:|
| Show or edit a file | [`window`](../window/README.md) | 11.08 MB |
| Show a diff, and let the user accept or reject changes | [`diff-window`](../diff-window/README.md) | 11.32 MB |
| Write Markdown on a formatted page | [`markdown-window`](../markdown-window/README.md) | 11.41 MB |
| Show answers of a model while they arrive | [`chat`](../chat/README.md) | 10.93 MB |

## Inside an app that I have

These draw with `ui`, the window package of Blood. Your app has the window and passes events on.

| I want to | Take | Smallest program |
|---|---|---:|
| Draw code | [`view`](../view/README.md) | 10.26 MB |
| Let the user edit it | [`editor`](../editor/README.md) | 11.06 MB |
| Draw a diff or a patch | [`diff-view`](../diff-view/README.md) | 10.66 MB |
| Draw Markdown, to read or to write | [`markdown`](../markdown/README.md) | 8.82 MB |
| Offer completions, show a message at the caret | [`hints`](../hints/README.md) | 0.16 MB |
| Run the window loop myself: frames, clipboard, fonts | [`host`](../host/README.md) | 0.60 MB |

## Without a window

| I want to | Take | Smallest program |
|---|---|---:|
| Color a text, for a terminal, a server or a tool | [`code`](../code/README.md) | 1.48 MB |
| The same as HTML or RTF | [`rich`](../rich/README.md) | 1.51 MB |
| Color single lines of a text that I store myself | [`colors`](../colors/README.md) | 1.40 MB |
| Compare two texts, read or write a patch | [`diff`](../diff/README.md) | 0.21 MB |
| Find and replace | [`find`](../find/README.md) | 0.88 MB |
| Edit a large text, and undo | [`text`](../text/README.md) | 0.17 MB |
| Keep marks at their place while a text changes | [`notes`](../notes/README.md) | 0.21 MB |
| Talk with a language server | [`lsp`](../lsp/README.md) | 0.51 MB |
| Start one too | [`lsp-run`](../lsp-run/README.md) | 0.95 MB |
| Open and save files safely, keep drafts | [`files`](../files/README.md) | 0.49 MB |
| Copy code with its colors | [`rich-copy`](../rich-copy/README.md) | 1.54 MB |

## More colors

| I want to | Take | Smallest program |
|---|---|---:|
| 150 more languages, or a few of them | [`languages`](../languages/README.md) | 2.61 MB |
| Well-known themes | [`themes`](../themes/README.md) | 0.16 MB |
| Themes of my users, from Zed | [`zed-theme`](../zed-theme/README.md) | 0.29 MB |
| Themes of my users, from VS Code | [`vscode-theme`](../vscode-theme/README.md) | 0.33 MB |

## What a program pays

The sizes above are those of the program on the page of each package, made by `blood build` for Linux x86-64. Those of `hints` and `host` open no window. For comparison, with nothing of ours:

| | | Size |
|---|---|---:|
| An empty program | | 0.08 MB |
| A window of `ui` with one letter | | 8.54 MB |

- **What you do not use adds nothing,** with one exception. The programs for `text` and `window` keep their size, within 1%, with all our packages in `package.blood`.
- **The exception is `ui`** of Blood 0.0.28. A program with a package for a window in its `package.blood` needs the window libraries of Linux to start, even when it opens no window. So leave those out of a tool or a server.
- **Most of it is the window,** then the lexers of 42 languages, which come with each text that gets colors: 1.3 MB.

`bun tools/readmes.ts` builds all these programs, compares what they print, and fails when a size is off by more than 4%. It runs for each pull request.

## How they depend on each other

A package needs some of those in the rows below its own, and none above or beside it. The page of each package names them all.

```
 a whole window   chat        diff-window    markdown-window
                  window
                  host
                 ─────────────────────────────────────────────────
 in your app      diff-view   markdown
                  editor      hints
                  view
                 ─────────────────────────────────────────────────
 no window        rich-copy   lsp-run        vscode-theme
                  rich        lsp            zed-theme
                  code        find   diff    files
                  notes       themes         languages
                  text        colors
```
