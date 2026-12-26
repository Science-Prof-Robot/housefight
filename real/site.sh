#!/bin/sh
# Collect exactly what a browser needs into a folder: sh site.sh DEST
set -eu; cd "$(dirname "$0")"; D=$1; rm -rf "$D"; mkdir -p "$D/assets"
cp index.html extras.min.js three.module.min.js three.core.min.js CREDITS.txt "$D"; cp assets/*.jpg assets/*.txt assets/moves.json "$D/assets"; cp _headers "$D"
