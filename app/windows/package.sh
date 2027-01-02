#!/bin/bash
# app/windows/package.sh [FOLDER], in Git Bash: Monacula-windows-x64.zip and Monacula-Setup.exe in FOLDER, or in .deps/app, and the app unpacked beside them.
set -eu
cd "$(dirname "$0")/../.."
out=${1:-.deps/app} to=${1:-.deps/app}/Monacula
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
rm -f "$out/Monacula-windows-x64.zip"
(cd "$out" && 7z a -bso0 -tzip Monacula-windows-x64.zip Monacula)
echo "$out/Monacula-windows-x64.zip"

version=$(sed -n 's/^pub const VERSION: str = "\(.*\)"$/\1/p' app/name.blood)
[ -z "${MONACULA_TEST:-}" ] || version=${MONACULA_TEST%% *}
setup=$out/Monacula-Setup.exe
llvm-rc -DVERSION_TEXT="\"$version\"" "-DVERSION_NUMBERS=$(echo "$version" | tr . ,),0" -FO "$out/setup.res" app/windows/setup.rc
clang -std=c2x -O2 -Wall -Wextra -Werror -Wno-deprecated-declarations -DUNICODE "-DVERSION=L\"$version\"" -fuse-ld=lld -Wl,/SUBSYSTEM:WINDOWS -o "$setup" app/windows/setup.c "$out/setup.res" -lshell32 -ladvapi32 -luser32 -lole32 -luuid -lcomctl32
only_windows "$setup"
cat "$out/Monacula-windows-x64.zip" >>"$setup"
# The size as 8 bytes, the lowest first.
size=$(stat -c %s "$out/Monacula-windows-x64.zip")
for i in 0 1 2 3 4 5 6 7; do printf "\\x$(printf %02x $((size >> 8 * i & 255)))"; done >>"$setup"
printf MNCLLOAD >>"$setup"
rm -f "$out/setup.res" "$out"/*.pdb
echo "$setup"
