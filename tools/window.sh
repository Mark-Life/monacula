#!/bin/sh
# tools/window.sh DEMO [PNG]: do keys, mouse, wheel and clipboard do the right thing in a window on Linux?
# Starts an X server of its own without a screen, so it does not touch yours. All answers come through the clipboard.
# Needs Xvfb, xmodmap, xprop, openbox, xdotool, xclip, ffmpeg and a Vulkan driver; the one of Mesa that needs no graphics card is enough.
set -eu
demo=$1 png=${2:-}
# A folder for each run, so that two at once do not mix. It stays when something is wrong.
work=$(cd "$(dirname "$0")/.." && pwd)/.deps/window/$$
mkdir -p "$work"
unset WAYLAND_DISPLAY XAUTHORITY
Xvfb -displayfd 3 -screen 0 1440x900x24 -nolisten tcp 3>"$work/screen" >"$work/x.log" 2>&1 &
server=$!
app= manager= bad=0 steps=0
trap 'kill $app $manager $server 2>/dev/null || true; wait' EXIT
# The server takes a free number and writes it when it is ready.
until grep -q . "$work/screen" 2>/dev/null; do kill -0 $server; sleep 0.1; done
export DISPLAY=:$(cat "$work/screen")
# The mouse is for the program alone: openbox would move the window with Alt and a click.
printf '<openbox_config xmlns="http://openbox.org/3.4/rc"><keyboard/><mouse/></openbox_config>' >"$work/openbox.xml"
openbox --config-file "$work/openbox.xml" >/dev/null 2>&1 &
manager=$!
until xprop -root _NET_SUPPORTING_WM_CHECK 2>/dev/null | grep -q '#'; do kill -0 $manager; sleep 0.1; done

# A key of its own for the letter: xdotool would change the keyboard for each one, too fast to be read right every time.
xmodmap -e 'keycode 94 = eacute Eacute'

i=1; : >"$work/lines.ts"
while [ $i -le 400 ]; do echo "const line$i = $i" >>"$work/lines.ts"; i=$((i + 1)); done
"$demo" "$work/lines.ts" >"$work/app.log" 2>&1 &
app=$!
window= tries=0
until [ -n "$window" ]; do
    [ $((tries += 1)) -le 100 ] || { echo 'no window'; exit 1; }
    kill -0 $app
    sleep 0.2
    window=$(xdotool search --onlyvisible --name '^Monacula$' 2>/dev/null | head -1)
done
sleep 2
xdotool windowactivate --sync "$window" 2>/dev/null || true

keys() { xdotool key --clearmodifiers --delay 30 "$@"; sleep 0.15; }
type() { xdotool type --delay 30 -- "$1"; sleep 0.15; }
go() { xdotool mousemove --window "$window" "$1" "$2"; }
click() { go "$1" "$2"; sleep 0.05; xdotool click --repeat "${3:-1}" --delay 60 1; sleep 0.15; }
put() { printf %s "$1" | xclip -selection clipboard -i >/dev/null 2>&1; sleep 0.1; }
copied() { put 'nothing was copied'; keys "${1:-ctrl+c}"; timeout 3 xclip -selection clipboard -o || echo 'no answer'; }
# All of the editor, line breaks as |.
all() { keys ctrl+a; copied | tr '\n' '|'; }
# want NAME EXPECTED FOUND
want() {
    steps=$((steps + 1))
    if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "WRONG $1: wanted '$2', found '$3'"; bad=$((bad + 1)); fi
}
fresh() { keys ctrl+a BackSpace; }

fresh
type 'let Ab = {[(<"é'; want 'typed text, and what closes it' 'let Ab = {[(<"é")]}' "$(all)"
fresh; type 'one two three'
keys ctrl+shift+Left; want 'Ctrl, Shift and Left select a word' three "$(copied)"
keys ctrl+Left Home shift+End; want 'Home, Shift and End select the line' 'one two three' "$(copied)"
keys End ctrl+BackSpace; want 'Ctrl and Backspace' 'one two ' "$(all)"
keys ctrl+z; want 'Ctrl and Z' 'one two three' "$(all)"
keys ctrl+y; want 'Ctrl and Y' 'one two ' "$(all)"
keys ctrl+z ctrl+shift+z; want 'Ctrl, Shift and Z' 'one two ' "$(all)"
keys ctrl+Home ctrl+Delete; want 'Ctrl and Delete' ' two ' "$(all)"
fresh; type '  a'; keys Return; type b; keys Tab; type c; want 'Enter keeps the indent, Tab goes to the next stop' '  a|  b c' "$(all)"
keys ctrl+Home shift+Down; want 'Ctrl and Home, Shift and Down' '  a|' "$(copied | tr '\n' '|')"
keys ctrl+End shift+Up; want 'Ctrl and End, Shift and Up' '|  b c' "$(copied | tr '\n' '|')"
fresh; put '日本 한국 👩‍💻'; keys ctrl+v; want 'paste' '日本 한국 👩‍💻' "$(all)"
keys BackSpace; put gone; keys shift+Insert; want 'Shift and Insert' gone "$(all)"
want 'Ctrl and X copies' gone "$(keys ctrl+a; copied ctrl+x)"; type z; want 'Ctrl and X deletes' z "$(all)"

