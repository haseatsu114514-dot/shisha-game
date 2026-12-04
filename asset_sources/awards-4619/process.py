#!/usr/bin/env python3
"""#4619 原画（originals/<名前>_01.png）からゲーム用の絵を作る。
- アワードの絵: 256×256 の webp（remake/img/ui/awards/<id>.webp）。ギャラリーで最大 約128px・知らせで 約56px に出す（2倍まで）
- 等級の杯: 透明部分を詰めて正方形に置き直し、128×128 の webp（remake/img/ui/awards/cup-<等級>.webp）
- 人ごとのアワードの枠: 256×256 の透明 webp（remake/img/ui/awards/frame-bond.webp）
- 等級の外枠: 256×256 の透明 webp（remake/img/ui/awards/tierframe-<等級>.webp）
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parents[1] / "remake" / "img" / "ui" / "awards"
OUT.mkdir(parents=True, exist_ok=True)
# 条件を締めて ID を替えたもの（AWD07）と、使わなくなった枠（AWD06。恋人のアワードを♥5に一本化）
RENAMED = {"camel_podium": "camel_win", "axe_pro": "axe_ace"}
UNUSED = {"frame_lover"}
# 01 以外の案を採用したもの（AWD20。凍りつくリールは 01 の図柄が金の鳥で本編に無いので、赤い7の 02 に描き直した）
PICK = {"slot_freeze": 2}
for src in sorted((ROOT / "originals").glob("*_01.png")):
    name = src.stem[:-3]
    if name in UNUSED:
        continue
    if name in PICK:
        src = src.with_name(f"{name}_{PICK[name]:02d}.png")
    name = RENAMED.get(name, name)
    im = Image.open(src)
    if name.startswith("tierframe_"):
        # 等級の色の豪華な外枠（AWD08。真ん中は透明。どのアワードの絵にも重ねる）。2案のうち 01 を採用
        im.convert("RGBA").resize((256, 256), Image.LANCZOS).save(OUT / f"tierframe-{name[10:]}.webp", "WEBP", quality=88, method=6)
    elif name.startswith("frame_"):
        # 人ごとのアワードの枠（真ん中は透明。顔アイコンを後ろに重ねる）。2案のうち 01 を採用
        im.convert("RGBA").resize((256, 256), Image.LANCZOS).save(OUT / f"frame-{name[6:]}.webp", "WEBP", quality=88, method=6)
    elif name.startswith("cup_"):
        im = im.convert("RGBA")
        box = im.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
        im = im.crop(box)
        side = max(im.size)
        sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
        sq.resize((128, 128), Image.LANCZOS).save(OUT / f"cup-{name[4:]}.webp", "WEBP", quality=88, method=6)
    else:
        im.convert("RGB").resize((256, 256), Image.LANCZOS).save(OUT / f"{name}.webp", "WEBP", quality=84, method=6)
print("\n".join(sorted(f"{p.name} {p.stat().st_size}" for p in OUT.iterdir())))
