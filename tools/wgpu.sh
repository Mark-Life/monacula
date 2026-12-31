#!/bin/sh
# . tools/wgpu.sh: what a window on Linux x86-64 needs besides the packages of the system (docs/demo.md): wgpu-native v29 goes to .deps, and BLOOD_CC becomes a Clang that finds it.
# Stand in the root of the repo. CLANG names another Clang than `clang`.
wgpu=$PWD/.deps/wgpu
if [ ! -f "$wgpu/lib/libwgpu_native.so" ]; then
    mkdir -p "$wgpu"
    curl -fsSLo "$wgpu/wgpu.zip" https://github.com/gfx-rs/wgpu-native/releases/download/v29.0.1.1/wgpu-linux-x86_64-release.zip
    echo "95a4d90c071005a98d03eab348beaa6b07e16eb00d1dcdb9f8348f75eb97ec5a  $wgpu/wgpu.zip" | sha256sum -c && unzip -qo "$wgpu/wgpu.zip" -d "$wgpu" && rm "$wgpu/wgpu.zip"
fi
cat >"$wgpu/wgpu-clang" <<END
#!/bin/sh
exec ${CLANG:-clang} -DUI_LINUX_HAS_WGPU=1 -I"$wgpu/include" -L"$wgpu/lib" -Wl,-rpath,"$wgpu/lib" "\$@"
END
chmod +x "$wgpu/wgpu-clang"
export BLOOD_CC="$wgpu/wgpu-clang"
