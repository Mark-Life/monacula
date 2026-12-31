#!/bin/sh
# app/linux/check.sh FOLDER: does the unpacked app do what its command promises? One app for all starts, --wait, pipe, git, the dialogs of the desktop, "Open With".
# Needs what app/check.sh needs, and dbus-daemon, python3-dbus, python3-gi, git.
set -eu
folder=$(cd "$1" && pwd) here=$(cd "$(dirname "$0")/.." && pwd)
app=$folder/monacula
work=$here/../.deps/linux-check/$$
mkdir -p "$work/bin" "$work/home" && work=$(cd "$work" && pwd)
unset WAYLAND_DISPLAY XAUTHORITY MONACULA_STATE XDG_STATE_HOME XDG_CONFIG_HOME XDG_DATA_HOME DBUS_SESSION_BUS_ADDRESS GIT_EDITOR VISUAL EDITOR
export HOME="$work/home" XDG_RUNTIME_DIR="$work"
Xvfb -displayfd 3 -screen 0 1440x900x24 -nolisten tcp 3>"$work/screen" >"$work/x.log" 2>&1 &
server=$!
manager= portal= bus= bad=0 steps=0
number() { pgrep -xf "$folder/lib/monacula --door" || true; }
trap 'kill $(number) $portal $bus $manager $server 2>/dev/null || true; wait' EXIT
until grep -q . "$work/screen" 2>/dev/null; do kill -0 $server; sleep 0.1; done
export DISPLAY=:$(cat "$work/screen")
openbox --startup "touch $work/ready" >/dev/null 2>&1 &
manager=$!
until [ -e "$work/ready" ]; do kill -0 $manager; sleep 0.1; done
cd "$work"

want() { steps=$((steps + 1)); if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "WRONG $1: wanted '$2', found '$3'"; bad=$((bad + 1)); fi; }
# True within ten seconds?
soon() { tries=0; until eval "$1"; do [ $((tries += 1)) -le 100 ] || { echo "      not so: $1"; return 1; }; sleep 0.1; done; }
front() { xdotool getactivewindow getwindowname 2>/dev/null || true; }
window() { soon '[ "$(front)" = "'"$1"'" ]' || xdotool search --onlyvisible --name "$1" windowactivate --sync || true; sleep 0.3; }
keys() { xdotool key --clearmodifiers --delay 30 "$@"; sleep 0.2; }
type() { xdotool type --clearmodifiers --delay 12 -- "$1"; sleep 0.3; }
command() { keys ctrl+shift+p; type "$1"; keys Return; }
# Runs it, and writes how it ended into the file end1, end2 ...
ended() { to=end$1; shift; if "$@"; then echo 0 >$to; else echo $? >$to; fi; }
quit() { command quit; soon '[ -z "$(number)" ]' || true; }

want 'its version, with the commit' yes "$("$app" --version | grep -qE '^Monacula [0-9.]+ \([0-9a-f]{7}\+?\)$' && echo yes)"
want 'a wrong name' 'monacula: nothing.txt: No such file or directory' "$("$app" nothing.txt 2>&1 || true)"

all= i=1
while [ $i -le 10 ]; do echo "text $i" >"many$i.txt"; "$app" "many$i.txt" & all="$all $!"; i=$((i + 1)); done
code=0; for p in $all; do wait $p || code=$?; done
want 'ten starts at once: each ends well' 0 $code
want 'one app' 1 "$(number | wc -l)"
many() { xdotool search --onlyvisible --name '^many[0-9]*.txt$' 2>/dev/null | wc -l; }
soon '[ $(many) = 10 ]' || true
want 'ten windows' 10 "$(many)"
"$app" many3.txt; window many3.txt; "$app" many4.txt; soon '[ "$(front)" = many4.txt ]' || true
want 'a file that is open comes to the front' many4.txt "$(front)"
echo a >a.txt; echo d >data.txt; "$app" a.txt; window a.txt; "$app" data.txt; window data.txt
"$app" a.txt; soon '[ "$(front)" = a.txt ]' || true; type A; keys ctrl+s; soon 'grep -q A a.txt' || true
want 'a.txt, not data.txt' 'Aa, d' "$(cat a.txt), $(cat data.txt)"
mkdir x y; echo x >x/mod.rs; echo y >y/mod.rs; "$app" x/mod.rs; window mod.rs; "$app" y/mod.rs; sleep 1
"$app" x/mod.rs; sleep 0.5; type A; keys ctrl+s; soon 'grep -q A x/mod.rs && [ "$(front)" = mod.rs ]' || true
want 'of two files with one name the right one' 'Ax, y, mod.rs' "$(cat x/mod.rs), $(cat y/mod.rs), $(front)"
want '--wait without a file' 'monacula: --wait: for which file?' "$("$app" --wait 2>&1 || true)"
/usr/bin/python3 -c 'import os, socket, sys; os.chdir(sys.argv[1]); s = socket.socket(socket.AF_UNIX); s.connect("door"); s.sendall(b"\x05\0\0\0\0\0\0\0f/x\0\0"); s.recv(1)' "$HOME/.local/state/monacula"
echo after >after.txt; "$app" after.txt; soon '[ "$(front)" = after.txt ]' || true
want 'a request that makes no sense holds up no other' after.txt "$(front)"
printf 'through a pipe' | "$app" -; soon 'front | grep -q Untitled' || true
want 'a pipe' '• Untitled' "$(front)"
command close; keys Down Return; soon '! front | grep -q Untitled' || true

