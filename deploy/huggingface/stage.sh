#!/usr/bin/env bash
# Assemble the folder that is uploaded to the Hugging Face Space: this Dockerfile and README plus
# the backend (with models/best.pt), the website's source and the recipes/USDA code. Secrets (.env), virtualenvs and
# node_modules are left out.
#
#   deploy/huggingface/stage.sh            # -> ../shelflife-space next to the repo
#   deploy/huggingface/stage.sh some/dir   # -> some/dir (must not exist, or be an earlier stage)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
out="${1:-$repo/../shelflife-space}"

if [ -e "$out" ]; then
  if [ ! -f "$out/.shelflife-space" ]; then
    echo "$out exists and wasn't made by this script; pick another folder" >&2
    exit 1
  fi
  rm -rf "$out"
fi
mkdir -p "$out"
touch "$out/.shelflife-space"
cp "$here/Dockerfile" "$here/README.md" "$out/"
rsync -a --exclude .env --exclude .venv --exclude __pycache__ --exclude .pytest_cache \
  "$repo/ShelfLife/backend/" "$out/backend/"
rsync -a --exclude node_modules --exclude dist --exclude .env --exclude '.env.*' \
  "$repo/ShelfLife/frontend/" "$out/frontend/"
rsync -a --exclude venv --exclude .venv --exclude __pycache__ --exclude .pytest_cache --exclude tests \
  "$repo/shelflife-recipes-api/" "$out/recipes-api/"
[ -f "$out/backend/models/best.pt" ] || { echo "backend/models/best.pt is missing" >&2; exit 1; }
echo "Staged in $out ($(du -sh "$out" | cut -f1))"
