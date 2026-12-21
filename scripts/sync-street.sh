#!/usr/bin/env bash
# Build the jayverse-game street as static files and copy them into public/street-game/ for /live/street.
# It builds in a temporary copy, because a running dev server of that repo uses the same .next folder.
# Only what the street and the settlement screen need is kept.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
src="${1:-$here/../jayverse-game}"
[ -d "$src/node_modules" ] || { echo "no installed jayverse-game at $src" >&2; exit 1; }
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
rsync -a --exclude .next --exclude out --exclude .git --exclude '.env*' "$src/" "$tmp/"
(cd "$tmp" && EXPORT_STATIC=1 NEXT_PUBLIC_BASE_PATH=/street-game NEXT_TELEMETRY_DISABLED=1 npx next build)
dest="$here/public/street-game"
rm -rf "$dest"
mkdir -p "$dest"
for p in _next street street.html street.txt settlement settlement.html settlement.txt; do cp -R "$tmp/out/$p" "$dest/$p"; done
du -sh "$dest"
