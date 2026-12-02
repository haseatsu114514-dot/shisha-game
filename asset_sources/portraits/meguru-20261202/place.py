"""採用した原画（<face>-source.png・1024x1536）を、ゲーム用の 896x1200 透過PNGへ縮小と配置だけで置く（描き直しはしない）。

通常の原画の人物の枠から一つの縮小率と位置を決め、表情差分にも同じ変換を使う（原画は同じ画面・同じ足元で描かれているので、
頭の大きさ・位置が通常とそろう。docs/portrait_standard.md 1節「表情差分」）。
- 現行（assets/sprites/characters/meguru/）: 人物の高さ 1170・足元 y1188（ヨル・ヌール・マキと同じ置き方）
- 新バージョン（assets/sprites/character_variants/new/meguru/）: 人物の高さ 1080・足元 y1140（新版の共通の置き方）
透過の端は 16 未満を 0、240 以上を 255 にそろえる。縮小は LANCZOS だけ。
使い方: python3 place.py
"""
from pathlib import Path
from PIL import Image
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
FACES = ["normal", "smile", "serious", "surprise", "sad"]
TARGETS = {
  ROOT / "assets/sprites/characters/meguru": (1170, 1188),
  ROOT / "assets/sprites/character_variants/new/meguru": (1080, 1140),
}

def clean(im):
  a = np.array(im)
  al = a[:, :, 3]
  al[al < 16] = 0
  al[al >= 240] = 255
  a[al == 0, :3] = 0
  return Image.fromarray(a)

def box(im):
  a = np.array(im)[:, :, 3]
  ys, xs = np.where(a >= 16)
  return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1, xs.mean()

base = clean(Image.open(HERE / "normal-source.png").convert("RGBA"))
x0, y0, x1, y1, cx = box(base)
for folder, (height, feet) in TARGETS.items():
  folder.mkdir(parents=True, exist_ok=True)
  k = height / (y1 - y0)
  for face in FACES:
    src = clean(Image.open(HERE / f"{face}-source.png").convert("RGBA"))
    small = src.resize((round(src.width * k), round(src.height * k)), Image.LANCZOS)
    out = Image.new("RGBA", (896, 1200), (0, 0, 0, 0))
    out.alpha_composite(small, (round(448 - cx * k), round(feet - y1 * k)))
    out = clean(out)
    out.save(folder / f"chr_meguru_{face}.png", optimize=True)
    print(folder.relative_to(ROOT), face, box(out)[:4])
