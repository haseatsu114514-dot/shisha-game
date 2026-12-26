#!/usr/bin/env python3
"""C.STATION柚ヶ谷店の棚に並ぶ4台を、採用済みのC.STATIONの台（ゲームの提供画面の部品）で描き直す。画像生成は使わない。

    git lfs pull --include="asset_sources/ch2-city-issue921/selected/c-station.png,asset_sources/ch2-city-issue921/night/c-station-source.png"
    python3 asset_sources/backgrounds/yuzugaya-c-station-rigs-20261226/paint.py [原寸PNGの保存先]

#921 の無加工原画（1672x941）から、棚の壁を復元 → 台を4つ描き込み → assets/backgrounds/ へ書き出す（保存先を渡すと原寸も残す）。
棚の外は1画素も変えない。乱数は固定なので、何度実行しても同じ絵になる。
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REPO = Path(__file__).resolve().parents[3]
SERVED = REPO / "remake/img/ui/served"
SOURCE = REPO / "asset_sources/ch2-city-issue921"
# 原画, 書き出し先, 大きさ, WebPの品質と方式（元の書き出しと同じ条件）, 灯りの色, 上と下の明るさ, 影の濃さ
SCENES = {
    "day": (SOURCE / "selected/c-station.png", "bg_yuzugaya_c_station.webp", (1279, 720), (88, 4), (1.00, 0.87, 0.72), (1.22, 0.80), 0.50),
    "night": (SOURCE / "night/c-station-source.png", "bg_yuzugaya_c_station_night.webp", (1280, 720), (92, 6), (1.00, 0.80, 0.58), (1.18, 0.70), 0.54),
}
# 原寸の座標。棚の中の段は、上が光の帯・下が棚板・左がペン立て・右が柱で囲まれる
SHELF_LEFT, SHELF_RIGHT, BOARD = 976, 1094, 314
OLD_X = (990.5, 1023.5, 1052, 1079.5)  # 消す4本の中心
NEW_X, HEIGHT = (990, 1020.5, 1050.5, 1080), 60  # 描く4台の中心と、瓶の底から器の上までの高さ
SC = 4  # 台は 632x1000 の部品を4倍で組んでから縮める
# 瓶の輪郭（ホースは瓶の裏と手前を通るので、輪郭で切り分けて外す）
GLASS = [(269, 640), (269, 700), (263, 725), (256, 745), (246, 765), (239, 780), (229, 800), (220, 820), (211, 840), (204, 860), (198, 880),
         (193, 905), (193, 912), (200, 918), (198, 925), (201, 932), (215, 940), (250, 948), (316, 951), (380, 948), (415, 941), (430, 932),
         (434, 924), (431, 918), (439, 912), (439, 900), (433, 880), (427, 860), (420, 840), (411, 820), (401, 800), (392, 780), (383, 762),
         (375, 745), (368, 725), (364, 700), (363, 640)]
# 胴・受け皿・差し込み口（右の口は、ホースの付け根の手前まで）
METAL = [(0, 0), (632, 0), (632, 400), (368, 400), (368, 560), (376, 574), (391, 602), (366, 642), (266, 642), (220, 600), (220, 400), (0, 400)]
GLASS_TOP = 648  # ここから下が瓶


def blur(mask, radius):
    return np.asarray(Image.fromarray((mask * 255).clip(0, 255).astype("uint8")).filter(ImageFilter.GaussianBlur(radius))).astype(float) / 255


def rebuild_wall(a, rng):
    """4本の跡を、同じ行の両側の壁の色と、上の空いた壁の板目で埋める。"""
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    hole = np.zeros(a.shape[:2], bool)
    for c in OLD_X:
        dx = np.abs(xx - c)
        hole |= (dx <= 9.5) & (yy >= 266) & (yy <= 274) | (dx <= 5.5) & (yy >= 266) & (yy <= 294)
        hole |= ((dx / 13.2) ** 2 + ((yy - 303) / 13.5) ** 2 <= 1) | (dx <= 11.5) & (yy >= 300)
    hole &= (yy >= 264) & (yy < BOARD)
    top = a[253:263].mean(0)  # 何も置かれていない壁。縦に続く板の継ぎ目と木目をここから取る
    smooth = np.stack([np.convolve(np.pad(top[:, c], 7, mode="edge"), np.ones(15) / 15, "valid") for c in range(3)], 1)
    grain, out, xs = top / smooth, a.copy(), np.arange(SHELF_LEFT, SHELF_RIGHT)
    for y in range(264, BOARD):
        bad, clean = xs[hole[y, xs]], xs[~hole[y, xs]]
        for c in range(3):
            side = np.convolve(np.pad(a[y, clean, c] / grain[clean, c], 1, mode="edge"), np.ones(3) / 3, "valid")
            out[y, bad, c] = np.interp(bad, clean, side) * grain[bad, c]
    noise = rng.normal(0, 1.0, hole.shape)
    out[hole] += ((noise + np.roll(noise, 1, 0) + np.roll(noise, 2, 0)) * 0.7)[hole][:, None]
    edge = np.maximum(blur(hole, 0.8), hole)[..., None]
    return out * edge + a * (1 - edge)


def rig():
    """提供画面と同じ組み方（remake/js/craft/served-art.js の rigProjection）。飾ってある台なので、ホースと炭の火は外す。"""
    px = 1000 / 78.7
    center = 500 - (67 - (72.7 / 2 - 1.55)) * math.cos(math.pi / 18) * px
    size = 20 * px
    keep = Image.new("L", (632 * SC, 1000 * SC))
    for shape in (METAL, GLASS):
        ImageDraw.Draw(keep).polygon([(x * SC, y * SC) for x, y in shape], fill=255)
    body = np.asarray(Image.open(SERVED / "served_c_station.webp").convert("RGBA").resize(keep.size, Image.LANCZOS)).astype(float)
    body[..., 3] *= np.asarray(keep) / 255
    body = Image.fromarray(body.clip(0, 255).astype("uint8"))
    for name in ("silicone_bowl", "lotos_hagal"):
        part = Image.open(SERVED / f"{name}.webp").convert("RGBA").resize((round(size * SC),) * 2, Image.LANCZOS)
        if name == "lotos_hagal":
            p = np.asarray(part).astype(float)
            fire = np.clip((p[..., :1] - p[..., 1:3].max(-1, keepdims=True) - 25) / 40, 0, 1)  # 通気口から見える炭の赤
            p[..., :3] = (p[..., :3] * (1 - fire) + p[..., :3].mean(-1, keepdims=True) * 0.35 * fire) * 1.35
            part = Image.fromarray(p.clip(0, 255).astype("uint8"))
        body.alpha_composite(part, (round((632 - size) / 2 * SC), round((center - size / 2) * SC)))
    return body


def grade(image, tint, light):
    """棚の灯り（真上の暖色）に合わせる。金属は明暗を強く、瓶は暗い棚が透ける濃さにして縁の光だけ残す。"""
    a = np.asarray(image).astype(np.float32)
    c, alpha, yy = a[..., :3] / 255, a[..., 3:], np.arange(a.shape[0])[:, None, None] / a.shape[0]
    glass = yy >= GLASS_TOP / 1000
    blue = (a[..., 2:3] - a[..., :1] > 40) & ~glass
    c = np.where(glass, np.clip(c ** 2.1 * 1.18, 0, 1.25) * np.float32([0.90, 0.99, 1.12]), np.clip(0.42 + (c - 0.42) * 1.55, 0.05, 1.25))
    grey = (c @ np.float32([.3, .59, .11]))[..., None]
    c = (grey + (c - grey) * np.where(glass, 0.95, 0.74)) * np.where(blue, 0.80, 1)
    c = c * (light[0] + (light[1] - light[0]) * yy) * np.float32(tint)
    return np.concatenate([np.clip(c, 0, 1), np.where(glass, np.clip(alpha * 1.12, 0, 255), alpha) / 255], -1).astype(np.float32)


def place(art, scale, x, y, size, k=8):
    """4倍の台を1画素=8分割の板に置いてから縮める。端が黒ずまないよう、透明度を掛けてから縮める。"""
    h, w = round(art.shape[0] * scale * k), round(art.shape[1] * scale * k)
    small = np.stack([np.asarray(Image.fromarray(art[..., i] * (art[..., 3] if i < 3 else 1)).resize((w, h), Image.BOX)) for i in range(4)], -1)
    board = np.zeros((size[1] * k, size[0] * k, 4), np.float32)
    left, top = round((x + 0.5) * k - 316 * SC * scale * k), round(y)
    x0, y0, x1, y1 = max(left, 0), max(top, 0), min(left + w, board.shape[1]), min(top + h, board.shape[0])
    board[y0:y1, x0:x1] = small[y0 - top:y1 - top, x0 - left:x1 - left]
    return board.reshape(size[1], k, size[0], k, 4).mean((1, 3))


def paint(name, keep=None):
    source, target, out_size, (quality, method), tint, light, shadow = SCENES[name]
    a = np.asarray(Image.open(source).convert("RGB")).astype(float)
    full = rebuild_wall(a, np.random.default_rng(5959))
    body = rig()
    left, top, right, bottom = body.getbbox()
    scale, art = HEIGHT / (bottom - top), grade(body, tint, light)
    ox, oy, w, h = 960, 240, 150, 90  # 描き込む窓
    foot_y = BOARD - oy
    view = full[oy:oy + h, ox:ox + w].copy()
    layers = [place(art, scale, x - ox, (foot_y - 0.3) * 8 - bottom * scale * 8, (w, h)) for x in NEW_X]
    cast = blur(np.roll(sum(layer[..., 3] for layer in layers).clip(0, 1), 3, 0), 2.4)[..., None] * shadow  # 壁に落ちる影
    cast[foot_y:] *= 0.2
    contact, half = np.zeros((h, w)), (right - left) * scale * 0.40  # 棚板との接地の影
    for x in NEW_X:
        contact[foot_y - 2:foot_y + 1, round(x - ox - half):round(x - ox + half + 1)] = 1
    view *= (1 - cast) * (1 - blur(contact, 1.0)[..., None] * 0.5)
    for layer in layers:
        view = view * (1 - layer[..., 3:]) + layer[..., :3] * 255
    full[oy:oy + h, ox:ox + w] = view
    image = Image.fromarray(full.clip(0, 255).round().astype("uint8"))
    changed = np.nonzero(np.abs(np.asarray(image).astype(int) - a.astype(int)).max(2))
    print(name, "変えた範囲 x", changed[1].min(), changed[1].max(), "y", changed[0].min(), changed[0].max())
    if keep:
        image.save(Path(keep) / f"{name}.png", optimize=True)
    image.resize(out_size, Image.LANCZOS).save(REPO / "assets/backgrounds" / target, "WEBP", quality=quality, method=method)


if __name__ == "__main__":
    for scene in SCENES:
        paint(scene, *sys.argv[1:2])
