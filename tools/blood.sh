#!/bin/sh
# Fetches the sources of Blood 0.0.28 into .deps/blood: the compiler's highlighter, and real files to compare with it.
set -eu
commit=c3b7430d145ebedb7248e0b92a86780d14c8c211
dir="$(cd "$(dirname "$0")/.." && pwd)/.deps/blood"
[ "$(cat "$dir/.ready" 2>/dev/null || true)" = "$commit" ] && exit 0

rm -rf "$dir"
git init -q "$dir"
git -C "$dir" remote add origin https://github.com/anomalyco/blood
git -C "$dir" sparse-checkout set compiler std pkg skills examples apps
git -C "$dir" fetch -q --depth 1 --filter=blob:none origin "$commit"
git -C "$dir" checkout -q FETCH_HEAD
echo "$commit" > "$dir/.ready"
