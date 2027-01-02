#!/bin/sh
# bench/work.sh: counts the work of a letter and of opening a file, in instructions of the processor, and fails when one is over its limit.
# It counts under Valgrind, so a busy or slow machine gives the same numbers. After a change that costs more on purpose, set the limit anew, and say why.
# Each case runs twice, with few and with many keys: the difference is the work of the keys alone. Needs valgrind.
set -eu
cd "$(dirname "$0")/.."
root=$(pwd)
out=$root/.deps/work
if [ "${1:-}" != --built ]; then
  dir=.deps/build/work.src
  rm -rf "$dir"
  mkdir -p "$dir/bench"
  cp -R text notes colors languages code find letters view editor package.lock "$dir"
  cp -R bench/work "$dir/bench"
  echo 'Workspace { members: ["text", "notes", "colors", "languages", "code", "find", "letters", "view", "editor", "bench/work"] }' >"$dir/workspace.blood"
  (
    cd "$dir"
    # One cache for each copy, outside the checkout.
    export BLOOD_DB="${BLOOD_DB:-${XDG_CACHE_HOME:-$HOME/.cache}/monacula/$(pwd | cksum | cut -d' ' -f1)}-work"
    blood pkg lock >/dev/null
    blood build monacula.bench.work.main -o "$out"
  )
fi
# Nothing counted is no pass: a program that fails, or no count, stops here.
count() {
  log=$(valgrind --tool=cachegrind --cache-sim=no --cachegrind-out-file=/dev/null "$out" "$1" "$2" docs/sample/queue.ts 2>&1) &&
    refs=$(printf '%s\n' "$log" | sed -n 's/,//g; s/.*I *refs: *//p') && [ "${refs:-0}" -gt 0 ] && echo "$refs" && return
  printf '%s\nnot counted: %s %s\n' "$log" "$1" "$2" >&2
  return 1
}
bad=0
echo "case            instructions      limit"
while read -r name few many limit; do
  a=$(count "$name" "$few")
  b=$(count "$name" "$many")
  each=$(((b - a) / (many - few)))
  note=
  [ "$each" -le "$limit" ] || { note='  too many'; bad=1; }
  [ "$each" -gt 0 ] || { note='  the keys did nothing'; bad=1; }
  printf '%-15s %12d %10d%s\n' "$name" "$each" "$limit" "$note"
done <<'LIMITS'
line-end 0 200 138000
line-middle 0 200 272000
file-one-place 0 200 54000
file-anywhere 0 200 76000
bare-key 0 1000 14500
many-carets 0 5 95000000
frame 0 20 2600000
open 0 3 9700000
all-colors 0 2 64000000
LIMITS
exit $bad
