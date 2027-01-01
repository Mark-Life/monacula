#!/bin/sh
# site/blood.sh: the Blood of this site, 0.0.30, as blood-web needs it. It goes into .deps and touches no other Blood. Prints its folder.
set -eu
version=0.0.30
case "$(uname -sm)" in
    "Linux x86_64") host=linux-x86_64 sum=634709a5df3dcea0b6922ad6d48c426cfe92987f1457c4a13e678ab4915cf1ab ;;
    "Linux aarch64") host=linux-arm64 sum=db755c912a1de54152ba1cb7bebcc0cf7266356416df4f29e650df3bae96a387 ;;
    "Darwin arm64") host=macos-arm64 sum=302e8fa1c7cdf15822870f8c4577eb7fd1f4796f06beedba6f545f2ac55007ed ;;
    *) echo "no Blood $version for $(uname -sm)" >&2; exit 1 ;;
esac
deps=$(cd "$(dirname "$0")/.." && pwd)/.deps
dir="$deps/blood-$version"
if [ ! -x "$dir/blood" ]; then
    mkdir -p "$deps"
    file="$deps/blood-$version.tar.gz"
    curl -fsSLo "$file" "https://github.com/anomalyco/blood/releases/download/v$version/blood-$version-$host.tar.gz"
    if command -v sha256sum >/dev/null; then echo "$sum  $file" | sha256sum -c - >&2; else echo "$sum  $file" | shasum -a 256 -c - >&2; fi
    mkdir -p "$dir.new"
    tar xzf "$file" -C "$dir.new"
    mv "$dir.new" "$dir"
    rm "$file"
fi
echo "$dir"
