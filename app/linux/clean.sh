#!/bin/sh
# app/linux/clean.sh Monacula-linux-x64.tar.gz: does it start in a Debian 13 where nothing is installed, and before that say what is missing?
# Needs docker, Xvfb, openbox, xdotool, and qemu-x86_64 for the old processor.
set -eu
work=$(cd "$(dirname "$0")/../.." && pwd)/.deps/clean/$$
mkdir -p "$work/home" "$work/out"
tar -C "$work" -xzf "$1"
box= manager= bad=0
unset WAYLAND_DISPLAY XAUTHORITY
Xvfb -displayfd 3 -screen 0 1440x900x24 -nolisten tcp -ac 3>"$work/screen" >"$work/x.log" 2>&1 &
server=$!
trap '[ -z "$box" ] || docker rm -f "$box" >/dev/null; kill $manager $server 2>/dev/null || true' EXIT
until grep -q . "$work/screen" 2>/dev/null; do kill -0 $server; sleep 0.1; done
export DISPLAY=:$(cat "$work/screen")
openbox --startup "touch $work/ready" >/dev/null 2>&1 &
manager=$!
until [ -e "$work/ready" ]; do kill -0 $manager; sleep 0.1; done
# The screen and shared memory of this machine, all else of the container.
box=$(docker run -d --ipc=host -v /tmp/.X11-unix:/tmp/.X11-unix -v "$work:/work" -e DISPLAY -e HOME=/work/home -w /work debian:13 sleep 1000)
inside() { docker exec "$box" "$@"; }
want() { if printf '%s' "$2" | grep -qF -- "$3"; then echo "ok    $1"; else echo "WRONG $1: no '$3' in it"; bad=1; fi; }
install() { inside sh -c "DEBIAN_FRONTEND=noninteractive apt-get install -qy --no-install-recommends $(printf '%s\n' "$1" | sed -n 's/^  sudo apt install//p')" >"$work/out/apt.log" 2>&1 || { tail "$work/out/apt.log"; exit 1; }; }

if which qemu-x86_64 >/dev/null; then
    said=$(qemu-x86_64 -cpu Nehalem "$work/monacula-linux-x64/monacula" 2>&1 || true); echo "$said"
    want 'an old processor' "$said" 'needs AVX2'
else echo 'not run: an old processor, no qemu-x86_64'; fi
inside apt-get update -q >/dev/null
printf 'one\ntwo\n' >"$work/a.txt"
said=$(inside /work/monacula-linux-x64/monacula a.txt 2>&1 || true); echo "$said"
want 'libraries are missing: it names them' "$said" 'libharfbuzz.so.0'
install "$said"
said=$(inside /work/monacula-linux-x64/monacula a.txt 2>&1 || true); echo "$said"
want 'no driver: it says so' "$said" 'mesa-vulkan-drivers'
install "$said"
inside /work/monacula-linux-x64/monacula a.txt || bad=1
inside /work/monacula-linux-x64/monacula --version
tries=0; until xdotool search --onlyvisible --name '^a.txt$' windowactivate --sync 2>/dev/null; do [ $((tries += 1)) -le 50 ] || { echo 'WRONG no window'; exit 1; }; sleep 0.2; done
sleep 1; xdotool type --delay 20 'typed '; xdotool key ctrl+s; sleep 1
ffmpeg -loglevel error -y -f x11grab -video_size 1440x900 -i "$DISPLAY" -frames:v 1 "$work/out/clean.png" || true
want 'a window: typed and saved' "$(cat "$work/a.txt" | tr '\n' '|')" 'typed one|two|'
inside chown -R "$(id -u)" /work
cp "$work/out/clean.png" "$(dirname "$1")/" 2>/dev/null || true
exit $bad
