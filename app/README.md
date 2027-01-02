# Monacula, the editor

A small, fast text editor for macOS, Windows and Linux. It has tabs, brings back unsaved text after a restart, and can show Markdown as a page you can edit.

![A file in the app](../docs/app.png)

## Get it

Take the file for your system from the [releases](https://github.com/Mark-Life/monacula/releases). If that page is still empty, [build it yourself](#build-it), or take a test build:

1. Sign in to GitHub.
2. Open [a run with a green mark](https://github.com/Mark-Life/monacula/actions/workflows/app.yml).
3. Download "downloads" and pick the file for your system.

The files are not signed, so macOS and Windows warn you at the first start.

| System and file | First start |
|---|---|
| **macOS** 15 or newer, Apple chip: `Monacula-macos-arm64.zip` | Move Monacula to Applications and open it. macOS refuses. Go to System Settings, Privacy & Security, click **Open Anyway** at the bottom, and enter your password. You do this again for each version you download, not for those that the app installs itself |
| **Windows** 10 or 11: `Monacula-Setup.exe`, or `Monacula-windows-x64.zip` to run it without installing | On "Windows protected your PC", click **More info**, then **Run anyway**. Smart App Control, if it is on, blocks the app |
| **Linux** x86-64, Debian 13, Ubuntu 24.04, Fedora 43 or newer: `Monacula-linux-x64.tar.gz` | Unpack it with `tar xzf` and run `./monacula` in the folder. If a library or the Vulkan driver is missing, it tells you how to install it |

Windows and Linux need a processor with AVX2. Most made since 2013 have it.

From the first release on, the app looks for new versions, and asks before it installs one. [How updates work](../docs/updates.md).

## Open files

- **Open Quickly** (Command and P, or Ctrl and P) finds recent files, and files in the same git repository or folder.
- **Drop a file** on the window.
- **Type a command** [in the terminal](#from-the-terminal).

Files can be up to 1 GB. Opening one takes about three times its size in free memory.

## Keys

The list of commands shows everything the app can do, with the keys.

| | macOS | Linux, Windows |
|---|---|---|
| **List of commands** | Command, Shift and P | Ctrl, Shift and P |
| Open Quickly | Command and P | Ctrl and P |
| New file | Command and N | Ctrl and N |
| Open a file | Command and O | Ctrl and O |
| Save | Command and S | Ctrl and S |
| Save as | Command, Shift and S | Ctrl, Shift and S |
| New tab | Command and T | Ctrl and T |
| New window | Command, Shift and N | Ctrl, Shift and N |
| Close the tab | Command and W | Ctrl and W |
| Close the window | Command, Shift and W | Ctrl, Shift and W |
| Quit | Command and Q | Ctrl and Q. On Linux it closes one window |
| Reopen the closed tab | Command, Shift and T | Ctrl, Shift and T |
| Last used tab | Control and Tab | Ctrl and Tab |
| Next tab, previous tab | Command, Shift and ], [ | Ctrl and Page Down, Page Up |
| Tab 1 to 8, the last one | Command and 1 to 8, 9 | Ctrl and 1 to 8, 9 |
| Move the tab right, left | Control, Shift and Page Down, Page Up | Ctrl, Shift and Page Down, Page Up |
| Move the tab to its own window | Command, Shift and O | Ctrl, Shift and O |
| Find | Command and F | Ctrl and F |
| Next result, previous result | Command and G; Command, Shift and G | F3; Shift and F3 |
| Replace | Command, Option and F | Ctrl and H |
| Go to line | Command and L | Ctrl and G, or Ctrl and L |
| Undo, redo | Command and Z; Command, Shift and Z | Ctrl and Z; Ctrl, Shift and Z |
| Comment lines | Command and / | Ctrl and / |
| Move lines up, down | Control, Command and Up, Down | Alt and Up, Down |
| Add a caret at the next same word | Command and D | Ctrl and D |
| Add a caret above, below | Command, Option and Up, Down | Ctrl, Alt and Up, Down |
| Larger, smaller, normal size | Command and =, -, 0 | Ctrl and =, -, 0 |
| Wrap lines | Control, Command and W | Alt and Z |
| Markdown as a page, and back | Command and E | Ctrl and E |
| Settings | Command and , | Ctrl and , |

Click the status bar to change the language, encoding, line breaks or indent.

On Linux, cut and copy work up to 4 MB at a time. If a cut is too large, [the text stays and the status bar says so](../docs/app-cut.png).

## Tabs and unsaved text

- **You can quit without saving.** Tabs and unsaved text come back at the next start. If you start the app with a file, only unsaved texts come back with it.
- **After a crash,** you lose at most the last 5 seconds of typing.
- **Marks on a tab:** a dot means unsaved changes, "!" means the app has a question about the file.
- **If another program changes a file,** the app loads the new version. If you have unsaved changes, you choose: keep yours, load theirs, or compare.

## Markdown

![A Markdown file as a page, dark and light](../docs/page.png)

Command and E (Ctrl and E) switches between the page and the source. So does a click on "Page" or "Source" in the status bar.

| On the page | |
|---|---|
| Marks such as `**` and `#` | Hidden, except where your caret is |
| Bold, italic, link | Command and B, I or K, also in the source |
| Checkbox | Click it, or press Command and Enter in its line |
| Table | Tab goes to the next cell, Enter to the cell below. At the end, both add a row |
| Link | Open it with Command and a click, or Command and Enter |

On Linux and Windows, use Ctrl for Command.

Links open web and mail addresses, headings (`#part`), and files with a relative path such as `../README.md`. Other links, such as `file:` or `/path`, do not open.

### Images

![A page with a picture of the folder, and one from the web that waits](../docs/pictures.png)

An image shows as a picture if it stands on its own line. SVG does not work, and a GIF shows only its first frame.

| Where the image is | What happens |
|---|---|
| In the folder of the Markdown file, or below it | It shows at once |
| In another folder, such as `../a.png` | Click the box to show it |
| On the web, with `https` | Click the box to load it. Nothing is sent before that |
| `http`, `file:` or `/path` | It does not load |

To load web images without a click, set `"web_images": "always"`. Their servers can then see when you open the file, and your IP address.

An image can have up to 32 MB (16 MB from the web) and 32 million pixels.

To use this page in your own program, see [docs/markdown.md](../docs/markdown.md).

## Settings

Command and , (Ctrl and ,) opens the settings, a JSON file. Changes apply when you save it. If there is a mistake in the file, the app tells you and keeps the old settings.

For a theme, you do not need the file: pick "Choose a Theme" in the list of commands.

![Dark and light](../docs/app-themes.png)

| Name | Default | Meaning |
|---|---|---|
| `theme` | `"system"` | `"light"`, `"dark"`, or `"system"` to follow your system |
| `light`, `dark` | `"light"`, `"dark"` | the theme for each, such as `"github-light"` or `"dracula"` |
| `blood` | `"website"` | the colors of Blood code: also `"vs-code"`, `"compiler"`, or `"theme"` for those of the theme |
| `font` | `""` | the name of an installed font. Empty: the default code font |
| `size` | `12` | the font size, 6 to 72 |
| `wrap` | `"text"` | wrap long lines in Markdown and plain text only, or `"always"`, `"never"` |
| `tab` | `4` | the width of a tab, 1 to 16 |
| `open` | `"tab"` | open files in tabs, or each in its own `"window"` |
| `markdown` | `"source"` | how Markdown files open: also `"page"`. Switching the view changes it |
| `page_width` | `70` | the length of a line on the page, 20 to 400 letters. 0: the whole window |
| `page_font` | `""` | the font of the page. Empty: Verdana, on Linux DejaVu Sans |
| `web_images` | `"click"` | web images wait for a click, or load `"always"` |
| `updates` | `true` | look for a new version at each start. `false`: only when you ask |

Where the app keeps its files:

| | Settings | Unsaved text, recent files |
|---|---|---|
| macOS | `~/Library/Application Support/Monacula` | the same folder |
| Windows | `%LOCALAPPDATA%\Monacula` | the same folder |
| Linux | `~/.config/monacula` | `~/.local/state/monacula` |

To use another folder for all of it, set `MONACULA_STATE=FOLDER`.

## From the terminal

First get the command `monacula`:

- **macOS:** choose "Install the Terminal Command" in the menu Monacula.
- **Linux:** it is in the unpacked folder. Link it into a folder of your `PATH`.
- **Windows:** use `bin\monacula.exe`. If you used the installer, it is in `%LOCALAPPDATA%\Programs\Monacula\current`.

```sh
monacula FILE...              # without a file: your last tabs
monacula FILE:12:5            # line 12, column 5
git diff | monacula -         # text from a pipe
monacula --wait FILE          # waits until you close the tab
monacula --theme dracula FILE # tries a theme, only if the app is not running
monacula --shot PNG FILE      # saves a picture of the file, opens no window
monacula --page-shot PNG FILE # the same, with Markdown as a page
monacula --version
```

To write git commit messages in Monacula:

```sh
git config --global core.editor "monacula --wait"

# Windows, with your path
git config --global core.editor "'C:/path/to/Monacula/bin/monacula.exe' --wait"
```

Git continues when you close the tab. It stops if you quit without saving.

## Open With

**macOS.** "Open With" in Finder lists Monacula for most text and code files, but not for `.ts`, `.go` or `.rs`. To make it the default for some of them:

```sh
app=/Applications/Monacula.app/Contents/MacOS/monacula
$app --default-for .md .json      # open these with Monacula
$app --defaults                   # show which app opens .md, .txt and others
$app --default-back               # undo
```

macOS counts `.ts` as a video type. If you choose Monacula for it, such videos open in Monacula too.

**Linux and Windows.** Choose "Add to Open With" in the list of commands, or run `monacula --register`. `--unregister` takes it out. Your default apps stay the same. On Linux, look for Monacula under "Other application".

![The app on Windows, with the dialog to open a file](../docs/app-windows.png)

## Known limits on Linux

- Screen readers do not work yet.
- Under Wayland, the window does not come to the front when you open a file that is already open.

If you have a Linux desktop, [please help us test](../docs/linux-test.md).

## Build it

You need Blood 0.0.28 and Clang. Linux also needs [these packages](../docs/demo.md#linux), Windows needs Git Bash and the Windows SDK.

```sh
# macOS: builds the app and puts it into /Applications
sh app/mac/bundle.sh --install

# Linux
sudo sh tools/wgpu.sh --static && sh app/linux/package.sh

# Windows
bash app/windows/package.sh
```

On Linux and Windows, the result is in `.deps/app`.

You can also build a version that runs [in a browser](../docs/browser.md). It cannot save to files yet.

If you change the app: [how to check it](../docs/checks.md#the-app), [how to release it](../docs/release.md#the-app).

### How long the start takes

To measure it on your Mac, run this and leave the Mac alone for some minutes. It starts the app many times and prints a table. [Our numbers](../docs/speed.md#start-of-the-app).

```sh
sh app/mac/bundle.sh
bun app/mac/times.ts .deps/app/Monacula.app FILE
```
