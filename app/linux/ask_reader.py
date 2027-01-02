#!/usr/bin/python3
"""ask_reader.py PROGRAM FOLDER: the steps of reader.sh. Each one presses keys and compares what the app tells and answers."""
import os
import subprocess
import sys
import time
from reader_client import CHARS, LETTER, LINE, SCREEN, WINDOW, WORD, Reader, keys, until, write

app, work = sys.argv[1:3]
bad = steps = 0
SMILE = "\U0001F600"
ONE = f"// hello world\nlet one = 1\n\tnext(two);\nend {SMILE} fin\n"


def want(what, wanted, found):
    global bad, steps
    steps += 1
    if wanted == found:
        print(f"ok    {what}")
    else:
        bad += 1
        print(f"WRONG {what}: wanted {wanted!r}, found {found!r}")


def put(name, text):
    path = f"{work}/{name}"
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)
    return path


def heard(*more):
    """What came that a reader says by itself: without names and children, which it only keeps."""
    short = {"TextChanged": lambda e: (e[1], e[2], e[4]), "TextCaretMoved": lambda e: ("caret", e[2]), "TextSelectionChanged": lambda e: ("selection",), "Announcement": lambda e: ("say", e[4]), "StateChanged": lambda e: (e[1], e[2])}
    return [short[e[0]](e) for e in reader.quiet() if e[0] in short and (e[0] != "StateChanged" or (e[1] == "focused" and e[2])) or e[0] in more]


def after(*names):
    keys(*names)
    return heard()


def typed(words):
    write(words)
    return heard()


def tasks():
    return len(os.listdir(f"/proc/{run.pid}/task"))


def sockets():
    return sum(os.readlink(f"/proc/{run.pid}/fd/{x}").startswith("socket:") for x in os.listdir(f"/proc/{run.pid}/fd"))


def start(*paths):
    return subprocess.Popen([app, *paths], stdout=open(f"{work}/app.log", "a"), stderr=subprocess.STDOUT)


def focus():
    return until(lambda: next((x for w in reader.program.children if "active" in w.states for x in w.all() if "focused" in x.states), None))


def frame():
    return next(w for w in reader.program.children if "active" in w.states)


