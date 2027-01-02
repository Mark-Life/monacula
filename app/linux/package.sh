#!/bin/sh
# app/linux/package.sh [FOLDER]: Monacula-linux-x64.tar.gz in FOLDER, or in .deps/app, and the same unpacked beside it.
# `wgpu-native` goes into the program: with only its static library in /usr/local/lib (tools/wgpu.sh --static) there is nothing to put beside it.
set -eu
out=$(mkdir -p "${1:-.deps/app}" && cd "${1:-.deps/app}" && pwd)
cd "$(dirname "$0")/../.."
name=monacula-linux-x64 cc=${BLOOD_CC:-clang}
to=$out/$name
rm -rf "${to:?}"
mkdir -p "$to/lib" "$to/licenses"
sh app/built.sh
blood build monacula.app.main -o "$to/lib/monacula"
strip "$to/lib/monacula"
if ldd "$to/lib/monacula" | grep wgpu; then echo 'libwgpu_native.so would have to come with it: see tools/wgpu.sh --static'; exit 1; fi
"$cc" -std=c2x -O2 -Wall -Wextra -Werror -D_GNU_SOURCE -march=x86-64 -s -o "$to/monacula" app/terminal/monacula.c
cp app/icon/monacula.png "$to"
cp app/linux/README.txt "$to"
cp LICENSE NOTICE "$to/licenses"
cp licenses/*.txt app/licenses/*.txt "$to/licenses"
cp themes/NOTICE.md "$to/licenses/NOTICE-themes.md"
cp app/linux/wgpu-native.txt "$to/licenses"
# The notices of these protocols of Wayland stand at the top of their sources.
for f in host/native/third_party/*.c tools/wayland/*.c; do basename "$f" .c; sed -n '/^\/\*$/,/^ \*\/$/p' "$f"; echo; done >"$to/licenses/wayland-protocols.txt"
tar --owner=0 --group=0 -C "$out" -czf "$out/Monacula-linux-x64.tar.gz" "$name"
echo "$out/Monacula-linux-x64.tar.gz"
