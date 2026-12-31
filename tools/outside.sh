#!/bin/sh
# tools/outside.sh [REF] [WHAT...]: builds programs in fresh projects outside of the repo, with Monacula from GitHub at REF: a branch, a tag or a full commit. Default: main.
# WHAT: `readme` (the two blocks of the README, as they stand there), names of examples, or `sizes`: what a package costs that is only listed, and one that is used.
# KEEP=FOLDER: the projects stay there. A second run starts from the packages that Blood keeps on disk.
set -eu
here=$(cd "$(dirname "$0")/.." && pwd)
ref=${1:-main}
[ $# -gt 0 ] && shift
[ $# -gt 0 ] || set -- readme print show chat changes edit theme
work=${KEEP:-$(mktemp -d)}
[ -n "${KEEP:-}" ] || trap 'rm -rf "$work"' EXIT
url=https://github.com/Mark-Life/monacula.git
if printf %s "$ref" | grep -qE '^[0-9a-f]{40}$'; then at="rev: \"$ref\""; elif printf %s "$ref" | grep -qE '^v[0-9]'; then at="tag: \"$ref\""; else at="branch: \"$ref\""; fi

# Every package of the repo gets its address. In the repo the name is enough.
addressed() { awk -v url="$url" -v at="$at" 'match($0, /name: "monacula\.[a-z_]*"/) { n = substr($0, RSTART + 16, RLENGTH - 17); gsub(/_/, "-", n); sub(/name: "monacula\.[a-z_]*"/, "&, source: .Git { url: \"" url "\", " at ", path: \"" n "\" }") } { print }'; }
block() { awk -v want="$1" '/^```blood/ { n++; on = n == want; next } /^```/ { on = 0 } on' "$here/README.md"; }

# build NAME: in its folder there are a package.blood and the sources.
build() {
    ( cd "$work/$1" && export BLOOD_DB="$work/$1.db" && blood pkg lock >log 2>&1 && blood build -o "$1.out" >>log 2>&1 ) || { echo "WRONG $1"; tail -20 "$work/$1/log"; exit 1; }
    echo "ok $1: $(wc -c <"$work/$1/$1.out" | tr -d ' ') bytes, $(grep -c 'LockedDep' "$work/$1/package.lock") packages"
}
copy() { rm -rf "${work:?}/$2"; mkdir -p "$work/$2"; cp "$here/examples/$1/main.blood" "$work/$2"; addressed <"$here/examples/$1/package.blood" >"$work/$2/package.blood"; }
more() { for p in $2; do printf '        Dep { name: "monacula.%s" }\n' "$p" | addressed >"$work/line"; sed -i.old "/deps: \[/r $work/line" "$work/$1/package.blood"; done; rm -f "$work/$1/package.blood.old"; }
# text NAME FROM TO
text() { sed -i.old "s/$2/$3/" "$work/$1/main.blood"; rm "$work/$1/main.blood.old"; }

for what in "$@"; do case $what in
    readme)
        rm -rf "${work:?}/readme"; mkdir -p "$work/readme"
        block 1 | sed "s/branch: \"main\"/$at/" >"$work/readme/package.blood"
        block 2 >"$work/readme/main.blood"
        build readme ;;
    sizes)
        copy show plain; build plain
        copy show listed; more listed 'languages themes lsp diff'; build listed
        copy show languages; more languages languages; text languages monacula.colors.Engine monacula.languages.Engine; build languages
        copy show themes; more themes themes; text themes 'monacula.window.show(path, monacula.window.Page.to_read(move code)' 'monacula.window.show(path, monacula.window.Page { theme: monacula.themes.named(path) ?? monacula.colors.Theme.dark(), ..monacula.window.Page.to_read(move code) }'; build themes ;;
    *) copy "$what" "$what"; build "$what" ;;
esac; done
