#!/bin/sh
# markdown/tools/judge.sh OUT: builds the judge of our Markdown reader, a program that compares it with `md` of Blood. See judge/main.blood.
# Then, with CASES=1: fetches the examples of CommonMark (their license asks for more than a notice, so they are not in this repo) and makes OUT.cases.
set -eu
mkdir -p "$(dirname "$1")"
out=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
cd "$(dirname "$0")/../.."
dir=.deps/build/judge.src
rm -rf "$dir"
mkdir -p "$dir"
cp -R text notes colors languages code find letters view editor markdown "$dir"
echo 'Workspace { members: ["text", "notes", "colors", "languages", "code", "find", "letters", "view", "editor", "markdown", "markdown/tools/judge"] }' >"$dir/workspace.blood"
cd "$dir"
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-judge"
blood pkg lock >/dev/null
blood build monacula.judge.main -o "$out"
if [ -n "${CASES:-}" ]; then
  curl -fsSL https://spec.commonmark.org/0.31.2/spec.json | jq -j '.[] | .markdown + "\u0000"' >"$out.cases"
fi
