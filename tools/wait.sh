#!/bin/sh
# tools/wait.sh WORKFLOW REF: waits until GitHub has checked REF, a branch or a tag, and is green. Prints the number of the run. Stopped halfway? The same command again.
set -eu
cd "$(dirname "$0")/.."
workflow=$1 ref=$2 commit=$(git rev-parse --verify "$2^{commit}") left=${TRIES:-36}
find_run() { gh run list --workflow "$workflow" --branch "$ref" --commit "$commit" --limit 1 --json databaseId --jq '.[0].databaseId // empty'; }
run=$(find_run)
while [ -z "$run" ]; do
    left=$((left - 1))
    [ "$left" -gt 0 ] || { echo "GitHub has no run of $workflow for $ref, commit $commit. Is that commit on GitHub?" >&2; exit 1; }
    sleep 5
    run=$(find_run)
done
# GitHub fails for a moment now and then: only a run that has ended without a green mark is red.
until gh run watch "$run" --interval 30 --compact --exit-status >&2; do
    left=$((left - 1))
    state=$(gh run view "$run" --json status --jq .status || true)
    if [ "$state" = completed ] || [ "$left" -le 0 ]; then
        printf '\n%s is not green. If a job is red, start it again, then run the same command again:\n  gh run rerun --failed %s\n' "$workflow" "$run" >&2
        exit 1
    fi
    sleep "${PAUSE:-30}"
done
echo "$run"
