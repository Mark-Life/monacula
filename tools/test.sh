#!/bin/sh
# Unit tests of all packages.
set -eu
cd "$(dirname "$0")/.."
for p in text files notes diff colors languages code zed-theme vscode-theme themes find view editor markdown diff-view window chat letters diff-window markdown-window hints lsp lsp-run rich rich-copy host demo app; do blood test "$p"; done
