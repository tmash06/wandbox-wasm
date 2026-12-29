#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cache=${WANDBOX_CACHE:-"$PWD/.cache/assets"}
mkdir -p "$cache"
cache=$(cd "$cache" && pwd)
while read -r digest name; do
  case "$name" in
    clang-*.tgz) base=https://registry.npmjs.org/@yowasp/clang/- ;;
    browser_wasi_shim-*.tgz) base=https://registry.npmjs.org/@bjorn3/browser_wasi_shim/- ;;
    clangd.*) base=https://wandbox.org/static/wasm ;;
    *) exit 1 ;;
  esac
  file="$cache/$name"
  verify() { printf '%s  %s\n' "$digest" "$1" | shasum -a 256 -c -; }
  if [[ ! -f "$file" ]] || ! verify "$file"; then
    curl -fsSL --retry 3 "$base/$name" -o "$file.part"
    verify "$file.part"
    mv "$file.part" "$file"
  fi
  case "$name" in
    clang-*) dest=public/vendor/clang ;;
    browser_wasi_shim-*) dest=public/vendor/wasi ;;
    clangd.*) mkdir -p public/static/wasm; cp "$file" public/static/wasm/; continue ;;
  esac
  mkdir -p "$dest"
  tar -xzf "$file" -C "$dest" --strip-components=1
done < assets.sha256
