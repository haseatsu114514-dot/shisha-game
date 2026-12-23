"""夢の吹き出しを切り抜いて、コマに重ねる透過画像を作る（dream.png=欲しい台、dream2.png=その台で吸うはじめ）。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
O = Path(__file__).parent / 'originals'


def cut(src, crop, inside, out):
    im = Image.open(O / src).convert('RGB').crop(crop)
    w, h = im.size
    # 黒い輪郭を壁にして、外側だけを塗りつぶす。残りのうち、中央の吹き出しだけを使う
    b = im.convert('L').point(lambda v: 0 if v < 62 else 255)
    ImageDraw.Draw(b).rectangle((0, 0, w - 1, 1), fill=255)
    for p in [(3, h // 2), (w - 10, h // 2), (3, 3), (w - 10, 3)]:
        if b.getpixel(p) == 255:
            ImageDraw.floodfill(b, p, 128)
    m = b.point(lambda v: 0 if v == 128 else 255)
    ImageDraw.floodfill(m, inside, 200)
    m = m.point(lambda v: 255 if v == 200 else 0).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.8))
    im = im.convert('RGBA')
    im.putalpha(m)
    im = im.crop(m.getbbox())
    im.save(O / out)
    print(out, im.size)


cut('k_top_b_01.png', (40, 0, 700, 650), (150, 250), 'dream.png')
cut('l_dream_c_01.png', (0, 0, 1024, 1024), (512, 100), 'dream2.png')
