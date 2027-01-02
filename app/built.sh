#!/bin/sh
# Writes into the next build which commit it is: `--version` and "About" show it. Prints it too. A "+" says that the source was changed after it.
# MONACULA_KIND=release: for everybody. Refused without the key that signs updates, or with changes that no commit has.
# MONACULA_TEST="VERSION KEY FEED": a build for app/update.sh, that takes updates of another key and from a server on this computer.
set -eu
cd "$(dirname "$0")/.."
commit=$(git rev-parse HEAD 2>/dev/null | cut -c1-7)
commit=${commit:-unknown}
made=$(git log -1 --format=%ct 2>/dev/null || echo 0)
kind=${MONACULA_KIND:-}
[ -z "$(git status --porcelain --untracked-files=no 2>/dev/null)" ] || commit=$commit+
case $kind in
    '') ;;
    release)
        [ -z "${MONACULA_TEST:-}" ] || { echo 'a release is no test' >&2; exit 1; }
        grep -qE '^pub const UPDATE_KEY: str = "[0-9a-f]{64}"$' app/name.blood || { echo 'no release without a key for updates: bun tools/app-release.ts key, see docs/release.md' >&2; exit 1; }
        case $commit in unknown | *+) echo "no release of $commit: commit all first" >&2; exit 1 ;; esac ;;
    *) echo "MONACULA_KIND=$kind: only release" >&2; exit 1 ;;
esac
[ "$kind" != release ] || kind="release of $commit"
[ -z "${MONACULA_TEST:-}" ] || kind=test
{
    printf '#define MONACULA_BUILT "%s", "%s", "%s"\n' "$commit" "$made" "$kind"
    if [ "$kind" = test ]; then set -- $MONACULA_TEST; printf '#define MONACULA_TEST "%s", "%s", "%s"\n' "$1" "$2" "$3"; fi
} >app/native/built.h
echo "$commit"
