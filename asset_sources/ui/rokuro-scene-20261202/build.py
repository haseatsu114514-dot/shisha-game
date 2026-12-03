"""originals/*.png（generate.py）を、ろくろの場面（render.mjs）で使う WebP にする → remake/img/ui/rokuro/。
- wheel: そのまま縮める（盤の上面の楕円の位置は render.mjs の WHEEL に割合で書く）
- clay: 左右がつながる模様にする（半分ずらした絵と、端ほど重く混ぜる）
- hand_side / hand_thumb: 余白を切り詰め、手首の側を透かして消す。指先（当たる所）の位置を割合で出す → render.mjs の HANDS
使い方: python3 build.py
"""
from pathlib import Path
from PIL import Image
import numpy as np

HERE = Path(__file__).resolve().parent
SRC = HERE / "originals"
DEST = HERE.parents[2] / "remake/img/ui/rokuro"


def save(im, name, q=86):
  DEST.mkdir(parents=True, exist_ok=True)
  im.save(DEST / f"{name}.webp", "WEBP", quality=q, method=6)
  print(name, im.size)


def seamless_x(im):
  a = np.asarray(im.convert("RGB")).astype(np.float32)
  b = np.roll(a, a.shape[1] // 2, axis=1)
  x = np.linspace(0, 1, a.shape[1])
  w = (1 - np.abs(x * 2 - 1))[None, :, None]  # 真ん中は元の絵、端ほどずらした絵（＝つなぎ目が真ん中に来る絵）
  return Image.fromarray((a * w + b * (1 - w)).clip(0, 255).astype(np.uint8))


def hand(name, tip, wrist, fade=0.22, width=420):
  """tip: 'right' なら右端が指先、'bottom' なら下端が指先。wrist: 手首の向き（単位ベクトル）"""
  im = Image.open(SRC / f"{name}.png").convert("RGBA")
  im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox())
  im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
  a = np.asarray(im).astype(np.float32)
  alpha = a[..., 3]
  ys, xs = np.nonzero(alpha > 128)
  if tip == "right":
    edge = xs >= xs.max() - im.width * 0.04
    ax, ay = xs.max(), ys[edge].mean()
  else:
    edge = ys >= ys.max() - im.height * 0.03
    ax, ay = xs[edge].mean(), ys.max()
  # 手首の向きへ進むほど薄く: 指先からの距離（手首の向き）が、最も遠い所の (1 - fade) を超えたら 0 へ
  gy, gx = np.mgrid[0:im.height, 0:im.width]
  t = (gx - ax) * wrist[0] + (gy - ay) * wrist[1]
  tmax = t[alpha > 128].max()
  k = np.clip((tmax - t) / (tmax * fade), 0, 1)
  a[..., 3] = alpha * k
  out = Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")
  save(out, name)
  print(f"  {name}: 指先 = ({ax / im.width:.3f}, {ay / im.height:.3f})  縦横比 {im.height / im.width:.3f}")


def main():
  wheel = Image.open(SRC / "wheel.png").convert("RGBA")
  save(wheel.resize((1024, round(wheel.height * 1024 / wheel.width)), Image.LANCZOS), "wheel")
  save(seamless_x(Image.open(SRC / "clay.png")).resize((512, 512), Image.LANCZOS), "clay", q=84)
  hand("hand_side", "right", (-0.7071, 0.7071))
  hand("hand_thumb", "bottom", (0, -1), width=300)


if __name__ == "__main__":
  main()
