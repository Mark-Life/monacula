#!/bin/sh
# web/build.sh OUT: the demo as a folder of files for a browser. Needs wasm-ld and Bun. To see it: bun web/serve.ts OUT
# STAGE=FOLDER also builds the parts for a page that holds them, into OUT/stage. The folder brings `page.ts` and `wear.blood`: see site/stage.
set -eu
mkdir -p "$1"
out=$(cd "$1" && pwd)
cd "$(dirname "$0")/.."
root=$(pwd)
dir=.deps/build/web.src
members="text notes diff colors languages code find themes zed-theme vscode-theme view editor markdown diff-view hints lsp lsp-run rich rich-copy letters host window chat demo web"
rm -rf "$dir"
mkdir -p "$dir"
cp -R $members package.lock "$dir"
echo "Workspace { members: [$(printf '"%s", ' $members | sed 's/, $//')] }" >"$dir/workspace.blood"
cd "$dir"
# The rare languages would be a third of each program, and no text here is in one.
sed -i.bak 's/monacula\.languages\.Engine/monacula.colors.Engine/g; /name: "monacula\.languages"/d' demo/*.blood
rm demo/*.bak
# One cache for each copy, outside the checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-web"
# `ui.web` is only used here, so the lock of the repo does not hold it.
blood pkg lock >/dev/null
# One program for each part, so that a page loads only what it shows.
rm -rf ../sites
mv web/sites ../sites
for site in code changes chat page; do
  cp "../sites/$site.blood" web/site.blood
  blood build monacula.web --target wasm32-unknown-unknown --emit cdylib -o "$out/$site.wasm"
done
# The page uses the names and the reader of `ui.web`, from the copy that Blood has fetched.
hash=$(grep -A 6 'name: "ui.web"' package.lock | sed -n 's/.*hash: "blake3:\(.*\)"/\1/p')
cp -R "${XDG_CACHE_HOME:-$HOME/.cache}/blood/v1/pkgs/$hash/js" web/ui
bun build web/demo.ts --minify --outfile "$out/page.js"
if [ -n "${STAGE:-}" ]; then
  mkdir -p "$out/stage"
  cp -R "$root/$STAGE" web/stage
  mv web/stage/wear.blood web/wear.blood
  for site in changes chat page; do
    cp "../sites/$site.blood" web/site.blood
    blood build monacula.web --target wasm32-unknown-unknown --emit cdylib -o "$out/stage/$site.wasm"
  done
  bun build web/stage/page.ts --minify --outfile "$out/stage/page.js"
fi
cp web/index.html web/demo.html "$out"
# Browsers take .ts for a film.
for f in queue.ts weather.ts reply.md page.md; do cp "$root/docs/sample/$f" "$out/$f.txt"; done
for f in queue weather; do cp "$root/docs/sample/before/$f.ts" "$out/$f.before.ts.txt"; done
# The colors of Blood have styles of their own, so the text that streams in has some.
{ cat "$root/docs/sample/answer.md"; printf '\n## In Blood\n\n```blood\n'; cat "$root/docs/sample/note.blood"; echo '```'; } >"$out/answer.md.txt"
cp "$root/web/licenses.html" "$out"
for f in LICENSE NOTICE themes/NOTICE.md licenses/Apache-2.0.txt licenses/Blood-MIT.txt licenses/VSCode-MIT.txt app/licenses/Blood-THIRD-PARTY-NOTICES.txt app/licenses/UNICODE-LICENSE.txt; do
  name=$(echo "$f" | sed 's|^themes/NOTICE|NOTICE-themes|; s|.*/||; s|\.md$||; s|\.txt$||')
  cp "$root/$f" "$out/$name.txt"
done
cd "$out"
for f in *.wasm page.js; do echo "$f: $(wc -c <"$f" | tr -d ' ') bytes, with gzip $(gzip -9 -c "$f" | wc -c | tr -d ' ')"; done
