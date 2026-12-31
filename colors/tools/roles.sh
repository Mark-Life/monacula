#!/bin/sh
# Our colors for Blood beside those of its compiler, on all files of the compiler, std, pkg, apps, examples and skills.
# The sources of Blood are pinned, so each difference and its count is known: colors/tools/roles/differences.txt. Any other fails.
# usage: roles.sh [--update]      --update writes that file, to be read before it is committed
set -eu
cd "$(dirname "$0")/../.."
sh tools/blood.sh
work=.deps/blood
rm -rf "$work/roles" "$work/monacula-colors"
mkdir -p "$work/roles" "$work/monacula-colors/gen"
cp colors/tools/roles/*.blood "$work/roles/"
cp colors/*.blood "$work/monacula-colors/"
cp colors/gen/*.blood "$work/monacula-colors/gen/"
# The package of the program `blood` would come first.
rm -f "$work/package.blood"
echo 'Workspace { members: ["std", "compiler", "pkg/**", "roles", "monacula-colors"] }' > "$work/workspace.blood"
cd "$work"
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-roles"
(cd roles && blood build -o ../../build/roles)
find compiler std pkg apps examples skills -name '*.blood' -type f | LC_ALL=C sort > roles/files.txt
../build/roles roles/files.txt > ../build/roles.txt || { cat ../build/roles.txt; exit 1; }
cd ../..
[ "${1:-}" != --update ] || cp .deps/build/roles.txt colors/tools/roles/differences.txt
diff -u colors/tools/roles/differences.txt .deps/build/roles.txt
echo "roles: as in colors/tools/roles/differences.txt"