reader = Reader()
run = start(put("one.ts", ONE), put("two.md", "# Two\n\nsome text\n"))
try:
    subprocess.run(["xdotool", "search", "--sync", "--onlyvisible", "--name", "^two.md$"], check=True, stdout=subprocess.DEVNULL)
    time.sleep(1.5)
    alone, lines = tasks(), sockets()
    want("nobody listens: the program is not on the bus of the readers", [], reader.desktop.children)

    reader.turn(True)
    program = until(lambda: reader.program)
    want("a reader comes: there is a program", "application", program and program.role)
    text = until(focus)
    want("one thread and one line more", (alone + 1, lines + 1), (tasks(), sockets()))
    window = frame()
    want("the window", ("frame", "two.md"), (window.role, window.name))
    want("its parent, and that one's", (program, reader.desktop), (window.parent, program.parent))
    want("the tabs", [("one.ts, tab 1 of 2", False), ("two.md, tab 2 of 2", True)], [(x.name, "selected" in x.states) for x in window.all() if x.role == "page tab"])
    want("the text has the focus", ("text", "markdown editor, 4 lines", {"editable", "enabled", "focusable", "focused", "multi line"}), (text.role, text.name, text.states))
    want("it is told once", [("focused", 1)], heard())

    want("another tab: another text", [("focused", 1)], after("ctrl+Tab"))
    text = focus()
    want("the whole text", ONE, text.text())
    want("how long it is, in characters", len(ONE), text.length)
    want("a part, behind an emoji", "fin", text.text(ONE.index("fin"), ONE.index("fin") + 3))
    want("an emoji is one character", (SMILE, ONE.index(SMILE), ONE.index(SMILE) + 1), text.around(ONE.index(SMILE), LETTER))
    want("the word at a place, with the gap behind it", ("hello ", 3, 9), text.around(5, WORD))
    want("the line at a place", ("let one = 1\n", 15, 27), text.around(20, LINE))
    want("the line before, and the next one", [("// hello world\n", 0, 15), ("\tnext(two);\n", 27, 39)], [tuple(text.ask("Text", x, 20, CHARS["line"])) for x in ("GetTextBeforeOffset", "GetTextAfterOffset")])
    want("the place behind the last character", ("", len(ONE), len(ONE)), text.around(len(ONE), LETTER))

    want("a letter to the right", [("caret", 1)], after("Right"))
    want("a word to the right", [("caret", 2)], after("ctrl+Right"))
    want("a line down", [("caret", 17)], after("Down"))
    want("where the caret is", 17, text.caret)
    want("one letter selected", [("caret", 18), ("selection",)], after("shift+Right"))
    want("what is selected", (17, 18), text.selection)
    want("no longer", [("caret", 17), ("selection",)], after("Left"))
    want("nothing is selected", None, text.selection)
    want("letters, each once, then the caret", [("insert", 17, "a"), ("caret", 18), ("insert", 18, "b"), ("caret", 19)], typed("ab"))
    want("one deleted", [("delete", 18, "b"), ("caret", 18)], after("BackSpace"))
    want("the other one, by Delete", [("caret", 17)] + [("delete", 17, "a")], after("Left", "Delete"))
    want("a new line", [("insert", 17, "\n"), ("caret", 18)], after("Return"))
    want("taken back", [("delete", 17, "\n"), ("caret", 17)], after("ctrl+z"))
    want("all selected", [("caret", len(ONE)), ("selection",)], after("ctrl+a"))
    want("one line for all", [("delete", 0, ONE), ("insert", 0, "x"), ("caret", 1), ("selection",)], [x for x in typed("x")])
    after("ctrl+z")
    want("the text is as it was", ONE, text.text())

    def go(method, *takes):
        text.ask("Text", method, *takes)
        return heard()
    want("the reader sets the caret", [("caret", 3)], [x for x in go("SetCaretOffset", 3) if x[0] == "caret"])
    want("and that is drawn", True, until(lambda: frame().find("button", "Line 1, column 4") is not None))
    want("and selects", ([("caret", 8), ("selection",)], (3, 8)), (go("SetSelection", 0, 3, 8), text.selection))
    go("SetCaretOffset", 0)
    (x, y, w, h), (x2, y2, _, _) = text.box(0, 1), text.box(15, 16)
    want("a letter has a place, and the next line is below it", (True, True, x, y + h), (w > 3, h > 9, x2, y2))
    corner = subprocess.run("xdotool mousemove --window $(xdotool getactivewindow) 0 0; eval $(xdotool getmouselocation --shell); echo $X $Y", shell=True, capture_output=True, text=True).stdout
    left, top = [int(v) for v in corner.split()]
    want("the same on the screen", (x + left, y + top, w, h), text.box(0, 1, SCREEN))
    want("the character at a point", 15, int(text.ask("Text", "GetOffsetAtPoint", x2 + 1, y2 + 3, CHARS["window"])))

    got = after("ctrl+f")
    want("the field to find", ([("focused", 1)], "entry", "Find"), (got, focus().role, focus().name))
    want("what is typed there", [("insert", 0, "o"), ("caret", 1), ("insert", 1, "n"), ("caret", 2)], typed("on"))
    want("the hits", "1 of 1", next(x.name for x in frame().all() if x.role == "label" and " of " in x.name))
    want("the hit is selected in the text", (19, 21), frame().find("text").selection)
    want("back to the text", [("focused", 1)], after("Escape"))

    got = after("ctrl+shift+p")
    want("the list of commands", ([("say", "All commands Settings Ctrl+,"), ("focused", 1)], "Name"), (sorted(got, reverse=True), focus().name))
    want("the first one that fits", ("say", "Select All Ctrl+A"), [x for x in typed("select a") if x[0] == "say"][-1])
    want("the next one", [("say", "Select All Same Words Ctrl+Shift+L")], after("Down"))
    after("Escape")
    typed("x")
    want("a question", [("say", 'Save "one.ts" before it closes? Save')], after("ctrl+w"))
    want("its buttons", ["Save", "Discard", "Cancel"], [x.name for x in frame().find("dialog").all() if x.role == "button"])
    want("its next answer", [("say", "Discard")], after("Tab"))
    after("Escape", "ctrl+z")
    want("no problems", [("say", "no problems")], after("F8"))
    after("ctrl+comma")
    want("the settings are a text", ("settings.json", "json editor", "{\n"), (frame().name, focus().name.split(",")[0], focus().around(0, LINE)[0]))
    after("ctrl+w")
    next(x for x in frame().all() if x.name.startswith("two.md, tab")).ask("Action", "DoAction", 0)
    want("the reader presses a tab", "two.md", until(lambda: frame().name == "two.md" and frame().name))

    big = f"{work}/big.txt"
    with open(big, "w", encoding="utf-8") as f:
        for i in range(0, 1_400_000, 1000):
            f.write("".join(f"{i + k:09} a line that is long enough, and {SMILE if k == 7 else 'no'} more of it: the end of it\n" for k in range(1000)))
    size = os.path.getsize(big)
    subprocess.run([app, big], check=True, timeout=20)
    until(lambda: frame().name == "big.txt", 30)
    text = until(lambda: focus() if focus().length > 1_000_000 else None, 30)
    memory = lambda: int(next(x for x in open(f"/proc/{run.pid}/status") if x.startswith("VmRSS")).split()[1]) // 1024
    was, begin = memory(), time.time()
    middle = text.length // 2
    for i in range(200):
        line = text.around(middle + i * 1000, LINE)[0]
    each = (time.time() - begin) * 1000 / 200
    want(f"a line of {size // 1_000_000} MB: {each:.1f} ms each, {memory() - was} MB more", (True, True, True), (line.endswith("end of it\n"), each < 20, memory() - was < 30))
    want("all of it: no more than a part comes", True, 0 < len(text.text()) <= 262_144)

    heard()
    want("the keys after that", [("insert", 0, "q"), ("caret", 1)], typed("q"))
    both = tasks(), sockets()
    reader.turn(False)
    want("the reader goes: the program leaves the bus", True, until(lambda: not reader.desktop.children))
    want("and has its threads and lines of before", True, until(lambda: tasks() < both[0] and sockets() < both[1]))
    reader.turn(True)
    want("a reader comes again", "q", until(lambda: focus().around(0, LETTER)[0], 20))
    reader.end_bus()
    time.sleep(0.5)
    write("w")
    time.sleep(0.5)
    want("the bus breaks: the program goes on", None, run.poll())
finally:
    run.kill()
    print(open(f"{work}/app.log").read(), end="")
print(f"{steps - bad} of {steps} right")
sys.stdout.flush()
# The threads of libdbus in Python do not like a usual end.
os._exit(1 if bad else 0)
