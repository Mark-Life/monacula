# Try Monacula on Windows

Monacula is a small text editor. So far we have tested it only on Windows machines without a screen. You have what we do not: a real screen, keyboard, mouse and graphics card.

You need Windows 10 or 11 and about 15 minutes. You do not need to know how to program. No Windows setting changes unless a step below says so.

## Get it

You have two files from us, or a link to them. Choose one:

- **`Monacula-Setup.exe`**, if you want to keep it. Double-click it, then click **Install**. You do not need to be an administrator. Monacula opens, and from then on it is in the Start menu.
- **`Monacula-windows-x64.zip`**, if you only want to try it. Nothing is installed.
  1. Right-click it, choose **Extract All**, then **Extract**. You get a folder `Monacula-windows-x64`, with a folder `Monacula` in it. Do not start the program from inside the zip.
  2. Open the folder `Monacula` and double-click **Monacula** (the one with the icon, not the folder `bin`).

**If a blue box says "Windows protected your PC":** Windows shows it for programs from the internet that are not signed and that few people have. A signature costs money, and we do not have one yet. Click **More info**, then **Run anyway**. If you do not want to, stop here. That is fine: just tell us.

If Windows blocks it without "Run anyway", that is Smart App Control. Please do not turn it off for us. Tell us, and stop here.

## Try these

Use files that do not matter, or copies. For each step, write "ok", or what you saw.

1. **Start.** A window with an empty text comes within a second or two. There is no black window behind it.
2. **Type** some lines, with your own keyboard: also `{ } [ ] @ \ |` and letters such as `é ü ñ`. Hold a letter down, then let go. Letters come at once, none twice, and they stop at once.
3. **Save.** Press Ctrl and S. The usual window of Windows comes, in front. Pick a folder and the name `test.txt`. The mark • in the title goes away. Open the file in Notepad: it is the same text.
4. **Unsaved text comes back.** Type one more line, do not save. Press Ctrl and Q: it closes and asks nothing. Start Monacula again: your line is there.
5. **Close** the window with the X at the top. It asks, because a line is not saved. "Save" saves and closes.
6. **Open.** Start Monacula, press Ctrl and O and pick a file. Then drag another file from a folder onto the window and let go: it opens as one more tab, and now there is a row of tabs.
7. **Tabs.** Click on them. Press Ctrl and Tab: the one before. Pull one to another place. Press Ctrl and W: it closes, and asks if a line is not saved.
8. **Find a file and a command.** Press Ctrl and P and type a few letters of a file you had open: Enter opens it. Press Ctrl, Shift and P: a list of all commands. Type `light`, press Enter: it gets light. `dark` or `as the system` brings it back.
9. **Open with.** Press Ctrl, Shift and P, type `add to`, press Enter. Now right click a text file in a folder, **Open with**, maybe **Choose another app**: Monacula is there. If Windows asks, click **Just once**, never **Always**: that would change what a double click does, and removing Monacula would not change it back. A double click still opens the program it opened before.
10. **Read.** Are the letters sharp? Scroll with the wheel and the touchpad, make the window larger and smaller. With two screens: move it to the other one. Letters stay sharp, clicks hit the right letter.
11. **Japanese or Chinese**, if you type it: write a word with your input method. Does the word show while you type, does the list of choices stand next to it, is a letter lost? If you do not, skip this.
12. **Use it for a while**, if you like. Let the computer sleep and wake it up. Does the window still work?
13. **A new version**, only when we have told you that there is one, and only after `Monacula-Setup.exe`. Type a line and do not save it. Press Ctrl, Shift and P, type `look for`, press Enter. It asks: **Update**. Monacula closes and comes back in some seconds, with your line. `about` in the list of commands shows the new number. From the zip it only tells you where the new one is.

## Tell us

Send us an answer in the way you got this, or open [an issue](https://github.com/Mark-Life/monacula/issues/new) (everybody can read it):

- The steps that were not ok, and what you saw. A picture helps: Windows, Shift and S. Look first that nothing private is in it.
- Windows 10 or 11, and the scale of your screen: Settings, System, Display, Scale.
- The kind of computer or graphics card, if you know it.
- The version: press Ctrl, Shift and P, type `about`, press Enter.
- If it closed by itself: what you did just before.

"All ok" is a useful answer too.

## Remove it

Press Ctrl, Shift and P, type `take out`, press Enter. This undoes step 9. Close Monacula. Then:

- **After `Monacula-Setup.exe`:** Settings, Apps, Installed apps, Monacula, **Uninstall**. It asks whether your unsaved texts and settings go too. Usually it keeps them.
- **From the zip:** delete the folder `Monacula-windows-x64` and the zip. Then press Windows and R, type `%LOCALAPPDATA%`, press Enter, and delete the folder `Monacula` there. It has your settings and unsaved texts.

Nothing else is left.
