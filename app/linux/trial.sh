#!/bin/bash
# app/linux/trial.sh OLD.tar.gz NEW.tar.gz: a new version that fails in ways that the 9.0.3 of app/update.sh does not: the real program without a screen, and one that hangs before its first line. The old one has to come back each time. About 25 seconds.
set -eu
old=$(realpath "$1") new=$(realpath "$2")
at=$(mktemp -d) name=monacula-linux-x64
trap 'rm -rf "${at:?}"' EXIT
app=$at/$name room=$at/.$name-update
export MONACULA_STATE=$at/state DISPLAY=:no-screen
unset WAYLAND_DISPLAY
number() { "$app/monacula" --version | cut -d' ' -f2; }
was=$(tar -xzOf "$old" $name/lib/monacula | sha256sum)

for bad in 'without a screen' 'hangs'; do
    rm -rf "${app:?}" "${room:?}"
    mkdir -m 700 "$room"; mkdir "$room/new"
    tar -xzf "$new" -C "$at"
    tar -xzf "$old" -C "$room/new"
    to=$(number)
    [ "$bad" != hangs ] || printf '#!/bin/sh\necho $$ >"%s/hung"\nexec sleep 300\n' "$at" >"$app/lib/monacula"
    printf '{"from":"old","to":"%s","by":{"pid":4194305}}' "$to" >"$room/trial"
    SECONDS=0
    "$room/new/$name/lib/monacula" --after-update "$app" 4194305
    [ ! -e "$room/trial" ] && [ "$(cat "$room/failed")" = "$to" ] || { echo "WRONG $bad: nobody says that $to has failed"; exit 1; }
    [ "$(sha256sum <"$app/lib/monacula")" = "$was" ] || { echo "WRONG $bad: the old one is not back"; exit 1; }
    if [ -e "$at/hung" ] && kill -0 "$(cat "$at/hung")" 2>/dev/null; then echo "WRONG $bad: it runs on"; exit 1; fi
    echo "ok    $bad: $(number) is back in place of $to after $SECONDS s"
done
