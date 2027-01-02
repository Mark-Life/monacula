#!/bin/sh
# app/linux/reader.sh PROGRAM: what a screen reader hears. A small one of our own, ask_reader.py, asks over AT-SPI2 what Orca asks.
# Needs what app/check.sh needs, and dbus-daemon, at-spi2-core, python3-dbus, python3-gi.
set -eu
app=$(realpath "$1") here=$(cd "$(dirname "$0")" && pwd)
work=$here/../../.deps/reader-check/$$
mkdir -p "$work" && work=$(cd "$work" && pwd)
export MONACULA_STATE="$work/state" HOME="$work"
rules=
. "$here/../../tools/screen.sh"
bus= readers=
trap 'kill ${run:-} $readers $bus $manager $server 2>/dev/null || true; wait' EXIT
# Without the services of the system: only what stands here answers.
echo '<busconfig><type>session</type><listen>unix:path='"$work"'/bus</listen><policy context="default"><allow send_destination="*" eavesdrop="true"/><allow eavesdrop="true"/><allow own="*"/></policy></busconfig>' >"$work/bus.xml"
dbus-daemon --config-file="$work/bus.xml" --nofork --print-address=3 3>"$work/address" 2>/dev/null &
bus=$!
until grep -q . "$work/address"; do sleep 0.1; done
export DBUS_SESSION_BUS_ADDRESS=$(cat "$work/address")
launcher=$(find /usr/libexec /usr/lib -maxdepth 2 -name at-spi-bus-launcher 2>/dev/null | head -1)
# In memory: else it would want the settings of a desktop.
GSETTINGS_BACKEND=memory "$launcher" >/dev/null 2>"$work/readers.log" &
readers=$!
until dbus-send --session --print-reply --dest=org.a11y.Bus /org/a11y/bus org.a11y.Bus.GetAddress >/dev/null 2>&1; do kill -0 $readers; sleep 0.1; done
/usr/bin/python3 -B "$here/ask_reader.py" "$app" "$work"
rm -r "$work"
