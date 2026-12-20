#!/usr/bin/env bash
# Envoie out/exmar/ vers public_html/exmar/ sur Hostinger.
# SSH (recommandé, port 65002 chez Hostinger) :
#   HOST=... USER=u123456789 PORT=65002 MODE=ssh ./upload.sh
# FTP :
#   HOST=ftp.aissociate.re USER=... PASS=... MODE=ftp ./upload.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/out/exmar/"; REMOTE="${REMOTE_DIR:-domains/aissociate.re/public_html/exmar}"
[ -d "$SRC" ] || { echo "Lancez d'abord build.sh"; exit 1; }
case "${MODE:-ssh}" in
  ssh) rsync -avz --delete -e "ssh -p ${PORT:-65002}" "$SRC" "$USER@$HOST:$REMOTE/" ;;
  ftp) lftp -u "$USER,$PASS" "$HOST" -e "set ftp:ssl-allow yes; mirror -R --delete --verbose $SRC $REMOTE; bye" ;;
  *) echo "MODE=ssh|ftp"; exit 1 ;;
esac
echo "Déployé : https://www.aissociate.re/exmar/"
