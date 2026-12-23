"""上のコマから夢の吹き出し（台つき）を切り抜き、下のコマに重ねる透過画像 originals/dream.png を作る。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
O = Path(__file__).parent / 'originals'
im = Image.open(O / 'k_top_b_01.png').convert('RGB').crop((40, 0, 700, 650))
# 黒い輪郭を壁にして、外側の壁だけを塗りつぶす。残りが吹き出し
b = im.convert('L').point(lambda v: 0 if v < 62 else 255)
ImageDraw.Draw(b).rectangle((0, 0, b.width - 1, 1), fill=255)
for p in [(3, 300), (650, 300), (3, 3), (650, 3)]:
    ImageDraw.floodfill(b, p, 128)
m = b.point(lambda v: 0 if v == 128 else 255)
# 中央の吹き出し以外（小さい丸・帽子・髪）を落とす
ImageDraw.floodfill(m, (150, 250), 200)
m = m.point(lambda v: 255 if v == 200 else 0).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.8))
box = m.getbbox(); out = im.convert('RGBA'); out.putalpha(m); out.crop(box).save(O / 'dream.png'); print(box)
