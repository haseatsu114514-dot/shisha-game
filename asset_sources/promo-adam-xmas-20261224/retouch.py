"""f_chibi_y_01 のはじめの口（への字）を、近くの肌で消して、ゆるく上がった線に描き直す。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
O = Path(__file__).resolve().parent / "originals"
im = Image.open(O / "f_chibi_y_01.png").convert("RGB")
x0, y0, x1, y1 = 458, 772, 490, 806                      # 口のまわり
patch = im.crop((x0 - 34, y0, x1 - 34, y1))               # 左どなりの頬
mask = Image.new("L", patch.size, 0)
ImageDraw.Draw(mask).ellipse((2, 2, patch.width - 3, patch.height - 3), fill=255)
im.paste(patch, (x0, y0), mask.filter(ImageFilter.GaussianBlur(1.5)))
k = 4                                                     # 4倍で描いて縮める
ov = Image.new("L", ((x1 - x0) * k, (y1 - y0) * k), 0)
ImageDraw.Draw(ov).arc((5 * k, 2 * k, 27 * k, 20 * k), 35, 140, fill=255, width=3 * k)
ov = ov.resize((x1 - x0, y1 - y0), Image.LANCZOS)
im.paste((58, 34, 30), (x0, y0), ov)
im.save(O / "f_chibi_y_01_mouth.png")
