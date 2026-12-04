#!/bin/sh
# Packages the built Reaper.app as a zip and a drag-to-Applications DMG, with SHA-256 checksums.
# hdiutil makes a plain DMG without scripting Finder, so it runs unattended and in CI.
set -eu
APP=src-tauri/target/release/bundle/macos/Reaper.app
OUT=dist-release
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT

rm -rf "$OUT"
mkdir -p "$OUT"
ditto -c -k --keepParent "$APP" "$OUT/Reaper.zip"

ditto "$APP" "$STAGE/Reaper.app"
ln -s /Applications "$STAGE/Applications"
hdiutil create -volname Reaper -srcfolder "$STAGE" -ov -format UDZO -quiet "$OUT/Reaper.dmg"

cd "$OUT"
shasum -a 256 Reaper.zip > Reaper.zip.sha256
shasum -a 256 Reaper.dmg > Reaper.dmg.sha256
ls -l
