"""炭壺の仕上げ: 木の台をまわりへ向けて薄くし、明かりなし・ありの2枚を webp にする。壺と持ち手は消さない（足もとだけ影へ溶かす）。
使い方: python pot_post.py <出力フォルダ>（pot_unlit.png・pot_lit.png・pot_mask.png は pot.py の出力）
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
HERE, OUT = Path(__file__).resolve().parent, Path(sys.argv[1])
solid = np.asarray(Image.open(HERE/"pot_mask.png").convert("RGBA"))[..., 3] / 255
h, w = solid.shape
y, x = np.mgrid[0:h, 0:w]
# 台は、壺を照らす明かりの輪だけを残して暗がりへ溶かす
d = np.hypot((x/w-.5)/.52, (y/h-.56)/.56)
t = np.clip((1-d)/.62, 0, 1); fade = t*t*(3-2*t)
foot = np.clip((1-y/h)/.07, 0, 1)   # 高台は絵の下の端で切れるので、手前の影へ溶かす
alpha = (np.maximum(solid, fade)*foot*255).round().astype("uint8")
for name, to in (("pot_unlit", "care-coal-pot"), ("pot_lit", "care-coal-pot-lit")):
    rgb = np.asarray(Image.open(HERE/f"{name}.png").convert("RGB"))
    Image.fromarray(np.dstack([rgb, alpha])).save(OUT/f"{to}.webp", quality=88, method=6)
