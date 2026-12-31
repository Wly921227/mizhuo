#!/bin/bash
# Sign the complete bundle and test exactly what users will unpack.
set -euo pipefail
app=${1:-src-tauri/target/release/bundle/macos/米桌.app}
archive=${2:-build/mizhuo-macos.zip}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

codesign --force --sign - "$app"
ditto -c -k --keepParent "$app" "$work/package.zip"
ditto -x -k "$work/package.zip" "$work/unpacked"
bundle="$work/unpacked/米桌.app"
codesign --verify --deep --strict --verbose=2 "$bundle"
python3 tools/smoke.py "$bundle/Contents/MacOS/mizhuo" --require-ready
mv "$work/package.zip" "$archive"
