#!/bin/sh
# bench/texts.sh: fetches the texts of the timings into .deps/texts, each from a fixed commit. Needs git and curl.
set -eu
cd "$(dirname "$0")/.."
out=.deps/texts
[ -f "$out/large.md.txt" ] && [ -f "$out/large.blood.txt" ] && exit 0
rm -rf "$out"
mkdir -p "$out/pierre"
git init -q "$out/pierre"
git -C "$out/pierre" remote add origin https://github.com/pierrecomputer/pierre
git -C "$out/pierre" sparse-checkout set packages/highlights/benchmark/fixtures
git -C "$out/pierre" fetch -q --depth 1 --filter=blob:none origin "$(sed -n 's/^commit=//p' tools/pierre.sh)"
git -C "$out/pierre" checkout -q FETCH_HEAD
cp "$out"/pierre/packages/highlights/benchmark/fixtures/*.txt "$out"
rm -rf "$out/pierre"
get() { curl -sSfL "https://raw.githubusercontent.com/$1" -o "$out/$2"; }
get pallets/click/00fadb8904387158ce6e9aa1573be770446895c1/src/click/core.py large.py.txt     # BSD-3-Clause
get nvm-sh/nvm/977563e97ddc66facf3a8e31c6cff01d236f09bd/nvm.sh large.sh.txt                   # MIT
get serde-rs/json/efa66e3a1d61459ab2d325f92ebe3acbd6ca18b1/src/de.rs large.rs.txt             # MIT or Apache-2.0
get golang/go/3901409b5d0fb7c85a3e6730a59943cc93b2835c/src/net/http/server.go large.go.txt        # BSD-3-Clause
for f in view/pane code/code editor/editor text/text; do
  get Mark-Life/monacula/2bf1416521348177d1f0b3da8769f242d1f23eed/$f.blood part
  cat "$out/part" >>"$out/large.blood.txt"
done
rm "$out/part"
# Written last: it says that all are there.
i=0
while [ $i -lt 100 ]; do cat docs/sample/answer.md; i=$((i + 1)); done >"$out/md"
mv "$out/md" "$out/large.md.txt"
