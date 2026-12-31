#!/bin/sh
# app/mac/bundle.sh [FOLDER]     builds the app for macOS into FOLDER, or into .deps/app
# app/mac/bundle.sh --install    the same, then copies it to /Applications, or to the folder in APPLICATIONS
# It is signed for this Mac only. No setting changes: which app opens a file stays your choice.
# BUNDLE_ID and BUNDLE_NAME: for a second one beside the usual one, to try something.
set -eu
cd "$(dirname "$0")/../.."
case ${1:-} in
    --install) install=1 out=.deps/app ;;
    -*) sed -n '2,5s/^# //p' "$0"; exit 2 ;;
    *) install=0 out=${1:-.deps/app} ;;
esac
word() { sed -n "s/^pub const $1: str = \"\(.*\)\"/\1/p" app/name.blood; }
name=${BUNDLE_NAME:-$(word NAME)} command=$(word COMMAND) id=${BUNDLE_ID:-$(word ID)} version=$(word VERSION)
[ -n "$name" ] && [ -n "$command" ] && [ -n "$id" ] && [ -n "$version" ]
app=$out/$name.app to=${APPLICATIONS:-/Applications}/$name.app
if [ $install = 1 ]; then
    if [ -e "$to" ] && [ "$(plutil -extract CFBundleIdentifier raw "$to/Contents/Info.plist")" != "$id" ]; then echo "$to is another app"; exit 1; fi
    if pgrep -qf "^$to/Contents/MacOS/$command"; then echo "quit $name first"; exit 1; fi
fi
# Which commit it is, for "About Monacula".
build=$(git rev-list --count HEAD 2>/dev/null || echo 0)
mkdir -p "$out"
rm -rf "${app:?}"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Helpers" "$app/Contents/Resources"
blood build monacula.app.main -o "$app/Contents/MacOS/$command"
strip -x "$app/Contents/MacOS/$command"
"${BLOOD_CC:-cc}" -std=c2x -O2 -Wall -Wextra -Werror -mmacosx-version-min=15.0 -o "$app/Contents/Helpers/$command" app/mac/monacula.c
cp app/icon/monacula.icns "$app/Contents/Resources/$command.icns"
cp LICENSE NOTICE licenses/*.txt "$app/Contents/Resources"
cp themes/NOTICE.md "$app/Contents/Resources/NOTICE-themes.md"
# No list of endings: with one, macOS made this app the default for 61 of 94 kinds of files after its first start.
# The second entry takes all other files that are dropped on the Dock. With the rank None it is offered for none and the default of none.
cat >"$app/Contents/Info.plist" <<END
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>$name</string>
<key>CFBundleExecutable</key><string>$command</string>
<key>CFBundleIdentifier</key><string>$id</string>
<key>CFBundleIconFile</key><string>$command</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
<key>CFBundleShortVersionString</key><string>$version</string>
<key>CFBundleVersion</key><string>$build</string>
<key>LSMinimumSystemVersion</key><string>15.0</string>
<key>LSApplicationCategoryType</key><string>public.app-category.developer-tools</string>
<key>NSPrincipalClass</key><string>NSApplication</string>
<key>NSHighResolutionCapable</key><true/>
<key>CFBundleDocumentTypes</key><array>
<dict><key>CFBundleTypeName</key><string>Text</string><key>CFBundleTypeRole</key><string>Editor</string><key>LSHandlerRank</key><string>Alternate</string>
<key>LSItemContentTypes</key><array><string>public.text</string><string>public.source-code</string><string>public.script</string></array></dict>
<dict><key>CFBundleTypeName</key><string>File</string><key>CFBundleTypeRole</key><string>Editor</string><key>LSHandlerRank</key><string>None</string>
<key>LSItemContentTypes</key><array><string>public.data</string></array></dict>
</array></dict></plist>
END
plutil -lint -s "$app/Contents/Info.plist"
codesign --force --sign - "$app/Contents/Helpers/$command"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
echo "$app"
[ $install = 1 ] || exit 0
rm -rf "${to:?}.new"
ditto "$app" "$to.new"
codesign --verify --strict "$to.new"
rm -rf "${to:?}"
mv "$to.new" "$to"
# A second one with the same id could be opened in the place of this one.
rm -rf "${app:?}"
echo "$to"
