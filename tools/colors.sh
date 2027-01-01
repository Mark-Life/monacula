#!/bin/sh
# tools/colors.sh TWIN REAL DENSE: the lexers written by hand against the translated ones, with so many rounds of each kind, and other texts for each commit.
# CI runs it short, tools/gate.sh long.
set -eu
cd "$(dirname "$0")/.."
sh tools/pierre.sh
# Blood refuses a build cache inside the checkout: one outside it, for each checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}"
sh colors/tools/real.sh
mkdir -p .deps/cases
bun colors/tools/cases.ts .deps/pierre/packages/highlights samples .deps/cases/samples.cases
sh colors/tools/check.sh .deps/build/check
check=.deps/build/check/check
seed=$(printf '%d' "0x$(git rev-parse HEAD | cut -c1-7)")
echo "seed $seed"
"$check" twin .deps/cases/samples.cases "$seed" "$1"
"$check" real "$seed" "$2" .deps/real/*.*
"$check" dense "$seed" "$3"
