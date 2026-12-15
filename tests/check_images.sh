#!/usr/bin/env bash
# Fails if web images are missing or too large.
set -e
cd "$(dirname "$0")/.."
n=$(ls public/images/web/*.jpg 2>/dev/null | wc -l); t=$(ls public/images/web/thumbs/*.jpg 2>/dev/null | wc -l)
[ "$n" -ge 30 ] && [ "$t" -ge 30 ] || { echo "FAIL: expected >=30 web images and thumbs, got $n/$t"; exit 1; }
big=$(find public/images/web -maxdepth 1 -name '*.jpg' -size +400k; find public/images/web/thumbs -name '*.jpg' -size +80k)
[ -z "$big" ] || { echo "FAIL: too large:"; echo "$big"; exit 1; }
echo "PASS: $n web images, $t thumbs, all within size limits"
