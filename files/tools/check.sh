#!/bin/sh
# files/tools/check.sh OUT: builds the check. Then: OUT saves 500, OUT drafts 200, OUT times. See files/tools/check/main.blood.
set -eu
mkdir -p "$(dirname "$1")"
out=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
cd "$(dirname "$0")/../.."
dir=.deps/build/files.src
rm -rf "$dir"
mkdir -p "$dir"
cp -R text files "$dir"
echo 'Workspace { members: ["text", "files", "files/tools/check"] }' >"$dir/workspace.blood"
cd "$dir"
# One cache for each copy, outside the checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-files"
blood pkg lock >/dev/null
blood build monacula.files.check.main -o "$out"
