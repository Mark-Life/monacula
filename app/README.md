# Monacula, the app

A light native text editor on the packages of this repo. One window for each file.

![A file in the app](../docs/app.png)

```sh
blood build monacula.app.main -o .deps/monacula
.deps/monacula FILE...                 # no file: an empty text
.deps/monacula FILE:12:5               # line 12, column 5
.deps/monacula --theme dracula FILE    # dark, light, or an id from themes/data.blood
.deps/monacula --shot PNG FILE         # a picture, no window
```

- **Quit asks nothing.** Unsaved texts come back at the next start, also after a crash: at most the last 5 seconds are missing.
- **Another program changes the file:** the app loads it. With unsaved text you pick: keep yours, load theirs, or compare both.
- **The status bar** shows line, language, encoding, line breaks and indent. A click changes them.
- Files up to 1 GB. No pipes, no devices.

| | macOS | Linux, Windows |
|---|---|---|
| New, open, save, save as | Command and N, O, S, Shift and S | Ctrl and N, O, S, Shift and S |
| Close the window, quit | Command and W, Q | Ctrl and W, Q (on Linux Q closes one window) |
| Find, next, the one before | Command and F, G, Shift and G | Ctrl and F, F3, Shift and F3 |
| Replace | Command, Option and F | Ctrl and H |
| Go to line | Command and L | Ctrl and G, or L |
| Undo, redo | Command and Z, Shift and Z | Ctrl and Z, Shift and Z |

The drafts lie in `~/Library/Application Support/Monacula` on macOS, `~/.local/state/monacula` on Linux, `%LOCALAPPDATA%\Monacula` on Windows. `MONACULA_STATE=FOLDER` names another place.

## macOS

macOS 15 or newer, arm64. It needs Blood and Clang.

```sh
sh app/mac/bundle.sh              # Monacula.app in .deps/app
sh app/mac/bundle.sh --install    # the same, and copies it to /Applications
```

The app offers itself under "Open With" for all that macOS knows as text or source code, such as `.py`, `.json`, `.md`. Not for `.ts`, `.go`, `.rs` and others that macOS does not know as text: there `open -a Monacula FILE` does it.

It never makes itself the default for a file. You can, for the endings you name:

```sh
app=/Applications/Monacula.app/Contents/MacOS/monacula
$app --defaults                   # which app opens .md, .txt and others now
$app --default-for .md .json      # this app from now on
$app --default-back               # the apps of before again
```

macOS sets this by kind, not by ending: `.ts` is a kind of video there too.

- It stays when its last window closes, so the next file is there sooner. Command and Q ends it.
- A file that is open already comes to the front.
- The menu is still that of `ui`: use the keys.
- From the terminal into the app that runs: `alias monacula='open -b io.github.mark-life.monacula'`.
- The signature is made on your Mac and holds only there. For others the app needs a real one.

`native/files.m` takes the files from the system: `ui` 0.0.28 does not. The window comes with its text, so there is no empty page before.

## Linux and Windows

They build and run in the same way; what Linux needs: [docs/demo.md](../docs/demo.md#linux). Files come from the command line only, and each start is a program of its own. It ends with its last window.

```sh
sh app/check.sh .deps/monacula    # Linux: type, save, compare the bytes, kill the app, start again
pwsh app/check.ps1 monacula.exe   # the same on Windows
```

## How long the start takes

With `MONACULA_TIMES=FILE` the app writes when each step was done. This starts it 20 times in each way and prints a table; leave the Mac alone for some minutes:

```sh
bun app/mac/times.ts .deps/app/Monacula.app FILE
```

Numbers: [docs/speed.md](../docs/speed.md#start-of-the-app).

## The name

`name.blood` holds the name, the command, the id and the version. The script reads them from there.
