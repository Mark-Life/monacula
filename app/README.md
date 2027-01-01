# Monacula, the app

A light native text editor on the packages of this repo. Each file is a tab.

![A file in the app](../docs/app.png)

```sh
monacula FILE...                 # no file: the tabs of the last time
monacula FILE:12:5               # line 12, column 5
monacula -                       # what a pipe gives
monacula --wait FILE             # ends when its tab closes, with 1 if you quit without a save
monacula --theme dracula FILE    # dark, light, or an id from themes/data.blood; see below
monacula --shot PNG FILE         # a picture, no window
monacula --page-shot PNG FILE    # the same of a Markdown file as a page
monacula --version               # with the commit
```

There is one app for each user: a second start hands its files to the one that runs. `--theme` is to try a theme: it counts only if no app runs yet, and the terminal is not free until that app ends. The settings hold the theme for each day.

## Get it

There is no release yet. [Each run of this job](https://github.com/Mark-Life/monacula/actions/workflows/app.yml) with a green mark has the files under "downloads", if you are signed in to GitHub. `SHA256SUMS` is with them. Nothing is signed, so the first start needs a word from you:

| | First start |
|---|---|
| **macOS** 15 or newer, Apple chip. `Monacula-macos-arm64.zip` | Unpack it, move Monacula to Applications, open it. macOS refuses. Then System Settings, Privacy & Security, at the bottom **Open Anyway**, and your password. Once for each version. Control and click does not help any more. Without a browser there may be no question: `gh run download -n downloads -R Mark-Life/monacula` (we have not tried it) |
| **Windows** 10 or 11. `Monacula-Setup.exe` puts it in the Start menu, for you alone, and it can update itself. `Monacula-windows-x64.zip`: a folder, nothing is installed | "Windows protected your PC": **More info**, **Run anyway**. Step by step: [docs/windows-test.md](../docs/windows-test.md) |
| **Linux**, x86-64, Debian 13, Ubuntu 24.04 or newer. `Monacula-linux-x64.tar.gz` | Nothing asks. `tar xzf`, then `./monacula` in the folder. If a library or the Vulkan driver is missing, it says which, and how to install it |

Windows and Linux need a processor with AVX2, from about 2013 on. An older one gets a message.

- **New versions.** Some seconds after the start the app looks for one and asks: **Update** or **Later**. Nothing is installed unasked, and the request has nothing of you in it. [How it works, and the way back](../docs/updates.md).
- **Quit asks nothing.** Tabs and unsaved texts come back at the next start, with caret and page, also after a crash: then at most the last 5 seconds are missing, and the places. Started with a file, only the unsaved ones come back beside it. Files that cannot be read then, for their disk is away, stay in the list until you say "Forget them".
- **Tabs.** With one file there is no row of tabs. A dot means not saved, "!" that it waits for an answer. Two files with one name show their folders. Pull a tab to move it; the middle button closes it. To close a window asks once for all its texts.
- **Another program changes the file:** the app loads it. With unsaved text you pick: keep yours, load theirs, or compare both.
- **Cut deletes only what the clipboard has taken.** On Linux it takes 4 MB at most. Otherwise [the text stays and the status bar says so](../docs/app-cut.png).
- **Quick open** finds recent files, then the files of the git root, or of the folder when there is none.
- **The list of commands** has all that the app can do now, each with its key.
- **The status bar** shows line, language, encoding, line breaks and indent. A click changes them.
- Files up to 1 GB, if three times their size is free in memory. No devices.

| | macOS | Linux, Windows |
|---|---|---|
| New, open, save, save as | Command and N, O, S, Shift and S | Ctrl and N, O, S, Shift and S |
| Quick open, all commands | Command and P, Shift and P | Ctrl and P, Shift and P |
| New tab, new window | Command and T, Shift and N | Ctrl and T, Shift and N |
| The tab used before | Control and Tab | Ctrl and Tab |
| Next tab, the one before | Command, Shift and ], [ | Ctrl and Page Down, Page Up |
| Move the tab right, left | Control, Shift and Page Down, Page Up | Ctrl, Shift and Page Down, Page Up |
| Tab 1 to 8, the last one | Command and 1 to 8, 9 | Ctrl and 1 to 8, 9 |
| The tab into a window of its own | Command, Shift and O | Ctrl, Shift and O |
| Open the closed tab again | Command, Shift and T | Ctrl, Shift and T |
| Close the tab, the window, quit | Command and W, Shift and W, Q | Ctrl and W, Shift and W, Q (on Linux Q closes one window) |
| Find, next, the one before | Command and F, G, Shift and G | Ctrl and F, F3, Shift and F3 |
| Replace | Command, Option and F | Ctrl and H |
| Go to line | Command and L | Ctrl and G, or L |
| Undo, redo | Command and Z, Shift and Z | Ctrl and Z, Shift and Z |
| Bigger, smaller, usual size | Command and =, -, 0 | Ctrl and =, -, 0 |
| Wrap lines | Control, Command and W | Alt and Z |
| Markdown as a page, and back | Command and E | Ctrl and E |
| Settings | Command and , | Ctrl and , |

## Markdown

![A Markdown file as a page, dark and light](../docs/page.png)

Command and E makes a page out of a Markdown file, and the source again: same place, same carets, same undo. The next Markdown file opens the way you left the last one. "Page" in the status bar does the same.

| On the page | |
|---|---|
| Signs such as `**` and `#` | hidden, but for those where your caret is |
| Checkbox | a click checks it; Command and Enter does it for the line |
| Table | columns in line. Tab goes from cell to cell, Enter down; at the end both make a new row |
| Link | the status bar shows its address. Command and a click opens it, or Command and Enter |
| Bold, italic, link | Command and B, I, K, in the source too |

**Where a link may go.** `http`, `https` and `mailto` to the system; `#part` to that heading; a path such as `notes/a.md` or `../README.md` into a tab, as text. All else, such as `file:` or a path from the root, is refused with a line that says so. Nothing is ever run.

### Images

![A page with a picture of the folder, and one from the web that waits](../docs/pictures.png)

An image on a line of its own is a picture: PNG, JPEG, GIF, WebP, BMP, TIFF, QOI, PPM or TGA. A GIF shows its first picture. No SVG.

| Where it is | What happens |
|---|---|
| In the folder of the text, or below it | It is there by itself. A changed file shows anew within about 2 seconds |
| Elsewhere, as `../a.png`, also behind a link in the folder | A box. A click shows it |
| On the web, `https` only | A box with the address. **Nothing is asked before you click**, so opening a file tells nobody. A click loads this one |
| `http`, `file:`, a path from the root | Not loaded. The box says so |

`"web_images": "always"` loads those of the web without a click. The server then sees that somebody reads this text, and from where.

A picture can have 32 MB (from the web 16 MB) and 32 million pixels. A broken one is a box with words. Pictures far from the screen give their memory back.

More: [docs/markdown.md](../docs/markdown.md).

## Settings

One JSON file, opened in the app. It counts when you save it. If something in it is wrong, the app says what, and the old settings stay. A link to a file elsewhere works, and stays a link.

| Name | Usual | |
|---|---|---|
| `theme` | `"system"` | light or dark as the system, or `"light"`, `"dark"` |
| `light`, `dark` | `"light"`, `"dark"` | the theme for each: also an id from `themes/data.blood` |
| `blood` | `"website"` | the style of Blood code: also `"vs-code"`, `"compiler"`, `"theme"` |
| `font` | `""` | a font of this computer; empty: the usual one for code |
| `open` | `"tab"` | a file is a tab of the window in front, or `"window"`: each in its own |
| `size` | `12` | 6 to 72 |
| `wrap` | `"text"` | only Markdown and plain text, or `"always"`, `"never"` |
| `tab` | `4` | 1 to 16 |
| `markdown` | `"source"` | how Markdown files open: also `"page"`. Command and E changes it |
| `page_width` | `70` | a row of the page ends after about so many letters, 20 to 400; 0: the whole window |
| `page_font` | `""` | a font of this computer for the page; empty: Verdana, on Linux DejaVu Sans |
| `web_images` | `"click"` | a picture from the web on a page waits for a click; or `"always"` |
| `updates` | `true` | look for a new version after each start. `false`: only when you ask, in the menu |

Drafts, recent files and the place of the window lie in `~/Library/Application Support/Monacula` on macOS, `~/.local/state/monacula` on Linux, `%LOCALAPPDATA%\Monacula` on Windows. `settings.json` too, on Linux in `~/.config/monacula`. `MONACULA_STATE=FOLDER` names another place for all.

## macOS

macOS 15 or newer, arm64. It needs Blood 0.0.28 and Clang.

```sh
sh app/mac/bundle.sh              # Monacula.app in .deps/app
sh app/mac/bundle.sh --zip        # a file for others
sh app/mac/bundle.sh --install    # puts it into /Applications instead
```

"About Monacula" shows the commit it was built from, and in brackets the count of commits. The signature is made on your Mac and holds only there. For others the app needs a real one.

**From the terminal.** "Install the Terminal Command" in the menu Monacula puts `monacula` into the first of `/opt/homebrew/bin`, `/usr/local/bin` and `~/.local/bin` that you may write to. It never does so by itself. `--install-command FOLDER` takes another folder.

```sh
monacula FILE:12                                # into the app that runs
git diff | monacula -
git config --global core.editor "monacula --wait"    # git goes on when the tab closes, and stops if you quit without a save
```

**Which app opens a file.** Drop any file on the window or on the Dock icon. "Open With" has Monacula for all that macOS knows as text or source code, such as `.py`, `.json`, `.md`, but not `.ts`, `.go`, `.rs`. It never makes itself the default. You can, for the endings you name:

```sh
app=/Applications/Monacula.app/Contents/MacOS/monacula
$app --defaults                   # which app opens .md, .txt and others now
$app --default-for .md .json      # this app from now on
$app --default-back               # the apps of before again
```

macOS sets this by kind, not by ending: `.ts` is a kind of video there too.

The app stays when its last window closes, so the next file is there sooner. Command and Q ends it.

## Linux and Windows

The folder of the archive can lie anywhere, and nothing is installed. The app ends with its last window.

![The app on Windows, with the dialog to open a file](../docs/app-windows.png)

**Open With.** `monacula --register`, or "Add to Open With" in the list of commands, puts it there for you alone. `--unregister` takes it out. No default changes. On Linux it is an entry among your apps without kinds of files, because a desktop could take the app as the default for a kind that has no other: you find it behind "Other application".

**From the terminal.** On Windows the command is `bin\monacula.exe`, after the installer `%LOCALAPPDATA%\Programs\Monacula\current\bin\monacula.exe`, on Linux `monacula` in the folder. A link to it in a folder of your `PATH` works too.

```sh
git config --global core.editor "monacula --wait"
```

**Dialogs.** On Linux those of the desktop, through its portal. Without one a box asks for the path.

**Not there yet.** Linux: files dropped on a window, and under Wayland a file that is open already stays behind the other windows, because `ui` 0.0.28 has no way for both.

## Build it

It needs Blood 0.0.28 and Clang. For Linux also [these packages](../docs/demo.md#linux); for Windows Git Bash and the Windows SDK.

```sh
sh app/mac/bundle.sh --zip                                   # macOS
sudo sh tools/wgpu.sh --static && sh app/linux/package.sh    # Linux
bash app/windows/package.sh                                  # Windows
```

`wgpu-native` is inside of the program on Linux, with its notices in `licenses`. [app.yml](../.github/workflows/app.yml) does all three, unpacks each file, types into it, saves and compares the bytes. A tag `app-v0.1.0` makes a draft of a release from them; a person publishes it: [docs/release.md](../docs/release.md#the-app).

| Check | |
|---|---|
| `sh app/check.sh PROGRAM`, `pwsh app/check.ps1 PROGRAM` | type, save, compare the bytes, kill the app, start again, settings, quick open, the list of commands; on Linux also tabs |
| `sh app/linux/check.sh FOLDER`, `pwsh app/windows/check.ps1 FOLDER`, `sh app/mac/check.sh APP` | ten starts at once, `--wait`, `git commit`, a pipe, dialogs, "Open With" |
| `bash app/update.sh` | builds 9.0.1 and 9.0.2, and updates one to the other over a server on this computer; then a 9.0.3 that does not start, and the way back |
| `pwsh app/windows/setup.ps1 SETUP` | installs, installs again while it runs, removes |
| `sh app/linux/clean.sh FILE` | in a Debian 13 with nothing installed: first the messages, then a window |

## How long the start takes

With `MONACULA_TIMES=FILE` the app writes when each step was done. This starts it 20 times in each way, opens a second file each time, as a tab and as a window in turns, and prints a table; leave the Mac alone for some minutes:

```sh
bun app/mac/times.ts .deps/app/Monacula.app FILE
```

Numbers: [docs/speed.md](../docs/speed.md#start-of-the-app).

## The name and the icon

`name.blood` holds the name, the command, the id and the version. The scripts read them from there. `built.sh` puts the commit into the next build. [NEWS.md](NEWS.md) says what is new in each version.

The icon is drawn by `bun app/icon/draw.ts`.
