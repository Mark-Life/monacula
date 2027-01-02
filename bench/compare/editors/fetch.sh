#!/bin/sh
# bench/compare/editors/fetch.sh: the other editors in fixed versions, each into its own folder of .deps/editors. Nothing is installed.
# Needs curl, unzip, xz, Bun, a C compiler, and the headers of X11, Xext and Xtst (libxtst-dev). gedit only on Debian 13 with GTK 3: its packages are unpacked.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=$(mkdir -p "$here/../../../.deps/editors" && cd "$here/../../../.deps/editors" && pwd)
mkdir -p "$out/get"

# get URL SUM: into get/, only once, and only with the right sum.
get() {
    file=$out/get/$(basename "$1")
    [ -f "$file" ] || { curl -sSfL "$1" -o "$file.part" && mv "$file.part" "$file"; }
    echo "$2  $file" | sha256sum -c --quiet || { rm "$file"; exit 1; }
}
# new NAME: an empty folder. False when this version is there.
new() { [ ! -f "$out/$1/.ready" ] && rm -rf "${out:?}/$1" && mkdir -p "$out/$1"; }

if new vscodium; then
    get https://github.com/VSCodium/vscodium/releases/download/1.143.17232/VSCodium-linux-x64-1.143.17232.tar.gz ca1895aa040bd91a09c709d79eac7862d8c1aa0237fdc25b503deeb8bcd87efd
    tar xf "$file" -C "$out/vscodium"
    touch "$out/vscodium/.ready"
fi
if new sublime; then
    get https://download.sublimetext.com/sublime_text_build_4215_x64.tar.xz c153f418d3ab26b90ecce8c02a82e4e961025ed7a65f7e25060a5457d43e88d9
    tar xf "$file" -C "$out/sublime"
    touch "$out/sublime/.ready"
fi
if new chromium; then
    get https://commondatastorage.googleapis.com/chromium-browser-snapshots/Linux_x64/1785341/chrome-linux.zip 5592f7fa24724cb6c3a169d307199fa0d9c95a7014cadf340786e9f74b4391ee
    unzip -q "$file" -d "$out/chromium"
    touch "$out/chromium/.ready"
fi
if grep -q 'VERSION_ID="13"' /etc/os-release && grep -q '^ID=debian' /etc/os-release && new gedit; then
    while read -r path sum; do
        get "https://snapshot.debian.org/archive/debian/20270101T000000Z/$path" "$sum"
        dpkg -x "$file" "$out/gedit"
    done <"$here/gedit.txt"
    glib-compile-schemas "$out/gedit/usr/share/glib-2.0/schemas" 2>/dev/null || "$(ls /usr/lib/*/glib-2.0/glib-compile-schemas)" "$out/gedit/usr/share/glib-2.0/schemas"
    touch "$out/gedit/.ready"
fi

mkdir -p "$out/web"
cp "$here"/package.json "$here"/bun.lock "$here"/*.ts "$out/web"
cd "$out/web"
bun install --silent --frozen-lockfile --ignore-scripts
bun build --target browser --minify --outdir out codemirror.ts monaco.ts >/dev/null
esm=node_modules/monaco-editor/esm/vs
bun build --target browser --minify --format iife --outdir out --entry-naming '[name].js' $esm/editor/editor.worker.js $esm/language/typescript/ts.worker.js >/dev/null

# shellcheck disable=SC2086
${CC:-cc} -std=gnu11 -O2 -Wall -Wextra ${X_FLAGS:-} -o "$out/watch" "$here/watch.c" ${X_LIBS:--lX11 -lXext -lXtst}
