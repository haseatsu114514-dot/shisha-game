#!/usr/bin/env python3
"""#4595 路地裏シネマの新作8本: 原画を紙芝居の場面とポスターに書き出す。

- 場面: originals/film_<場面ID>_01.png を、スクリーンの縦横比で中央から切り、2pxのマス・64色に整える
  → remake/img/cinema/screens/<場面ID>.webp（456×234）。処理は asset_sources/dot-bg-openai-20261201/cinema_screens.py の scene() と同じ。
- ポスター: originals/poster_<作品>_01.png を 864×1152 に縮める → remake/img/cinema-posters/poster_ch2_<作品>.webp
"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
GAME = ROOT.parent.parent / "remake" / "img"
W, H, CELL = 456, 234, 2


def scene(src, dest):
    im = Image.open(src).convert("RGB")
    sw, sh = im.size
    ch = round(sw * H / W)
    if ch <= sh:
        top = (sh - ch) // 2
        im = im.crop((0, top, sw, top + ch))
    else:
        cw = round(sh * W / H)
        left = (sw - cw) // 2
        im = im.crop((left, 0, left + cw, sh))
    small = im.resize((W // CELL, H // CELL), Image.Resampling.LANCZOS)
    q = small.quantize(colors=64, method=Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE).convert("RGB")
    q.resize((W, H), Image.Resampling.NEAREST).save(dest, lossless=True, quality=100, method=6)


def main():
    out = GAME / "cinema" / "screens"
    for sid in json.loads((ROOT / "scenes.json").read_text()):
        scene(ROOT / "originals" / f"film_{sid}_01.png", out / f"{sid}.webp")
    for film in ["space", "monster", "detective"]:
        im = Image.open(ROOT / "originals" / f"poster_{film}_01.png").convert("RGB").resize((864, 1152), Image.Resampling.LANCZOS)
        im.save(GAME / "cinema-posters" / f"poster_ch2_{film}.webp", quality=88, method=6)
    print("ok")


if __name__ == "__main__":
    main()
