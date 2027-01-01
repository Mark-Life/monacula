# Systems

Early. Typing, selection, mouse and clipboard work on four systems. This table is about the demo and the packages in it.

The packages `window` and `diff-window` and the examples run in windows on Linux x86-64 under X11, on Windows x86-64 and on macOS 27 (M4), with checks by script. Tried by hand: not yet.

| System | State | Missing |
|---|---|---|
| macOS, arm64 | Daily work is done here. Tests, and a check in a real window | |
| Linux, x86-64 | Tests, gate, and a check in a window under X11: 34 of 34. Under Wayland (Weston) tried by hand. Both without a graphics card, drawn by the processor | Emoji: most show as empty boxes, a few simple ones without color. Scrolling sideways, screen readers, input methods under Wayland. `ui` 0.0.28 has none of these. Speed on a real screen: not known |
| Windows, x86-64 | Tests, and checks in windows on a GitHub machine without a graphics card: demo 28 of 28, app 20 of 20 and 24 of 24, its installer 13 of 13, an update and the way back 21 of 21, examples 14 of 14 | A person with a real screen, keyboard and touchpad: [please try the app](windows-test.md). |
| Web, Wasm | Checks without a window on Linux: Chromium 161 126 of 126, Firefox 162 122 of 122, WebKit 27.2 of Playwright 118 of 118. That WebKit is not Safari: Safari itself was not run. First picture after 0.1 s. A finger scrolls, places the caret, selects, copies and pastes: 26 checks with an imitated finger. Words for a screen reader are there | Nobody has listened with a screen reader, or used a real phone. Find of the browser. On macOS the new check has not run |
| Linux and Windows on arm64, Mac with Intel | The parts without a window compile for Linux arm64 and macOS arm64 from Linux. Never run | |

![The demo under Linux, in Chrome and under Windows](platforms.png)

Input methods (Chinese, Japanese), dead keys and a tree for screen readers are there. Nobody has listened to it with VoiceOver yet: [docs/voiceover-test.md](voiceover-test.md). In Arabic words the caret stands only near its letter.
