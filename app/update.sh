#!/bin/bash
# app/update.sh: builds the app as 9.0.1 and as 9.0.2, which take updates from a server on this computer, and does real updates. On Linux, macOS, and Windows in Git Bash.
# It types into the window in front: do not touch anything. Needs what the package script of the system needs, and bun.
# HANDS=1: on macOS the app presses its own keys, so the terminal needs no right, and it also runs over ssh. See app/mac/hands.sh.
# UPDATE_RUN=1: only the run, with the builds of the last time.
set -eu
unset MONACULA_KIND
cd "$(dirname "$0")/.."
all=.deps/update feed=http://127.0.0.1:8917/latest.json cc=${BLOOD_CC:-clang}
case $(uname) in
    Linux) pack='sh app/linux/package.sh' file=Monacula-linux-x64.tar.gz name=monacula-linux-x64 main=lib/monacula ;;
    Darwin) pack='sh app/mac/bundle.sh' file=Monacula-macos-arm64.zip name=Monacula.app main=Contents/MacOS/monacula ;;
    *) pack='bash app/windows/package.sh' file=Monacula-windows-x64.zip name=Monacula main=Monacula.exe ;;
esac
# macOS would go on to know the apps of the test, and could take one for the app.
forget() {
    find "$PWD/$all" -name Monacula.app -type d -prune -exec /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -u {} \; 2>/dev/null
}
[ "$(uname)" != Darwin ] || trap 'forget || true' EXIT
# Puts the folder $1/$name into the archive $1/$file, as the package scripts do.
archive() {
    rm -f "$1/$file"
    case $file in *.tar.gz) tar -C "$1" -czf "$1/$file" "$name" ;; *macos*) ditto -c -k --keepParent "$1/$name" "$1/$file" ;; *) (cd "$1" && 7z a -bso0 -tzip "$file" "$name") ;; esac
}
if [ -z "${UPDATE_RUN:-}" ]; then
    rm -rf "${all:?}"
    key=$(bun app/update.ts key $all)
    for version in 9.0.1 9.0.2; do
        MONACULA_TEST="$version $key $feed" $pack $all/$version
        [ -z "${HANDS:-}" ] || sh app/mac/hands.sh into $all/$version/$name $all/hands
        [ "$file" != Monacula-macos-arm64.zip ] || archive $all/$version
    done
    mkdir -p $all/9.0.3
    cp -R $all/9.0.2/$name $all/9.0.3/
    "$cc" -O1 -DVERSION='"9.0.3"' -o $all/9.0.3/$name/$main app/broken.c
    [ "$(uname)" != Darwin ] || codesign --force --sign - $all/9.0.3/$name
    archive $all/9.0.3
fi
there="$all/a folder"
rm -rf "${there:?}"
mkdir -p "$there"
case $file in
    *.tar.gz) tar -xzf $all/9.0.1/$file -C "$there" ;;
    *macos*) ditto -x -k $all/9.0.1/$file "$there" ;;
    *) $all/9.0.1/Monacula-Setup.exe //S; there="$LOCALAPPDATA/Programs/Monacula" name=current ;;
esac
if [ "$(uname)" = Linux ]; then
    bash app/linux/trial.sh $all/9.0.1/$file $all/9.0.2/$file
    unset DBUS_SESSION_BUS_ADDRESS XDG_RUNTIME_DIR
    work=$PWD/$all/screen rules=; mkdir -p "$work"
    . tools/screen.sh
fi
[ -z "${HANDS:-}" ] || export HANDS="$PWD/$all/hands"
bun app/update.ts run $all "$there/$name" $all/9.0.2/$file $all/9.0.3/$file
