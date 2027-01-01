# What works where

Typing, selecting, the mouse and the clipboard work on macOS, Linux, Windows and in the browser. This is still early: most checks run by script, without a real screen. The table is about the demo and the packages in it.

Scripts also use the packages `window` and `diff-window` and the examples in real windows: on Linux x86-64 under X11, on Windows x86-64 and on macOS 27 (M4). Nobody has tried those by hand yet.

| System | State | Missing |
|---|---|---|
| macOS, arm64 | We use it every day. Tests, and a check in a real window | |
| Linux, x86-64 | Tests, the gate, and a check in a window under X11: 34 of 34. Tried by hand under Wayland (Weston). Both without a graphics card: the processor draws | Emoji: most show as empty boxes, a few simple ones without color. Scrolling sideways, screen readers, input methods under Wayland. `ui` 0.0.28 has none of these. We do not know the speed on a real screen |
| Windows, x86-64 | Tests, and checks in windows on a GitHub machine without a graphics card: demo 28 of 28, app 20 of 20 and 24 of 24, its installer 13 of 13, an update and the way back 21 of 21, examples 14 of 14 | A test by a person with a real screen, keyboard and touchpad: [please try the app](windows-test.md) |
| Web, Wasm | Checks without a window on Linux: Chromium 161 142 of 142, Firefox 162 138 of 138, WebKit 27.2 of Playwright 134 of 134. That WebKit is not Safari: Safari itself was not run. First picture after 0.1 s. A finger scrolls, places the caret, selects, copies and pastes: 42 checks with an imitated finger. Words for a screen reader are there | Nobody has listened with a screen reader, or used a real phone. Find of the browser. On macOS the new check has not run |
| Linux and Windows on arm64, Mac with Intel | On Linux, the parts without a window compile for Linux arm64 and macOS arm64. They have never run there | |

![The demo under Linux, in Chrome and under Windows](platforms.png)

Input methods (Chinese, Japanese), dead keys and the data for screen readers are in place. Nobody has tried it with VoiceOver yet: [docs/voiceover-test.md](voiceover-test.md). In Arabic words, the caret is only near its letter, not exactly at it.
