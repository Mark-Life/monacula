#!/bin/sh
# Builds the gate in a workspace of its own, so it is no member of the package family.
# usage: gate.sh <empty or earlier work folder>      then: <folder>/run FILE, for each file that colors/tools/cases.ts made
set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
mkdir -p "$1"
work=$(cd "$1" && pwd)
find "$work" -name '*.blood' -type f -delete
mkdir -p "$work/text" "$work/notes" "$work/colors/gen" "$work/languages/gen" "$work/code" "$work/gate"
cp "$root"/text/*.blood "$work/text/"
cp "$root"/notes/*.blood "$work/notes/"
cp "$root"/colors/*.blood "$work/colors/"
cp "$root"/colors/gen/*.blood "$work/colors/gen/"
cp "$root"/languages/*.blood "$work/languages/"
cp "$root"/languages/gen/*.blood "$work/languages/gen/"
cp "$root"/code/*.blood "$work/code/"
cp "$root"/code/tools/gate/*.blood "$work/gate/"
echo 'Workspace { members: ["text", "notes", "colors", "languages", "code", "gate"] }' > "$work/workspace.blood"
cd "$work/gate"
BLOOD_DB="${BLOOD_DB:-$work.db}-gate" blood build -o "$work/run"
