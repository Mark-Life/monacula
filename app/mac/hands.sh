#!/bin/sh
# app/mac/hands.sh into APP FOLDER     lets the checks type into APP, a copy for the checks: see hands.m
# app/mac/hands.sh ask FOLDER WORDS    type WORDS | press mod+shift+p | front PROCESS | owner | titles | picture PNG. Ends with 1 if no app answers
set -eu
what=$1
case $what in
    into)
        app=$2 folder=$3
        mkdir -p "$folder"
        folder=$(cd "$folder" && pwd -P)
        "${BLOOD_CC:-cc}" -fobjc-arc -O1 -Wall -Wextra -Werror -dynamiclib -o "$folder/hands.dylib" "$(dirname "$0")/hands.m" -framework AppKit -framework Carbon
        plutil -insert LSEnvironment -json "{\"DYLD_INSERT_LIBRARIES\":\"$folder/hands.dylib\",\"MONACULA_HANDS\":\"$folder\"}" "$app/Contents/Info.plist"
        codesign --force --sign - "$folder/hands.dylib"
        codesign --force --sign - "$app" ;;
    ask)
        folder=$2; shift 2
        rm -f "$folder/answer"
        printf '%s' "$*" >"$folder/next"
        mv "$folder/next" "$folder/ask"
        tries=0
        until [ -e "$folder/answer" ]; do [ $((tries += 1)) -le 300 ] || { rm -f "$folder/ask"; exit 1; }; sleep 0.01; done
        cat "$folder/answer" ;;
esac
