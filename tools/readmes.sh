#!/bin/sh
# tools/readmes.sh FOLDER: opens the programs with a window that tools/readmes.ts has built there. An empty window is a mistake.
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
for p in view editor diff_view markdown window diff_window markdown_window chat; do
    [ -x "$out/${p}_readme_md_0" ] || continue
    case $p in window) set -- "$work/a.ts" ;; markdown_window) set -- "$work/a.md" ;; *) set -- ;; esac
    "$out/${p}_readme_md_0" "$@" >"$work/$p.log" 2>&1 &
    app=$!
    window= tries=0
    until [ -n "$window" ] || [ $((tries += 1)) -gt 50 ] || ! kill -0 $app 2>/dev/null; do
        sleep 0.2
        window=$(xdotool search --onlyvisible --pid $app 2>/dev/null | head -1) || true
    done
    if [ -z "$window" ]; then echo "WRONG $p: no window"; bad=1; head -3 "$work/$p.log"; wait $app || true; app=; continue; fi
    sleep 1
    ffmpeg -loglevel error -y -f x11grab -window_id "$window" -i "$DISPLAY" -frames:v 1 "$out/$p.png"
    colors=$(ffmpeg -loglevel error -i "$out/$p.png" -f rawvideo -pix_fmt rgb24 - | od -An -v -tx1 -w3 | sort -u | wc -l)
    if [ "$colors" -gt 40 ]; then echo "ok    $p: $colors colors"; else echo "WRONG $p: an empty window, $colors colors"; bad=1; fi
    kill $app; wait $app 2>/dev/null || true
    app=
done
rm -r "$work"
exit $bad
