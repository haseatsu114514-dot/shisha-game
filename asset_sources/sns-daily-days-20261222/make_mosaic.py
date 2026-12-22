"""修羅場スチルをモザイクにして shots/shuraba-*.webp へ書き出す（元の絵がはっきり見えない粗さで保存する）。
使い方: python3 make_mosaic.py [横のマス数]"""
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
CGS = HERE.parents[1] / "remake/img/cgs/portrait"
CELLS = int(sys.argv[1]) if len(sys.argv) > 1 else 38  # 横のマス数。大きくすると見えすぎる
CROPS = {"mashiro": (90, 140, 610, 662), "hiyori": (20, 36, 560, 578)}  # 720×1280 の中の切り抜き
EYES = [(302, 491), (434, 476)]  # ましろの瞳の中心


def glow(im):
    """瞳に光を足す。モザイクの前に、芯・にじみ・淡い広がりの3段で重ねる（マスを直接塗ると不自然になる）。"""
    for r, blur, color in ((34, 20, (120, 74, 10)), (20, 8, (190, 128, 24)), (11, 3, (255, 226, 130))):
        layer = Image.new("RGB", im.size)
        d = ImageDraw.Draw(layer)
        for x, y in EYES:
            d.ellipse((x - r * 1.15, y - r * .8, x + r * 1.15, y + r * .8), fill=color)
        im = ImageChops.screen(im, layer.filter(ImageFilter.GaussianBlur(blur)))
    return im


for who, box in CROPS.items():
    im = Image.open(CGS / f"cg_ch5_shuraba_{who}.webp").convert("RGB")
    im = (glow(im) if who == "mashiro" else im).crop(box)
    rows = round(CELLS * im.height / im.width)
    small = im.resize((CELLS, rows), Image.BOX)
    small.resize((CELLS * 14, rows * 14), Image.NEAREST).save(HERE / f"shots/shuraba-{who}.webp", lossless=True)
