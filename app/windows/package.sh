#!/bin/bash
# app/windows/package.sh, in Git Bash: Monacula-windows-x64.zip in .deps/app, and the same unpacked beside it.
set -eu
cd "$(dirname "$0")/../.."
to=.deps/app/Monacula
rm -rf "${to:?}"
mkdir -p "$to/bin" "$to/licenses"
. app/windows/libraries.sh
sh app/built.sh
clang -std=c2x -O2 -Wall -Wextra -Werror -Wno-deprecated-declarations -DUNICODE -fuse-ld=lld -o "$to/bin/monacula.exe" app/terminal/monacula.c -lshell32 -ladvapi32 -luser32
blood build monacula.app.main -o "$to/Monacula.exe"
only_windows "$to/Monacula.exe"
only_windows "$to/bin/monacula.exe"
rm -f "$to"/*.pdb "$to"/bin/*.pdb
sed 's/$/\r/' app/windows/README.txt >"$to/README.txt"
cp LICENSE NOTICE licenses/*.txt app/licenses/*.txt "$to/licenses"
cp themes/NOTICE.md "$to/licenses/NOTICE-themes.md"
rm -f .deps/app/Monacula-windows-x64.zip
(cd .deps/app && 7z a -bso0 -tzip Monacula-windows-x64.zip Monacula)
echo .deps/app/Monacula-windows-x64.zip
