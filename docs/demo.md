# The demo

The demo has all parts of Monacula in one program.

```sh
blood build monacula.demo.main -o .deps/demo

# Opens a window.
.deps/demo docs/sample/queue.ts docs/sample/answer.md

# A picture without a window, on macOS.
.deps/demo --shot demo.png docs/sample/queue.ts docs/sample/answer.md
```

On Linux and Windows, press Ctrl where this page says Command, and Alt where it says Option. The usual keys of these systems work too: Ctrl and Left to move by a word, Ctrl and Home, Ctrl and Y, Shift and Insert.

| Keys | Do |
|---|---|
| Command and T, with Shift | Next theme, previous theme |
| Command and P | Next color style for Blood code |
| Command and plus, or minus | Larger or smaller text |
| Command and L | Line numbers on or off |
| Command and K | Another kind of caret |
| Command and R | Wrap long lines or not |
| Command and U | Lines in the indent on or off |
| Command and `[`, or `]` | Fold the block at the caret, or all blocks. The arrows left of the text do the same |

Command, Shift and C copies with colors; Command and C copies plain text, as always. In the browser, use Alt, Shift and C, or Control, Shift and C on a Mac.

Command and F searches in the pane. Type a word, press Enter for the next hit, or Shift and Enter for the previous one. Escape closes the search. Command and I matches upper and lower case, Command and B finds whole words only, and Command and E reads a regular expression. Tab goes to the field for the new text: there Enter replaces one hit, and Command and Enter replaces all.

