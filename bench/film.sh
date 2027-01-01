#!/bin/sh
# bench/film.sh BENCH FILM: films a chat whose answers arrive, 10 s with 60 pictures a second, and looks in it for flicker and jumps with bench/frames.ts.
# BENCH: what bench/build.sh has made. FILM: a file of 1.6 GB, which stays. RATE, ANSWERS, UP, LIMIT, WRAP: see bench/answers.blood.
# Linux, in an X server of its own. Needs Xvfb, openbox, xdotool, ffmpeg and bun.
set -eu
bench=$(realpath "$1") film=$(realpath -m "$2")
cd "$(dirname "$0")/.."
mkdir -p .deps/film
work=$(mktemp -d "$PWD/.deps/film/XXXXXX") rules=
. tools/screen.sh
VIEW=answers SECONDS=14 "$bench" stream docs/sample/answer.md docs/sample/fix.md >"$work/times.txt" 2>"$work/err" &
run=$!
w=
until [ -n "$w" ]; do kill -0 $run; sleep 0.1; w=$(xdotool search --onlyvisible --pid $run 2>/dev/null | head -1) || true; done
eval "$(xdotool getwindowgeometry --shell "$w")"
xdotool mousemove 1439 899
sleep 2
ffmpeg -loglevel error -y -f x11grab -framerate 60 -video_size "${WIDTH}x$HEIGHT" -i "$DISPLAY+$X,$Y" -t 10 -f rawvideo -pix_fmt bgr0 "$film"
mode=
if [ "${UP:-0}" = 1 ]; then mode=still; fi
bun bench/frames.ts "$film" "$WIDTH" "$HEIGHT" $mode
