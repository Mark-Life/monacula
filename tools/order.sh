#!/bin/sh
# tools/order.sh DEMO [APP]: do keys that come all in one moment do the same as slow ones? In windows on Linux, with the programs of tools/window.sh.
# The program stands still while they are pressed, so it gets them together: a fast hand on a busy machine.
set -eu
demo=$(realpath "$1") app_program=${2:+$(realpath "$2")}
root=$(cd "$(dirname "$0")/.." && pwd)
work=$root/.deps/order/$$
mkdir -p "$work"
rules='<keyboard/><mouse/>'
. "$root/tools/screen.sh"
export MONACULA_STATE="$work/state"
bad=0 steps=0 owner=

# start TITLE PROGRAM...: a window with a title that ends so, in front.
start() {
    title=$1; shift
    "$@" >"$work/app.log" 2>&1 &
    app=$!
    tries=0
    until id=$(xdotool search --onlyvisible --name "$title\$" 2>/dev/null | head -1) && [ -n "$id" ]; do [ $((tries += 1)) -le 200 ] && kill -0 $app || { echo "no window: $*"; exit 1; }; sleep 0.05; done
    xdotool windowactivate --sync "$id"
}
stop() { kill $app; wait $app 2>/dev/null || true; app=; }
keys() { xdotool key --clearmodifiers --delay 30 "$@"; sleep 0.15; }
type() { xdotool type --delay 30 -- "$1"; sleep 0.15; }
burst() { kill -STOP $app; xdotool key --delay 2 "$@"; sleep 0.1; kill -CONT $app; sleep "${wait:-0.5}"; }
put() { printf %s "$1" | xclip -selection clipboard -i >/dev/null 2>&1; sleep 0.1; }
# Somebody has the clipboard and never answers.
silence() { printf no | xclip -quiet -selection clipboard -i >/dev/null 2>&1 & owner=$!; sleep 0.3; kill -STOP $owner; }
silent_end() { kill -9 $owner; wait $owner 2>/dev/null || true; owner=; }
copied() { put 'nothing was copied'; keys ctrl+c; timeout 3 xclip -selection clipboard -o || echo 'no answer'; }
all() { keys ctrl+a; copied | tr '\n' '|'; }
fresh() { keys ctrl+a BackSpace; type "$1"; }
want() {
    steps=$((steps + 1))
    if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "WRONG $1: wanted '$2', found '$3'"; bad=$((bad + 1)); fi
}

# order WHO SAVED: what is the same in the demo and in the app.
order() {
    fresh 'one'; put OLD
    burst ctrl+a ctrl+x ctrl+v x y; want "$1: cut, paste, letters" onexy "$(all)"
    fresh 'a'; put OLD
    burst ctrl+v x ctrl+v y ctrl+z ctrl+z z; want "$1: paste twice, letters, undo" aOLDxz "$(all)"
    fresh 'one'; keys Return; type 'two'; put OLD
    burst ctrl+Home ctrl+alt+Down shift+End ctrl+x ctrl+v x y; want "$1: two carets, each its own piece" 'onexy|twoxy' "$(all)"
    fresh 'one two'; put OLD
    burst ctrl+a ctrl+c ctrl+f t w Escape ctrl+x ctrl+v x; want "$1: find right after a copy" 'one twxo' "$(all)"
    fresh 'one'; silence
    burst ctrl+v x ctrl+v y; want "$1: the clipboard is silent, no letter is lost" onexy "$(silent_end; all)"
    fresh 'one'; silence
    many=$(yes ctrl+v | head -40 | tr '\n' ' ')
    wait=1.5 burst $many x; silent_end; want "$1: Ctrl and V held, the clipboard is silent" onex "$(all)"
}

i=1; while [ $i -le 5 ]; do
    start Monacula "$demo" "$root/docs/sample/queue.ts"
    xdotool key --delay 2 ctrl+a x y z; sleep 1
    want "demo: keys before the first picture, start $i" xyz "$(all)"
    [ $i = 5 ] || stop
    i=$((i + 1))
done
order demo
stop

printf 'one\n1\n' >"$work/old.ts"; printf 'one\n2\n' >"$work/new.ts"
start Monacula "$demo" --diff "$work/old.ts" "$work/new.ts"
burst F7 e x y; sleep 0.5; want 'changes: e before the first picture starts to write' 'one|xy2|' "$(all)"
order changes
stop

if [ -n "$app_program" ]; then
    i=1; while [ $i -le 5 ]; do
        printf 'long text\n' >"$work/a.txt"
        start a.txt "$app_program" "$work/a.txt"
        xdotool key --delay 2 ctrl+a x y z; sleep 1
        want "app: keys before the first picture, start $i" xyz "$(all)"
        keys ctrl+z ctrl+z ctrl+z ctrl+z; sleep 0.3
        [ $i = 5 ] || stop
        i=$((i + 1))
    done
    order app
    fresh 'a two'; put two
    burst ctrl+f ctrl+a ctrl+v Escape z; want 'app: paste into the field of find' 'a z' "$(all)"
    fresh 'a'; keys ctrl+s; sleep 0.5; put OLD
    burst ctrl+v ctrl+s; sleep 0.5; want 'app: paste, then save' aOLD "$(cat "$work/a.txt")"
    put MORE; burst ctrl+v ctrl+w x Escape; want 'app: paste, then close: it asks' aOLDMORE "$(all)"
    stop
fi
echo "$((steps - bad)) of $steps right"
[ $bad = 0 ]
rm -r "$work"
