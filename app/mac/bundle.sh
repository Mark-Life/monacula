#!/bin/sh
# app/mac/bundle.sh [FOLDER]     builds the app for macOS into FOLDER, or into .deps/app
# app/mac/bundle.sh --install    the same, then copies it to /Applications, or to the folder in APPLICATIONS
# It is signed for this Mac only. No setting changes: which app opens a file stays your choice.
set -eu
cd "$(dirname "$0")/../.."
case ${1:-} in
    --install) install=1 out=.deps/app ;;
    -*) sed -n '2,4s/^# //p' "$0"; exit 2 ;;
    *) install=0 out=${1:-.deps/app} ;;
esac
word() { sed -n "s/^pub const $1: str = \"\(.*\)\"/\1/p" app/name.blood; }
name=$(word NAME) command=$(word COMMAND) id=$(word ID) version=$(word VERSION)
[ -n "$name" ] && [ -n "$command" ] && [ -n "$id" ] && [ -n "$version" ]
app=$out/$name.app
mkdir -p "$out"
rm -rf "${app:?}"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
blood build monacula.app.main -o "$app/Contents/MacOS/$command"
strip -x "$app/Contents/MacOS/$command"
cp LICENSE NOTICE licenses/*.txt "$app/Contents/Resources"
cp themes/NOTICE.md "$app/Contents/Resources/NOTICE-themes.md"
# Many of these have no type of their own in macOS, and it takes .ts for a film.
endings='ts mts cts tsx js mjs cjs jsx json json5 jsonc jsonl md markdown mdx html htm css scss sass less styl vue svelte py pyi rs go java kt kts swift c h cc cpp cxx hh hpp hxx m mm cs php rb lua sh bash zsh fish sql yaml yml toml xml ini cfg conf env properties lock log txt text csv tsv diff patch blood zig nix tf hcl proto graphql gql ex exs erl hs ml mli scala clj dart r jl pl vim cmake gradle tex rst adoc'
{
    cat <<END
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>$name</string>
<key>CFBundleExecutable</key><string>$command</string>
<key>CFBundleIdentifier</key><string>$id</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
<key>CFBundleShortVersionString</key><string>$version</string>
<key>CFBundleVersion</key><string>$version</string>
<key>LSMinimumSystemVersion</key><string>15.0</string>
<key>LSApplicationCategoryType</key><string>public.app-category.developer-tools</string>
<key>NSPrincipalClass</key><string>NSApplication</string>
<key>NSHighResolutionCapable</key><true/>
<key>CFBundleDocumentTypes</key><array>
<dict><key>CFBundleTypeName</key><string>Text</string><key>CFBundleTypeRole</key><string>Editor</string><key>LSHandlerRank</key><string>Alternate</string>
<key>LSItemContentTypes</key><array><string>public.text</string><string>public.source-code</string><string>public.script</string></array></dict>
<dict><key>CFBundleTypeName</key><string>Source code</string><key>CFBundleTypeRole</key><string>Editor</string><key>LSHandlerRank</key><string>Alternate</string>
<key>CFBundleTypeExtensions</key><array>
END
    for e in $endings; do echo "<string>$e</string>"; done
    echo '</array></dict></array></dict></plist>'
} >"$app/Contents/Info.plist"
plutil -lint -s "$app/Contents/Info.plist"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
echo "$app"
[ $install = 1 ] || exit 0
to=${APPLICATIONS:-/Applications}/$name.app
if [ -e "$to" ] && [ "$(plutil -extract CFBundleIdentifier raw "$to/Contents/Info.plist")" != "$id" ]; then echo "$to is another app"; exit 1; fi
if pgrep -qf "^$to/Contents/MacOS/$command"; then echo "quit $name first"; exit 1; fi
ditto "$app" "$to.new"
rm -rf "${to:?}"
mv "$to.new" "$to"
echo "$to"
