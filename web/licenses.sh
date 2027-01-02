#!/bin/sh
# web/licenses.sh ROOT OUT: the licenses of all that is in a program for a browser.
set -eu
root=$1
out=$2
cp "$root/web/licenses.html" "$out"
for f in LICENSE NOTICE themes/NOTICE.md licenses/Apache-2.0.txt licenses/Blood-MIT.txt licenses/VSCode-MIT.txt app/licenses/Blood-THIRD-PARTY-NOTICES.txt app/licenses/UNICODE-LICENSE.txt; do
  name=$(echo "$f" | sed 's|^themes/NOTICE|NOTICE-themes|; s|.*/||; s|\.md$||; s|\.txt$||')
  cp "$root/$f" "$out/$name.txt"
done
