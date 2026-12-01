#!/usr/bin/env python3
"""#4484 原画 → ゲームの形（パターンB: セル2px・約128色）。

1. 原画（縦 2:3）から縦 3:4 を切り出す（場所ごとの上端 top を PLACES に書く）
2. 270×360 のマス目へ縮め、128色に減色（ディザなし）→ 2倍の最近傍で 540×720 の縦の帯
3. 1280×720 の中央（x=370〜910）に帯を置き、左右は帯の端を鏡写しにして延長（現行のドット背景と同じ詰め方）

出力: band/<名前>.png（540×720）・game/<名前>.webp（1280×720・可逆）
使い方: python3 process.py <原画のファイル名> <出力名> [--top 0.0〜1.0]
"""
from __future__ import annotations
import argparse
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
CELL, COLORS = 2, 128
BAND_W, BAND_H = 540, 720
GAME_W, GAME_H = 1280, 720
X0 = (GAME_W - BAND_W) // 2  # 370


def crop_34(im: Image.Image, top: float) -> Image.Image:
    """幅いっぱいで縦 3:4 を切り出す。top は余る高さのうち上で捨てる割合（0=上端から、1=下端まで）。"""
    w, h = im.size
    th = round(w * 4 / 3)
    if th > h:  # 横に余る場合は中央で切る
        tw = round(h * 3 / 4)
        x = (w - tw) // 2
        return im.crop((x, 0, x + tw, h))
    y = round((h - th) * top)
    return im.crop((0, y, w, y + th))


def to_band(im34: Image.Image) -> Image.Image:
    lw, lh = BAND_W // CELL, BAND_H // CELL
    small = im34.resize((lw, lh), Image.Resampling.LANCZOS)
    # メディアンカット＋k平均の仕上げ（ディザなし）。比べた中で元の色からのずれが最も小さく、彩度も落ちない
    q = small.quantize(colors=COLORS, method=Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE)
    return q.convert("RGB").resize((BAND_W, BAND_H), Image.Resampling.NEAREST)


def pack(band: Image.Image) -> Image.Image:
    game = Image.new("RGB", (GAME_W, GAME_H))
    game.paste(band, (X0, 0))
    side = GAME_W - X0 - BAND_W  # 370
    left = band.crop((0, 0, side, BAND_H)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    right = band.crop((BAND_W - side, 0, BAND_W, BAND_H)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    game.paste(left, (0, 0))
    game.paste(right, (X0 + BAND_W, 0))
    return game


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("name")
    ap.add_argument("--top", type=float, default=0.35)
    args = ap.parse_args()
    src = Image.open(ROOT / "originals" / args.src).convert("RGB")
    band = to_band(crop_34(src, args.top))
    game = pack(band)
    (ROOT / "band").mkdir(exist_ok=True)
    (ROOT / "game").mkdir(exist_ok=True)
    band.save(ROOT / "band" / f"{args.name}.png")
    game.save(ROOT / "game" / f"{args.name}.webp", lossless=True, quality=100, method=6)
    colors = len(band.getcolors(1 << 16) or [])
    print(f"{args.name}: src={src.size} band={band.size} colors={colors}")


if __name__ == "__main__":
    main()