eval "$(xdotool getwindowgeometry --shell "$window")"
wide=$((WIDTH / 3)) top=$((34 + 8))
# The editor: letters are 7.2 points wide, lines 18 high, and the text starts after 6 letters and 4 points.
at() { echo $((2 * wide + 2 + 47 + $1 * 72 / 10)) $((top + 9 + $2 * 18)); }
fresh; type 'const a'; keys ctrl+a; want 'Ctrl, Shift and C: plain text here' 'const a' "$(copied ctrl+shift+c)"
fresh; type 'one two one'; keys ctrl+f; type two; keys Escape; want 'Ctrl and F finds a word, Escape ends it' two "$(copied)"

fresh; type 'alpha beta'; keys Return; type 'gamma delta'
click $(at 2 0) 2; want 'double click' alpha "$(copied)"
click $(at 2 1) 3; want 'triple click' 'gamma delta' "$(copied)"
click $(at 0 0); xdotool keydown shift; click $(at 5 1); xdotool keyup shift; want 'Shift and click' 'alpha beta|gamma' "$(copied | tr '\n' '|')"
go $(at 6 0); xdotool mousedown 1; sleep 0.1; go $(at 8 0); sleep 0.1; go $(at 10 0); sleep 0.1; xdotool mouseup 1; sleep 0.1
want 'drag' beta "$(copied)"

fresh; type 'ab ab'; keys Return; type 'ab ab'
click $(at 0 0); xdotool keydown alt; click $(at 0 1); xdotool keyup alt; type x; want 'Alt and a click: one more cursor' 'xab ab|xab ab' "$(all)"
keys ctrl+z; want 'one Ctrl and Z for all cursors' 'ab ab|ab ab' "$(all)"
click $(at 1 0); keys ctrl+d ctrl+d ctrl+d; type cd; want 'Ctrl and D: the next same word' 'cd cd|cd ab' "$(all)"
click $(at 0 0); keys ctrl+alt+Down; type y; want 'Ctrl, Alt and Down' 'ycd cd|ycd ab' "$(all)"
go $(at 1 0); xdotool keydown alt keydown shift mousedown 1; sleep 0.1; go $(at 2 1); sleep 0.1; go $(at 3 1); sleep 0.1; xdotool mouseup 1 keyup shift keyup alt; sleep 0.1
keys BackSpace; want 'Alt, Shift and a drag select columns' 'y cd|y ab' "$(all)"
click $(at 0 0); keys alt+Down; want 'Alt and Down moves the line' 'y ab|y cd' "$(all)"
click $(at 0 0); keys ctrl+slash; want 'Ctrl and slash' '// y ab|y cd' "$(all)"

first() { click 100 $((top + 45)) 3; copied; }
want 'third line of the file' 'const line3 = 3' "$(first)"
xdotool click --repeat 4 --delay 40 5; sleep 0.3
line=$(first); row=$(echo "$line" | sed 's/const line\([0-9]*\) .*/\1/')
[ "${row:-0}" -gt 5 ] && [ "${row:-0}" -lt 60 ] && line=further
want "wheel down, 4 steps, to line $row" further "$line"
xdotool click --repeat 9 --delay 40 4; sleep 0.3
want 'wheel up' 'const line3 = 3' "$(first)"
keys ctrl+End; click 100 $((HEIGHT - 35)) 3; want 'Ctrl and End in the file' 'const line400 = 400' "$(copied)"

colour() { ffmpeg -loglevel error -f x11grab -video_size 1x1 -i "$DISPLAY+300,800" -frames:v 1 -f rawvideo -pix_fmt rgb24 - | od -An -tx1; }
click $(at 0 0)
dark=$(colour); keys ctrl+t; light=$(colour)
[ "$dark" != "$light" ] && light=other
want 'Ctrl and T: another theme' other "$light"
keys ctrl+shift+t; want 'and back' "$dark" "$(colour)"

xdotool windowsize --sync "$window" 900 600 2>/dev/null; sleep 0.5
click 700 300; fresh; type small; want 'typing after the window changed its size' small "$(all)"
[ -z "$png" ] || ffmpeg -loglevel error -y -f x11grab -video_size 1440x900 -i "$DISPLAY" -frames:v 1 "$png"
kill -0 $app
echo "$((steps - bad)) of $steps right"
[ $bad = 0 ]
rm -r "$work"
