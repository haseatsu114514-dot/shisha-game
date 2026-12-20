#!/usr/bin/env bash
# Intel OIDN 2.x and ImageMagick 6, run from project folder.
set -eu
target=${TARGET:-png}
mkdir -p "$target"
d=$(mktemp -d .oidn-XXXXXX)
for src in "$@"; do
  f=$(basename "$src")
  convert "$src" -alpha off -set colorspace RGB -endian LSB -depth 32 "$d/raw.pfm"
  "${OIDN:-oidnDenoise}" --ldr "$d/raw.pfm" --srgb --threads 3 -o "$d/clean.pfm" >/dev/null
  convert "$d/clean.pfm" -set colorspace sRGB \( "$src" -alpha extract \) -compose copyopacity -composite -depth 8 "PNG32:$target/$f"
done
rm "$d/raw.pfm" "$d/clean.pfm"
rmdir "$d"
