#!/bin/sh
# Writes themes/data.blood from the theme files of Pierre Highlights. Run tools/pierre.sh first, or give a folder.
# usage: gen.sh [FOLDER WITH THE JSON FILES]
set -eu
from=$(cd "${1:-$(dirname "$0")/../../.deps/pierre/packages/highlights/themes}" && pwd)
cd "$(dirname "$0")/../.."
work=.deps/build/themes
rm -rf "$work"
mkdir -p "$work/files"
cp -R colors zed-theme "$work"
cp -R themes/tools/gen "$work/gen"
echo 'Workspace { members: ["colors", "zed-theme", "gen"] }' >"$work/workspace.blood"
# Left out: horizon, where the source is gone and no license file is left, and two that need colors outside sRGB.
for f in "$from"/*.json; do
    case $(basename "$f" .json) in
    horizon | horizon-bright | pierre-dark-vibrant | pierre-light-vibrant) ;;
    # Not Aurora X, which is under the GPL, but another theme that Pierre ships under its name.
    aurora-x) cp "$f" "$work/files/aurora.json" ;;
    *) cp "$f" "$work/files/" ;;
    esac
done
(cd "$work/gen" && BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/themes}-gen" blood build -o ../run)
mv "$work/files/dracula.json" "$work"
"$work/run" "$work/dracula.json" "$work"/files/*.json >themes/data.blood
