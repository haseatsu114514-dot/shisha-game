"""lineup.webp（5人）に、残り4人のヒロインの影（立ち絵の形・顔は「？」）を足す。python3 crowd.py → crowd.webp・crowd-side.webp"""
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
FACE = {"minto": (420, 190), "hiyori": (500, 260), "mashiro": (443, 185), "noor": (408, 165)}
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
    m |= np.isin(lab, [i + 1 for i, v in enumerate(size) if v < 400])  # 髪のすき間などの小さな穴を埋める
    out = Image.new("RGBA", m.shape[::-1])
    out.paste("white", mask=soft(nd.distance_transform_edt(~m) < 15)); out.paste(INK, mask=soft(m))
    ImageDraw.Draw(out).text((x, y), "？", font=FONT.font_variant(size=round(95 * scale)), fill="white", anchor="mm")
    return out, x, y


def group(name, size, at, spots, floor):
    """spots: 奥から順に (だれ, 顔のx, 顔のy, 大きさ)。影は floor の高さで切る"""
    out = Image.new("RGBA", size)
    for who, x, y, scale in spots:
        im, fx, fy = shadow(who, scale, floor - y)
        layer = Image.new("RGBA", size); layer.paste(im, (x - fx, y - fy)); out.alpha_composite(layer)
    out.alpha_composite(front, at)
    out = out.crop(out.getchannel("A").getbbox()); out.save(HERE / f"{name}.webp", lossless=True); print(name, out.size)


w, h = front.size
group("crowd", (w + 400, h + 240), (80, 240), [("mashiro", 460, 150, 1.05), ("noor", 760, 150, 1.05), ("minto", 185, 190, 1.05), ("hiyori", 1000, 190, 1.05)], 800)
group("crowd-side", (w + 1400, h + 10), (580, 10), [("mashiro", 460, 200, 1.15), ("noor", w + 700, 200, 1.15), ("minto", 220, 330, 1.15), ("hiyori", w + 930, 330, 1.15)], h - 6)
