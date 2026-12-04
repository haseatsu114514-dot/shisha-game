"""anime/*.png（restyle.py。ゲームの絵柄に描き直した手。2026-12-03 RKR17）を、ろくろの場面（remake/previews/rokuro/pov.mjs）で使う WebP にする → remake/img/ui/rokuro/pov_<名前>.webp。
写真のような手（originals/*.png。generate.py）は描き直しの姿勢の見本で、ゲームには使わない。
- 余白を切り詰め（下の辺で切れた前腕はそのまま下の辺に付ける）、幅 480 に縮める
- 当たる所（指先・親指の先・コテの縁・持ち手の金具・海綿の下）と、前腕の下の辺の真ん中を、絵の幅・高さに対する割合で出す → pov.mjs の SPRITES
使い方: python3 build.py
"""
from pathlib import Path
from PIL import Image
import numpy as np

HERE = Path(__file__).resolve().parent
SRC = HERE / "anime"
DEST = HERE.parents[2] / "remake/img/ui/rokuro"
WIDTH = 480

# 当たる所の探し方: (向き, 探す範囲の上下（高さの割合）)
RULES = {
  "cup": ("right", (0.0, 0.45)),     # 手のひら側（右）の、いちばん右
  "thumb": ("right", (0.0, 0.4)),    # 親指の先（右）
  "outside": ("left", (0.0, 0.5)),   # 人差し指の第二関節（左）
  "rib": ("left", (0.0, 0.6)),       # コテの縁（左。縁の上下の真ん中）
  "wire": ("right", (0.0, 0.45)),    # 持ち手の金具（右）
  "sponge": ("sponge", (0.0, 0.7)),  # 海綿のいちばん下
}


def anchor(a, rule):
  alpha = a[..., 3] > 128
  h, w = alpha.shape
  side, (y0, y1) = rule
  ys, xs = np.nonzero(alpha)
  keep = (ys >= h * y0) & (ys <= h * y1)
  ys, xs = ys[keep], xs[keep]
  if side == "right":
    x = xs.max(); sel = xs >= x - 4
    return x, ys[sel].mean()
  if side == "left":
    x = xs.min(); sel = xs <= x + 12
    return x, ys[sel].mean()
  if side == "top":
    y = ys.min(); sel = ys <= y + 30
    return xs[sel].mean(), y + 12
  # 海綿: 黄色っぽい所のいちばん下
  rgb = a[..., :3].astype(np.float32)
  r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
  yellow = alpha & (g > 0.72 * r) & (b < 0.62 * g) & (r > 120)
  yellow[int(h * y1):] = False
  ys, xs = np.nonzero(yellow)
  y = ys.max(); sel = ys >= y - 10
  return xs[sel].mean(), y


def main():
  DEST.mkdir(parents=True, exist_ok=True)
  for name, rule in RULES.items():
    im = Image.open(SRC / f"{name}.png").convert("RGBA")
    box = im.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox()
    im = im.crop((box[0], box[1], box[2], im.height))  # 下の辺（前腕の切り口）は残す
    im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    a = np.asarray(im)
    ax, ay = anchor(a, rule)
    bottom = np.nonzero(a[-3, :, 3] > 128)[0]
    bx = (bottom.min() + bottom.max()) / 2
    bw = bottom.max() - bottom.min()
    im.save(DEST / f"pov_{name}.webp", "WEBP", quality=84, method=6)
    size = (DEST / f"pov_{name}.webp").stat().st_size
    print(f"  {name}: {{ ax: {ax / im.width:.3f}, ay: {ay / im.height:.3f}, bx: {bx / im.width:.3f}, bw: {bw / im.width:.3f}, ratio: {im.height / im.width:.3f} }}  {im.size} {size // 1024}KB")


if __name__ == "__main__":
  main()
