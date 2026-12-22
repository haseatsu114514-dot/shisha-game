#!/usr/bin/env bash
# 一覧・装着用のレンダリングからゲーム用画像を出力する。吸い出し用の細部と輪郭は原寸・可逆。
set -euo pipefail
cd "$(dirname "$0")/.."
out=../../remake/img/mouthpieces
mkdir -p "$out/side" "$out/rest"
for file in png/[0-9][0-9]-*.png; do
  name=$(basename "$file" .png)
  id=${name#*-}
  size=144x384 quality=94
  if [[ "$id" == bond_* ]]; then
    size=216x576 quality=95
  fi
  convert "$file" -resize "$size" -strip -quality "$quality" "$out/$id.webp"
  for pose in side rest; do
    convert "$pose/$name.png" -strip -define webp:lossless=true "$out/$pose/$id.webp"
  done
done
