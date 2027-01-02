#!/bin/sh
# app/mac/check.sh APP: does the unpacked app start, type, save just these bytes, and do what its command promises?
# It types into the window in front, through System Events: the terminal needs that right. Do not touch anything.
# HANDS=1: into a copy of it that presses its own keys, see hands.sh. That needs no right, so it also runs over ssh.
# With an app of your own open: that one has another name for its door, but the same id. Use a Mac where Monacula is not in use.
set -eu
app=$(cd "$1" && pwd) shots=$(cd "$1/.." && pwd)
command=$app/Contents/Helpers/monacula
work=$app/../check.$$
mkdir -p "$work" && work=$(cd "$work" && pwd -P)
export MONACULA_STATE="$work/state"
if [ "${HANDS:-}" = 1 ]; then
    hands=$(cd "$(dirname "$0")" && pwd)/hands.sh
    ditto "$app" "$work/Monacula.app"
    app=$work/Monacula.app command=$app/Contents/Helpers/monacula
    sh "$hands" into "$app" "$work/hands"
    export DYLD_INSERT_LIBRARIES="$work/hands/hands.dylib" MONACULA_HANDS="$work/hands"
    ask() { sh "$hands" ask "$work/hands" "$@"; }
    titles() { ask titles && echo || true; }
    type() { ask type "$1"; sleep 0.4; }
    key() { ask press "mod+$1"; sleep 0.4; }
    picture() { ask picture "$1" || true; }
else
    events() { osascript -e "tell application \"System Events\" to $1"; }
    titles() { events 'get name of windows of process "monacula"' 2>/dev/null || true; }
    type() { events "keystroke \"$(printf %s "$1" | sed 's/"/\\&/g')\""; sleep 0.4; }
    key() { events "keystroke \"$1\" using {command down}"; sleep 0.4; }
    picture() { screencapture -x "$1" || true; }
fi
mkdir "$work/state"; echo '{ "open": "window" }' >"$work/state/settings.json"
bad=0 steps=0 ended=no
leave() {
    pkill -9 -f "^$app/Contents/MacOS/monacula" || true
    cd /
    if [ "${HANDS:-}" = 1 ]; then
        # Or macOS would still know the copy that presses its own keys, and could take it for the app.
        /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -u "$app" || true
        rm -rf "${work:?}/Monacula.app"
    fi
    [ $bad != 0 ] || [ $ended = no ] || rm -rf "${work:?}"
}
trap leave EXIT
trap 'exit 1' HUP INT TERM
cd "$work"

want() { steps=$((steps + 1)); if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "WRONG $1: wanted '$2', found '$3'"; bad=$((bad + 1)); picture "$shots/wrong-$steps.png"; fi; }
soon() { tries=0; until eval "$1"; do [ $((tries += 1)) -le 100 ] || { echo "      not so: $1"; return 1; }; sleep 0.1; done; }
count() { pgrep -f "^$app/Contents/MacOS/monacula" | wc -l | tr -d ' '; }
ended() { to=end$1; shift; if "$@"; then echo 0 >$to; else echo $? >$to; fi; }

codesign --verify --strict "$app" && want 'its signature is whole' 0 $?
want 'the version, with the commit' yes "$("$command" --version | grep -qE '^Monacula [0-9.]+ \([0-9a-f]{7}\+?\)$' && echo yes)"
printf 'one\r\ntwo\r\n' >a.txt
"$command" a.txt; soon 'titles | grep -q a.txt' || true; sleep 1
type 'typed '; key s; soon 'grep -q typed a.txt' || true
want 'typed and saved: just these bytes' "$(printf 'typed one\r\ntwo\r\n' | shasum)" "$(shasum <a.txt)"
picture "$shots/app.png"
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
# macOS refuses to start an app that has ended just now.
there=0
for i in 1 2 3 4 5 6; do
    "$command"; if soon 'titles | grep -q .'; then there=$((there + 1)); fi
    key q & soon '[ "$(count)" = 0 ]' || true
done
wait
want 'started right after it has quit: it is there each time' 6 $there
echo here >here.txt; touch file; MONACULA_STATE=$work/file "$command" here.txt 2>said & alone=$!
soon 'titles | grep -q here.txt' || true; sleep 1
type 'typed '; key s; soon 'grep -q typed here.txt' || true
want 'no folder for its own things: it says so, and opens the file' "typed here, monacula: $work/file: the app cannot use this folder" "$(cat here.txt), $(sed 's/, so .*//' said)"
key w; key q; soon "! kill -0 $alone 2>/dev/null" || true

# The same as tabs of one window.
rm -rf state/*
"$command" b1.txt b2.txt b3.txt; soon 'titles | grep -q b3.txt' || true; sleep 1
want 'tabs: one window for three files' b3.txt "$(titles)"
for i in 1 2 3; do key $i; type "x$i "; done
want 'typed in all three, and nothing is saved' '1 2 3' "$(cat b1.txt b2.txt b3.txt | xargs)"
sleep 6; pkill -9 -f "^$app/Contents/MacOS/monacula"; soon '[ "$(count)" = 0 ]' || true
"$command"; soon 'titles | grep -q b3.txt' || true; sleep 1
for i in 1 2 3; do key $i; key s; done; soon 'grep -q x3 b3.txt' || true
want 'killed and started again: each tab has its text' 'x1 1 x2 2 x3 3' "$(cat b1.txt b2.txt b3.txt | xargs)"
key ,; soon 'titles | grep -q settings.json' || true; sleep 1
key a; type '{ "size": 20, "open": "window" '; key s; soon 'grep -q window state/settings.json' || true
want 'the settings are saved' '{ "size": 20, "open": "window" }' "$(cat state/settings.json)"
sleep 1; "$command" a.txt; soon 'titles | grep -q a.txt' || true
want 'and used: the next file has its own window' 2 "$(titles | tr , '\n' | wc -l | tr -d ' ')"
picture "$shots/tabs.png"
key q; soon '[ "$(count)" = 0 ]' || true
want 'and it ends' 0 "$(count)"
echo "$((steps - bad)) of $steps right"
ended=yes
[ $bad = 0 ]
