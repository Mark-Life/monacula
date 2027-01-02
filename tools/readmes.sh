#!/bin/sh
# tools/readmes.sh FOLDER: opens the programs with a window that tools/readmes.ts has built there. A window without the text of the program is a mistake: some dots have to be in a color that only our package draws there.
# On Linux, in an X server of its own without a screen: Xvfb, openbox, xdotool, ffmpeg. The pictures stay in FOLDER.
set -eu
cd "$(dirname "$0")/.."
out=$1
bad=0
work=$PWD/.deps/readmes.run
rm -rf "$work"
mkdir -p "$work"
rules='<mouse/>'
. tools/screen.sh
# The sample for the programs that take a file: a copy, for an editor may write.
cp docs/sample/queue.ts "$work/a.ts"
cp docs/sample/answer.md "$work/a.md"
for p in view editor diff_view markdown letters window diff_window markdown_window chat; do
    [ -x "$out/${p}_readme_md_0" ] || continue
    # Of colors/theme.blood: the word `let`, a call, words of a page. Carets and buttons have other colors.
    case $p in markdown) ink='35 38 45' ;; letters) ink='235 235 236' ;; markdown_window) ink='217 221 230' ;; chat) ink='127 180 255' ;; *) ink='199 155 242' ;; esac
    case $p in window) set -- "$work/a.ts" ;; markdown_window) set -- "$work/a.md" ;; *) set -- ;; esac
    "$out/${p}_readme_md_0" "$@" >"$work/$p.log" 2>&1 &
    app=$!
    window= tries=0
    until [ -n "$window" ] || [ $((tries += 1)) -gt 50 ] || ! kill -0 $app 2>/dev/null; do
        sleep 0.2
        window=$(xdotool search --onlyvisible --pid $app 2>/dev/null | head -1) || true
    done
    if [ -z "$window" ]; then echo "WRONG $p: no window"; bad=1; head -3 "$work/$p.log"; wait $app || true; app=; continue; fi
    # The first picture of a fresh machine can take seconds: the driver has no shaders yet.
    dots=0 tries=0
    until [ "$dots" -ge 5 ] || [ $((tries += 1)) -gt 60 ]; do
        sleep 0.5
        ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 -window_id "$window" -i "$DISPLAY" -frames:v 1 "$out/$p.png"
        # Thin letters reach their full color in few dots.
        dots=$(ffmpeg -loglevel error -i "$out/$p.png" -f rawvideo -pix_fmt rgb24 - | od -An -v -tu1 -w3 | awk -v ink="$ink" 'BEGIN { split(ink, a) } { for (i = 1; i <= 3; i++) if ($i - a[i] > 40 || a[i] - $i > 40) next; n++ } END { print n + 0 }')
    done
    if [ "$dots" -ge 5 ]; then echo "ok    $p: $dots dots in the color of its text"; else echo "WRONG $p: its text is not there, $dots dots in the color $ink"; bad=1; fi
    kill $app; wait $app 2>/dev/null || true
    app=
done
rm -r "$work"
exit $bad
