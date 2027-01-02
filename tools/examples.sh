#!/bin/sh
# tools/examples.sh [FOLDER WITH THE BUILT EXAMPLES]: builds the examples, then runs each one.
# Those with a window run on Linux, in an X server of their own without a screen: Xvfb, openbox, xdotool, xclip. Elsewhere only `print` runs.
# PICTURES=FOLDER keeps a picture of each window: ffmpeg.
set -eu
cd "$(dirname "$0")/.."
out=${1:-}
if [ -z "$out" ]; then
    out=.deps/examples
    mkdir -p "$out"
    for e in print show chat changes edit theme; do blood build "$e.main" -o "$out/$e"; done
fi
bad=0
want() { if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "WRONG $1: wanted '$2', found '$3'"; bad=1; fi; }

for e in print show chat changes edit theme; do
    code=0; said=$("$out/$e" 2>&1) || code=$?
    want "$e: says what it needs" "2 $e" "$code ${said%% *}"
    code=0; said=$("$out/$e" no.such no.such 2>&1) || code=$?
    want "$e: names a file that is not there" '2 cannot read no.such' "$code $said"
done

work=$PWD/.deps/examples.run
rm -rf "$work"
mkdir -p "$work"
esc=$(printf '\033')
want 'print: the text stays as it is' "$(cat docs/sample/queue.ts)" "$("$out/print" docs/sample/queue.ts | sed "s/$esc\[[0-9;]*m//g")"
want 'print: more than one color' yes "$([ "$("$out/print" docs/sample/queue.ts | grep -o "$esc\[38[0-9;]*m" | sort -u | wc -l)" -gt 5 ] && echo yes)"
"$out/print" docs/sample/queue.ts "$work/page.html"
want 'print: a page' yes "$(grep -q '<span' "$work/page.html" && echo yes)"

if ! command -v Xvfb >/dev/null; then echo 'the windows: not run, there is no Xvfb'; exit $bad; fi
rules='<keyboard><keybind key="A-F4"><action name="Close"/></keybind></keyboard><mouse/>'
. tools/screen.sh

# open EXAMPLE FILE...: leaves the number of its window in $window.
open() {
    name=$1; shift
    "$out/$name" "$@" >"$work/$name.log" 2>&1 &
    app=$!
    window= tries=0
    until [ -n "$window" ]; do
        [ $((tries += 1)) -le 100 ] && kill -0 $app 2>/dev/null || { echo "WRONG $name: no window"; head -3 "$work/$name.log"; exit 1; }
        sleep 0.2
        window=$(xdotool search --onlyvisible --pid $app 2>/dev/null | head -1) || true
    done
    xdotool windowactivate --sync "$window"
    sleep 1
}
shut() {
    if [ -n "${PICTURES:-}" ]; then mkdir -p "$PICTURES"; ffmpeg -loglevel error -y -f x11grab -video_size 1440x900 -i "$DISPLAY" -frames:v 1 "$PICTURES/$name.png"; fi
    keys alt+F4
    tries=0; while kill -0 $app 2>/dev/null && [ $((tries += 1)) -lt $patience ]; do sleep 0.2; done; kill $app 2>/dev/null || true
    code=0; wait $app || code=$?
    want "$name: ends with its window" 0 $code
    app=
}
keys() { xdotool key --clearmodifiers --delay 40 "$@"; sleep 0.3; }
# All in one moment: the app gets them together, as on a slow machine.
burst() { xdotool key --clearmodifiers --delay 0 "$@"; sleep 0.5; }
# The very first picture on a machine can take seconds: the driver of the screen prepares for it. Keys wait for that picture, and so must we.
patience=300
# titled TITLE: the title of the window, as soon as it is this one, or after a minute.
titled() {
    tries=0; until [ "$(xdotool getwindowname "$window")" = "$1" ] || [ $((tries += 1)) -gt $patience ]; do sleep 0.2; done
    xdotool getwindowname "$window"
}
# The keys are pressed once: a lost key is a mistake.
copied() {
    printf none | xclip -selection clipboard -i >/dev/null 2>&1
    tries=0; until [ "$(timeout 3 xclip -selection clipboard -o || true)" = none ] || [ $((tries += 1)) -gt 25 ]; do sleep 0.1; done
    keys ctrl+a ctrl+c
    tries=0; while [ "$(timeout 3 xclip -selection clipboard -o || true)" = none ] && [ $((tries += 1)) -lt $patience ]; do sleep 0.2; done
    timeout 3 xclip -selection clipboard -o || true
}

open show docs/sample/queue.ts
want 'show: the file is its title' docs/sample/queue.ts "$(titled docs/sample/queue.ts)"
want 'show: all of the text can be copied' "$(cat docs/sample/queue.ts)" "$(copied)"
shut

open chat docs/sample/answer.md
rounds=0
until [ "$(copied)" = "$(cat docs/sample/answer.md)" ] || [ $((rounds += 1)) -gt 20 ]; do sleep 0.3; done
want 'chat: all of the answer has come' "$(cat docs/sample/answer.md)" "$(copied)"
shut

printf 'let a = 1\n' >"$work/a.ts"
open edit "$work/a.ts"
want 'edit: before' "$work/a.ts: 10 bytes, 0 changes" "$(titled "$work/a.ts: 10 bytes, 0 changes")"
xdotool type --delay 40 '// '; sleep 0.3
want 'edit: hears each letter' "$work/a.ts: 13 bytes, 3 changes" "$(titled "$work/a.ts: 13 bytes, 3 changes")"
want 'edit: the text' '// let a = 1' "$(copied)"
printf 'let b' | xclip -selection clipboard -i >/dev/null 2>&1; keys ctrl+a ctrl+v
want 'edit: hears a paste' "$work/a.ts: 5 bytes, 4 changes" "$(titled "$work/a.ts: 5 bytes, 4 changes")"
printf OLD | xclip -selection clipboard -i >/dev/null 2>&1; burst ctrl+a ctrl+x ctrl+v x y
want 'edit: cut, paste and letters at once' "$work/a.ts: 7 bytes, 8 changes" "$(titled "$work/a.ts: 7 bytes, 8 changes")"
want 'edit: in their order' 'let bxy' "$(copied)"
shut

open theme docs/sample/queue.ts
keys space
want 'theme: the space bar gives another' Dracula "$(titled Dracula)"
shut

open changes docs/sample/before/queue.ts docs/sample/queue.ts
keys F7; keys ctrl+Return
want 'changes: one is accepted' accepted "$(titled accepted)"
keys e; xdotool type --delay 40 zz; sleep 0.3
want 'changes: e starts to write' yes "$(copied | grep -q zz && echo yes)"
printf OLD | xclip -selection clipboard -i >/dev/null 2>&1
xdotool mousemove --window "$window" 900 100 click 1; sleep 0.3; burst ctrl+a ctrl+x ctrl+v x y
want 'changes: cut, paste and letters at once' "$(tail -n 2 docs/sample/queue.ts; echo xy)" "$(copied | tail -n 3)"
shut
[ $bad = 0 ] && rm -r "$work"
exit $bad
