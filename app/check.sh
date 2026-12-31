#!/bin/sh
# app/check.sh PROGRAM [PNG]: does the app show the right file, and leave it alone? In a window on Linux.
# Starts an X server of its own, as tools/window.sh does, and needs the same programs.
set -eu
app=$(realpath "$1") png=${2:-}
work=$(cd "$(dirname "$0")/.." && pwd)/.deps/app-check/$$
mkdir -p "$work"
unset WAYLAND_DISPLAY XAUTHORITY
Xvfb -displayfd 3 -screen 0 1440x900x24 -nolisten tcp 3>"$work/screen" >"$work/x.log" 2>&1 &
server=$!
run= manager= bad=0 steps=0
trap 'kill $run $manager $server 2>/dev/null || true; wait' EXIT
until grep -q . "$work/screen" 2>/dev/null; do kill -0 $server; sleep 0.1; done
export DISPLAY=:$(cat "$work/screen")
openbox >/dev/null 2>&1 &
manager=$!
until xprop -root _NET_SUPPORTING_WM_CHECK 2>/dev/null | grep -q '#'; do kill -0 $manager; sleep 0.1; done

i=1; : >"$work/one.ts"
while [ $i -le 400 ]; do echo "const line$i = $i" >>"$work/one.ts"; i=$((i + 1)); done
printf '# Two\n\nno line break at the end' >"$work/two.md"
cp "$work/one.ts" "$work/one.before"

# window TITLE: waits for it, brings it to the front.
window() {
    tries=0
    until id=$(xdotool search --onlyvisible --name "^$1\$" 2>/dev/null | head -1) && [ -n "$id" ]; do [ $((tries += 1)) -le 100 ] || { echo "no window named $1"; exit 1; }; sleep 0.1; done
    xdotool windowactivate --sync "$id" 2>/dev/null || true
    sleep 1
}
keys() { xdotool key --clearmodifiers --delay 30 "$@"; sleep 0.15; }
copied() { printf 'nothing was copied' | xclip -selection clipboard -i >/dev/null 2>&1; keys ctrl+c; timeout 3 xclip -selection clipboard -o || echo 'no answer'; }
brief() { printf %s "$1" | tr '\n' '|' | cut -c1-80; }
want() {
    steps=$((steps + 1))
    if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "WRONG $1: wanted '$(brief "$2")', found '$(brief "$3")'"; bad=$((bad + 1)); fi
}
titles() { xdotool search --onlyvisible --name '^(one.ts|two.md|Untitled)$' getwindowname %@ 2>/dev/null | sort | tr '\n' ' '; }
# The close button of openbox stands at the right end of its bar, above our window.
shut() { xdotool mousemove --window "$id" -- 950 -10; xdotool click 1; sleep 1; }
# Sets `end`.
ends() {
    tries=0 end='still running'
    while kill -0 $run 2>/dev/null; do [ $((tries += 1)) -le 30 ] || return 0; sleep 0.1; done
    if wait $run; then end='ended well'; else end="ended with $?"; fi
}

"$app" "$work/one.ts" "$work/two.md" >"$work/app.log" 2>&1 &
run=$!
window two.md
keys ctrl+a; want 'the second file' "$(cat "$work/two.md")" "$(copied)"
window one.ts
keys ctrl+a; want 'the first file' "$(cat "$work/one.ts")" "$(copied)"
xdotool type --delay 30 'lost?'; keys Return BackSpace ctrl+x ctrl+v ctrl+z; keys ctrl+a
want 'typing changes nothing' "$(cat "$work/one.ts")" "$(copied)"
keys ctrl+End shift+Home ctrl+Home shift+End; want 'the caret moves' 'const line1 = 1' "$(copied)"
[ -z "$png" ] || ffmpeg -loglevel error -y -f x11grab -video_size 1440x900 -i "$DISPLAY" -frames:v 1 "$png"
want 'one window for each file' 'one.ts two.md ' "$(titles)"
shut; want 'one closes, the other stays' 'two.md ' "$(titles)"
window two.md; shut; ends; want 'the last one ends the app' 'ended well' "$end"
want 'the file is as before' same "$(cmp -s "$work/one.ts" "$work/one.before" && echo same)"

"$app" >"$work/app.log" 2>&1 &
run=$!
window Untitled; want 'no file: an empty text' 'Untitled ' "$(titles)"
shut; ends; want 'and it ends' 'ended well' "$end"
want 'a wrong name: no window, a message' "monacula: $work/none: No such file or directory" "$("$app" "$work/none" 2>&1 || true)"
mkfifo "$work/pipe"
want 'a pipe does not hold it up' "monacula: $work/pipe: not a file, or over 1 GB" "$(timeout 10 "$app" "$work/pipe" 2>&1 || true)"
want 'a device does not either' 'monacula: /dev/zero: not a file, or over 1 GB' "$(timeout 10 "$app" /dev/zero 2>&1 || true)"
want 'no display: it ends' 'monacula: no window can be opened here' "$(unset DISPLAY; timeout 10 "$app" "$work/one.ts" 2>&1 | tail -1)"
echo "$((steps - bad)) of $steps right"
[ $bad = 0 ]
rm -r "$work"
