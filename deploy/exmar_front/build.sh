#!/usr/bin/env bash
# Construit exmar_front pour https://www.aissociate.re/exmar/
# Usage : VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... ./build.sh
# Sortie : deploy/exmar_front/out/exmar/  (+ exmar.zip, à décompresser dans public_html/)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
BASE_PATH="${BASE_PATH:-/exmar/}"
REF="${EXMAR_FRONT_REF:-main}"
: "${VITE_SUPABASE_URL:?VITE_SUPABASE_URL manquant}"
: "${VITE_SUPABASE_ANON_KEY:?VITE_SUPABASE_ANON_KEY manquant}"

WORK="$HERE/.work"; OUT="$HERE/out"
rm -rf "$WORK" "$OUT"; mkdir -p "$OUT"
git clone --depth 1 --branch "$REF" https://github.com/Aissociate/exmar_front "$WORK/src"
cd "$WORK/src"
# Le patch n'est appliqué que si l'amont ne gère pas encore BASE_PATH
if ! grep -q "BASE_PATH" vite.config.ts; then git apply "$HERE/subpath.patch"; fi
npm ci --no-audit --no-fund
BASE_PATH="$BASE_PATH" npm run build

DEST="$OUT/exmar"; cp -r dist "$DEST"
sed "s#RewriteBase /exmar/#RewriteBase ${BASE_PATH}#" "$HERE/htaccess" > "$DEST/.htaccess"
(cd "$OUT" && zip -qr exmar.zip exmar)
echo "OK : $DEST  et  $OUT/exmar.zip"
