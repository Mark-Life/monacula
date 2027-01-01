#!/usr/bin/python3
"""fake_portal.py FILE...: a file dialog without a person. Answers each question on the session bus with the next of these paths, or as Cancel for "-". "?" leaves it open.
Writes one line for each question: the method and the name or folder that the app proposed."""
import sys
import dbus, dbus.mainloop.glib, dbus.service
from gi.repository import GLib
from pathlib import Path

dbus.mainloop.glib.DBusGMainLoop(set_as_default=True)
bus = dbus.SessionBus()
name = dbus.service.BusName("org.freedesktop.portal.Desktop", bus)
answers = sys.argv[1:]
CHOOSER = "org.freedesktop.portal.FileChooser"


def text(raw):
    return bytes(raw).rstrip(b"\0").decode()


class Request(dbus.service.Object):
    @dbus.service.signal("org.freedesktop.portal.Request", signature="ua{sv}")
    def Response(self, code, results):
        pass


class Portal(dbus.service.Object):
    def reply(self, sender, options, method, said):
        print(method, said, flush=True)
        path = f"/org/freedesktop/portal/desktop/request/{sender[1:].replace('.', '_')}/{options['handle_token']}"
        request, answer = Request(bus, path), answers.pop(0)
        if answer == "?":
            return dbus.ObjectPath(path)
        uris = dbus.Dictionary({"uris": dbus.Array([Path(answer).as_uri()], signature="s")} if answer != "-" else {}, signature="sv")
        GLib.timeout_add(300, lambda: request.Response(dbus.UInt32(answer == "-"), uris))
        return dbus.ObjectPath(path)

    @dbus.service.method(CHOOSER, in_signature="ssa{sv}", out_signature="o", sender_keyword="sender")
    def OpenFile(self, parent, title, options, sender=None):
        return self.reply(sender, options, "OpenFile", text(options["current_folder"]))

    @dbus.service.method(CHOOSER, in_signature="ssa{sv}", out_signature="o", sender_keyword="sender")
    def SaveFile(self, parent, title, options, sender=None):
        return self.reply(sender, options, "SaveFile", options["current_name"])


portal = Portal(bus, "/org/freedesktop/portal/desktop")
print("ready", flush=True)
GLib.MainLoop().run()
