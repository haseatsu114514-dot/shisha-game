"""描いた絵の仕上げと、流し・秤の色の直し。リポジトリの根元で実行する。

    python asset_sources/craft-tools-20261222/stove.py 40
    python asset_sources/craft-tools-20261222/foil.py 40
    python asset_sources/craft-tools-20261222/post.py
    python3 remake/tools/build_manifest.py --making-only foil_interactive_top.png

流しと秤は、この変更の前の絵（銅色・金色）を入力にする。直した後の絵へ重ねて掛けない。
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CRAFT = "remake/img/ui/vertical-craft/"
STAGE = "remake/previews/portrait-stage/img/"


def load(path):
    return np.asarray(Image.open(path).convert("RGBA")).astype(np.float32) / 255


def save(pixels, *names):
    image = Image.fromarray((np.clip(pixels, 0, 1) * 255 + .5).astype(np.uint8))
    for name in names:
        lossy = {"quality": 90, "method": 6} if name.endswith(".webp") else {"optimize": True}
        image.save(ROOT / name, **lossy)


def metal(light, *stops):
    """明るさだけを残し、暗・中・明の3色へ置き換える。"""
    dark, middle, bright = map(np.array, stops)
    t = light[..., None]
    return np.where(t < .5, dark + (middle - dark) * t * 2, middle + (bright - middle) * (t - .5) * 2)


def luminance(rgb):
    return rgb @ np.array([.3, .55, .15], np.float32)


# アルミ: 面に、左上から右下へのゆるい明暗を足す
foil = load(HERE / "foil_raw.png")
h, w = foil.shape[:2]
yy, xx = np.mgrid[:h, :w].astype(np.float32)
u, v = (xx - w * .5) / w, (yy - h * .47) / h
across = u * .62 + v * .78
sheen = np.exp(-((across + .12) / .17) ** 2) * .22 + np.exp(-((across - .30) / .08) ** 2) * .09
foil[..., :3] = ((foil[..., :3] - .52) * 1.18 + .52) * (.86 + sheen)[..., None] * np.array([1, 1, 1.03])
save(foil, "assets/ui/making/foil_interactive_top.png")

# コンロ: 電熱線の明かりを、線の周りにだけ薄くにじませる
stove = load(HERE / "stove_raw.png")
rgb = np.clip(stove[..., :3], 0, 1)
hot = np.clip((rgb[..., 0] - rgb[..., 2] - .45) / .4, 0, 1) * (rgb[..., 0] > .8)
glow = cv2.GaussianBlur(hot, (0, 0), 13)[..., None] * np.array([.34, .09, .01])
stove[..., :3] = 1 - (1 - rgb) * (1 - np.clip(glow, 0, 1) * stove[..., 3:])
# 短い画面では絵が画面の幅より狭い。板の切り口が見えないよう、左右と手前をぼかして消す
h, w = stove.shape[:2]
yy, xx = np.mgrid[:h, :w].astype(np.float32)
edge = np.minimum(np.minimum(xx, w - 1 - xx) / (w * .075), (h - 1 - yy) / (h * .10)).clip(0, 1)
stove[..., 3] *= edge * edge * (3 - 2 * edge)
save(stove, CRAFT + "ui-stove-zoom.webp", STAGE + "ui-stove-zoom.webp")

# 流し: 銅色をステンレスへ。形と明暗はそのまま
sink = load(ROOT / CRAFT / "ui-sink-faucet.webp")
light = np.clip(luminance(sink[..., :3]) - .03, 0, 1) ** 1.06
sink[..., :3] = metal(light, [.055, .055, .085], [.52, .54, .585], [.965, .975, 1])
save(sink, CRAFT + "ui-sink-faucet.webp", STAGE + "ui-sink-faucet.webp")

# 秤: 金色をステンレスへ
scale = load(ROOT / STAGE / "ui-scale.webp")
light = np.clip(luminance(scale[..., :3]) * 1.10, 0, 1)
scale[..., :3] = metal(light, [.03, .03, .05], [.50, .52, .565], [.97, .975, 1])
save(scale, STAGE + "ui-scale.webp")
