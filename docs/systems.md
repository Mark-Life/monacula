# What works where

Typing, selecting, the mouse and the clipboard work on macOS, Linux, Windows and in the browser. This is still early: most checks run by script, without a real screen. The table is about the demo and the packages in it.

Scripts also use the packages `window` and `diff-window` and the examples in real windows: on Linux x86-64 under X11, on Windows x86-64 and on macOS 27 (M4). Nobody has tried those by hand yet.

| System | State | Missing |
|---|---|---|
| macOS, arm64 | We use it every day. Tests, and a check in a real window | |
| Linux, x86-64 | Tests, the gate, and a check in a window under X11: 34 of 34. Tried by script in windows of Mutter 48 (the one of GNOME), sway and Weston under Wayland: [what was tried](#linux). All without a graphics card: the processor draws | A test by a person with a real screen, and by one who uses a screen reader: [please try the app](linux-test.md). We do not know the speed on a real screen |
| Windows, x86-64 | Tests, and checks in windows on a GitHub machine without a graphics card: demo 28 of 28, app 20 of 20 and 24 of 24, its installer 13 of 13, an update and the way back 21 of 21, examples 14 of 14 | A test by a person with a real screen, keyboard and touchpad: [please try the app](windows-test.md) |
| Web, Wasm | Checks without a window on Linux: Chromium 161 142 of 142, Firefox 162 138 of 138, WebKit 27.2 of Playwright 134 of 134. That WebKit is not Safari: Safari itself was not run. First picture after 0.1 s. A finger scrolls, places the caret, selects, copies and pastes: 42 checks with an imitated finger. Words for a screen reader are there | Nobody has listened with a screen reader, or used a real phone. Find of the browser. On macOS the new check has not run |
| Linux and Windows on arm64, Mac with Intel | On Linux, the parts without a window compile for Linux arm64 and macOS arm64. They have never run there | |

![The demo under Linux, in Chrome and under Windows](platforms.png)

Input methods (Chinese, Japanese) and dead keys are in place, and the data for screen readers. Nobody has listened yet, with VoiceOver, Orca or any other: [docs/voiceover-test.md](voiceover-test.md), [Orca](linux-test.md#with-a-screen-reader). In Arabic words, the caret is only near its letter, not exactly at it.

## Linux

`ui` 0.0.28 leaves out a part of what a Linux desktop has. The packages `monacula.letters` and `monacula.host` give it back, for each app that uses them, without a change of `ui`.

![The same file before and now: emoji and Hindi were boxes, and under GNOME the window had no title bar](linux.png)

| | X11 | Wayland |
|---|---|---|
| Letters of all languages, emoji in color | yes | yes |
| Title bar and buttons, move, pull at an edge, double click for the whole screen | of the desktop | of the desktop, and our own where it draws none: GNOME, Weston |
| Wheel to the side, Shift and the wheel | yes | yes, also two fingers |
| Chinese, Japanese and Korean with fcitx5 or ibus | yes, the word you type stands in the box of the input method | yes, the word you type stands in the line |
| Copy with other programs, and paste with the middle button what the mouse has selected | yes | yes |
| Files dropped on the window of the app | yes | yes |
| Light or dark, high contrast, blinking of the caret as in the desktop, also while it runs | yes | yes |
| Scale 1.25 and 1.5 | the scale of X11 | drawn at 2, and the desktop makes it smaller |
| Screen readers, such as Orca | yes, asked by script and by Orca 48.1 without a voice | asked by script in sway: text, caret, typing, selection, search. Orca was not run there. A reader does not learn where on the screen a letter is |

Tried by script on Debian 13 (EPYC 9645): X11 in Xvfb with openbox. Wayland in Mutter 48.7 (buttons, move, pull, scale 2), sway 1.10 (wheel, input methods, copy, files, scales 1.25, 1.5), Weston 14 (start). Input methods: fcitx5 and ibus with pinyin under X11, fcitx5 under sway. The program also ran in the file systems of Ubuntu 24.04, Debian 13 and Fedora 43. Not tried: a graphics card, a real keyboard and touchpad, KDE, ibus in GNOME itself, Japanese and Korean input methods.

- **What was copied is gone when the app ends,** unless the desktop keeps it. So it is with most programs there.
- **Input methods under Wayland** need two files of the protocol when a program is built: `sudo sh tools/wgpu.sh` puts them there. The app that we build has them.
- **An input method that is slow, hangs or starts anew** loses no letter and doubles none: keys wait behind the one that it has. After 3 s without an answer they go into the text as they are, and the app asks it again a little later.
- **The box of the input method** comes up in all editors. In a few boxes for one line, such as the search, the word is typed too.

### Screen readers under Linux

With Orca on, or any reader that uses AT-SPI2, a window tells its name, its tabs, buttons, fields and lists, and what has the focus. In a text the reader goes by letter, word and line, hears what is typed, deleted and selected, and can set the caret. That works in the search, in dialogs and in the settings, in a diff while you write in it, and in a Markdown page. A diff or a chat that you only read has one piece of text for each row, as on macOS and Windows.

- It starts when the reader starts, also while the app runs, and ends with it. Without a reader it costs nothing.
- A question takes about half a millisecond, in a file of 100 MB too. One answer has 256 KB at most.
- Orca does not say which file it is when you go to another tab. It says it when you ask for the title of the window.
- Many carets: the reader hears the main one.
- A Braille display, a magnifier that follows the caret, and other readers than Orca were not tried.

### Letters under Linux

Nothing is in the app: the letters come from the fonts of the system. Ubuntu 24.04, Debian 13 and Fedora 43 with their usual desktop have all of these: emoji, Chinese, Japanese, Korean, Arabic, Hebrew, Hindi, Bengali, Tamil, Thai, Georgian, Armenian, Amharic, and the usual signs. Where a box stays, the system has no font for that letter: `sudo apt install fonts-noto` brings most.

In code a letter keeps its cells, so columns stay right: an emoji or a Chinese letter takes two. In scripts of India, Burma, Cambodia and Ethiopia each letter takes as many cells as it is about wide, and words have nine tenths of the size of the text. The few that are still too wide get smaller. So does a rare sign that only a font for Chinese or for formulas has, such as ⅷ.

The caret and the edge of a selection go by these cells. In a word of Hindi or Arabic they stand near a letter, and can cut through it.

One sign can have a Chinese, a Japanese and a Korean form. The language of your system says which one you see, `LANG`: without one of the three it is the Chinese one.

Words of Arabic and Hebrew are right, but the order of several words in a line of a page is not.
