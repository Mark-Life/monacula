"""A small screen reader without a voice, for reader_check.py. It asks over the bus what Orca asks, and keeps what the app says by itself."""
import os
import signal
import subprocess
import threading
import time
import dbus
import dbus.mainloop.glib
from gi.repository import GLib

AT = "org.a11y.atspi."
ROOT = "/org/a11y/atspi/accessible/root"
PROPERTIES = "org.freedesktop.DBus.Properties"
LETTER, WORD, SENTENCE, LINE, PARAGRAPH = range(5)
SCREEN, WINDOW = 0, 1
# The older questions have other numbers.
CHARS = {"line": dbus.UInt32(5), "window": dbus.UInt32(1)}
STATES = {1: "active", 4: "checked", 7: "editable", 8: "enabled", 10: "expanded", 11: "focusable", 12: "focused", 16: "modal", 17: "multi line", 23: "selected", 26: "single line", 43: "read only"}

dbus.mainloop.glib.DBusGMainLoop(set_as_default=True)
session = dbus.SessionBus()
loop = GLib.MainLoop()


class Node:
    def __init__(self, bus, who, path):
        self.bus, self.who, self.path = bus, str(who), str(path)

    def __eq__(self, other):
        return isinstance(other, Node) and self.path == other.path and self.who == other.who

    def ask(self, face, method, *takes):
        """The bus answers in another thread of libdbus, so this one blocks."""
        return self.bus.call_blocking(self.who, self.path, (AT + face) if "." not in face else face, method, SIGNS.get(method, ""), takes, timeout=5)

    def get(self, face, name):
        return self.bus.call_blocking(self.who, self.path, PROPERTIES, "Get", "ss", (AT + face, name), timeout=5)

    name = property(lambda s: str(s.get("Accessible", "Name")))
    description = property(lambda s: str(s.get("Accessible", "Description")))
    role = property(lambda s: str(s.ask("Accessible", "GetRoleName")))
    faces = property(lambda s: [str(x)[len(AT):] for x in s.ask("Accessible", "GetInterfaces")])
    children = property(lambda s: [Node(s.bus, *x) for x in s.ask("Accessible", "GetChildren")])
    parent = property(lambda s: Node(s.bus, *s.get("Accessible", "Parent")))
    caret = property(lambda s: int(s.get("Text", "CaretOffset")))
    length = property(lambda s: int(s.get("Text", "CharacterCount")))

    @property
    def states(self):
        low, high = self.ask("Accessible", "GetState")
        bits = int(low) | int(high) << 32
        return {name for bit, name in STATES.items() if bits >> bit & 1}

    @property
    def selection(self):
        return tuple(int(x) for x in self.ask("Text", "GetSelection", 0)) if self.ask("Text", "GetNSelections") else None

    def text(self, start=0, end=-1):
        return str(self.ask("Text", "GetText", start, end))

    def around(self, at, part):
        text, start, end = self.ask("Text", "GetStringAtOffset", at, dbus.UInt32(part))
        return str(text), int(start), int(end)

    def box(self, start, end, of=WINDOW):
        return tuple(int(x) for x in self.ask("Text", "GetRangeExtents", start, end, dbus.UInt32(of)))

    def all(self):
        yield self
        for x in self.children:
            yield from x.all()

    def find(self, role, name=None):
        return next((x for x in self.all() if x.role == role and (name is None or name in x.name)), None)

    def outline(self, deep=0):
        more = f" = {self.text()[:60]!r}" if "Text" in self.faces else f" ({self.description})" if self.description else ""
        return "\n".join([f"{'  ' * deep}{self.role} {self.name!r}{more} {sorted(self.states - {'enabled', 'focusable'})}"] + [x.outline(deep + 1) for x in self.children])


SIGNS = {"GetText": "ii", "GetStringAtOffset": "iu", "GetRangeExtents": "iiu", "GetSelection": "i", "SetCaretOffset": "i", "SetSelection": "iii", "GetCharacterExtents": "iu", "GetOffsetAtPoint": "iiu", "DoAction": "i", "GetExtents": "u", "GetAccessibleAtPoint": "iiu", "GetChildAtIndex": "i", "GetTextAtOffset": "iu", "GetTextBeforeOffset": "iu", "GetTextAfterOffset": "iu", "GetCharacterAtOffset": "i"}


class Reader:
    def __init__(self):
        self.said = []
        at = session.call_blocking("org.a11y.Bus", "/org/a11y/bus", "org.a11y.Bus", "GetAddress", "", ())
        self.ears = dbus.bus.BusConnection(at, mainloop=dbus.mainloop.glib.DBusGMainLoop())
        self.bus = dbus.bus.BusConnection(at, mainloop=dbus.mainloop.NULL_MAIN_LOOP)
        for kind in ("Object", "Window"):
            self.ears.add_signal_receiver(self.hear, dbus_interface=f"{AT}Event.{kind}", sender_keyword="who", path_keyword="path", member_keyword="name")
        threading.Thread(target=loop.run, daemon=True).start()

    def hear(self, detail, a, b, value, more, who, path, name):
        self.said.append((str(name), str(detail), int(a), int(b), str(value) if isinstance(value, str) else None, str(path)))

    def turn(self, on):
        for name in ("IsEnabled", "ScreenReaderEnabled"):
            session.call_blocking("org.a11y.Bus", "/org/a11y/bus", PROPERTIES, "Set", "ssv", ("org.a11y.Status", name, dbus.Boolean(on)))

    desktop = property(lambda s: Node(s.bus, "org.a11y.atspi.Registry", ROOT))

    program = property(lambda s: next(iter(s.desktop.children), None))

    def end_bus(self):
        """As when the bus of the readers crashes."""
        who = self.bus.call_blocking("org.freedesktop.DBus", "/org/freedesktop/DBus", "org.freedesktop.DBus", "GetConnectionUnixProcessID", "s", ("org.freedesktop.DBus",))
        os.kill(int(who), signal.SIGKILL)

    def quiet(self, still=0.25):
        """Waits until nothing has come for a while, and gives what came."""
        seen = -1
        while seen != len(self.said):
            seen = len(self.said)
            time.sleep(still)
        out, self.said = self.said, []
        return out


def until(look, patience=10):
    """Waits for something true."""
    end = time.time() + patience
    while time.time() < end:
        try:
            if x := look():
                return x
        except (dbus.DBusException, AttributeError, IndexError):  # not there yet
            pass
        time.sleep(0.05)
    return None


def keys(*names):
    subprocess.run(["xdotool", "key", "--clearmodifiers", "--delay", "60", *names], check=True)


def write(words):
    subprocess.run(["xdotool", "type", "--delay", "60", "--", words], check=True)
