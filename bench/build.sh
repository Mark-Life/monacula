#!/bin/sh
# bench/build.sh OUT [FOLDER WITH A CHANGED COPY OF BLOOD'S pkg]: builds the timing app on macOS, only checks it elsewhere.
set -eu
mkdir -p "$(dirname "$1")"
out=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
own=${2:+$(cd "$2" && pwd)}
cd "$(dirname "$0")/.."
dir=.deps/build/$(basename "$out")
rm -rf "$dir"
mkdir -p "$dir"
cp -R text notes diff colors languages code themes zed-theme find view editor diff-view hints lsp lsp-run rich rich-copy host window chat demo bench package.lock "$dir"
members='"text", "notes", "diff", "colors", "languages", "code", "themes", "zed-theme", "find", "view", "editor", "diff-view", "hints", "lsp", "lsp-run", "rich", "rich-copy", "host", "window", "chat", "demo", "bench"'
if [ -n "$own" ]; then
    cp -R "$own" "$dir/pkg"
    members="$members, \"pkg/**\""
    rm "$dir/package.lock"
    for p in view editor diff-view hints host window chat demo bench; do
        sed 's/, source: .Blood//; s/, allow_callbacks: .*\]//' "$p/package.blood" >"$dir/$p/package.blood"
    done
fi
echo "Workspace { members: [$members] }" >"$dir/workspace.blood"
cd "$dir"
# One cache for each copy, outside the checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}"
# The lock of the repo names packages that only the app uses.
blood pkg lock >/dev/null
if [ "$(uname)" != Darwin ]; then exec blood check monacula.bench; fi
blood build monacula.bench.main -o "$out"
