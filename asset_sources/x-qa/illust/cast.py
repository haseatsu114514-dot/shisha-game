"""ゲームの立ち絵を墨と赤の2色に起こす。python3 cast.py kumicho [same ...] → raw/<名前>_01.png（続けて plate.py）"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
DIR = HERE.parents[2] / "assets/sprites/character_variants/new"
# 名前: (立ち絵, 切り抜く範囲, 墨にする明るさの上限, 赤にする範囲 [(x0,y0,x1,y1,色相の下限,上限,彩度の下限)])
CAST = {
    "kumicho": ("kumicho/chr_kumicho_serious", (180, 30, 720, 560), 92, [(400, 200, 580, 420, .70, .95, .18)]),
    "same": ("samechan/chr_samechan_smile", (180, 30, 760, 625), 84, [(330, 280, 460, 390, .90, 1.05, .35)]),
    "tsumugi": ("tsumugi/chr_tsumugi_normal", (270, 280, 620, 800), 96, [(270, 505, 400, 800, .88, 1.0, .25), (490, 505, 620, 800, .88, 1.0, .25), (400, 590, 490, 800, .88, 1.0, .25)]),
    "uezono": ("maezono/chr_maezono_smile", (170, 30, 690, 600), 88, [(330, 120, 520, 260, .90, 1.05, .55)]),
    "face": ("hajime/chr_hajime_normal", (270, 40, 640, 380), 128, []),
}


def faint():
    """影のうすい主人公。帽子だけ見えて、あとは点線。気づいてあげるための矢印つき"""
    im = Image.open(DIR / "hajime/chr_hajime_normal.png").convert("RGBA").resize((1792, 2400), Image.LANCZOS)
    solid = np.asarray(im.getchannel("A"))[60:1240, 480:1360] > 128
    cap = solid & (np.asarray(im.convert("L"))[60:1240, 480:1360] < 110); cap[210:] = False
    cap = np.pad(nd.binary_opening(cap, iterations=3), ((420, 40), (60, 60)))
    solid = np.pad(nd.binary_opening(solid, iterations=6), ((420, 40), (60, 60)))
    y, x = np.indices(solid.shape)
    line = (solid & ~nd.binary_erosion(solid, iterations=15)) & ((x // 58 + y // 58) % 2 == 0)
    out = np.full(solid.shape + (3,), 255, "uint8"); out[line | cap] = 0
    im = Image.fromarray(out); m = solid.shape[1] // 2
    ImageDraw.Draw(im).polygon([(m - 45, 40), (m + 45, 40), (m + 45, 220), (m + 120, 220), (m, 370), (m - 120, 220), (m - 45, 220)], fill=(224, 32, 32))
    im.save(HERE / "raw" / "faint_01.png")


def cast(key):
    if key == "faint":
        return faint()
    name, box, limit, reds = CAST[key]
    im = Image.open(DIR / f"{name}.png").convert("RGBA").resize((1792, 2400), Image.LANCZOS)
    base = Image.new("RGBA", im.size, "white"); base.alpha_composite(im)
    rgb = np.asarray(base.convert("RGB").filter(ImageFilter.MedianFilter(5))).astype(float)
    luma = rgb @ [.3, .59, .11]
    ink = luma < limit
    ink = nd.binary_opening(ink, iterations=1)
    mx, mn = rgb.max(-1), rgb.min(-1); sat = (mx - mn) / np.maximum(mx, 1)
    hue = np.asarray(Image.fromarray(rgb.astype("uint8")).convert("HSV"))[..., 0] / 255
    red = np.zeros_like(ink)
    for x0, y0, x1, y1, lo, hi, s in reds:
        area = np.zeros_like(ink); area[y0 * 2:y1 * 2, x0 * 2:x1 * 2] = True
        red |= area & (((hue >= lo) & (hue <= hi)) | (hue <= hi - 1)) & (sat > s) & (luma > 34)
    red = nd.binary_closing(nd.binary_opening(red, iterations=2), iterations=3)
    out = np.full(rgb.shape, 255, "uint8")
    out[ink] = 0
    out[red & ~(luma < 34)] = (224, 32, 32)
    x0, y0, x1, y1 = (v * 2 for v in box)
    solid = np.asarray(im.getchannel("A")) > 128
    out[y1 - 7:y1][solid[y1 - 7:y1]] = 0  # 切り口を閉じる
    Image.fromarray(out).filter(ImageFilter.GaussianBlur(1.2)).crop((x0, y0, x1, y1)).save(HERE / "raw" / f"{key}_01.png")


for k in sys.argv[1:]:
    cast(k)
