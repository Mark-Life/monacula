#!/bin/sh
# bench/all.sh [OUT.md]: the tables of docs/speed.md for this machine. macOS or Linux, about 2 minutes, no window. Needs Blood, Clang, git and curl.
# It fetches the texts, builds bench/times and runs it 3 times. Of each number the table has the middle one of the 3.
set -eu
cd "$(dirname "$0")/.."
sh bench/texts.sh
sh bench/times.sh .deps/times >&2
raw=.deps/times-raw
rm -rf "$raw"
mkdir -p "$raw"
for i in 1 2 3; do
    echo "run $i of 3" >&2
    .deps/times .deps/texts all 2>"$raw/$i.txt" || { code=$?; echo "bench/all.sh: .deps/times stopped with $code. Its last lines:" >&2; tail -5 "$raw/$i.txt" >&2; exit "$code"; }
done
awk -F '\t' -f bench/all.awk "$raw/1.txt" "$raw/2.txt" "$raw/3.txt" >"$raw/table.md"

if [ "$(uname)" = Darwin ]; then
    cpu=$(sysctl -n machdep.cpu.brand_string)
    power="$(pmset -g batt | sed -n "s/.*drawing from '\(.*\)'/\1/p"), Low Power Mode $(pmset -g | awk '/lowpowermode/ { print $2 ? "on" : "off" }')"
else
    cpu=$(sed -n 's/^model name[^:]*: //p' /proc/cpuinfo | head -1)
    power="load $(cut -d' ' -f1 /proc/loadavg)"
fi
{
    echo "$cpu, $(uname -s), $power, $(blood --version | cut -d' ' -f1,2), $(date '+%d %b %Y'), commit $(git describe --always --dirty --exclude '*' 2>/dev/null || echo unknown)"
    echo
    cat "$raw/table.md"
} >"$raw/all.md"
cat "$raw/all.md"
[ $# -eq 0 ] || cp "$raw/all.md" "$1"
