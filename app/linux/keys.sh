#!/bin/sh
# app/linux/keys.sh PROGRAM: no letter comes twice, is lost or stands in a wrong place, when an input method under X11 is slow, hangs, comes late or starts anew.
# Needs what app/check.sh needs, and dbus-daemon, python3-dbus, python3-gi.
set -eu
app=$(realpath "$1") here=$(cd "$(dirname "$0")" && pwd)
work=$here/../../.deps/keys-check/$$
mkdir -p "$work" && work=$(cd "$work" && pwd)
export MONACULA_STATE="$work/state" HOME="$work" XMODIFIERS=@im=ibus
rules=
. "$here/../../tools/screen.sh"
bus= im= bad=0 steps=0
trap 'kill ${run:-} $im $bus $manager $server 2>/dev/null || true; wait' EXIT
# Without the services of the system: only what stands here answers.
echo '<busconfig><type>session</type><listen>unix:path='"$work"'/bus</listen><policy context="default"><allow send_destination="*" eavesdrop="true"/><allow eavesdrop="true"/><allow own="*"/></policy></busconfig>' >"$work/bus.xml"
dbus-daemon --config-file="$work/bus.xml" --nofork --print-address=3 3>"$work/address" 2>/dev/null &
bus=$!
until grep -q . "$work/address"; do sleep 0.1; done
export DBUS_SESSION_BUS_ADDRESS=$(cat "$work/address")

method() { /usr/bin/python3 "$here/fake_keys.py" "$work/log" "$@" & im=$!; until dbus-send --session --print-reply --dest=org.freedesktop.DBus / org.freedesktop.DBus.GetNameOwner string:org.freedesktop.portal.IBus >/dev/null 2>&1; do sleep 0.1; done; sleep 0.3; }
stop() { kill $im; wait $im 2>/dev/null || true; im=; }
open() { rm -rf "$work/state"; echo >"$work/a.txt"; : >"$work/log"; "$app" "$work/a.txt" >"$work/app.log" 2>&1 & run=$!; xdotool windowactivate --sync "$(xdotool search --sync --onlyvisible --name '^a.txt$' | head -1)"; sleep 1; }
type() { xdotool type --delay 120 "$1"; }
# want WHAT TEXT: the text in the saved file. Then the app ends.
want() {
    steps=$((steps + 1)) tries=0
    xdotool key --clearmodifiers ctrl+s
    until [ "$(cat "$work/a.txt")" = "$2" ] || [ $((tries += 1)) -gt 40 ]; do sleep 0.1; done
    if [ "$(cat "$work/a.txt")" = "$2" ]; then echo "ok    $1"; else echo "WRONG $1: wanted '$2', found '$(cat "$work/a.txt")'"; bad=$((bad + 1)); fi
    kill -9 $run; wait $run 2>/dev/null || true
}

method; open; type 'ab1cd2 ef'; want 'quick answers' '<a><b>1<c><d>2 <e><f>'
open; type 'a'; xdotool type --delay 0 '1z2'; sleep 1; want 'a long text for one key' "<a>1$(printf 'z%.0s' $(seq 600))2"
open; xdotool type --delay 0 'ab1cd23ef'; sleep 0.5; want 'keys all at once' '<a><b>1<c><d>23<e><f>'; stop
method 500; open; type 'ab1cdefgh'; want 'the first answer after 0.5 s' '<a><b>1<c><d><e><f><g><h>'; stop
method 1200; open; type 'ab1cdefgh'; sleep 1; want 'the first answer after 1.2 s' '<a><b>1<c><d><e><f><g><h>'; stop
method 400 400 400 400; open; type 'abcdef'; sleep 1; want 'four slow answers' '<a><b><c><d><e><f>'; stop
method 6000; open; type 'abcd'; sleep 4; type 'x'; want 'it hangs: plain letters, none twice' 'abcdx'; stop
method; open; type 'ab'; stop; type 'cd'; sleep 1; method; type 'ef'; want 'it goes, and a new one comes' '<a><b>cd<e><f>'; stop
open; type 'ab'; method; type 'cd'; want 'it comes after the app' 'ab<c><d>'; stop
echo "$((steps - bad)) of $steps right"
[ $bad = 0 ]
rm -r "$work"
