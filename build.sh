#!/bin/bash
set -eu
cd "$(dirname "$0")"
out="build/米桌.app/Contents"
mkdir -p "$out/MacOS" "$out/Resources/web"
cp shared/calculator.js "$out/Resources/"
cp macOS/Info.plist "$out/"
cp web/{index.html,style.css,app.js,genshin-db-LICENSE.txt} "$out/Resources/web/"
for file in data achievements game-achievements; do
  if [ -f "web/$file.js" ]; then cp "web/$file.js" "$out/Resources/web/"
  else : > "$out/Resources/web/$file.js"; fi
done
if [ -d web/images ]; then cp -R web/images "$out/Resources/web/"; fi
mkdir -p build/Mizhuo.iconset
swift -module-cache-path "$PWD/build/cache" tools/icon.swift
cp build/AppIcon.icns "$out/Resources/"
swiftc -module-cache-path "$PWD/build/cache" macOS/*.swift -o "$out/MacOS/Mizhuo"
codesign --force --sign - build/米桌.app
