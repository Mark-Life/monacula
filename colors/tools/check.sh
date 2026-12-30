#!/bin/sh
# Builds the checker in a workspace of its own, so it is no member of the package family.
# usage: check.sh <empty or earlier work folder>      then: <folder>/check cases|twin|stress|slope|time ...
set -eu
tools=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"
work=$(cd "$1" && pwd)
find "$work" -name '*.blood' -type f -delete
mkdir -p "$work/colors/gen" "$work/checker"
cp "$tools"/../*.blood "$work/colors/"
cp "$tools"/../gen/*.blood "$work/colors/gen/"
cp "$tools"/checker/*.blood "$work/checker/"
echo 'Workspace { members: ["colors", "checker"] }' > "$work/workspace.blood"
cd "$work/checker"
BLOOD_DB="${BLOOD_DB:-$work.db}-check" blood build -o "$work/check"
