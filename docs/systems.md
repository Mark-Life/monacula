# Systems

Early. Typing, selection, mouse and clipboard work on four systems. This table is about the demo and the packages in it.

The packages `window` and `diff-window`, the examples and the five-minute start have run only on Linux x86-64, in a window under X11 without a graphics card. On macOS and Windows nobody has tried them yet: the free strip at the top for the buttons of macOS is a guess.

| System | State | Missing |
|---|---|---|
| macOS, arm64 | Daily work is done here. Tests, and a check in a real window | |
| Linux, x86-64 | Tests, gate, and a check in a window under X11: 34 of 34. Under Wayland (Weston) tried by hand. Both without a graphics card, drawn by the processor | Emoji: most show as empty boxes, a few simple ones without color. Scrolling sideways, screen readers, input methods under Wayland. `ui` 0.0.28 has none of these. Speed on a real screen: not known |
| Windows, x86-64 | Tests, and a check in a window on a GitHub machine without a graphics card: 23 of 23 | A person with a real screen, keyboard and touchpad: [please try the app](windows-test.md). |
| Web, Wasm | Check in Chrome 36 of 36 on Linux, 32 of 32 on macOS, first picture after 0.1 s. A key takes 2.2 ms of script; the time until Chrome shows it is not in that | Screen readers, touch, find in the page. Other browsers: not run |
| Linux and Windows on arm64, Mac with Intel | The parts without a window compile for Linux arm64 and macOS arm64 from Linux. Never run | |

![The demo under Linux, in Chrome and under Windows](platforms.png)

Input methods (Chinese, Japanese), dead keys and a tree for screen readers are there. Nobody has listened to it with VoiceOver yet: [docs/voiceover-test.md](voiceover-test.md). In Arabic words the caret stands only near its letter.
