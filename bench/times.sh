#!/bin/sh
# bench/times.sh OUT: builds the program for the times without a window. Then: OUT .deps/pierre/packages/highlights/benchmark/fixtures
# The texts come with Pierre: sh tools/pierre.sh. See bench/times/main.blood.
set -eu
mkdir -p "$(dirname "$1")"
out=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
cd "$(dirname "$0")/.."
dir=.deps/build/$(basename "$out").src
rm -rf "$dir"
mkdir -p "$dir/bench"
cp -R text diff colors languages code zed-theme themes find view editor diff-view demo package.lock "$dir"
cp -R bench/times "$dir/bench"
echo 'Workspace { members: ["text", "diff", "colors", "languages", "code", "zed-theme", "themes", "find", "view", "editor", "diff-view", "demo", "bench/times"] }' >"$dir/workspace.blood"
cd "$dir"
# One cache for each copy, outside the checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}"
blood build monacula.bench.times.main -o "$out"
