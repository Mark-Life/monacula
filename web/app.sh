#!/bin/sh
# web/app.sh OUT: the app as a folder of files for a browser. Needs wasm-ld and Bun. To see it: bun web/serve.ts OUT
set -eu
mkdir -p "$1"
out=$(cd "$1" && pwd)
cd "$(dirname "$0")/.."
root=$(pwd)
dir=.deps/build/app.src
members="text notes diff colors languages code find themes zed-theme vscode-theme view editor markdown diff-view rich letters host files files/web app web"
rm -rf "$dir"
mkdir -p "$dir"
for m in $members; do case $m in */*) ;; *) cp -R "$m" "$dir" ;; esac; done
echo "Workspace { members: [$(printf '"%s", ' $members | sed 's/, $//')] }" >"$dir/workspace.blood"
cd "$dir"
# The page of the demo with the app in it.
rm -r web/sites web/bar.blood web/wear.blood
mv web/app/package.blood web/app/site.blood web
# One cache for each copy, outside the checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-page"
blood pkg lock >/dev/null
blood build monacula.web --target wasm32-unknown-unknown --emit cdylib -o "$out/app.wasm"
blood build monacula.files.web --target wasm32-unknown-unknown --emit cdylib -o "$out/drafts.wasm"
# The page uses the names and the reader of `ui.web`, from the copy that Blood has fetched.
hash=$(grep -A 6 'name: "ui.web"' package.lock | sed -n 's/.*hash: "blake3:\(.*\)"/\1/p')
cp -R "${XDG_CACHE_HOME:-$HOME/.cache}/blood/v1/pkgs/$hash/js" web/ui
bun build web/app/page.ts --minify --outfile "$out/page.js"
bun build files/web/worker.ts --minify --outfile "$out/drafts.js"
part() { sed -n "/^<$1>/,/^<\/$1>/p" web/demo.html | sed 's/The demo/Monacula/; s/the demo/Monacula/'; }
{ cat web/app/head.html; part style; part main | sed 's/<textarea /<textarea autofocus /'; sed -n '/^<script type="module"/,$p' web/demo.html | sed 's/The demo/Monacula/'; } >"$out/index.html"
sh web/licenses.sh "$root" "$out"
cd "$out"
all=0
for f in index.html *.js *.wasm; do n=$(gzip -9 -c "$f" | wc -c | tr -d ' '); all=$((all + n)); echo "$f: $(wc -c <"$f" | tr -d ' ') bytes, with gzip $n"; done
echo "all: with gzip $all"
