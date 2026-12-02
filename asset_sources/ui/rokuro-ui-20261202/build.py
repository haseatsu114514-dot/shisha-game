"""originals/*.png（generate.py）を、ろくろの画面で使う大きさの WebP にする → remake/img/ui/rokuro/。
透過の部品は余白を切り詰めてから縮める。工程のアイコン（icons）は5つに切り分けて、同じ大きさの横並び1枚にする。
使い方: python3 build.py
"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
SRC = HERE / "originals"
DEST = HERE.parents[2] / "remake/img/ui/rokuro"


def trim(im, pad=4):
  box = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
  l, t, r, b = box
  return im.crop((max(0, l - pad), max(0, t - pad), min(im.width, r + pad), min(im.height, b + pad)))


def fit(im, w=None, h=None):
  k = (w / im.width) if w else (h / im.height)
  return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)


def save(im, name, q=88):
  DEST.mkdir(parents=True, exist_ok=True)
  im.save(DEST / f"{name}.webp", "WEBP", quality=q, method=6)
  print(name, im.size)


def icons():
  im = trim(Image.open(SRC / "icons.png").convert("RGBA"))
  alpha = im.getchannel("A")
  # メダルの縁の影が隣とつながるので、ほぼ不透明な所だけで区切る。区切れなければ5等分（等間隔で描かせた）
  cols = [any(alpha.getpixel((x, y)) > 200 for y in range(0, im.height, 2)) for x in range(im.width)]
  runs, start = [], None
  for x, on in enumerate(cols + [False]):
    if on and start is None:
      start = x
    elif not on and start is not None:
      if x - start > im.width * 0.08:
        runs.append((start, x))
      start = None
  if len(runs) != 5:
    step = im.width / 5
    runs = [(round(i * step), round((i + 1) * step)) for i in range(5)]
  size = 192
  sheet = Image.new("RGBA", (size * 5, size), (0, 0, 0, 0))
  for i, (l, r) in enumerate(runs):
    tile = trim(im.crop((l, 0, r, im.height)), pad=2)
    tile.thumbnail((size - 8, size - 8), Image.LANCZOS)
    sheet.paste(tile, (i * size + (size - tile.width) // 2, (size - tile.height) // 2), tile)
  save(sheet, "step_icons")


def main():
  rgba = lambda n: Image.open(SRC / f"{n}.png").convert("RGBA")
  save(fit(rgba("panel"), w=512), "panel")
  save(fit(trim(rgba("btn_gold")), w=640), "btn_gold")
  save(fit(trim(rgba("btn_indigo")), w=640), "btn_indigo")
  save(fit(trim(rgba("ribbon")), w=720), "ribbon")
  save(fit(trim(rgba("medal")), w=320), "medal")
  save(fit(rgba("burst"), w=768), "burst", q=82)
  save(fit(trim(rgba("pedal")), h=820), "pedal")
  save(fit(Image.open(SRC / "pad.png").convert("RGB"), w=900), "pad", q=82)
  icons()


if __name__ == "__main__":
  main()
