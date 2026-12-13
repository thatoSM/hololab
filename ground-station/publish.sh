#!/usr/bin/env bash
# Usage: ground-station/publish.sh <image> <norad> <aosMs> <losMs> <weather.json>
# Adds the image to the `passes` branch (a single force-pushed commit, newest 20 images) using YOUR git credentials.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO_URL=$(git remote get-url origin)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
git clone --quiet --depth 1 --branch passes "$REPO_URL" "$WORK/p" 2>/dev/null || { mkdir -p "$WORK/p"; git -C "$WORK/p" init --quiet -b passes; git -C "$WORK/p" remote add origin "$REPO_URL"; }
npx tsx scripts/publish-pass-image.ts "$1" "$2" "$3" "$4" "$5" "$WORK/p"
cd "$WORK/p"
git checkout --quiet --orphan tmp-publish
git add -A
git -c user.name="hololab-station" -c user.email="station@users.noreply.github.com" commit --quiet -m "Pass image $(date -u +%FT%TZ)"
git push --quiet --force origin tmp-publish:passes
echo "published to branch 'passes'"
