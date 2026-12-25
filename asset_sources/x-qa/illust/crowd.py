"""lineup.webp（5人）に、残り4人のヒロインの影（立ち絵の形・顔は「？」）を足す。python3 crowd.py → crowd.webp"""
import subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
NEW = HERE.parents[2] / "assets/sprites/character_variants/new"
INK = (27, 23, 34)
FONT = ImageFont.truetype(subprocess.check_output(["fc-match", "-f", "%{file}", "Noto Serif CJK JP:weight=210"], text=True), 100)
# 立ち絵の中の、顔の真ん中（「？」を置く所）
FACE = {"minto": (420, 190), "hiyori": (500, 260), "mashiro": (443, 185), "noor": (404, 152)}
front = Image.open(HERE / "lineup.webp").convert("RGBA")


def soft(mask):
    return Image.fromarray((mask * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.5))


def shadow(who, scale, room):
    """立ち絵を黒くつぶし、白い縁と「？」を付ける。room は顔から足元の切り口まで。顔の位置も返す"""
    im = Image.open(NEW / who / f"chr_{who}_normal.png").convert("RGBA")
    a = im.getchannel("A").resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    x, y = (round(v * scale) + 20 for v in FACE[who])
    m = np.pad((np.asarray(a) > 127)[:y - 20 + room], 20)
    lab, n = nd.label(~m); size = nd.sum(~m, lab, range(1, n + 1))
    m |= np.isin(lab, [i + 1 for i, v in enumerate(size) if v < 2500])  # 髪のすき間などの小さな穴を埋める
    out = Image.new("RGBA", m.shape[::-1])
    out.paste("white", mask=soft(nd.distance_transform_edt(~m) < 15)); out.paste(INK, mask=soft(m))
    ImageDraw.Draw(out).text((x, y), "？", font=FONT.font_variant(size=round(125 * scale)), fill="white", anchor="mm")
    return out, x, y


w, h = front.size
AT, BOTTOM = (400, 230), h + 214                               # 5人を置く所と、いちばん下の切り口
out = Image.new("RGBA", (w + 900, h + 230))
# 奥から順に だれ・顔のx・顔のy・大きさ・切る高さ（奥の2人は5人の体に隠れる所で切る）
for who, x, y, scale, floor in [("minto", 735, 185, 1.2, 800), ("noor", 1105, 170, 1.2, 800), ("hiyori", 1440, 420, 1.3, BOTTOM), ("mashiro", 415, 400, 1.3, BOTTOM)]:
    im, fx, fy = shadow(who, scale, floor - y)
    layer = Image.new("RGBA", out.size); layer.paste(im, (x - fx, y - fy)); out.alpha_composite(layer)
out.alpha_composite(front, AT)
out = out.crop(out.getchannel("A").getbbox()); out.save(HERE / "crowd.webp", lossless=True); print("crowd", out.size)
