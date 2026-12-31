#!/bin/sh
# bench/all.sh [OUT.md]: the tables of docs/speed.md for this machine. macOS or Linux, about 2 minutes, no window. Needs Blood, Clang and git.
# It fetches the texts, builds bench/times and runs it 3 times. Of each number the table has the middle one of the 3.
set -eu
cd "$(dirname "$0")/.."
commit=$(sed -n 's/^commit=//p' tools/pierre.sh)
texts=.deps/pierre/packages/highlights/benchmark/fixtures
if [ ! -f "$texts/large.ts.txt" ]; then
    dir=.deps/texts
    texts=$dir/packages/highlights/benchmark/fixtures
    if [ ! -f "$texts/large.ts.txt" ]; then
        rm -rf "$dir"
        git init -q "$dir"
        git -C "$dir" remote add origin https://github.com/pierrecomputer/pierre
        git -C "$dir" sparse-checkout set packages/highlights/benchmark/fixtures
        git -C "$dir" fetch -q --depth 1 --filter=blob:none origin "$commit"
        git -C "$dir" checkout -q FETCH_HEAD
    fi
fi
sh bench/times.sh .deps/times >&2
raw=.deps/times-raw
mkdir -p "$raw"
for i in 1 2 3; do echo "run $i of 3" >&2; .deps/times "$texts" all 2>"$raw/$i.txt"; done

{
    if [ "$(uname)" = Darwin ]; then
        cpu=$(sysctl -n machdep.cpu.brand_string)
        power="$(pmset -g batt | sed -n "s/.*drawing from '\(.*\)'/\1/p"), Low Power Mode $(pmset -g | awk '/lowpowermode/ { print $2 ? "on" : "off" }')"
    else
        cpu=$(sed -n 's/^model name[^:]*: //p' /proc/cpuinfo | head -1)
        power="load $(cut -d' ' -f1 /proc/loadavg)"
    fi
    echo "$cpu, $(uname -s), $power, $(blood --version | cut -d' ' -f1,2), $(date '+%d %b %Y'), commit $(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
    echo
    awk -F '\t' -f bench/all.awk "$raw/1.txt" "$raw/2.txt" "$raw/3.txt"
} | tee "${1:-/dev/null}"
