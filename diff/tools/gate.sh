#!/bin/sh
# Patches against the real git: it must apply ours, and we must read its own.
# usage: gate.sh <empty or earlier work folder> FILE...
set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
mkdir -p "$1"
work=$(cd "$1" && pwd)
shift
find "$work" -name '*.blood' -type f -delete
mkdir -p "$work/text" "$work/diff" "$work/gate"
cp "$root"/text/*.blood "$work/text/"
cp "$root"/diff/*.blood "$work/diff/"
cp "$root"/diff/tools/gate/*.blood "$work/gate/"
echo 'Workspace { members: ["text", "diff", "gate"] }' > "$work/workspace.blood"
(cd "$work/gate" && BLOOD_DB="${BLOOD_DB:-$work.db}-diff-gate" blood build -o "$work/run")
rm -rf "${work:?}/a" "${work:?}/b" "${work:?}/c"
"$work/run" make "$work" "$@"
cp -R "$work/a" "$work/c"
cd "$work"
(cd c && GIT_CEILING_DIRECTORIES="$work" git apply --whitespace=nowarn --unidiff-zero ../ours.patch)
diff -r b c
echo "git apply: $# files right"
git -c core.autocrlf=false diff --no-index --no-ext-diff --no-color a b > git.patch || true
"$work/run" read "$work" git.patch
"$work/run" read "$work" ours.patch
