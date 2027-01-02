# Try Monacula on Linux

Monacula is a small text editor. So far we have tested it only on Linux machines without a screen. You have what we do not: a real screen, keyboard, mouse, touchpad and graphics card.

You need a PC with Linux, x86-64, and about 15 minutes: Ubuntu 24.04, Debian 13, Fedora 43 or newer. You do not need to know how to program. Nothing is installed.

## Get it

You have a file `Monacula-linux-x64.tar.gz` from us, or a link to it.

1. Open a terminal in the folder with the file, and write `tar xzf Monacula-linux-x64.tar.gz`.
2. `cd monacula-linux-x64`, then `./monacula`.

If something is missing, it names it and says how to get it. On Fedora: `sudo dnf install mesa-vulkan-drivers`, if it says that there is no Vulkan driver.

## Try these

Use files that do not matter, or copies. For each step, write "ok", or what you saw.

1. **Start.** A window with an empty text comes within a second or two. It has a title bar with buttons, and the pointer has the usual shape.
2. **The window.** Pull it at its title bar. Pull at its edges and corners. Click twice on the title bar: it fills the screen, and twice again brings it back. Make it small, and bring it back from the bar of the desktop.
3. **Type** some lines with your own keyboard: also `{ } [ ] @ \ |` and letters such as `é ü ñ`. Hold a letter down, then let go. Letters come at once, none twice, and they stop at once.
4. **All letters.** Copy this line from your browser and paste it with Ctrl and V: `😀 👍🏽 🇩🇪 ❤️ 你好 こんにちは 안녕 مرحبا नमस्ते สวัสดี → ≤ ✓`. The emoji have colors, and nothing is an empty box. Move through the line with the arrows: the caret stands between the letters. In the words of `مرحبا` and `नमस्ते` it is only near them, we know that.
5. **Your language.** If you type with ibus or fcitx (Chinese, Japanese, Korean, Vietnamese ...): write a sentence. Does the word show while you type, does the list of choices stand next to it, is a letter lost? If you do not, skip this.
6. **The mouse.** Write a very long line. Scroll it to the side: with two fingers, with a wheel that tilts, or with Shift and the wheel. Then mark a word with the mouse, click with the middle button elsewhere: it is pasted. Try that also from here to another program, and back.
7. **Copy.** Ctrl and C in Monacula, Ctrl and V in another program, and the other way.
8. **Files.** Pull one or more files from your file manager onto the window: each opens in a tab. Press Ctrl and O: the dialog of your desktop comes.
9. **Save and come back.** Ctrl and S, give it a name. The mark • in the title goes away. Type one more line and do not save. Close with Ctrl and Q, start it again: your line is there.
10. **Light and dark.** Change it in the settings of your desktop: Monacula follows at once.
11. **Read.** Are the letters sharp? With two screens: move it to the other one. Letters stay sharp, clicks hit the right letter. If you know how, try another scale in the settings of the screen, such as 125 or 150 percent.
12. **Open with.** Write `./monacula --register` in the terminal. Now Monacula is among your apps, with its icon, also in the bar while it runs. Right click a text file, **Open with**: it is in the list. Do not make it the usual program.
13. **Use it for a while**, if you like. Let the computer sleep and wake it up. Does the window still work?

## With a screen reader

For somebody who uses Orca every day, or wants to try it. About 10 minutes. Orca goes on and off with Super, Alt and S in GNOME, or write `orca` in a terminal. We have only read what Orca would say, nobody has listened.

1. Start Orca, then Monacula with a file: `./monacula FILE`. Orca says the name of the window, the kind of text and the first line.
2. Turn Orca off and on while Monacula runs. It speaks again, and nothing hangs.
3. Arrows, with Ctrl for words, Home and End, Page down. Orca says the letter, the word, the line, once. An empty line is "blank".
4. Shift with the arrows: it says what is selected, and what no longer is. Then Ctrl and A.
5. Type, with the echo of Orca for letters and for words. Backspace and Delete: it says what is gone. Ctrl and Z.
6. Insert and the keys of the number pad: the line, the word, the letter at the caret, and "say all".
7. Ctrl and F, type a word, Enter, then Escape. The field is called "Find", and after Escape you are at the hit.
8. Ctrl, Shift and P: the list of all commands. Type, and go with Down: Orca says each command. Escape.
9. Two files, then Ctrl and Tab. Ctrl and W with a text that is not saved: you hear the question, and with Tab its answers.
10. A large file, if you have one. Are the answers still fast?

Tell us what was said twice, too late, or not at all, and the version: `orca --version`.

## Tell us

Send us an answer in the way you got this, or open [an issue](https://github.com/Mark-Life/monacula/issues/new) (everybody can read it):

- The steps that were not ok, and what you saw. A picture helps. Look first that nothing private is in it.
- Your Linux and desktop, such as "Ubuntu 24.04, GNOME", and what `echo $XDG_SESSION_TYPE` writes in a terminal: `wayland` or `x11`.
- The graphics card, if you know it, and the scale of the screen.
- The version: `./monacula --version`.
- If it closed by itself: what the terminal says.

"All ok" is a useful answer too.

## Remove it

`./monacula --unregister`. This undoes step 12. Close Monacula, then delete the folder `monacula-linux-x64` and the file. Your settings and unsaved texts are in `~/.config/monacula` and `~/.local/state/monacula`: delete them too, if you like.

Nothing else is left.
