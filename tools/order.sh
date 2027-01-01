#!/bin/sh
# tools/order.sh DEMO [APP]: do keys that come all in one moment do the same as slow ones? In windows on Linux, with the programs of tools/window.sh.
# The program stands still while they are pressed, so it gets them together: a fast hand on a busy machine.
# SLOW=1: the same keys with pauses. The answers must be the same.
set -eu
demo=$(realpath "$1") app_program=${2:+$(realpath "$2")}
root=$(cd "$(dirname "$0")/.." && pwd)
work=$root/.deps/order/$$
mkdir -p "$work"
rules='<keyboard/><mouse/>'
. "$root/tools/screen.sh"
export MONACULA_STATE="$work/state"
bad=0 steps=0 owner= many=$(yes ctrl+v | head -40 | tr '\n' ' ')

# start TITLE PROGRAM...: a window with a title that ends so, in front.
start() {
    title=$1; shift
    "$@" >"$work/app.log" 2>&1 &
    app=$!
    tries=0
    until id=$(xdotool search --onlyvisible --name "$title\$" 2>/dev/null | head -1) && [ -n "$id" ]; do [ $((tries += 1)) -le 200 ] && kill -0 $app || { echo "no window: $*"; exit 1; }; sleep 0.05; done
    xdotool windowactivate --sync "$id"
}
front() { id=$(xdotool search --onlyvisible --name "$1\$" | head -1); xdotool windowactivate --sync "$id"; sleep 0.3; }
stop() { kill $app; wait $app 2>/dev/null || true; app=; }
keys() { xdotool key --clearmodifiers --delay 30 "$@"; sleep 0.15; }
type() { xdotool type --delay 30 -- "$1"; sleep 0.15; }
burst() { if [ -n "${SLOW:-}" ]; then xdotool key --delay 120 "$@"; sleep 1; return; fi; kill -STOP $app; xdotool key --delay 2 "$@"; sleep 0.1; kill -CONT $app; sleep "${wait:-0.5}"; }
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
    burst ctrl+a ctrl+c ctrl+Home ctrl+f t w Escape ctrl+x ctrl+v x; want "$1: find right after a copy" 'one twxo' "$(all)"
    fresh 'one'; silence
    burst ctrl+v x ctrl+v y; want "$1: the clipboard is silent, no letter is lost" onexy "$(all)"; silent_end
    fresh 'one'; silence
    burst $many x; silent_end; want "$1: Ctrl and V held, the clipboard is silent" onex "$(all)"
}

i=1; while [ $i -le 5 ]; do
    start Monacula "$demo" "$root/docs/sample/queue.ts"
    xdotool key --delay 2 ctrl+a x y z; sleep 1
    want "demo: keys before the first picture, start $i" xyz "$(all)"
    [ $i = 5 ] || stop
    i=$((i + 1))
done
order demo
fresh 'one two'; put two
burst ctrl+f ctrl+v Escape x; want 'demo: paste into the words of find' 'one x' "$(all)"
stop

printf 'one\n1\n' >"$work/old.ts"; printf 'one\n2\n' >"$work/new.ts"
start Monacula "$demo" --diff "$work/old.ts" "$work/new.ts"
burst F7 e x y; sleep 0.5; want 'changes: e before the first picture starts to write' 'one|xy2|' "$(all)"
order changes
fresh 'one two'; put two
burst ctrl+f ctrl+v Escape x; want 'changes: paste into the words of find' 'one x' "$(all)"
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
    fresh 'a two'
    burst ctrl+f t w x BackSpace ctrl+a ctrl+x a ctrl+a ctrl+v o Escape z; want 'app: letters, cut and paste before the field of find is drawn' 'a z' "$(all)"
    fresh 'foo foo'
    burst ctrl+Home ctrl+d ctrl+d ctrl+f Escape z; want 'app: find with two carets, Escape, a letter' 'z z' "$(all)"
    fresh 'a'
    burst ctrl+f ctrl+bracketright Escape; want 'app: a command for lines while find has the keys' '    a' "$(all)"
    fresh 'a two'; silence; burst ctrl+f; from=$(date +%s%3N); wait=0 burst $many t w o Escape z
    until [ "$(xdotool getwindowname "$id")" = '• a.txt' ] || [ $(($(date +%s%3N) - from)) -gt 9000 ]; do sleep 0.02; done; sleep 0.5; silent_end
    want 'app: find, the clipboard is silent, no letter is lost' 'a z' "$(all)"
    fresh 'a'; keys ctrl+s; sleep 0.5; put OLD
    burst ctrl+v ctrl+s; sleep 0.5; want 'app: paste, then save' aOLD "$(cat "$work/a.txt")"
    silence; wait=0.2 burst $many; keys x; sleep 1; [ "$(xdotool getwindowname "$id")" = a.txt ] && now=still || now=typed
    silent_end; want 'app: a silent clipboard, the window goes on' typed $now; sleep 5; keys ctrl+z ctrl+s; sleep 0.5
    put MORE; burst ctrl+v ctrl+w x Escape; want 'app: paste, then close: it asks' aOLDMORE "$(all)"
    stop; seq 1 700000 >"$work/a.txt"; cp "$work/a.txt" "$work/big.txt"; echo b >"$work/b.txt"; echo c >"$work/c.txt"; rm -rf "$work/state"
    start a.txt "$app_program" "$work/a.txt" "$work/b.txt" "$work/c.txt"
    keys ctrl+a; burst ctrl+x ctrl+s; sleep 1; want 'app: the clipboard refuses 5 MB, so nothing is cut' same "$(cmp "$work/a.txt" "$work/big.txt" && echo same)"
    keys ctrl+Home; burst shift+Down shift+Down ctrl+x ctrl+s; sleep 1; keys ctrl+w
    front c.txt; keys ctrl+w; sleep 0.3; front b.txt
    keys ctrl+End ctrl+v ctrl+s; sleep 0.5; want 'app: cut in one window, close it and a second one, paste in the third' 'b|1|2|' "$(tr '\n' '|' <"$work/b.txt")"
    stop
fi
echo "$((steps - bad)) of $steps right"
[ $bad = 0 ]
rm -r "$work"
