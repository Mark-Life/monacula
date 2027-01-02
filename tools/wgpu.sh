#!/bin/sh
# sudo sh tools/wgpu.sh: puts wgpu-native v29 for Linux x86-64 into /usr/local, for windows of Blood's `ui`.
# And the protocol of Wayland for input methods: with these two files there `ui` takes Chinese, Japanese and Korean under Wayland, without them it builds too and does not.
# It has to be there: Blood 0.0.28 refuses headers from other folders when `ui` is a package from outside.
# With --static only the static library: then it goes into the program, and a machine that runs it needs no libwgpu_native.so.
set -eu
[ "$(uname -sm)" = "Linux x86_64" ] || { echo "only for Linux on x86-64, this is $(uname -sm)"; exit 1; }
for t in curl unzip; do command -v $t >/dev/null || { echo "needs $t"; exit 1; }; done
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
curl -fsSLo "$work/wgpu.zip" https://github.com/gfx-rs/wgpu-native/releases/download/v29.0.1.1/wgpu-linux-x86_64-release.zip
echo "95a4d90c071005a98d03eab348beaa6b07e16eb00d1dcdb9f8348f75eb97ec5a  $work/wgpu.zip" | sha256sum -c
unzip -q "$work/wgpu.zip" -d "$work"
mkdir -p /usr/local/include/webgpu
cp "$work"/include/webgpu/*.h /usr/local/include/webgpu
if [ "${1:-}" = --static ]; then lib=libwgpu_native.a; rm -f /usr/local/lib/libwgpu_native.so; else lib=libwgpu_native.so; fi
cp "$work/lib/$lib" /usr/local/lib
mkdir -p /usr/local/include/third_party
while read -r sum name; do
    here=$(dirname "$0")/wayland/$name
    if [ -e "$here" ]; then cp "$here" "$work"; else curl -fsSLo "$work/$name" "https://raw.githubusercontent.com/Mark-Life/monacula/main/tools/wayland/$name"; fi
    echo "$sum  $work/$name" | sha256sum -c
    cp "$work/$name" /usr/local/include/third_party
done <<END
ce8143414c4d3c761bff5c5f237212cb7bfb50acc761b210abc8ade47285dad3  text-input-unstable-v3-client-protocol.h
328617d6f4d21ec2315d2f545b7e320446861f5425f40f09ad2f913f63e7a82d  text-input-unstable-v3-protocol.c
END
ldconfig
