#!/usr/bin/env bash
# Construit exmar_front pour https://www.aissociate.re/exmar/
# Usage : VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... ./build.sh
# Sortie : deploy/exmar_front/out/exmar/  (+ exmar.zip, à décompresser dans public_html/)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
BASE_PATH="${BASE_PATH:-/exmar/}"
# Le correctif exmar.patch est écrit pour ce commit précis de l'amont.
REF="${EXMAR_FRONT_REF:-cd22750}"
: "${VITE_SUPABASE_URL:?VITE_SUPABASE_URL manquant}"
: "${VITE_SUPABASE_ANON_KEY:?VITE_SUPABASE_ANON_KEY manquant}"

WORK="$HERE/.work"; OUT="$HERE/out"
rm -rf "$WORK" "$OUT"; mkdir -p "$OUT"
git clone https://github.com/Aissociate/exmar_front "$WORK/src"
cd "$WORK/src"
git checkout -q "$REF"
# Sous-chemin /exmar/, schéma exmar, stockage et fonctions exmar-*, connexion par lien e-mail
git apply "$HERE/exmar.patch"
npm ci --no-audit --no-fund
BASE_PATH="$BASE_PATH" npm run build

DEST="$OUT/exmar"; cp -r dist "$DEST"
sed "s#RewriteBase /exmar/#RewriteBase ${BASE_PATH}#" "$HERE/htaccess" > "$DEST/.htaccess"
(cd "$OUT" && zip -qr exmar.zip exmar)
echo "OK : $DEST  et  $OUT/exmar.zip"
