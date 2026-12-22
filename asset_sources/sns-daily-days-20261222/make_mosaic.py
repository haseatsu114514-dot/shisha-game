"""修羅場スチルをモザイクにして shots/shuraba-*.webp へ書き出す（元の絵が分からない粗さで保存する）。
使い方: python3 make_mosaic.py"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
CGS = HERE.parents[1] / "remake/img/cgs/portrait"
CELLS = 25  # 横のマス数。大きくすると見えすぎる
CROPS = {"ageha": (30, 150, 590, 712), "hiyori": (20, 36, 560, 578)}  # 720×1280 の中の切り抜き

for who, box in CROPS.items():
    im = Image.open(CGS / f"cg_ch5_shuraba_{who}.webp").convert("RGB").crop(box)
    rows = round(CELLS * im.height / im.width)
    small = im.resize((CELLS, rows), Image.BOX)
    small.resize((CELLS * 16, rows * 16), Image.NEAREST).save(HERE / f"shots/shuraba-{who}.webp", lossless=True)