echo old >wait.txt; ended 1 "$app" --wait wait.txt &
window wait.txt; type 'new '; keys ctrl+s; soon 'grep -q new wait.txt' || true; [ ! -e end1 ] || echo 'it did not wait'; keys ctrl+w; soon '[ -e end1 ]' || true
want '--wait: saved and closed, the others stay open' '0, new old, 1' "$(cat end1), $(cat wait.txt), $(number | wc -l)"
git init -q repo; git -C repo -c user.name=a -c user.email=a@example.com commit -q --allow-empty -m 'old words'
ended 2 git -C repo -c user.name=a -c user.email=a@example.com -c core.editor="'$app' --wait" commit -q --allow-empty --amend 2>git.log &
window COMMIT_EDITMSG; type 'mine: '; keys ctrl+s; sleep 0.5; keys ctrl+w; soon '[ -e end2 ]' || true
want 'git commit with it' '0, mine: old words' "$(cat end2), $(git -C repo log -1 --format=%s)"
ended 3 "$app" --wait wait.txt &
window wait.txt; type 'lost '; quit; soon '[ -e end3 ]' || true
want '--wait: quit without a save is an error' '1, new old' "$(cat end3), $(cat wait.txt)"
sleep 0.5; "$app" many1.txt; window '• wait.txt' ; want 'that text is back' '• wait.txt' "$(front)"; command close; keys Down Return

window many1.txt; keys ctrl+o ctrl+a; type "$work/many2.txt"; keys Return; soon '[ "$(front)" = many2.txt ]' || true
want 'without a desktop: a box for the path' many2.txt "$(front)"; quit

export DBUS_SESSION_BUS_ADDRESS="unix:path=$work/bus"
dbus-daemon --session --nofork --address="$DBUS_SESSION_BUS_ADDRESS" >bus.log 2>&1 & bus=$!
soon '[ -S bus ]'
printf picked >'pick ä%20.txt'
/usr/bin/python3 "$here/fake_portal.py" "$work/pick ä%20.txt" - "$work/saved here.txt" "?" - "$work/later.txt" >portal.log 2>&1 & portal=$!
soon 'grep -q ready portal.log'
"$app" many1.txt; window many1.txt; keys ctrl+o; sleep 1.5
want 'the dialog of the desktop opens a file' 1 "$(xdotool search --onlyvisible --name '^pick' | wc -l)"
"$app" many1.txt; soon '[ "$(front)" = many1.txt ]' || true; keys ctrl+o; sleep 1.5; type 'x'; want 'Cancel does nothing' '• many1.txt' "$(front)"
keys ctrl+shift+s; soon '[ -s "saved here.txt" ]' || true
want 'and saves one' 'xtext 1, text 1' "$(cat 'saved here.txt'), $(cat many1.txt)"
want 'with the folder and the name of the file' "OpenFile $work|OpenFile $work|SaveFile many1.txt|" "$(grep File portal.log | tr '\n' '|')"
# The answer "Save" to the question at the close, and then another window asks for something.
printf 1 | "$app" -; soon 'front | grep -q Untitled' || true; keys ctrl+w Return; sleep 1
"$app" many2.txt; window many2.txt; keys ctrl+o; sleep 1
xdotool search --onlyvisible --name Untitled windowactivate --sync; sleep 0.3; keys ctrl+s; soon '[ -s later.txt ]' || true; sleep 0.5
want 'a save that was given up closes nothing later' '1, 1' "$(cat later.txt), $(xdotool search --onlyvisible --name '^later.txt$' | wc -l)"
quit

echo here >here.txt; touch file; (MONACULA_STATE=$work/file exec "$app" here.txt) 2>said & alone=$!
window here.txt; type 'typed '; keys ctrl+s; soon 'grep -q typed here.txt' || true
want 'no folder for its own things: it says so, and opens the file' "typed here, monacula: $work/file: the app cannot use this folder" "$(cat here.txt), $(sed 's/, so .*//' said)"
keys ctrl+w; wait $alone || echo "WRONG it ended with $?"

entry=$HOME/.local/share/applications/io.github.mark-life.monacula.desktop
want 'nothing is registered by itself' none "$(ls "$entry" 2>/dev/null || echo none)"
"$app" --register 2>said; want '--register' 'Monacula is in "Open With" of this user now' "$(sed 's/\..*//' said)"
want 'the entry starts this command' "Exec=\"$app\" %F" "$(grep Exec= "$entry")"
if which desktop-file-validate >/dev/null; then want 'and has no mistake' '' "$(desktop-file-validate "$entry")"; fi
"$app" --unregister 2>said; want '--unregister' none "$(ls "$entry" 2>/dev/null || echo none)"
want 'the notices of others' 2 "$(ls "$folder/licenses" | grep -cE '^(Blood-THIRD-PARTY-NOTICES|UNICODE-LICENSE).txt$')"
echo "$((steps - bad)) of $steps right"
[ $bad = 0 ]
cd /; rm -rf "${work:?}"
