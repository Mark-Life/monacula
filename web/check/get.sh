#!/bin/sh
# web/check/get.sh BROWSER...: chromium, firefox, webkit, in the versions of Playwright 1.66.1, into .deps/browsers. Nothing outside of this folder changes.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
dir="$here/../../.deps/browsers"
mkdir -p "$dir"
cp "$here/package.json" "$here/bun.lock" "$dir"
cd "$dir"
bun install --silent --frozen-lockfile --ignore-scripts
PLAYWRIGHT_BROWSERS_PATH="$dir/programs" bun node_modules/playwright/cli.js install --only-shell "$@"
