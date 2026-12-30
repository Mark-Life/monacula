#!/bin/sh
# Fetches Pierre Highlights at the commit colors/gen was made from, and builds its WebAssembly, into .deps/pierre.
set -eu
commit=c31665f42552237377efec6897d37cef8c83d812
root=$(cd "$(dirname "$0")/.." && pwd)
dir="$root/.deps/pierre"
[ "$(cat "$dir/.ready" 2>/dev/null || true)" = "$commit" ] && exit 0

rm -rf "$dir"
git init -q "$dir"
git -C "$dir" remote add origin https://github.com/pierrecomputer/pierre
git -C "$dir" sparse-checkout set packages/highlights packages/wat-tools
git -C "$dir" fetch -q --depth 1 --filter=blob:none origin "$commit"
git -C "$dir" checkout -q FETCH_HEAD

cp "$root/tools/pierre/package.json" "$root/tools/pierre/bun.lock" "$dir/packages/"
(cd "$dir/packages" && bun install --silent --frozen-lockfile)
# wat-tools is published as built files; here its sources are used as they are.
sed -i.bak -E 's#\./dist/index\.(d\.ts|js)#./index.ts#g; s#\./dist/wat/#./wat/#g' "$dir/packages/wat-tools/package.json"
mkdir -p "$dir/packages/node_modules/@pierre"
ln -s ../../wat-tools "$dir/packages/node_modules/@pierre/wat-tools"
bun "$root/tools/pierre/wasm.ts" "$dir/packages/highlights"
echo "$commit" > "$dir/.ready"
