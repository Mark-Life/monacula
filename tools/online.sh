#!/bin/sh
# tools/online.sh        takes the site that CI has built and checked for this commit of main into .deps/site. It puts nothing online: docs/release.md has the command for that.
# tools/online.sh now    does the site that is online offer the same version as this checkout?
set -eu
cd "$(dirname "$0")/.."
list=releases/latest.json
offer=$(sed -n 's/^pub const VERSION: str = "\(..*\)"$/\1/p' site/pages/release.blood)
same() { if [ -e "site/public/$list" ]; then cmp -s "site/public/$list" "$1"; else [ ! -e "$1" ]; fi; }
if [ "${1:-}" = now ]; then
    mkdir -p .deps
    rm -f .deps/live.json
    code=$(curl -s -o .deps/live.json -w '%{http_code}' "https://monacula.mark-life.com/$list")
    case $code in 200) ;; 404) rm -f .deps/live.json ;; *) echo "The site answers $code. Try again in a minute." >&2; exit 1 ;; esac
    same .deps/live.json || { echo 'The site that is online offers another version than this checkout. Try again in a minute, then the whole block.' >&2; exit 1; }
    echo "online: ${offer:-no release}"
    exit
fi
rm -rf .deps/site .deps/pictures
[ "$(git rev-parse HEAD)" = "$(git rev-parse main)" ] || { echo 'You are not on main: git switch main' >&2; exit 1; }
run=$(sh tools/wait.sh site.yml main)
gh run download "$run" --name site --dir .deps
same ".deps/site/$list" || { rm -rf .deps/site; echo 'The built site has another list of versions than this checkout.' >&2; exit 1; }
echo "ready: .deps/site, from run $run. It offers: ${offer:-no release}"
