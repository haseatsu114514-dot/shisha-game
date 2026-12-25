"""ゲームの絵や画面を、白い縁の写真にして載せる。python3 photo.py onna-no-kan lime → <名前>.webp"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
# 名前: (元の画像, 切り抜く範囲, 出来上がりの幅, ぼかしの強さ, 傾き)
PHOTO = {
    "onna-no-kan": (ROOT / "remake/img/cgs/portrait/cg_ch5_shuraba_hiyori.webp", (0, 40, 720, 940), 900, 15, -3),  # 本編のネタバレになるのでぼかす
    "lime-close": (HERE / "raw/lime_01.png", (0, 800, 940, 1610), 1100, 0, 2),
    "lime": (HERE / "raw/lime_01.png", (0, 0, 1170, 1660), 900, 0, 2.5),
}
for k in sys.argv[1:]:
    src, box, width, blur, turn = PHOTO[k]
    im = Image.open(src).convert("RGB")
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    im = im.crop(box); im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    page = Image.new("RGBA", (im.width + 60, im.height + 60), "white"); page.paste(im, (30, 30))
    ImageDraw.Draw(page).rectangle((28, 28, im.width + 31, im.height + 31), outline=(27, 23, 34), width=5)
    page = page.rotate(turn, Image.BICUBIC, expand=True)
    page.save(HERE / f"{k}.webp", quality=90, method=6); print(k, page.size, (HERE / f"{k}.webp").stat().st_size)
