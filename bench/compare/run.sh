#!/bin/sh
# bench/compare/run.sh [OUT.md]: Monacula beside other programs, on this machine. macOS or Linux, no window. The rules: bench/compare/README.md.
# Needs Blood, Clang, wasm-ld, git, curl, Bun and Cargo. All that it fetches goes into .deps, which git ignores.
set -eu
cd "$(dirname "$0")/../.."
root=$(pwd)
out=.deps/compare
mkdir -p "$out"
sh bench/texts.sh
sh tools/blood.sh
cp bench/compare/package.json bench/compare/bun.lock bench/compare/*.ts "$out"
(cd "$out" && bun install --silent --frozen-lockfile --ignore-scripts)
cargo build --quiet --release --locked --manifest-path bench/compare/imara/Cargo.toml --target-dir "$out/imara"

dir=.deps/build/compare.src
members="text notes diff colors languages code"
rm -rf "$dir"
mkdir -p "$dir"
cp -R $members bench/compare/own package.lock "$dir"
echo "Workspace { members: [$(printf '"%s", ' $members own | sed 's/, $//')] }" >"$dir/workspace.blood"
(
    cd "$dir"
    # One cache for each copy, outside the checkout.
    export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-compare"
    blood pkg lock >/dev/null
    blood build monacula.compare.main -o "$root/$out/compare" >&2
    blood build monacula.compare --target wasm32-unknown-unknown --emit cdylib -o "$root/$out/compare.wasm" >&2
)

cd "$out"
texts=../texts
[ -f diffs/empty.new ] || bun diffs.ts texts ../blood diffs
i=0
while [ $i -lt 10 ]; do cat "$texts/large.ts.txt"; i=$((i + 1)); done >100k.ts.txt
rm -rf raw
mkdir raw
# Three rounds, and in each one program after the other, so that a slow minute of the machine hits all of them.
for round in 1 2 3; do
    echo "round $round of 3" >&2
    for of in typescript:ts json:jsonc css:css html:html; do
        lang=${of%:*} file=$texts/large.${of#*:}.txt
        ./compare colors "$lang" "$file" | sed "s/^/monacula, native	$lang /"
        for engine in monacula pierre lezer 'shiki oniguruma' 'shiki javascript' highlight.js; do
            bun colors.ts "$engine" colors "$lang" "$file" | sed "s/^/$engine	$lang /"
        done
    done >"raw/$round.txt"
    {
        ./compare cold typescript "$texts/small.ts.txt" | sed "s/^/monacula, native	/"
        for engine in monacula pierre lezer 'shiki oniguruma' 'shiki javascript' highlight.js; do bun colors.ts "$engine" cold typescript "$texts/small.ts.txt" | sed "s/^/$engine	/"; done
        ./compare edits 100k.ts.txt | sed "s/^/monacula, native	/"
        for engine in monacula pierre lezer; do bun colors.ts "$engine" edits 100k.ts.txt | sed "s/^/$engine	/"; done
        ./compare diffs diffs few many each
        imara/release/imara diffs few many each
        bun diffs.ts git diffs few many each
    } >>"raw/$round.txt"
done

if [ "$(uname)" = Darwin ]; then cpu=$(sysctl -n machdep.cpu.brand_string); else cpu=$(sed -n 's/^model name[^:]*: //p' /proc/cpuinfo | head -1); fi
{
    echo "$cpu, $(uname -s), Bun $(bun --version), $(blood --version | cut -d' ' -f1,2), $(git --version), $(date '+%d %b %Y'), commit $(git -C "$root" describe --always --dirty --exclude '*' 2>/dev/null || echo unknown)"
    echo
    bun table.ts raw/1.txt raw/2.txt raw/3.txt
} >raw/table.md
cat raw/table.md
cd "$root"
[ $# -eq 0 ] || cp "$out/raw/table.md" "$1"
