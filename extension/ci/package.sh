#!/usr/bin/env bash
# Canvas Flow CI, stage 3: build the Chrome Web Store zip (extension files only).
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./manifest.json').version")
OUT="dist/studyroom-${VERSION}.zip"
mkdir -p dist && rm -f "$OUT"
zip -qr "$OUT" manifest.json background content offscreen styles fonts assets popup.html popup.js popup.css \
  -x '*.DS_Store' -x '*/node_modules/*'
# The zip must load: manifest at the root, nothing from tests or CI.
LIST=$(unzip -l "$OUT")
grep -q ' manifest.json$' <<<"$LIST" || { echo "✗ manifest.json missing from zip"; exit 1; }
if grep -qE ' (tests|ci|\.github)/' <<<"$LIST"; then echo "✗ test or CI files in zip"; exit 1; fi
echo "✓ packaged $OUT ($(du -h "$OUT" | cut -f1 | tr -d ' '), $(tail -1 <<<"$LIST" | awk '{print $2}') files)"
