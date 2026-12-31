# Try Monacula on Windows

Monacula is a small program to open and change text files. We tried it only on Windows machines without a screen. You see what we cannot: a real screen, keyboard, mouse and graphics card.

You need Windows 10 or 11 and about 15 minutes. You do not need to know how to program. Nothing gets installed, and no setting of Windows changes unless a step below says so.

## Get it

1. You got a file or a link from us: `Monacula-windows-x64.zip`. Save it, for example in Downloads.
2. Right click on it, **Extract All**, **Extract**. You get a folder `Monacula-windows-x64`, and in it a folder `Monacula`. Do not start the program inside of the zip.
3. Open the folder `Monacula` and double click **Monacula** (the one with the icon, not the folder `bin`).

**A blue box says "Windows protected your PC".** Windows shows it for each program that few people have and that is not signed. A signature costs money, and we have none yet. Click **More info**, then **Run anyway**. If you do not want to, stop here: that is fine, just tell us.

If Windows blocks it without "Run anyway", that is Smart App Control. Please do not turn it off for us. Tell us, and stop here.

## Try these

Take files that do not matter, or copies. For each step write "ok", or what you saw.

1. **Start.** A window with an empty text comes within a second or two. There is no black window behind it.
2. **Type** some lines, with your own keyboard: also `{ } [ ] @ \ |` and letters such as `é ü ñ`. Hold a letter down, then let go. Letters come at once, none twice, and they stop at once.
3. **Save.** Press Ctrl and S. The usual window of Windows comes, in front. Pick a folder and the name `test.txt`. The mark • in the title goes away. Open the file in Notepad: it is the same text.
4. **Unsaved text comes back.** Type one more line, do not save. Press Ctrl and Q: it closes and asks nothing. Start Monacula again: your line is there.
5. **Close** the window with the X at the top. Now it asks, because a line is not saved. "Save" saves and closes.
6. **Open.** Start Monacula, press Ctrl and O and pick a file. Then drag another file from a folder onto the window and let go: it opens in a window of its own.
7. **Find a file and a command.** Press Ctrl and P and type a few letters of a file you had open: Enter opens it. Press Ctrl, Shift and P: a list of all commands. Type `light`, press Enter: it gets light. `dark` or `as the system` brings it back.
8. **Open with.** Press Ctrl, Shift and P, type `add to`, press Enter. Now right click a text file in a folder, **Open with**, maybe **Choose another app**: Monacula is there. If Windows asks, click **Just once**, never **Always**: that would change what a double click does, and removing Monacula would not change it back. A double click still opens the program it opened before.
9. **Read.** Are the letters sharp? Scroll with the wheel and the touchpad, make the window larger and smaller. With two screens: move it to the other one. Letters stay sharp, clicks hit the right letter.
10. **Japanese or Chinese**, if you type it: write a word with your input method. Does the word show while you type, does the list of choices stand next to it, is a letter lost? If you do not, skip this.
11. **Use it for a while**, if you like. Let the computer sleep and wake it up. Does the window still work?

## Tell us

Send us an answer in the way you got this, or open [an issue](https://github.com/Mark-Life/monacula/issues/new) (everybody can read it):

- The steps that were not ok, and what you saw. A picture helps: Windows, Shift and S. Look first that nothing private is in it.
- Windows 10 or 11, and the scale of your screen: Settings, System, Display, Scale.
- The kind of computer or graphics card, if you know it.
- The version: press Ctrl, Shift and P, type `about`, press Enter.
- If it closed by itself: what you did just before.

"All ok" is a useful answer too.

## Remove it

1. Press Ctrl, Shift and P, type `take out`, press Enter. This undoes step 8.
2. Close Monacula. Delete the folder `Monacula-windows-x64` and the zip.
3. Press Windows and R, type `%LOCALAPPDATA%`, press Enter, delete the folder `Monacula` there. It has your settings and unsaved texts.

Nothing else is left.
