#!/bin/sh
# web/build.sh OUT: the demo as a folder of files for a browser. Needs wasm-ld and Bun. To see it: bun web/serve.ts OUT
set -eu
mkdir -p "$1"
out=$(cd "$1" && pwd)
cd "$(dirname "$0")/.."
dir=.deps/build/web.src
rm -rf "$dir"
mkdir -p "$dir"
cp -R text notes diff colors languages code find themes zed-theme vscode-theme view editor markdown diff-view hints lsp lsp-run rich rich-copy host window chat demo web package.lock "$dir"
echo 'Workspace { members: ["text", "notes", "diff", "colors", "languages", "code", "find", "themes", "zed-theme", "vscode-theme", "view", "editor", "markdown", "diff-view", "hints", "lsp", "lsp-run", "rich", "rich-copy", "host", "window", "chat", "demo", "web"] }' >"$dir/workspace.blood"
cd "$dir"
# One cache for each copy, outside the checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-web"
# `ui.web` is only used here, so the lock of the repo does not hold it.
blood pkg lock >/dev/null
blood build monacula.web --target wasm32-unknown-unknown --emit cdylib -o "$out/demo.wasm"
# The page uses the names and the reader of `ui.web`, from the copy that Blood has fetched.
hash=$(grep -A 6 'name: "ui.web"' package.lock | sed -n 's/.*hash: "blake3:\(.*\)"/\1/p')
cp -R "${XDG_CACHE_HOME:-$HOME/.cache}/blood/v1/pkgs/$hash/js" web/ui
bun build web/page.ts --minify --outfile "$out/page.js"
cp web/index.html "$out"
# Browsers take .ts for a film.
for f in queue.ts answer.md; do cp "$OLDPWD/docs/sample/$f" "$out/$f.txt"; done
for f in LICENSE NOTICE licenses/Apache-2.0.txt licenses/Blood-MIT.txt app/licenses/Blood-THIRD-PARTY-NOTICES.txt app/licenses/UNICODE-LICENSE.txt; do cp "$OLDPWD/$f" "$out/$(basename "$f")"; done
cp "$OLDPWD/themes/NOTICE.md" "$out/NOTICE-themes.md"
wc -c "$out/demo.wasm" "$out/page.js"
echo "with gzip: $(gzip -9 -c "$out/demo.wasm" | wc -c) and $(gzip -9 -c "$out/page.js" | wc -c)"
