"""原画を墨と赤の2版に分け、灰色・照り・グラデーションを落とす。

raw/<番号>_*.png の最新 → <番号>.webp（墨・赤・切り抜き用の白い台紙）。背景の window は墨1色の透過。
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
INK, RED, PAPER = (27, 23, 34), (217, 58, 43), (255, 255, 255)
# 原画のおかしな所を白く消す（多角形・原寸の座標）
ERASE = {
    "ash": [[(884, 262), (905, 243), (922, 262), (968, 258), (968, 365), (884, 365)]],  # 袖口から垂れた紐
    "window": [[(0, 0), (505, 0), (505, 690), (0, 690)]],  # 文字の後ろに来る瓶の棚
}
CLOSE = {"hearts": 34}  # 線の切れ目をまたいで台紙をつなぐ幅（既定は15）


def step(x, a, b):
    return np.clip((x - a) / (b - a), 0, 1)


def plate(key):
    src = sorted((HERE / "raw").glob(key + "_*.png"))[-1]
    im = Image.open(src).convert("RGBA"); base = Image.new("RGBA", im.size, "white"); base.alpha_composite(im)
    im = base.convert("RGB"); d = ImageDraw.Draw(im)
    for poly in ERASE.get(key, []):
        d.polygon(poly, fill="white")
    a = np.asarray(im).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = step(r - np.maximum(g, b), 60, 130)
    ink = step(255 - r, 135, 175) * (1 - red)
    if key == "window":
        return Image.fromarray(np.dstack([np.full(ink.shape + (3,), 255), ink * 255]).astype("uint8"), "RGBA")
    mark = nd.binary_opening((ink + red) > .5, iterations=1)
    lab, n = nd.label(nd.binary_dilation(mark, iterations=6))   # 紙のゴミ粒を落とす
    size = nd.sum(mark, lab, range(1, n + 1)); keep = np.isin(lab, [i + 1 for i, s in enumerate(size) if s > 150])
    ink, red = ink * keep, red * keep
    wide = CLOSE.get(key, 15)
    solid = nd.binary_fill_holes(nd.distance_transform_edt(~(mark & keep)) < wide)
    solid = nd.distance_transform_edt(solid) > wide - 15
    back = np.asarray(Image.fromarray((solid * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(3))).astype(float)
    back = step(back, 100, 155)
    rgb = np.array(PAPER) * (1 - ink - red)[..., None] + np.array(INK) * ink[..., None] + np.array(RED) * red[..., None]
    out = Image.fromarray(np.dstack([rgb, back * 255]).clip(0, 255).astype("uint8"), "RGBA")
    return out.crop(out.getchannel("A").getbbox())


for k in sys.argv[1:]:
    out = plate(k); out.save(HERE / f"{k}.webp", lossless=True); print(k, out.size, (HERE / f"{k}.webp").stat().st_size)
