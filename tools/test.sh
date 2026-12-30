#!/bin/sh
# Unit tests of all packages.
set -eu
cd "$(dirname "$0")/.."
for p in text colors code view demo; do blood test "$p"; done
