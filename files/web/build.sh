#!/bin/sh
# files/web/build.sh OUT: the drafts of a browser with the page that tries them, as a folder of files. Needs wasm-ld and Bun. Then: bun files/web/check.ts OUT
set -eu
mkdir -p "$1"
out=$(cd "$1" && pwd)
cd "$(dirname "$0")/../.."
dir=.deps/build/drafts.src
rm -rf "$dir"
mkdir -p "$dir"
cp -R text files "$dir"
echo 'Workspace { members: ["text", "files", "files/web", "files/web/trial"] }' >"$dir/workspace.blood"
cd "$dir"
# One cache for each copy, outside the checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-drafts"
blood pkg lock >/dev/null
blood build monacula.files.web --target wasm32-unknown-unknown --emit cdylib -o "$out/drafts.wasm"
blood build monacula.files.web.trial --target wasm32-unknown-unknown --emit cdylib -o "$out/trial.wasm"
bun build files/web/worker.ts --minify --outfile "$out/drafts.js"
bun build files/web/trial/page.ts --minify --outfile "$out/page.js"
cp files/web/trial/index.html "$out"
cd "$out"
for f in *.wasm *.js; do echo "$f: $(wc -c <"$f" | tr -d ' ') bytes, with gzip $(gzip -9 -c "$f" | wc -c | tr -d ' ')"; done
