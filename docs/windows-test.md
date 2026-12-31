# Try the demo on Windows

Monacula shows and edits code. This demo is one window with three parts. We have no Windows machine, so you see what we cannot. It takes about 20 minutes. You need Windows 10 or 11 and a GitHub account.

## Get it

1. Open [the Windows builds](https://github.com/Mark-Life/monacula/actions/workflows/windows.yml). Click the newest one with a green mark.
2. At the bottom, under "Artifacts", click `monacula-demo-windows`. You get a zip file. Builds are kept for 90 days.
3. Right click on the zip, "Extract all", and choose a folder, for example `C:\monacula`.

## Start it

1. Open the folder. Click into the address bar, type `powershell`, press Enter.
2. Type this and press Enter:

```
.\monacula-demo.exe queue.ts answer.md
```

Windows may say "Windows protected your PC", because the program is not signed. Click "More info", then "Run anyway". If you do not want to, stop here: that is fine.

It should look like [this picture from a Mac](demo.png), with another font. Left: a file to read. Middle: an answer that is being written. Right: an editor, here you can type.

If it says that a DLL is missing, tell us its name: the program should need nothing but Windows.

The program changes no files. What you type is gone when you close it.

## Try these

Write down each number with "ok" or with what you saw.

**Typing**, in the right part

1. Click into it and type a few lines of code. The colors come at once. No letter comes late or twice.
2. Hold a letter down for some seconds, then let go. It stops at once.
3. Type with your own keyboard layout: `{ } [ ] @ \ | ~`, and letters like `é ü ñ` with dead keys or AltGr.
4. Enter keeps the space at the start of the line. Tab writes spaces up to the next stop. `(`, `[`, `{` and quotes bring the sign that closes them; type it yourself and it is not doubled.

**Shortcuts**

5. Ctrl with Left and Right goes by words. With Shift too, it selects them.
6. Home and End go to the ends of the line. Ctrl and Home, Ctrl and End go to the ends of the text.
7. Ctrl and Backspace, Ctrl and Delete delete a word.
8. Ctrl and Z undoes. Ctrl and Y, or Ctrl, Shift and Z, does it again.
9. Page Up and Page Down.
10. Ctrl and F, then type a word: it is found and marked. Enter goes to the next one, Escape ends. Ctrl and R wraps long lines.
    Alt and a click sets one more cursor; type, and Ctrl and Z takes it back at both. Ctrl and D takes the next same word. Alt and Down moves a line, Ctrl and `/` makes it a comment.
11. Ctrl and `+`, Ctrl and `-` change the size of the text. Ctrl and L: line numbers. Ctrl and K: another caret.

**Mouse**

12. A click sets the caret where you clicked, also at the end of a line.
13. A double click selects a word, a triple click a line. Shift and click, and a drag, select from here to there.
14. The wheel scrolls the part under the pointer. Three lines or so for each step, no jumps.
15. On a touchpad: two fingers, slow and fast, up and down, left and right. It follows your fingers.

**Clipboard**

16. Select in the left part, Ctrl and C, paste into Notepad. It is the same text.
17. Copy some lines in Notepad or a browser and paste them on the right. The lines are the same, with no empty lines between them.
18. Ctrl and X cuts.

**Screen**

19. Letters are sharp, not blurred. Say which scale you have: Settings, Display, Scale.
20. Two screens, best with two scales: move the window from one to the other. Size and sharpness fit, clicks still hit the right letter.
21. Change the size of the window, maximize it, minimize it and bring it back.
22. Ctrl and T: the next theme. Hold it to run through some. Everything changes at once, also the numbers at the left.

**A big file.** Close the window. In the same PowerShell window:

```
$one = Get-Content queue.ts; 1..2000 | ForEach-Object { $one } | Set-Content big.ts
.\monacula-demo.exe big.ts answer.md
```

23. The window opens quickly. Say how long it took if you had to wait.
24. Scroll with the wheel as fast as you can. No white areas, no stops. Ctrl and End, Ctrl and Home jump at once.

**Two versions of a file**

```
.\monacula-demo.exe --diff queue-old.ts queue.ts
```

25. Red lines are gone, green lines are new. Ctrl and D changes between one column and side by side.
26. Alt and Down goes to the next change. A click on a grey bar opens the lines hidden there.

**Chinese, Japanese, Korean**

27. Paste `漢字 かな 한국어 👍` on the right. You should see the characters, not empty boxes. The thumb may be missing or have no color.
28. If you use such an input method: type a word with it. We know this is not finished: the word may show only when you accept it, and the list of choices may stand in a wrong place. Say what happens. Do letters get lost?

**Longer**

29. Leave it open for half an hour next to your own work, and use it now and then. Look at it in the Task Manager: memory at the start and at the end, and the processor when you do nothing.
30. Lock the screen or let the computer sleep, then come back. The window still works.

## Tell us

Open [an issue](https://github.com/Mark-Life/monacula/issues/new) with:

- Windows version, processor, graphics card, screen and scale. `dxdiag` shows them.
- The link of the build you took.
- The numbers that were not ok, and what you saw. A screenshot helps (Windows, Shift and S). Look first that nothing private is in it.
- If it closed by itself: what you did just before, and all text in the PowerShell window.

"All ok" is a useful answer too.
