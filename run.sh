#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN="$ROOT_DIR/src-tauri/target/release/brone-gui"

if [ ! -x "$BIN" ]; then
  echo "Binary tidak ditemukan atau belum executable: $BIN" >&2
  echo "Jalankan 'cargo tauri build' terlebih dahulu." >&2
  exit 1
fi

exec env WEBKIT_DISABLE_DMABUF_RENDERER=1 GDK_BACKEND=x11 "$BIN" "$@" 
