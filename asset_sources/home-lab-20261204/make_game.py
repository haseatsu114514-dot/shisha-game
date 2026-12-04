#!/usr/bin/env python3
"""採用した原画（originals/）を、縦画面の寝る前の家シーシャの部品（remake/img/ui/home-lab/*.webp）にする。

黒い地（#000）で描かせた部品は、明るさで地を抜いて透明にする（丸い物は円で切り抜く）。原画は書き換えない。
使い方: python3 make_game.py
"""
from __future__ import annotations
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
ORIG = ROOT / "originals"
GAME = ROOT / "game"
OUT = ROOT.parent.parent / "remake" / "img" / "ui" / "home-lab"

# 採用した原画 → ゲームの部品
PICKS = {
    "desk": "desk_01.png",           # 下の台（机の天板）
    "notebook": "notebook_01.png",   # 研究ノートの頁（9分割で伸ばす）
    "tray": "tray_01.png",           # 12gの目盛りを置く真鍮の盆
    "shelf": "shelf_02.png",         # 葉の缶を並べる棚板
    "plate-kraft": "plate_kraft_01.png",  # ふつうの札（クラフト紙）
    "plate-brass": "plate_brass_01.png",  # 主な札（真鍮の銘板）
    "knob": "knob_01.png",           # −／＋ の真鍮のつまみ
}


def key_black(im: Image.Image, lo: int = 8, hi: int = 40) -> Image.Image:
    """黒い地を透明にする（いちばん明るい色の値が lo 以下は透明、hi 以上は不透明、その間はなめらかに）。"""
    rgb = im.convert("RGB")
    r, g, b = rgb.split()
    peak = ImageChops.lighter(ImageChops.lighter(r, g), b)
    alpha = peak.point(lambda v: 0 if v <= lo else 255 if v >= hi else round((v - lo) * 255 / (hi - lo)))
    # 地との境の1pxのにじみを詰める
    alpha = alpha.filter(ImageFilter.MinFilter(3))
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out.crop(alpha.getbbox())


def circle_cut(im: Image.Image, size: int, inset: float = 1.5) -> Image.Image:
    """丸い部品を、外接する正方形に切って円で抜く（縁はなめらかに）。"""
    keyed = key_black(im)
    w, h = keyed.size
    side = max(w, h)
    square = Image.new("RGBA", (side, side))
    square.paste(keyed.convert("RGB"), ((side - w) // 2, (side - h) // 2))
    scale = 4
    mask = Image.new("L", (side * scale, side * scale), 0)
    ImageDraw.Draw(mask).ellipse([inset * scale, inset * scale, (side - inset) * scale, (side - inset) * scale], fill=255)
    square.putalpha(mask.resize((side, side), Image.LANCZOS))
    return square.resize((size, size), Image.LANCZOS)


def fit_width(im: Image.Image, width: int) -> Image.Image:
    return im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)


def main() -> int:
    GAME.mkdir(exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    src = {k: Image.open(ORIG / v) for k, v in PICKS.items()}
    made = {
        "desk": src["desk"].convert("RGB").resize((720, 1080), Image.LANCZOS),
        "notebook": fit_width(key_black(src["notebook"]), 640),
        "tray": circle_cut(src["tray"], 640),
        "shelf": fit_width(key_black(src["shelf"]), 960),
        "plate-kraft": fit_width(key_black(src["plate-kraft"]), 640),
        "plate-brass": fit_width(key_black(src["plate-brass"]), 640),
        "knob": circle_cut(src["knob"], 192),
    }
    for name, im in made.items():
        im.save(GAME / f"{name}.png")
        im.save(OUT / f"{name}.webp", "WEBP", quality=86, method=6)
        print(f"{name}: {im.size} {im.mode} -> {OUT / (name + '.webp')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
