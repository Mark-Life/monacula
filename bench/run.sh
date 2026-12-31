#!/bin/sh
# bench/run.sh "APP|PLAN" ... : one window at a time, at most 60 s each. Fails if one of them fails. macOS only.
# PROBE_CPU_MS and PROBE_GPU_MS make each frame heavier. FILE and STREAM name the texts;
# with VIEW=changes the old and the new one, or FILE a patch.
set -u
ok() {
    ioreg -n Root -d1 | grep -q '"IOConsoleLocked" = No' || { echo "the screen is locked"; return 1; }
    pmset -g batt | grep -q "AC Power" && return 0
    [ "$(pmset -g batt | grep -o '[0-9]*%' | tr -d %)" -ge 40 ] || { echo "the battery is under 40%"; return 1; }
}
bad=0
FILE=${FILE:-docs/sample/queue.ts}
for spec in "$@"; do
    ok || exit 1
    app=${spec%%|*} plan=${spec#*|}
    echo "== $app"
    pmset -g batt | sed -n 's/^Now drawing from \(.*\)/N	\1/p; s/.*	\([0-9]*%\);.*/N	battery \1/p'
    "$app" "$plan" "$FILE" ${STREAM:+"$STREAM"} </dev/null &
    p=$!
    (
        sleep 60 &
        s=$!
        trap 'kill $s; exit' TERM
        wait $s
        kill -9 $p
    ) >/dev/null 2>&1 &
    k=$!
    wait $p || { echo "== exit $?"; bad=1; }
    kill $k 2>/dev/null
    wait $k 2>/dev/null
done
exit $bad
