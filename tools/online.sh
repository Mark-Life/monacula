#!/bin/sh
# tools/online.sh: takes the site that CI has built and checked for this commit of main into .deps/site, and compares its list of versions with that of this checkout. It puts nothing online: docs/release.md has the command for that.
set -eu
cd "$(dirname "$0")/.."
commit=$(git rev-parse HEAD)
run=$(gh run list --workflow site.yml --branch main --commit "$commit" --status success --limit 1 --json databaseId --jq '.[0].databaseId // empty')
if [ -z "$run" ]; then
    echo "No green run of Site on main for the commit $commit. Is this the newest main (git switch main && git pull)? Is the run still going (gh run list --workflow site.yml)?"
    exit 1
fi
rm -rf .deps/site .deps/pictures
gh run download "$run" --name site --dir .deps
list=releases/latest.json
if [ -e "site/public/$list" ]; then cmp "site/public/$list" ".deps/site/$list"; elif [ -e ".deps/site/$list" ]; then echo "the site has a list of versions, and this checkout has none"; exit 1; fi
echo "ready: .deps/site, from run $run. It offers: $(sed -n 's/^pub const VERSION: str = "\(.*\)"$/\1/p' site/pages/release.blood | grep . || echo 'no release')"
