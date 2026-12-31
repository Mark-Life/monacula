# Monacula, the app

A light native text editor on the packages of this repo. One window for each file.

**This version shows files. It cannot save, so it is read only: no key changes a text.** Moving, selecting, copying and folding work.

![A file in the app on macOS](../docs/app.png)

```sh
blood build monacula.app.main -o .deps/monacula
.deps/monacula FILE...                 # no file: an empty text
.deps/monacula --theme dracula FILE    # dark, light, or an id from themes/data.blood
.deps/monacula --shot PNG FILE         # a picture, no window
```

## macOS

macOS 15 or newer, arm64. It needs Blood and Clang.

```sh
sh app/mac/bundle.sh              # Monacula.app in .deps/app
sh app/mac/bundle.sh --install    # the same, and copies it to /Applications
```

The app offers itself under "Open With" for all that macOS knows as text or source code, such as `.py`, `.json`, `.md`. Not for `.ts`, `.go`, `.rs` and others that macOS does not know as text: there `open -a Monacula FILE` does it.

It does not become the default for any file. A list of endings would offer it everywhere, but then macOS makes it the default for most of them after the first start. In the Finder, Get Info, Open with, Change All makes it the default.

- It stays when its last window closes, so the next file is there sooner. Command and Q ends it.
- A file that is open already comes to the front, with what it has now. The app does not watch files: open it again to see a change.
- Files only, up to 1 GB: no pipes, no devices.
- From the terminal into the app that runs: `alias monacula='open -b io.github.mark-life.monacula'`.
- The signature is made on your Mac and holds only there. For others the app needs a real one.

`native/files.m` takes the files from the system: `ui` 0.0.28 does not. The window comes with its text, so there is no empty page before.

## Linux and Windows

They build and run in the same way; what Linux needs: [docs/demo.md](../docs/demo.md#linux). Files come from the command line only, and each start is a program of its own. It ends with its last window.

```sh
sh app/check.sh .deps/monacula    # Linux: the right files, no change, windows open and close
```

## How long the start takes

With `MONACULA_TIMES=FILE` the app writes when each step was done. This starts it 20 times in each way and prints a table; leave the Mac alone for some minutes:

```sh
bun app/mac/times.ts .deps/app/Monacula.app FILE
```

Numbers: [docs/speed.md](../docs/speed.md#start-of-the-app).

## The name

`name.blood` holds the name, the command, the id and the version. The script reads them from there.
