#!/usr/bin/env bash
# Package Blender frame 1 in the same order and dimensions as the VS pose atlas.
set -euo pipefail
dst=${1:?Specify a new output directory}
mkdir "$dst"
for id in naru ageha minto adam dr_charcoal; do
  d="renders/$id"
  for pose in 01-heat 03-pull 04-exhale; do
    convert "$d/$pose.png" -resize 724x724 -background none -gravity center \
      -extent 724x724 +repage "$dst/$pose-small.png"
  done
  convert "$dst/01-heat-small.png" "$dst/03-pull-small.png" "$dst/04-exhale-small.png" \
    +append -quality 94 -define webp:method=5 "$dst/$id.webp"
  convert "$d/02-steam.png" -quality 94 -define webp:method=5 "$dst/$id-steam.webp"
done
rm "$dst"/{01-heat,03-pull,04-exhale}-small.png
