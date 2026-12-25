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
# 帽子のマーク（右に傾いた細い線2本）が違う形で描かれた絵は、立ち絵のマークを貼り直す（中心x・y・高さ。原寸の座標）
MARK = {
    "tsumugi-kata": [(399, 99, 44)],
    "orochi": [(410, 141, 36), (605, 141, 36), (271, 226, 36), (745, 226, 36), (159, 355, 36), (854, 359, 36), (103, 521, 36), (911, 530, 36)],
}
FINE = {"lineup": 70, "orochi": 70, "tsumugi-kata": 70}  # 口などの細い線まで残す（数字は、墨とみなす濃さの下限。灰色のむらが残る絵は上げる）
CLOSE = {"seiza8": 34, "seiza2": 34}  # 線の切れ目をまたいで台紙をつなぐ幅（既定は15）


def step(x, a, b):
    return np.clip((x - a) / (b - a), 0, 1)


def stamp(im, x, y, height):
    """帽子に描かれたマークを墨で消し、立ち絵のマークを貼る"""
    art = Image.open(HERE.parents[2] / "assets/sprites/character_variants/new/hajime/chr_hajime_normal.png").convert("RGBA")
    mark = art.crop((453, 86, 505, 130)).convert("L").resize((52 * 12, 44 * 12), Image.LANCZOS)
    mark = mark.point(lambda v: 255 * (v > 105)); mark = ImageOps.expand(mark.crop(mark.getbbox()), 12)
    k = height / mark.height
    mark = mark.filter(ImageFilter.MaxFilter(13)).resize((round(mark.width * k), height), Image.LANCZOS)
    ImageDraw.Draw(im).rectangle((x - height * .55, y - height * .53, x + height * .75, y + height * .53), fill=(20, 20, 20))
    im.paste("white", (round(x - mark.width / 2), round(y - height / 2)), mark)


def plate(key):
    src = sorted((HERE / "raw").glob(key + "_*.png"))[-1]
    im = Image.open(src).convert("RGBA"); base = Image.new("RGBA", im.size, "white"); base.alpha_composite(im)
    im = base.convert("RGB"); d = ImageDraw.Draw(im)
    for poly in ERASE.get(key, []):
        d.polygon(poly, fill="white")
    for spot in MARK.get(key, []):
        stamp(im, *spot)
    if key not in BACKS:
        im = ImageOps.expand(im, 40, "white")  # 端に寄った絵でも台紙の縁を残す
    a = np.asarray(im).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = step(r - np.maximum(g, b), 60, 130)
    ink = step(255 - r, 135, 175) * (1 - red)
    if key in BACKS:
        ink = np.maximum(ink, red)
        return Image.fromarray(np.dstack([np.full(ink.shape + (3,), 255), ink * 255]).astype("uint8"), "RGBA")
    fine = key in FINE
    if fine:
        ink = step(255 - r, FINE[key], FINE[key] + 60) * (1 - red)
    mark = (ink + red) > .5
    mark = mark if fine else nd.binary_opening(mark, iterations=1)
    lab, n = nd.label(nd.binary_dilation(mark, iterations=6))   # 紙のゴミ粒を落とす
    size = nd.sum(mark, lab, range(1, n + 1)); keep = np.isin(lab, [i + 1 for i, s in enumerate(size) if s > (12 if fine else 150)])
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
