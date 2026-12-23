"""漫画の効果を、壁の部分だけに重ねる透過画像を作る（fx1=網点、fx2=アダムの後ろの放射と網点）。人物や物には掛からない。"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
O = Path(__file__).parent / 'originals'


def wall(src):
    a = np.asarray(Image.open(O / src).convert('RGB').filter(ImageFilter.GaussianBlur(1.2))).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (r > 78) & (r < 165) & (r - g > 14) & (r - g < 52) & (abs(r - b) < 34) & (g > 62)
    im = Image.fromarray((m * 255).astype('uint8'))
    im = im.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.MaxFilter(5))
    return np.array(im.filter(ImageFilter.GaussianBlur(1))) / 255


def dots(shape, size, pitch=15):
    """size: 0〜1 の濃さ → 斜め45度の網点"""
    y, x = np.mgrid[:shape[0], :shape[1]].astype(float)
    u, v = (x + y) / 2 ** .5 / pitch, (x - y) / 2 ** .5 / pitch
    d = np.hypot(u - np.round(u), v - np.round(v)) * pitch
    return np.clip(size * pitch * .62 - d + .5, 0, 1)


H, W = 1024, 1536
y, x = np.mgrid[:H, :W].astype(float)
# 上のコマ: 上ほど濃い網点で、夜に忍び込む感じ
m = wall('q_top_a_01.png')
a = dots((H, W), np.clip(1 - y / 720, 0, 1) * .62) * .42 * m
Image.fromarray(np.dstack([np.full((H, W, 3), (38, 22, 44)), a * 255]).astype('uint8')).save(O / 'fx1.png')
# 下のコマ: アダムの顔を中心にした放射。外側は網点で溶かす
m = wall('q_bottom_b_01.png')
m[620:, :340] = 0  # ランプに照らされた枕は壁ではない
dx, dy = x - 746, y - 425
r, t = np.hypot(dx, dy), np.arctan2(dy, dx)
rng = np.random.default_rng(25)
n = 46
w = rng.uniform(.55, 1.45, n); e = np.cumsum(w) / w.sum() * 2 * np.pi - np.pi
k = np.searchsorted(e, t.clip(-np.pi, np.pi - 1e-6))
ray = (k % 2 == 0).astype(float)
ray = np.asarray(Image.fromarray((ray * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1))) / 255
fade = np.clip(1.12 - r / 720, 0, 1)
glow = np.clip(1 - r / 520, 0, 1) ** 1.2
light = np.clip(ray * .62 * fade + glow * .5, 0, .92)
spark = dots((H, W), np.clip((r - 250) / 700, 0, 1) * np.clip(1.35 - r / 820, 0, 1) * .75) * .35
a = np.clip(light + spark, 0, .95) * m
Image.fromarray(np.dstack([np.full((H, W, 3), (255, 231, 160)), a * 255]).astype('uint8')).save(O / 'fx2.png')
