#!/bin/sh
# rich-copy/tools/check.sh: code with colors on a clipboard of our own, and back as macOS reads it. Opens no window, leaves your clipboard alone. macOS only.
set -eu
cd "$(dirname "$0")/../.."
dir=.deps/build/rich-copy.src
rm -rf "$dir"
mkdir -p "$dir"
cp -R text notes colors languages code rich rich-copy "$dir"
echo 'Workspace { members: ["text", "notes", "colors", "languages", "code", "rich", "rich-copy", "rich-copy/tools/check"] }' >"$dir/workspace.blood"
cd "$dir"
# One cache for each copy, outside the checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-rich-copy"
blood pkg lock >/dev/null
blood build monacula.rich_copy.check.main -o check
./check
