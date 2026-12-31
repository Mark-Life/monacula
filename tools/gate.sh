#!/bin/sh
# Colors and code against Pierre, Blood against its compiler, patches against git, and the packages without a window as WebAssembly: fetches Pierre into .deps, makes the cases, builds the checkers, runs them.
set -eu
cd "$(dirname "$0")/.."
sh tools/pierre.sh
# Blood refuses a build cache inside the checkout: one outside it, for each checkout.
export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}"

pierre=.deps/pierre/packages/highlights
cases=.deps/cases
mkdir -p "$cases"
bun colors/tools/cases.ts "$pierre" samples "$cases/samples.cases"
bun colors/tools/cases.ts "$pierre" random "$cases/random.cases" 7 4

sh code/tools/gate.sh .deps/build/gate
sh colors/tools/check.sh .deps/build/check
for set in samples random; do
  .deps/build/gate/run "$cases/$set.cases"
  .deps/build/check/check cases "$cases/$set.cases"
done
.deps/build/check/check twin "$cases/samples.cases" 1 5000
# Other texts for each commit.
seed=$(printf '%d' "0x$(git rev-parse HEAD | cut -c1-7)")
echo "twin with seed $seed"
.deps/build/check/check twin "$cases/samples.cases" "$seed" 5000
sh colors/tools/real.sh
.deps/build/check/check real "$seed" 3000 .deps/real/*.*
.deps/build/check/check dense "$seed" 20000
.deps/build/check/check stress 1 100
.deps/build/check/check hard
# Prints only: a busy machine gives false alarms.
.deps/build/check/check slope 1 20
sh colors/tools/roles.sh
sh diff/tools/gate.sh .deps/build/diff $(git -C .deps/pierre ls-files | grep -E '\.(ts|md|json|wat)$' | sed 's|^|.deps/pierre/|' | xargs ls -d 2>/dev/null | head -400)
sh tools/layers.sh
echo "gate: passed"