On macOS the demo draws at most one new frame for each refresh of the screen: `monacula.host.Pace`. Your app can use it too. `--plain` as the first word turns it off. Where it helps, and where it does not: [DESIGN.md](../DESIGN.md#in-a-real-window).

```sh
# dark, light, an id from themes/data.blood, or a theme file of Zed or VS Code
.deps/demo --theme dracula docs/sample/queue.ts

# and a style for Blood: website, vs-code, compiler, app-theme
.deps/demo --theme dracula+compiler docs/sample/note.blood

# the website with its ground; blood-light
.deps/demo --theme blood docs/sample/note.blood
.deps/demo --themes themes.png docs/sample/weather.ts \
    dark light dracula tokyo-night rose-pine-dawn zed-theme/samples/one.json
.deps/demo --themes docs/blood.png docs/sample/note.blood \
    dark+website dark+vs-code dark+compiler dark+app-theme
```

A file with a language server. The program and its arguments are one word for the shell:

```sh
.deps/demo --server "typescript-language-server --stdio" docs/sample/basket.ts
.deps/demo --server "blood lsp" text/text.blood

# names in the colors that the server knows
.deps/demo --server-names "typescript-language-server --stdio" \
    docs/sample/basket.ts
```

![Colors of the lexer alone, then with the names that the server knows, then a new name with its places](server-names.png)

Control and Space opens the list, Command and I says what is at the caret, F8 goes to the next problem, F12 to the definition, Shift and F12 lists all places, Command, Shift and F formats. Command and the dot lists fixes. F2 asks for a new name of the word at the caret, then shows each place, and Enter changes them all. The help for a call stays open while you type its arguments. Page Up and Page Down go through a long box, Escape closes it.

Markdown as a page that you write on, [more about it](markdown.md). Command and E shows the source, and the page again, Command and T the next theme, Command and plus or minus another size:

```sh
.deps/demo --page docs/sample/page.md

# a picture without a window, macOS
.deps/demo --page-shot page.png docs/sample/page.md
.deps/demo --page-shot tables.png docs/sample/tables.md

# times without a window
.deps/demo --page-time docs/sample/page.md
```

A file as a page with its colors:

```sh
.deps/demo --theme light --html page.html docs/sample/queue.ts
```

An answer in Markdown that arrives bit by bit, with a diff, a list and a table:

```sh
# a click on a link prints its address
.deps/demo --chat docs/sample/reply.md

# a picture without a window
.deps/demo --theme light --chat-shot chat.png docs/sample/reply.md
```

Changes of two files, or of a patch:

```sh
.deps/demo --diff docs/sample/before/queue.ts docs/sample/queue.ts
git diff > .deps/a.patch && .deps/demo --diff .deps/a.patch
.deps/demo --diff-shot docs/diff.png \
    docs/sample/before/queue.ts docs/sample/queue.ts \
    docs/sample/before/weather.ts docs/sample/weather.ts
.deps/demo --diff-time .deps/a.patch  # frame times without a window
```

| Keys | Do |
|---|---|
| Command and D | One column or side by side |
| Option and Up or Down | Previous or next change |
| Enter, with Shift | 20 more lines around the change, all of them |
| Option and Left or Right | Close or open the file |
| Command and A, Command and C | Select one side of a file, copy |
| Command, Shift and C | Copy with colors |
| E, or a click into the new text; Escape | Write there; read again |
| Command and Enter; Command, Shift and Backspace | Accept or reject the change, or the selected lines. With Option: the whole file |
| Command and Z, with Shift | Undo, redo, also of accept and reject |
| F7, with Shift | Next or previous change, also while you write |
| Command and R | Wrap long lines or not |
| Command and F | Find in all files. Enter: next, with Shift the one before |

Mouse: a click on a fold opens all of it, on its arrows 20 lines. A click on a head closes the file. A click on a line number opens a comment under the line, one more closes it. The demo never writes to your files.

## Linux

A window needs these packages of the system (names of Ubuntu 24.04), a driver for Vulkan, and wgpu-native v29:

```sh
sudo apt install clang-19 lld-19 curl unzip mesa-vulkan-drivers \
    libwayland-dev libxcb1-dev libxkbcommon-dev libfreetype-dev \
    libharfbuzz-dev libfontconfig-dev libdbus-1-dev
curl -fsSLO https://raw.githubusercontent.com/Mark-Life/monacula/main/tools/wgpu.sh
sudo sh wgpu.sh  # wgpu-native v29 into /usr/local. In this repo: tools/wgpu.sh
export BLOOD_CC=clang-19
```

Without them a program with a window still builds, but it opens none and ends with 2. Blood takes headers only from the usual folders of the system ([issue](https://github.com/anomalyco/blood/issues/2922)): the script is [tools/wgpu.sh](../tools/wgpu.sh), for x86-64 only. The script also puts the protocol of Wayland for input methods there. Letters of other languages and emoji come from the fonts of the system: [docs/systems.md](systems.md#letters-under-linux).

```sh
# keys, mouse, wheel and clipboard, in an X server of its own without a screen
sh tools/window.sh .deps/demo

# keys that come all at once, before the first picture, with a silent clipboard;
# .deps/app: monacula.app.main
sh tools/order.sh .deps/demo .deps/app
```

## Windows

Blood needs Clang and the Windows SDK; from another system the program cannot be linked. [This job](../.github/workflows/windows.yml) builds it and runs `tools/window.ps1` and `tools/examples.ps1`. The app on Windows, for a person: [docs/windows-test.md](windows-test.md).

## Web

```sh
# needs wasm-ld and Bun
sh web/build.sh .deps/web
bun web/serve.ts .deps/web

# Playwright and its browser into .deps; also: firefox, webkit
sh web/check/get.sh chromium

# the check, in that browser without a window
bun web/check.ts .deps/web chromium
```

`index.html` says what there is, `demo.html` shows one part: `#code`, `#changes`, `#chat` or `#page`. Each part is a program of its own, and the page loads only the one it shows. The folder works under any address, also in a frame: there the wheel and a finger move the page around it, until you press into the demo and for as long as the mouse stays in it. In the bar you choose a theme and a style for Blood.

![The four parts in Chromium](web.png)

It draws on a 2D canvas, so it needs neither WebGPU nor WebGL. Without a canvas or WebAssembly, or when a file is missing, it says so.

On a narrow screen the three panes of `#code` lie below each other, and `#changes` has its buttons in a bar at the bottom.

![Changes on a phone, and a selection made with a finger](phone.png)

| Finger | |
|---|---|
| Move | Scrolls, and runs out after a fast one. A touch stops it, and only the bar of `#changes` hears that touch as a tap too |
| Tap | Places the caret, presses a button |
| Two taps | Select the word |
| Hold for half a second | Selects the word; go on without letting go to select more. On a button or a link it is a tap |
| The blue dot | Moves the end of the selection, letter by letter |
| Copy, Cut, Paste, All | Come with a selection. They go while the text scrolls, and come back when it rests with the caret in sight. A second tap at the caret shows Paste and All, until the next key. If the browser does not give the clipboard to the page, a message says so |

The keyboard of a phone makes the demo smaller, so that the caret stays in sight. All this was tried with an imitated finger only, never on a real phone.

Without a mouse: Tab writes in the editor. Escape, then Tab, leaves it, with Shift to the bar above. Where nothing can be written, Tab leaves at once.

For a screen reader the field with the focus holds the lines around the caret, and all other words on the screen lie beside the canvas as hidden elements, with buttons to press. Nobody has listened to it yet.

The browser keeps Ctrl and T for itself, and Ctrl and F. In the page the keys of the demo take Alt, on a Mac Control.
