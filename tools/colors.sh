#!/bin/sh
# tools/colors.sh SEED TWIN REAL DENSE: the lexers written by hand against the translated ones, with so many rounds of each kind.
# CI runs it short, always with one seed, so that only a change makes it fail. tools/gate.sh runs it long, with other texts for each commit.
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
"$check" twin .deps/cases/samples.cases "$1" "$2"
"$check" real "$1" "$3" .deps/real/*.*
"$check" dense "$1" "$4"
