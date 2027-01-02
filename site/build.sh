#!/bin/sh
# site/build.sh OUT: the public site as a folder of files. Needs what web/build.sh needs, and the network on its first run.
# DEMO=FOLDER takes a demo that web/build.sh has written before. VERSION=0.1.0 writes the pages as they will be with that release.
set -eu
mkdir -p "$1"
out=$(cd "$1" && pwd)
cd "$(dirname "$0")/.."
root=$(pwd)
work="$root/.deps/build/site"
mkdir -p "$work"
rm -rf "$work/public"
cp -R site/public "$work/public"
if [ -z "${DEMO:-}" ]; then DEMO="$work/demo"; STAGE=site/stage sh web/build.sh "$DEMO"; fi
cp -R "$DEMO" "$work/public/demo"
rm "$work/public/demo/index.html"
# The texts in the editor on the first page: the program of a guide, before and after a change.
stage="$work/public/demo/stage"
cp -R site/stage/after site/stage/reply.md.txt "$stage"
for f in main package; do cp "examples/show/$f.blood" "$stage/$f.blood.txt"; done
cp docs/sample/page.md "$stage/page.md.txt"
bun build site/scripts/first.ts --minify --outfile "$work/public/first.js"
bun build site/scripts/docs.ts --minify --outfile "$work/public/docs.js"
bun build site/scripts/other.ts --minify --outfile "$work/public/other.js"

# Members of a workspace lie in its folder, so the highlighter comes as a copy.
src="$work/src"
rm -rf "$src"
mkdir -p "$src"
cp -R site/pages site/workspace.blood site/package.lock colors "$src"
PATH="$(sh site/blood.sh):$PATH"
cd "$src"
# One cache for each copy, outside the checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-site"
[ -z "${TEST:-}" ] || blood test site
blood build site.main -o "$work/site"
blood build web.docs.search.bw_call -o "$work/search.wasm" --emit cdylib --target wasm32-unknown-unknown --opt z --lto full
"$work/site" "$root" "$work/public" "$work/search.wasm" "$out" ${VERSION:+"$VERSION"}
