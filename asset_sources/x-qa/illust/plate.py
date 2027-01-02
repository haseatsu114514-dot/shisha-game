"""原画を墨と赤の2版に分け、灰色・照り・グラデーションを落とす。

raw/<名前>_*.png の最新 → <名前>.webp（墨・赤・切り抜き用の白い台紙）。背景（BACKS）は白1色の線の透過。
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
INK, RED, PAPER = (27, 23, 34), (217, 58, 43), (255, 255, 255)
# 原画のおかしな所を白く消す（多角形・原寸の座標）
ERASE = {
    "ash": [[(884, 262), (905, 243), (922, 262), (968, 258), (968, 365), (884, 365)]],  # 袖口から垂れた紐
    "seiza2": [[(0, 0), (1024, 0), (1024, 216), (0, 216)], [(0, 216), (318, 216), (318, 405), (0, 405)], [(700, 216), (1024, 216), (1024, 405), (700, 405)], [(640, 356), (1024, 356), (1024, 420), (640, 420)]],  # 吹き出しを2つだけ残す
}
BACKS = {"pattern"}
CLOSE = {"seiza8": 34, "seiza2": 34}  # 線の切れ目をまたいで台紙をつなぐ幅（既定は15）
# 手首で線が切れていて台紙が抜ける所を、線でふさぐ（原寸の座標。台紙だけに効き、絵には写らない）
SEAL = {"foil": [(1000, 66, 1000, 236)], "salt": [(966, 50, 982, 188)]}


def step(x, a, b):
    return np.clip((x - a) / (b - a), 0, 1)


def plate(key):
    src = sorted((HERE / "raw").glob(key + "_*.png"))[-1]
    im = Image.open(src).convert("RGBA"); base = Image.new("RGBA", im.size, "white"); base.alpha_composite(im)
    im = base.convert("RGB"); d = ImageDraw.Draw(im)
    for poly in ERASE.get(key, []):
        d.polygon(poly, fill="white")
    if key not in BACKS:
        im = ImageOps.expand(im, 40, "white")  # 端に寄った絵でも台紙の縁を残す
    a = np.asarray(im).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = step(r - np.maximum(g, b), 60, 130)
    ink = step(255 - r, 135, 175) * (1 - red)
    if key in BACKS:
        ink = np.maximum(ink, red)
        return Image.fromarray(np.dstack([np.full(ink.shape + (3,), 255), ink * 255]).astype("uint8"), "RGBA")
    mark = nd.binary_opening((ink + red) > .5, iterations=1)
    lab, n = nd.label(nd.binary_dilation(mark, iterations=6))   # 紙のゴミ粒を落とす
    size = nd.sum(mark, lab, range(1, n + 1)); keep = np.isin(lab, [i + 1 for i, s in enumerate(size) if s > 150])
    ink, red = ink * keep, red * keep
    wide = CLOSE.get(key, 15)
    seal = Image.new("1", im.size)
    for x1, y1, x2, y2 in SEAL.get(key, []):
        ImageDraw.Draw(seal).line((x1 + 40, y1 + 40, x2 + 40, y2 + 40), fill=1, width=4)
    solid = nd.binary_fill_holes(nd.distance_transform_edt(~(mark & keep | np.asarray(seal))) < wide)
    solid = nd.distance_transform_edt(solid) > wide - 15
    back = np.asarray(Image.fromarray((solid * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(3))).astype(float)
    back = step(back, 100, 155)
    rgb = np.array(PAPER) * (1 - ink - red)[..., None] + np.array(INK) * ink[..., None] + np.array(RED) * red[..., None]
    out = Image.fromarray(np.dstack([rgb, back * 255]).clip(0, 255).astype("uint8"), "RGBA")
    return out.crop(out.getchannel("A").getbbox())


for k in sys.argv[1:]:
    out = plate(k); out.save(HERE / f"{k}.webp", lossless=True); print(k, out.size, (HERE / f"{k}.webp").stat().st_size)
