#!/bin/sh
# app/check.sh PROGRAM [PNG]: does the app save what is typed, just that, and lose nothing? In a window on Linux.
# Starts an X server of its own, as tools/window.sh does, and needs the same programs, and Clang.
set -eu
app=$(realpath "$1") png=${2:-}
work=$(cd "$(dirname "$0")/.." && pwd)/.deps/app-check/$$
mkdir -p "$work"
# Without the bus of a desktop it asks for paths in a box of its own.
unset DBUS_SESSION_BUS_ADDRESS XDG_RUNTIME_DIR
export MONACULA_STATE="$work/state"
rules= # those of openbox itself: its close button is pressed
. "$(dirname "$0")/../tools/screen.sh"
bad=0 steps=0

i=1; : >"$work/one.ts"
while [ $i -le 400 ]; do echo "const line$i = $i" >>"$work/one.ts"; i=$((i + 1)); done
printf '# Two\n\nno line break at the end' >"$work/two.md"
cp "$work/one.ts" "$work/one.before"

# window TITLE: waits for it, brings it to the front.
window() {
    tries=0
    until id=$(xdotool search --onlyvisible --name "^(.* )?$1\$" 2>/dev/null | head -1) && [ -n "$id" ]; do [ $((tries += 1)) -le 100 ] || { echo "no window named $1"; [ -z "$png" ] || ffmpeg -loglevel error -y -f x11grab -video_size 1440x900 -i "$DISPLAY" -frames:v 1 "$png"; exit 1; }; sleep 0.1; done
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
# `ui` 0.0.28 writes the old name of a window wrong when it is not ASCII, so the new one is read.
titles() { for w in $(xdotool search --onlyvisible --name '^(.* )?(one.ts|two.md|three.txt|slow.txt|well.txt|hay.txt|needle.txt|settings.json|Untitled)$' 2>/dev/null); do xprop -id "$w" -f _NET_WM_NAME 8u ' $0\n' _NET_WM_NAME | sed 's/.*"\(.*\)"/\1/'; done | LC_ALL=C sort | tr '\n' ' '; }
# The close button of openbox stands at the right end of its bar, above our window.
shut() { eval "$(xdotool getwindowgeometry --shell "$id")"; xdotool mousemove --window "$id" -- $((WIDTH - 10)) -10; xdotool click 1; sleep 1; }
# Sets `end`.
ends() {
    tries=0 end='still running'
    while kill -0 $run 2>/dev/null; do [ $((tries += 1)) -le 30 ] || return 0; sleep 0.1; done
    if wait $run; then end='ended well'; else end="ended with $?"; fi
}

type() { xdotool type --clearmodifiers --delay 8 -- "$1"; sleep 0.2; }
# until_same FILE TEXT: waits for at most five seconds.
until_same() { tries=0; while [ "$(cat "$1" 2>/dev/null)" != "$2" ] && [ $((tries += 1)) -le 50 ]; do sleep 0.1; done; cat "$1" 2>/dev/null || echo 'no file'; }
go() { "$app" "$@" >"$work/app.log" 2>&1 & run=$!; }

# First a window for each file.
mkdir "$work/state"; echo '{ "open": "window" }' >"$work/state/settings.json"
go "$work/one.ts" "$work/two.md"
window two.md
if ! find /dev -maxdepth 2 \( -path '/dev/dri/render*' -o -path '/dev/nvidia*' -o -path /dev/dxg \) | grep -q .; then
    want 'no graphics card: no driver of one, and no OpenGL' libvulkan_lvp "$(grep -oE 'lib(EGL_[a-z]+|vulkan_[a-z_]+)' "/proc/$run/maps" | sort -u | tr '\n' ' ' | sed 's/ $//')"
fi
keys ctrl+a; want 'the second file' "$(cat "$work/two.md")" "$(copied)"
window one.ts
keys ctrl+a; want 'the first file' "$(cat "$work/one.ts")" "$(copied)"
want 'one window for each file' 'one.ts two.md ' "$(titles)"
keys ctrl+Home; type '// typed'; keys Return
want 'typed, and the title has a mark' 'two.md • one.ts ' "$(titles)"
want 'the file is as before' same "$(cmp -s "$work/one.ts" "$work/one.before" && echo same)"
keys ctrl+s
{ echo '// typed'; cat "$work/one.before"; } >"$work/one.want"
want 'saved: just these bytes' same "$(until_same "$work/one.ts" "$(cat "$work/one.want")" >/dev/null; cmp -s "$work/one.ts" "$work/one.want" && echo same)"
sleep 0.3; want 'the mark is gone' 'one.ts two.md ' "$(titles)"
keys ctrl+z ctrl+z ctrl+z ctrl+s
want 'undo, then saved again' same "$(until_same "$work/one.ts" "$(cat "$work/one.before")" >/dev/null; cmp -s "$work/one.ts" "$work/one.before" && echo same)"
keys ctrl+f; type 'line12 '; keys Return Escape shift+End; want 'find' 'line12 = 12' "$(copied)"
keys ctrl+f; kill -STOP $run; type 'line3 '; keys Escape; type 'XYZ'; kill -CONT $run; sleep 1; keys shift+Home
want 'letters right after Escape, in a slow moment' 'const XYZ' "$(copied)"; keys ctrl+z ctrl+z ctrl+z
keys ctrl+g; type '399'; keys Return Home shift+End; want 'go to line' 'const line399 = 399' "$(copied)"
keys ctrl+p; type 'none'; keys Escape; keys ctrl+shift+p; type 'copy lines down'; keys Return Home shift+End; want 'the list of commands does what it says' 'const line399 = 399' "$(copied)"
want 'and once more' 'two.md • one.ts ' "$(titles)"; keys ctrl+z
[ -z "$png" ] || ffmpeg -loglevel error -y -f x11grab -video_size 1440x900 -i "$DISPLAY" -frames:v 1 "$png"

echo 'from outside' >"$work/two.md"
window two.md; sleep 3; keys ctrl+a; want 'changed outside: loaded' 'from outside' "$(copied)"
type 'mine'; echo 'again' >"$work/two.md"; sleep 3
keys ctrl+a; want 'with own text: not loaded' 'mine' "$(copied)"
keys ctrl+s; sleep 0.5; want 'and not saved over it' 'again' "$(cat "$work/two.md")"
window one.ts; type 'x'
shut; want 'close asks' '• one.ts • two.md ' "$(titles)"
keys Down Return; sleep 0.5; want 'discard: it closes' '• two.md ' "$(titles)"
want 'and the file is as before' same "$(cmp -s "$work/one.ts" "$work/one.before" && echo same)"

window two.md; keys ctrl+End; type ' and more'; sleep 6; type ' lost'
kill -9 $run; wait $run 2>/dev/null || true
want 'killed: the file is as it was' 'again' "$(cat "$work/two.md")"
go
window two.md; keys ctrl+a
back=$(copied); want 'started again: the text is back' 'mine and more' "$(printf %s "$back" | cut -c1-13)"
# `ui` 0.0.28 on Linux makes Ctrl and Q the same as the close button of this window.
keys ctrl+End; type '!'; keys ctrl+q; type 'lost?'; keys Escape ctrl+a; want 'Ctrl and Q asks, and Escape goes back' "$back!" "$(copied)"
sleep 5; kill -9 $run; wait $run 2>/dev/null || true
go "$work/one.ts:12"
window two.md; keys ctrl+a; want 'and the text is there again' "$back!" "$(copied)"
window one.ts; keys Home shift+End; want 'a file with a line' 'const line12 = 12' "$(copied)"
shut; window two.md; shut; keys Down Return; ends; want 'the last one ends the app' 'ended well' "$end"

go
window Untitled; want 'no file and no draft: an empty text' 'Untitled ' "$(titles)"
type 'a new text'; keys ctrl+s; keys ctrl+a; type "$work/three.txt"; keys Return
want 'a new file' 'a new text' "$(until_same "$work/three.txt" 'a new text')"
sleep 0.3; want 'its name in the title' 'three.txt ' "$(titles)"
type ' x'; sleep 0.2; before=$(ls "$work/state/drafts" | wc -l); keys ctrl+s; sleep 0.5
keys ctrl+q; ends; want 'and it ends' 'ended well' "$end"
want 'no draft is left' '' "$(find "$work/state/drafts" -type f -size +0 -name '*.draft')"
rm "$work/state/settings.json"; mkdir -p "$work/p/.git" "$work/p/deep"; echo here >"$work/p/deep/needle.txt"; echo hay >"$work/p/hay.txt"
want 'the settings are made only when somebody asks' none "$(ls "$work/state/settings.json" 2>/dev/null || echo none)"
printf 'from a pipe' | "$app" - >"$work/app.log" 2>&1 & run=$!
window Untitled; keys ctrl+a; want 'a text from a pipe' 'from a pipe' "$(copied)"
keys ctrl+comma; window settings.json; keys ctrl+a; want 'the settings, with all names' '{|  "theme": "system",|  "dark": "dark",' "$(brief "$(copied | head -3)")"
type '{ "size": 20, "open": "window" '; keys ctrl+s; sleep 1; want 'saved, and used' '{ "size": 20, "open": "window" }' "$(cat "$work/state/settings.json")"
chmod 000 "$work/state/settings.json"; keys ctrl+shift+p; type 'light'; keys Return; sleep 1; chmod 600 "$work/state/settings.json"
want 'settings that cannot be read stay' '{ "size": 20, "open": "window" }' "$(cat "$work/state/settings.json")"
xdotool windowsize --sync "$id" 700 500; sleep 1
kill -9 $run; wait $run 2>/dev/null || true; rm -r "$work/state/drafts"
xdotool set_desktop 0; go "$work/p/hay.txt"; id=$(xdotool search --sync --onlyvisible --name '^hay.txt$' | head -1); xdotool windowfocus --sync "$id"
keys ctrl+p; type 'need'; keys Return; window needle.txt; keys ctrl+a; want 'a file of the same repository by four letters' 'here' "$(copied)"
xdotool windowsize --sync "$id" 640 480; sleep 1; shut; window hay.txt; xdotool windowsize --sync "$id" 640 480; sleep 1; keys ctrl+q; ends
go; window Untitled; want 'a new window is as large as the last one' '640x480' "$(xdotool getwindowgeometry "$id" | sed -n 's/.*Geometry: //p')"
keys ctrl+p; sleep 0.3; keys Return; window needle.txt; keys ctrl+a; want 'the recent files' 'here' "$(copied)"
keys ctrl+q; ends
echo old >"$work/hay.txt"; go --wait "$work/hay.txt"; window hay.txt; type 'new '; sleep 0.3; keys ctrl+shift+p; type 'quit'; keys Return; ends
want 'a command that waits: quit without a save is an error' 'ended with 1, old' "$end, $(cat "$work/hay.txt")"
go --wait "$work/hay.txt"; window hay.txt; keys ctrl+s; sleep 0.5; shut; ends
want 'saved and closed is none' 'ended well, new old' "$end, $(cat "$work/hay.txt")"
want 'a wrong name: no window, a message' "monacula: $work/none: There is no such file." "$("$app" "$work/none" 2>&1 || true)"

# A disk that hangs: all calls for a path with /far/ in it wait while the flag is there.
"${BLOOD_CC:-clang}" -shared -fPIC -o "$work/hang.so" "$(dirname "$0")/hang.c"
export HANG_FLAG="$work/flag" HANG_PATH=/far/
far() { LD_PRELOAD="$work/hang.so" "$app" "$@" >"$work/app.log" 2>&1 & run=$!; }
mkdir "$work/far"; echo slow >"$work/far/slow.txt"; echo well >"$work/well.txt"
far "$work/far/slow.txt" "$work/well.txt"
window slow.txt; window well.txt; type 'B '; touch "$HANG_FLAG"
window slow.txt; type 'A '; sleep 2
kill -9 $run; wait $run 2>/dev/null || true
far "$work/well.txt"
window slow.txt; window well.txt; keys ctrl+a; want 'one file hangs: the draft of another comes' 'B well' "$(copied)"
keys ctrl+s; want 'and that one is saved' 'B well' "$(until_same "$work/well.txt" 'B well')"
window slow.txt; keys ctrl+s; window well.txt; keys ctrl+a; type 'C'; keys ctrl+s; want 'a save that hangs holds up no other' 'C' "$(until_same "$work/well.txt" 'C')"
window slow.txt; keys ctrl+a; want 'the draft of the hanging one comes too' 'A slow' "$(copied)"
rm "$HANG_FLAG"; keys ctrl+s; want 'the disk answers again: saved' 'A slow' "$(until_same "$work/far/slow.txt" 'A slow')"
shut; window well.txt; shut; ends; want 'and it ends well' 'ended well' "$end"

# The same files as tabs of one window.
rm -r "$work/state"; cp "$work/one.before" "$work/one.ts"; echo two >"$work/two.md"; echo hay >"$work/hay.txt"
go "$work/one.ts" "$work/two.md"; window two.md
"$app" "$work/hay.txt"; window hay.txt; want 'tabs: one window for all files' 'hay.txt ' "$(titles)"
keys ctrl+Tab; want 'Ctrl and Tab: the one before' 'two.md ' "$(titles)"
keys ctrl+Tab; want 'and back again' 'hay.txt ' "$(titles)"
xdotool keydown ctrl key --delay 60 Tab Tab; sleep 0.8; xdotool keyup ctrl; sleep 0.2; want 'Ctrl stays down: on to the third one' 'one.ts ' "$(titles)"
keys ctrl+Tab; want 'and that one was used last' 'hay.txt ' "$(titles)"
xdotool key --delay 0 ctrl+1 1 ctrl+2 2 ctrl+3 3 ctrl+1; sleep 0.5
want 'keys at once go to three tabs, each has its mark' '• one.ts ' "$(titles)"
xdotool mousemove --window "$id" 300 50 click 1; sleep 0.3; keys End; type 'mouse'; keys Home shift+End; want 'the mouse: a press, and the keys are in its text' '2twomouse' "$(copied)"
"$app" "$work/one.ts:12"; window 'one.ts'; keys Home shift+End; want 'a file that is open: its tab comes' 'const line12 = 12' "$(copied)"
keys ctrl+w; want 'close asks' '• one.ts ' "$(titles)"; keys Escape; sleep 6
kill -9 $run; wait $run 2>/dev/null || true; go; window 'one.ts'
keys ctrl+2 ctrl+a; want 'killed and started again: the tabs in their order' '2twomouse' "$(copied)"; keys ctrl+3 ctrl+a; want 'with their texts' '3hay' "$(copied)"
keys ctrl+shift+o; sleep 1; want 'a tab gets a window of its own' '• hay.txt • two.md ' "$(titles)"
[ -z "$png" ] || ffmpeg -loglevel error -y -f x11grab -video_size 1440x900 -i "$DISPLAY" -frames:v 1 "${png%.png}-tabs.png"
window 'hay.txt'; shut; keys Down Return; sleep 0.5; window 'two.md'; shut; want 'the window asks once for all' '• two.md ' "$(titles)"
keys Return; ends; want 'and saves all' 'ended well, 1const line1 = 1, 2twomouse, hay' "$end, $(head -1 "$work/one.ts"), $(cat "$work/two.md" "$work/hay.txt" | tr '\n' ',' | sed 's/,/, /; s/,$//')"

# The answer of a question is for what it has named. Another file came since, and has words.
echo b >"$work/two.md"; echo keep >"$work/hay.txt"; rm -r "$work/state"
go "$work/one.ts" "$work/two.md"; window two.md; type 'x'; keys ctrl+shift+w; sleep 0.3
"$app" "$work/hay.txt"; window hay.txt; type 'an hour of work '; keys ctrl+2 Down Return; sleep 1
want 'discard is only for what the question named' '• two.md ' "$(titles)"
keys Return; ends; want 'the new question names both' 'ended well, xb, an hour of work keep' "$end, $(cat "$work/two.md"), $(cat "$work/hay.txt")"

# The tabs of before while the disk hangs, or is away.
rm -r "$work/state"; list() { grep -o '"windows".*' "$work/state/recent.json" | grep -o '[a-z]*\.[a-z]*"' | tr -d '"' | tr '\n' ' '; }
go "$work/far/slow.txt" "$work/well.txt" "$work/hay.txt"; window hay.txt; keys ctrl+1; type 'my '; sleep 1; keys ctrl+shift+p; type 'quit'; keys Return; ends
all='slow.txt well.txt hay.txt '; want 'the list of tabs' "$all" "$(list)"
touch "$HANG_FLAG"; far; window slow.txt; sleep 3; want 'the disk hangs: the draft is in its tab' '• slow.txt ' "$(titles)"; kill -9 $run; wait $run 2>/dev/null || true
want 'killed while the disk hangs: the list is whole' "$all" "$(list)"
far; window slow.txt; sleep 2; rm "$HANG_FLAG"; sleep 1
want 'a slow file with a draft is one tab' "$all" "$(list)"; type 'own '; sleep 0.3; keys ctrl+Home shift+End
want 'and it takes letters' 'own my A slow' "$(copied)"
keys ctrl+z ctrl+s; sleep 0.5; keys ctrl+2; sleep 0.3; keys ctrl+shift+p; type 'quit'; keys Return; ends
mv "$work/far" "$work/away"; go; window well.txt; sleep 2; want 'the folder is away: its file stays in the list' "$all" "$(list)"
kill -9 $run; wait $run 2>/dev/null || true; mv "$work/away" "$work/far"; go; window well.txt; sleep 2; keys ctrl+1; sleep 0.3
want 'the folder is here again: its tab too' 'slow.txt ' "$(titles)"; kill -9 $run; wait $run 2>/dev/null || true

mkfifo "$work/pipe"
want 'a pipe does not hold it up' "monacula: $work/pipe: This is a device or a pipe, not a file." "$(timeout 10 "$app" "$work/pipe" 2>&1 || true)"
want 'a device does not either' 'monacula: /dev/zero: This is a device or a pipe, not a file.' "$(timeout 10 "$app" /dev/zero 2>&1 || true)"
want 'no display: it ends' 'monacula: no window can be opened here' "$(unset DISPLAY; timeout 10 "$app" "$work/one.ts" 2>&1 | tail -1)"
echo "$((steps - bad)) of $steps right"
[ $bad = 0 ]
rm -r "$work"
