#!/usr/bin/env python3
"""縦画面用のみんと（minto-vertical.webp・1024×1088）を、通常版（minto.webp）から作る。

使い方（リポジトリ直下で。numpy・Pillow が要る）:
  python3 asset_sources/character-intros/graphic-20261031/vertical/build_minto.py

原画（replacements/2026-12-25/minto.png）は、右の角の先だけが上端で切れている。縦画面では頭の上に余白が出るので、
上に64px足して角の先を補う。形は、同じ絵の左の角を鏡写しにして残りの部分へ重ね、その輪郭を曲線にしたもの。
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ART = Path(__file__).resolve().parents[4] / "remake/img/ui/character_intros/graphic"
RISE = 64  # css/look-vertical.css の /16 と同じ（1024 ÷ 16）
FINE = 8  # 縁をなめらかにするため、この倍率で描いてから縮める
SEAM = 5  # 継ぎ目をなじませる行数
# 原画の上端（y=0）から角の先までの曲線（3次ベジェ）。下端は原画の線と、位置も傾きもそろえてある。
INNER = [(610.2, SEAM), (608.6, -8), (603.5, -30), (594.4, -46.5)]
OUTER = [(656, SEAM), (645, -14), (624, -35), (594.4, -46.5)]
BODY_IN = [(620.6, SEAM), (618.4, -8), (614, -24), (606.4, -36)]
GREEN_IN = [(638.2, SEAM), (631.6, -8), (623, -20), (610.4, -32.5)]
GREEN_OUT = [(645.6, SEAM), (638.6, -9), (627, -22), (610.4, -32.5)]


def curve(points, count=60):
    p, t = np.array(points, float), np.linspace(0, 1, count)[:, None]
    return (1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t ** 2 * p[2] + t ** 3 * p[3]


def shape(*sides):
    """左の線を上へ、右の線を下へたどった面を、0〜1の濃さで返す"""
    mask = Image.new("L", (1024 * FINE, (RISE + SEAM) * FINE))
    path = np.vstack([curve(sides[0]), curve(sides[1])[::-1]])
    ImageDraw.Draw(mask).polygon([(x * FINE, (y + RISE) * FINE) for x, y in path], fill=255)
    return np.array(mask.resize((1024, RISE + SEAM), Image.BOX)).astype(float)[..., None] / 255


art = np.array(Image.open(ART / "minto.webp").convert("RGBA")).astype(float)
line, body, green = art[1:5, 614:617, :3].mean((0, 1)), art[1:5, 626:631, :3].mean((0, 1)), art[1:5, 639:641, :3].mean((0, 1))
tip = np.zeros((RISE + SEAM, 1024, 3)) + line
for mask, color in ((shape(BODY_IN, GREEN_IN), body), (shape(GREEN_IN, GREEN_OUT), green)):
    tip = tip * (1 - mask) + color * mask
tip = np.dstack([tip, shape(INNER, OUTER) * 255])

out = np.zeros((1024 + RISE, 1024, 4))
out[:RISE] = tip[:RISE]
out[RISE:] = art
keep = ((np.arange(SEAM) + .5) / SEAM)[:, None, None]
seam = out[RISE:RISE + SEAM, 604:664]
seam[:] = tip[RISE:, 604:664] * (1 - keep) + seam * keep
out[out[..., 3] == 0] = 0
Image.fromarray(out.round().clip(0, 255).astype("uint8")).save(ART / "minto-vertical.webp", quality=88, method=6)
