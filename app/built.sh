#!/bin/sh
# Writes the commit into the next build: `--version` and "About" show it. Prints it too. A "+" says that the source was changed after it.
set -eu
cd "$(dirname "$0")/.."
commit=$(git rev-parse --short=7 HEAD 2>/dev/null || echo unknown)
[ -z "$(git status --porcelain --untracked-files=no 2>/dev/null)" ] || commit=$commit+
printf '#define MONACULA_BUILT "%s"\n' "$commit" >app/native/built.h
echo "$commit"
