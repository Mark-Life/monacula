#!/bin/sh
# app/mac/check.sh APP: does the unpacked app start, type, save just these bytes, and do what its command promises?
# It types into the window in front, through System Events: the terminal needs that right. Do not touch anything.
# With an app of your own open: that one has another name for its door, but the same id. Use a Mac where Monacula is not in use.
set -eu
app=$(cd "$1" && pwd)
command=$app/Contents/Helpers/monacula
work=$app/../check.$$
mkdir -p "$work" && work=$(cd "$work" && pwd -P)
export MONACULA_STATE="$work/state"
mkdir "$work/state"; echo '{ "open": "window" }' >"$work/state/settings.json"
bad=0 steps=0
trap 'pkill -9 -f "^$app/Contents/MacOS/monacula" || true' EXIT
cd "$work"

want() { steps=$((steps + 1)); if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "WRONG $1: wanted '$2', found '$3'"; bad=$((bad + 1)); screencapture -x "$app/../wrong-$steps.png" || true; fi; }
soon() { tries=0; until eval "$1"; do [ $((tries += 1)) -le 100 ] || { echo "      not so: $1"; return 1; }; sleep 0.1; done; }
events() { osascript -e "tell application \"System Events\" to $1"; }
titles() { events 'get name of windows of process "monacula"' 2>/dev/null || true; }
type() { events "keystroke \"$1\""; sleep 0.4; }
key() { events "keystroke \"$1\" using {command down${2:+, $2}}"; sleep 0.4; }
count() { pgrep -f "^$app/Contents/MacOS/monacula" | wc -l | tr -d ' '; }
ended() { to=end$1; shift; if "$@"; then echo 0 >$to; else echo $? >$to; fi; }

codesign --verify --strict "$app" && want 'its signature is whole' 0 $?
want 'the version, with the commit' yes "$("$command" --version | grep -qE '^Monacula [0-9.]+ \([0-9a-f]{7}\+?\)$' && echo yes)"
printf 'one\r\ntwo\r\n' >a.txt
"$command" a.txt; soon 'titles | grep -q a.txt' || true; sleep 1
type 'typed '; key s; soon 'grep -q typed a.txt' || true
want 'typed and saved: just these bytes' "$(printf 'typed one\r\ntwo\r\n' | shasum)" "$(shasum <a.txt)"
screencapture -x "$app/../app.png" || true
i=1; while [ $i -le 5 ]; do echo $i >b$i.txt; "$command" b$i.txt & i=$((i + 1)); done
soon '[ "$(titles | tr , "\n" | wc -l | tr -d " ")" = 6 ]' || true
want 'five starts at once: one app' 1 "$(count)"
want 'with a window each' 6 "$(titles | tr , '\n' | wc -l | tr -d ' ')"
echo old >wait.txt; ended 1 "$command" --wait wait.txt & soon 'titles | grep -q wait.txt' || true; sleep 1
want '--wait: waits' none "$(cat end1 2>/dev/null || echo none)"
type 'new '; key s; sleep 1; key w; soon '[ -e end1 ]' || true
want 'saved and closed' '0, new old' "$(cat end1), $(cat wait.txt)"
printf 'through a pipe' | "$command" -; soon 'titles | grep -q Untitled' || true
want 'a pipe' 1 "$(titles | grep -c Untitled)"
sleep 1; type ' x'; key q; soon '[ "$(count)" = 0 ]' || true
want 'quit asks nothing' 0 "$(count)"
"$command"; soon 'titles | grep -q Untitled' || true
want 'and the text is back' 1 "$(titles | grep -c Untitled)"
key q; soon '[ "$(count)" = 0 ]' || true
echo here >here.txt; touch file; MONACULA_STATE=$work/file "$command" here.txt 2>said & alone=$!
soon 'titles | grep -q here.txt' || true; sleep 1
type 'typed '; key s; soon 'grep -q typed here.txt' || true
want 'no folder for its own things: it says so, and opens the file' "typed here, monacula: $work/file: the app cannot use this folder" "$(cat here.txt), $(sed 's/, so .*//' said)"
key w; key q; soon "! kill -0 $alone 2>/dev/null" || true
echo "$((steps - bad)) of $steps right"
[ $bad = 0 ]
cd /; rm -rf "${work:?}"
