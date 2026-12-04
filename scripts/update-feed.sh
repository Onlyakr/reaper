#!/bin/sh
# Adds the signed update bundle and latest.json, the update feed (docs/adr/0005-update-feed.md),
# to dist-release/. Run after a `tauri build` with createUpdaterArtifacts and the signing key.
#   sh scripts/update-feed.sh 0.3.0 https://github.com/Onlyakr/reaper/releases/download/v0.3.0
set -eu
VERSION=$1
BASE_URL=$2
BUNDLE=${BUNDLE_DIR:-src-tauri/target/release/bundle/macos}
OUT=${OUT_DIR:-dist-release}

if [ ! -f "$BUNDLE/Reaper.app.tar.gz.sig" ]; then
  echo "No signed update bundle in $BUNDLE. Build with createUpdaterArtifacts and TAURI_SIGNING_PRIVATE_KEY." >&2
  exit 1
fi

mkdir -p "$OUT"
cp "$BUNDLE/Reaper.app.tar.gz" "$BUNDLE/Reaper.app.tar.gz.sig" "$OUT/"

jq -n \
  --arg version "$VERSION" \
  --arg notes "See the release notes on GitHub." \
  --arg date "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  --arg signature "$(cat "$OUT/Reaper.app.tar.gz.sig")" \
  --arg url "$BASE_URL/Reaper.app.tar.gz" \
  '{version: $version, notes: $notes, pub_date: $date,
    platforms: {"darwin-aarch64": {signature: $signature, url: $url}}}' \
  > "$OUT/latest.json"

cd "$OUT"
shasum -a 256 Reaper.app.tar.gz > Reaper.app.tar.gz.sha256
