#!/bin/sh
# tools/outside.sh [REF] [WHAT...]: builds programs in fresh projects outside of the repo, with Monacula from GitHub at REF: a branch, a tag or a full commit. Default: main.
# WHAT: `readme` (the two blocks of the README, as they stand there), `page:PACKAGE` (the same of the page of a package: more than 8% away from the size on that page is a mistake), names of examples, or what packages cost, to compare with `show`:
# `listed` (four more in package.blood that nothing uses), `languages` and `themes` (all of them used).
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
# block FILE START: the block of Blood there whose text has a line that starts so, with the address at REF.
block() { awk -v want="$2" '/^```blood/ { on = 1; text = ""; has = 0; next } /^```/ { if (on && has && !done) { printf "%s", text; done = 1 } on = 0 } on { text = text $0 "\n"; if (index($0, want) == 1) has = 1 }' "$here/$1" | sed -E "s/(branch|tag|rev): \"[^\"]*\"/$at/"; }
# paged NAME FILE
paged() { rm -rf "${work:?}/$1"; mkdir -p "$work/$1"; block "$2" 'Package {' >"$work/$1/package.blood"; block "$2" 'namespace ' >"$work/$1/main.blood"; build "$1"; }

# weighed PACKAGE. The sizes of the pages are those of Linux x86-64.
weighed() {
    [ "$(uname -sm)" = 'Linux x86_64' ] || return 0
    told=$(sed -n 's/^\*\*Costs:\*\* the program above is \([0-9.]*\) MB.*/\1/p' "$here/$1/README.md")
    wc -c <"$work/$1/$1.out" | awk -v told="$told" '{ off = ($1 / 1e6 / told - 1) * 100; printf "   %+.1f%% from the page\n", off; exit off > 8 || off < -8 }' || { echo "WRONG $1: its page says $told MB"; exit 1; }
}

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
    readme) paged readme README.md ;;
    page:*) paged "${what#page:}" "${what#page:}/README.md"; weighed "${what#page:}" ;;
    listed) copy show listed; more listed 'languages themes lsp diff'; build listed ;;
    languages) copy show languages; more languages languages; text languages monacula.colors.Engine monacula.languages.Engine; build languages ;;
    themes) copy show themes; more themes themes; text themes 'let page = .*' '&; page.theme = monacula.themes.named(path) ?? page.theme'; build themes ;;
    *) copy "$what" "$what"; build "$what" ;;
esac; done
