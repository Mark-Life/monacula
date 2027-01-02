#!/usr/bin/python3
"""fake_keys.py LOG [WAIT...]: an input method without a person, under the name that ibus and fcitx5 have. It takes each small letter and gives it back as <letter>, and 600 of them for a z, and leaves all else.
Its first answers come after so many milliseconds, all later ones at once. Writes each call into LOG."""
import sys
import time
import dbus, dbus.mainloop.glib, dbus.service
from gi.repository import GLib

dbus.mainloop.glib.DBusGMainLoop(set_as_default=True)
bus = dbus.SessionBus()
name = dbus.service.BusName("org.freedesktop.portal.IBus", bus)
log = open(sys.argv[1], "a", buffering=1)
waits = [int(x) for x in sys.argv[2:]]
CONTEXT = "org.freedesktop.IBus.InputContext"


class Context(dbus.service.Object):
    @dbus.service.method(CONTEXT, in_signature="uuu", out_signature="b")
    def ProcessKeyEvent(self, sign, code, state):
        if state & 1 << 30:
            return False
        if waits:
            time.sleep(waits.pop(0) / 1000)
        mine = ord("a") <= sign <= ord("z") and not state & 12
        log.write(f"key {chr(sign) if sign < 256 else sign} {mine}\n")
        if mine:
            text = dbus.Struct(("IBusText", dbus.Dictionary({}, signature="sv"), "z" * 600 if sign == ord("z") else f"<{chr(sign)}>", dbus.Struct(("IBusAttrList", dbus.Dictionary({}, signature="sv"), dbus.Array([], signature="v")), signature="sa{sv}av", variant_level=1)), signature="sa{sv}sv", variant_level=1)
            self.CommitText(text)
        return mine

    @dbus.service.signal(CONTEXT, signature="v")
    def CommitText(self, text):
        pass

    @dbus.service.method(CONTEXT, in_signature="iiii")
    def SetCursorLocation(self, x, y, w, h):
        pass

    @dbus.service.method(CONTEXT, in_signature="u")
    def SetCapabilities(self, can):
        pass

    @dbus.service.method(CONTEXT)
    def FocusIn(self):
        log.write("focus\n")

    @dbus.service.method(CONTEXT)
    def FocusOut(self):
        pass


class Portal(dbus.service.Object):
    count = 0

    @dbus.service.method("org.freedesktop.IBus.Portal", in_signature="s", out_signature="o")
    def CreateInputContext(self, who):
        Portal.count += 1
        path = f"/org/freedesktop/IBus/InputContext_{Portal.count}_{int(time.time())}"
        Context(bus, path)
        log.write("context\n")
        return dbus.ObjectPath(path)


portal = Portal(bus, "/org/freedesktop/IBus")
GLib.MainLoop().run()
