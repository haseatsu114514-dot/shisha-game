"""修羅場スチルをモザイクにして shots/shuraba-*.webp へ書き出す（元の絵がはっきり見えない粗さで保存する）。
使い方: python3 make_mosaic.py [横のマス数]"""
import sys
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
CGS = HERE.parents[1] / "remake/img/cgs/portrait"
CELLS = int(sys.argv[1]) if len(sys.argv) > 1 else 44  # 横のマス数。大きくすると見えすぎる
CROPS = {"mashiro": (90, 140, 610, 662), "hiyori": (20, 36, 560, 578)}  # 720×1280 の中の切り抜き

for who, box in CROPS.items():
    im = Image.open(CGS / f"cg_ch5_shuraba_{who}.webp").convert("RGB").crop(box)
    if who == "mashiro":  # 暗い絵なので、小さく見ても目が残るように少しだけ明るくする
        im = im.point(lambda v: min(255, round(v * 1.2)))
    rows = round(CELLS * im.height / im.width)
    small = im.resize((CELLS, rows), Image.BOX)
    small.resize((CELLS * 11, rows * 11), Image.NEAREST).save(HERE / f"shots/shuraba-{who}.webp", lossless=True)
