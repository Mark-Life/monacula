#!/bin/sh
# bench/times.sh OUT: builds the program for the times without a window. Then: OUT .deps/texts
# The texts: sh bench/texts.sh. See bench/times/main.blood.
set -eu
mkdir -p "$(dirname "$1")"
out=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
cd "$(dirname "$0")/.."
dir=.deps/build/$(basename "$out").src
rm -rf "$dir"
mkdir -p "$dir/bench"
cp -R text notes diff colors languages code zed-theme vscode-theme themes find view editor markdown diff-view hints lsp lsp-run rich rich-copy letters host window chat demo package.lock "$dir"
cp -R bench/times "$dir/bench"
echo 'Workspace { members: ["text", "notes", "diff", "colors", "languages", "code", "zed-theme", "vscode-theme", "themes", "find", "view", "editor", "markdown", "diff-view", "hints", "lsp", "lsp-run", "rich", "rich-copy", "letters", "host", "window", "chat", "demo", "bench/times"] }' >"$dir/workspace.blood"
cd "$dir"
# One cache for each copy, outside the checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}"
# The lock of the repo names packages that only the app uses.
blood pkg lock >/dev/null
blood build monacula.bench.times.main -o "$out"
