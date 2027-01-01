#!/bin/sh
# tools/servers/get.sh [npm]: pinned language servers into .deps/servers, and nowhere else. `npm`: only those that run with node.
# clangd and blood are taken from PATH. Needs node, npm, curl.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
dir=${SERVERS:-$here/../../.deps/servers}
mkdir -p "$dir/bin"
dir=$(cd "$dir" && pwd)
cp "$here/package.json" "$here/package-lock.json" "$dir"
(cd "$dir" && npm ci --ignore-scripts --no-audit --no-fund)
if [ "${1:-}" = npm ]; then exit 0; fi

case "$(uname -s) $(uname -m)" in
"Linux x86_64") rust=x86_64-unknown-linux-gnu rust_sum=2611c78a21cddfc3f7e8755783b1d984b81f4cf23f5cfec70a4f3a0378429578 go=linux-amd64 go_sum=174b28eaedab04ef98bf14ee72d24122d14f66fcde618c76028b61d9f88fff91 ;;
"Darwin arm64") rust=aarch64-apple-darwin rust_sum=556215a084e400e6deb987b8709af36ccc06813c48188e417806e617a211eb44 go=darwin-arm64 go_sum=fc3e42ad253316ca380b8c79650e5949a2070035240bcba14020400eef19d2b0 ;;
*) echo "no Rust and Go servers for this system" >&2; exit 0 ;;
esac
fetch() {
  curl -fsSL -o "$dir/$2" "$1"
  echo "$3  $dir/$2" | if command -v sha256sum >/dev/null; then sha256sum -c -; else shasum -a 256 -c -; fi
}
if [ ! -x "$dir/rust-analyzer" ]; then
  fetch "https://github.com/rust-lang/rust-analyzer/releases/download/2026-12-28/rust-analyzer-$rust.gz" ra.gz "$rust_sum"
  gzip -dc "$dir/ra.gz" >"$dir/rust-analyzer.new"
  chmod +x "$dir/rust-analyzer.new"
  mv "$dir/rust-analyzer.new" "$dir/rust-analyzer"
  rm "$dir/ra.gz"
fi
if [ ! -x "$dir/bin/gopls" ]; then
  fetch "https://go.dev/dl/go1.27.5.$go.tar.gz" go.tgz "$go_sum"
  tar -xzf "$dir/go.tgz" -C "$dir"
  rm "$dir/go.tgz"
  # Go writes its counters into the home.
  mkdir -p "$dir/home"
  env HOME="$dir/home" GOPATH="$dir/gopath" GOCACHE="$dir/gocache" GOBIN="$dir/bin" GOTOOLCHAIN=local GOFLAGS=-modcacherw "$dir/go/bin/go" install golang.org/x/tools/gopls@v0.25.0
fi
