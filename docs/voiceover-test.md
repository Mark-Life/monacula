# VoiceOver test, by hand

The tests check the tree that a screen reader gets. Only a person can hear if it is good. About 10 minutes on a Mac.

```sh
blood build monacula.demo.main -o .deps/demo
.deps/demo docs/sample/queue.ts docs/sample/answer.md
```

Command and F5 turns VoiceOver on and off. VO is Control and Option.

| Do | You should hear |
|---|---|
| Turn VoiceOver on, click in the editor (right pane) | "typescript editor", the number of lines, the text |
| Left, Right | The letter that was passed. Signs by name: "left brace", "space" |
| Option and Left, Right | The word |
| Up, Down | The line, then its number |
| The same with Shift | "selected" or "not selected" |
| Type and delete some letters | Each letter once, not twice |
| VO and Left, Right to the first pane | Each line on screen with its number |
| Command and `]` in the first pane | "folded" and how many lines behind the lines with a closed block |
| Control, Shift and M in the editor, then Tab | "Tab goes to the next field", then Tab leaves the editor |

| Then start | Do | You should hear |
|---|---|---|
| `.deps/demo --chat docs/sample/reply.md` | VO and Right | Each paragraph, item and row of the table without its signs, "done:" or "to do:" before a checkbox. In the diff its lines, and a button "Copy code" that VO and Space presses |
| `.deps/demo --diff docs/sample/before/queue.ts docs/sample/queue.ts` | VO and Right | "removed", "added" or "changed" before each such line |
| the same | Option and Down | The next change |

Also by hand, without VoiceOver: hold E (it repeats, no window with accents opens), Control, Command and Space for emoji, a Japanese or Chinese input method (letters underlined, the list beside the caret, Escape leaves nothing), dictation.

Write down what is said twice, too late or not at all.
