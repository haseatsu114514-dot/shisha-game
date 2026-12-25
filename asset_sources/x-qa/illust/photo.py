"""ゲームの絵や画面を、白い縁の写真にして載せる。python3 photo.py onna-no-kan lime → <名前>.webp"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
# 名前: (元の画像, 切り抜く範囲, 出来上がりの幅, ぼかしの強さ, 傾き)。範囲と傾きを並べると、左から順に横へ並ぶ
PHOTO = {
    "onna-no-kan": (ROOT / "remake/img/cgs/portrait/cg_ch5_shuraba_hiyori.webp", (0, 40, 720, 940), 900, 15, -3),  # 本編のネタバレになるのでぼかす
    "lime-pair": (HERE / "raw/lime_01.png", [(0, 0, 1010, 830), (0, 800, 1010, 1630)], 900, 0, [-1.5, 1.5]),  # 放っておいた1通目 → 次に来たLIME
    "lime": (HERE / "raw/lime_01.png", (0, 0, 1170, 1660), 900, 0, 2.5),
}
for k in sys.argv[1:]:
    src, box, width, blur, turn = PHOTO[k]
    im = Image.open(src).convert("RGB")
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    pages = []
    for b, t in zip(box, turn) if isinstance(box, list) else [(box, turn)]:
        cut = im.crop(b); cut = cut.resize((width, round(cut.height * width / cut.width)), Image.LANCZOS)
        page = Image.new("RGBA", (cut.width + 60, cut.height + 60), "white"); page.paste(cut, (30, 30))
        ImageDraw.Draw(page).rectangle((28, 28, cut.width + 31, cut.height + 31), outline=(27, 23, 34), width=5)
        pages.append(page.rotate(t, Image.BICUBIC, expand=True))
    gap = 30
    page = Image.new("RGBA", (sum(p.width + gap for p in pages) - gap, max(p.height for p in pages)))
    x = 0
    for p in pages:
        page.paste(p, (x, 0)); x += p.width + gap
    page.save(HERE / f"{k}.webp", quality=90, method=6); print(k, page.size, (HERE / f"{k}.webp").stat().st_size)
