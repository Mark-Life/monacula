#!/bin/sh
# tools/send.sh NAME "WORDS" PATHS: brings your changes in PATHS into main: a branch NAME, a pull request, its checks, the merge. Then you are on main. Stopped halfway? The same command goes on.
set -eu
cd "$(dirname "$0")/.."
# In one piece, for git may put another version of this file in its place meanwhile.
{
name=$1 words=$2
shift 2
stop() { echo "$*" >&2; exit 1; }
changed() { [ -n "$(git status --porcelain -- "$@")" ]; }
in_main() { git merge-base --is-ancestor "$1" origin/main; }
to_main() { git switch -q main && git pull -q --ff-only; }

git fetch -q --prune origin
case $(git branch --show-current) in
    main)
        in_main main || stop 'Your main has commits that GitHub does not have. To see them: git log origin/main..main'
        if changed "$@"; then
            git switch -q -C "$name"
        elif git rev-parse -q --verify "refs/heads/$name" >/dev/null && ! in_main "$name"; then
            git switch -q "$name"
        fi ;;
    "$name") ;;
    *) stop 'You are on another branch. First: git switch main' ;;
esac
if changed "$@"; then
    git add -A -- "$@"
    git commit -q -m "$words" -- "$@"
fi
if in_main HEAD; then to_main; echo 'Nothing to send: main has all of it.'; exit 0; fi

git --no-pager diff --stat origin/main...HEAD
# The branch is only this script's. A second try takes the place of the first.
git push -q --force-with-lease -u origin "$name"
[ "$(gh pr view "$name" --json state --jq .state 2>/dev/null)" = OPEN ] || gh pr create --base main --head "$name" --title "$words" --body ''
left=${TRIES:-36}
# Of this commit: right after a push GitHub may still show the green checks of the one before.
checks() { gh pr view "$name" --json headRefOid,statusCheckRollup --jq "select(.headRefOid == \"$(git rev-parse HEAD)\") | .statusCheckRollup | length" 2>/dev/null || true; }
until n=$(checks) && [ "${n:-0}" -gt 0 ]; do
    left=$((left - 1))
    [ "$left" -gt 0 ] || stop 'GitHub has started no checks. The same command again. If its page says that the branch has conflicts, somebody has changed the same lines.'
    sleep 5
done
# GitHub fails for a moment now and then: only a check that says so is red.
red() { gh pr checks "$name" --json bucket --jq 'map(select(.bucket == "fail" or .bucket == "cancel")) | length' 2>/dev/null || true; }
until gh pr checks "$name" --watch --interval 30; do
    left=$((left - 1))
    n=$(red)
    if [ "${n:-0}" -gt 0 ] || [ "$left" -le 0 ]; then stop "Not all checks are green. If one is red: gh run list --branch $name, then gh run rerun --failed NUMBER. Then the same command again."; fi
    sleep "${PAUSE:-30}"
done
gh pr merge "$name" --merge --delete-branch --match-head-commit "$(git rev-parse HEAD)"
to_main
echo "Merged. You are on main."
exit
}
