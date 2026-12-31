#!/bin/sh
# tools/layers.sh: text, colors, languages, code, diff, find, rich, themes, zed-theme and vscode-theme for every system Blood builds for.
# Runs them here and as WebAssembly, and wants the same number from both. For the other systems the linker needs
# their own files, so it stops at machine code. Needs wasm-ld and Bun.
set -eu
cd "$(dirname "$0")/.."
file=$PWD/docs/sample/queue.ts
dir=.deps/build/layers.src
rm -rf "$dir"
mkdir -p "$dir/tools"
cp -R text notes diff colors languages code find rich themes zed-theme vscode-theme "$dir"
cp -R tools/layers "$dir/tools"
echo 'Workspace { members: ["text", "notes", "diff", "colors", "languages", "code", "find", "themes", "zed-theme", "vscode-theme", "rich", "tools/layers"] }' >"$dir/workspace.blood"
cd "$dir"
# One cache for each copy, outside the checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-layers"
# The lock of the repo is for all packages, this one for those without a window.
blood pkg lock >/dev/null
blood build monacula.layers.main -o layers
want=$(./layers "$file")
echo "here: $want"
blood build monacula.layers --target wasm32-unknown-unknown --emit cdylib -o layers.wasm
got=$(bun tools/layers/run.ts layers.wasm "$file")
echo "wasm32: $got"
[ "$got" = "$want" ]
for system in x86_64-pc-windows-msvc aarch64-unknown-linux-gnu aarch64-apple-darwin; do
    blood build monacula.layers.main --target "$system" --emit ir -o "ir-$system"
    mkdir -p "obj-$system"
    (cd "ir-$system" && ls *.ll) | xargs -P 4 -I F "${BLOOD_CC:-clang}" --target="$system" -w -O0 -c "ir-$system/F" -o "obj-$system/F.o"
    echo "$system: machine code made, not run"
done
