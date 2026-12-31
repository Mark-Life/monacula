#!/bin/sh
# Unit tests of all packages.
set -eu
cd "$(dirname "$0")/.."
for p in text notes diff colors languages code zed-theme themes find view editor diff-view demo; do blood test "$p"; done
