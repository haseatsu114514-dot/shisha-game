"""修羅場スチルをモザイクにして shots/shuraba-*.webp へ書き出す（元の絵が分からない粗さで保存する）。
使い方: python3 make_mosaic.py"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
CGS = HERE.parents[1] / "remake/img/cgs/portrait"
CELLS = 35  # 横のマス数。大きくすると見えすぎる
CROPS = {"mashiro": (90, 140, 610, 662), "hiyori": (20, 36, 560, 578)}  # 720×1280 の中の切り抜き
# 平均すると消えてしまう光（ましろの目）は、この範囲の黄色いマスだけ明るい黄色にする
GLOW = {"mashiro": [(262, 455, 338, 512), (392, 455, 460, 512)]}

for who, box in CROPS.items():
    full = Image.open(CGS / f"cg_ch5_shuraba_{who}.webp").convert("RGB")
    im = full.crop(box)
    rows = round(CELLS * im.height / im.width)
    small = im.resize((CELLS, rows), Image.BOX)
    w, h = im.width / CELLS, im.height / rows
    for x0, y0, x1, y1 in GLOW.get(who, []):
        for cy in range(rows):
            for cx in range(CELLS):
                mx, my = box[0] + (cx + .5) * w, box[1] + (cy + .5) * h
                if x0 <= mx <= x1 and y0 <= my <= y1:
                    cell = im.crop((int(cx * w), int(cy * h), int((cx + 1) * w), int((cy + 1) * h)))
                    r, g, b = max((cell.getpixel((px, py)) for px in range(cell.width) for py in range(cell.height)), key=lambda p: p[0] + p[1] - 2 * p[2])
                    if r + g - 2 * b > 90:
                        small.putpixel((cx, cy), (246, 202, 86))
    small.resize((CELLS * 16, rows * 16), Image.NEAREST).save(HERE / f"shots/shuraba-{who}.webp", lossless=True)
