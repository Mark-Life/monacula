# Monacula, the editor

A fast, light text editor for macOS, Windows and Linux. It opens each file in a tab, brings back your tabs and unsaved text when you start it again, and can show Markdown as a page you can write on.

![A file in the app](../docs/app.png)

```sh
monacula FILE...         # without a file: the tabs you had open last time
monacula FILE:12:5       # opens the file at line 12, column 5
monacula -               # opens what a pipe sends
monacula --wait FILE     # ends when the tab closes
monacula --theme dracula FILE
monacula --shot PNG FILE
monacula --page-shot PNG FILE
monacula --version       # also shows the commit
```

- `--wait` ends with 1 if you quit without saving.
- `--theme` takes `dark`, `light`, or an id from `themes/data.blood`. It is for trying a theme: see below.
- `--shot` saves a picture of the file and opens no window. `--page-shot` does the same for a Markdown file as a page.

The app runs once for each user: if you start it again, the files open in the app that is already running. `--theme` works only when the app is not running yet, and the terminal waits until that app ends. To keep a theme, put it into the [settings](#settings).

The same app also runs [in a browser](../docs/browser.md). That one is not published, and cannot save into files yet.

## Get it

There is no release yet. You can [build it yourself](#build-it), or take a test build: sign in to GitHub, open [a run of this job](https://github.com/Mark-Life/monacula/actions/workflows/app.yml) with a green mark, and take "downloads". `SHA256SUMS` is in it too. The files are not signed, so your system asks before the first start:

| System and file | First start |
|---|---|
| **macOS** 15 or newer, Apple chip. `Monacula-macos-arm64.zip` | Unpack it, move Monacula to Applications, and open it. macOS refuses. Go to System Settings, Privacy & Security, click **Open Anyway** at the bottom, and enter your password. You do this once for each version. Control and click no longer works for this. If you download without a browser, macOS may not ask: `gh run download -n downloads -R Mark-Life/monacula` (we have not tried it) |
| **Windows** 10 or 11. `Monacula-Setup.exe` installs it for your user only, adds it to the Start menu, and lets it update itself. `Monacula-windows-x64.zip` is a folder: nothing is installed | Windows says "Windows protected your PC". Click **More info**, then **Run anyway**. Step by step: [docs/windows-test.md](../docs/windows-test.md) |
| **Linux**, x86-64, Debian 13, Ubuntu 24.04, Fedora 43 or newer. `Monacula-linux-x64.tar.gz` | Linux does not ask. Unpack it with `tar xzf` and run `./monacula` in the folder. If a library or the Vulkan driver is missing, it tells you which one and how to install it |

On Windows and Linux you need a processor with AVX2: most have it since about 2013. On an older one, the app shows a message.

- **New versions.** A few seconds after the start, the app looks for a new version and asks: **Update** or **Later**. It installs nothing without asking, and the request contains nothing about you. [How it works, and how to go back](../docs/updates.md).
- **You can quit without saving.** Your tabs and unsaved text come back the next time, with the caret and the scroll position. After a crash, you lose at most the last 5 seconds of typing, and the positions. If you start the app with a file, only the unsaved texts come back beside it. Files that cannot be read, for example because a disk is not connected, stay in a list until you choose "Forget them".
- **Tabs.** With one file there is no row of tabs. A dot means the file is not saved, and "!" means it has a question for you. Two files with the same name show their folders. Drag a tab to move it, or click it with the middle button to close it. When you close a window, it asks once about all its files.
- **If another program changes the file,** the app loads the new version. If you have unsaved text, you choose: keep yours, load theirs, or compare both.
- **Cut never loses text.** It deletes only what the clipboard has taken. On Linux the clipboard takes 4 MB at most. With more, [the text stays and the status bar says so](../docs/app-cut.png).
- **Quick open** finds recent files, then all files in the git repository, or in the folder if there is none.
- **The list of commands** has everything the app can do, each with its key.
- **The status bar** shows line, language, encoding, line breaks and indent. A click changes them.
- **Large files** open up to 1 GB, if three times their size is free in memory. Devices do not open.

| | macOS | Linux, Windows |
|---|---|---|
| New, open, save, save as | Command and N, O, S, Shift and S | Ctrl and N, O, S, Shift and S |
| Quick open, all commands | Command and P, Shift and P | Ctrl and P, Shift and P |
| New tab, new window | Command and T, Shift and N | Ctrl and T, Shift and N |
| Last used tab | Control and Tab | Ctrl and Tab |
| Next tab, previous tab | Command, Shift and ], [ | Ctrl and Page Down, Page Up |
| Move the tab right, left | Control, Shift and Page Down, Page Up | Ctrl, Shift and Page Down, Page Up |
| Tab 1 to 8, the last one | Command and 1 to 8, 9 | Ctrl and 1 to 8, 9 |
| Move the tab to its own window | Command, Shift and O | Ctrl, Shift and O |
| Reopen the closed tab | Command, Shift and T | Ctrl, Shift and T |
| Close the tab, the window, quit | Command and W, Shift and W, Q | Ctrl and W, Shift and W, Q (on Linux Q closes one window) |
| Find, next, previous | Command and F, G, Shift and G | Ctrl and F, F3, Shift and F3 |
| Replace | Command, Option and F | Ctrl and H |
| Go to line | Command and L | Ctrl and G, or L |
| Undo, redo | Command and Z, Shift and Z | Ctrl and Z, Shift and Z |
| Larger, smaller, normal size | Command and =, -, 0 | Ctrl and =, -, 0 |
| Wrap lines | Control, Command and W | Alt and Z |
| Markdown as a page, and back | Command and E | Ctrl and E |
| Settings | Command and , | Ctrl and , |

## Markdown

![A Markdown file as a page, dark and light](../docs/page.png)

Command and E switches a Markdown file between the page and the source. Your place, carets and undo stay the same. The next Markdown file opens the way you left the last one. "Page" in the status bar does the same.

| On the page | |
|---|---|
| Marks such as `**` and `#` | hidden, except where your caret is |
| Checkbox | click to check it, or press Command and Enter in its line |
| Table | the columns line up. Tab goes to the next cell, and Enter to the cell below. At the end, both add a row |
| Link | the status bar shows its address. Open it with Command and a click, or Command and Enter |
| Bold, italic, link | Command and B, I or K, also in the source |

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

The settings are one JSON file, which opens in the app. They take effect when you save it. If something in it is wrong, the app tells you what, and keeps the old settings. The file can be a link to another file, and stays a link.

| Name | Default | Meaning |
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

![Dark and light](../docs/app-themes.png)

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
# into the app that runs
monacula FILE:12
git diff | monacula -

# git goes on when the tab closes, and stops if you quit without a save
git config --global core.editor "monacula --wait"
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

**Not there yet.** On Linux, under Wayland a file that is open already stays behind the other windows, because `ui` 0.0.28 has no way for it. Do you have a real Linux desktop? [Please try it](../docs/linux-test.md).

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
| `sh app/linux/check.sh FOLDER`, `pwsh app/windows/check.ps1 FOLDER`, `sh app/mac/check.sh APP` | ten starts at once, `--wait`, `git commit`, a pipe, dialogs, "Open With"; on macOS also tabs, a start right after the end, `kill`, settings |
| `sh app/linux/reader.sh PROGRAM` | what a screen reader such as Orca asks and hears, with a small one of our own: 59 steps |
| `sh app/linux/keys.sh PROGRAM` | an input method of our own that is slow, hangs, goes or comes late: each letter once and in its place |
| `bash app/update.sh` | builds 9.0.1 and 9.0.2, and updates one to the other over a server on this computer; then a 9.0.3 that does not start, and the way back |
| `pwsh app/windows/setup.ps1 SETUP` | installs, installs again while it runs, removes |
| `sh app/linux/clean.sh FILE` | in a Debian 13 with nothing installed: first the messages, then a window |

On macOS `app/mac/check.sh` and `app/update.sh` type into the window in front, and the terminal needs the right to do so. With `HANDS=1` a copy of the app presses its own keys: no right is needed, and it also runs over `ssh`.

## How long the start takes

With `MONACULA_TIMES=FILE` the app writes when each step was done. This starts it 20 times in each way, opens a second file each time, as a tab and as a window in turns, and prints a table; leave the Mac alone for some minutes:

```sh
bun app/mac/times.ts .deps/app/Monacula.app FILE
```

Numbers: [docs/speed.md](../docs/speed.md#start-of-the-app).

## The name and the icon

`name.blood` holds the name, the command, the id and the version. The scripts read them from there. `built.sh` puts the commit into the next build. [NEWS.md](NEWS.md) says what is new in each version.

The icon is drawn by `bun app/icon/draw.ts`.
