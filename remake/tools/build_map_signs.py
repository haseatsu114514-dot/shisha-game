"""縦の地図の看板に出す小さい絵を、店ロゴと施設の絵から切り出して作る（#6012）。

使い方:
  python3 remake/tools/build_map_signs.py          # 作り直す（Pillow と node が必要）
  python3 remake/tools/build_map_signs.py --check  # 今の元絵と切り出し位置から作った物と、寸法・絵が合っているかだけ確かめる

- 店ロゴ: remake/js/core/store-logos.js の frame（あれば pinFrame）を切り出し、384×256 に収めて
  assets/ui/store_logos/map/<元の名前>.webp に書く。看板専用の絵（pinArt）がある店は、その絵を使うので作らない。
  看板は画面で最大 78×66px。3倍密度の端末で、開いた場所へ地図が寄る瞬間（1.7倍）でも、この大きさで足りる。
- 施設: 観音堂・自宅・喫茶こはくは、3つ並んだ元絵 assets/ui/map-facilities-579.png から1つずつ切り出し、
  ほかの施設と同じ「長辺384px の透過 WebP」にする。
- 元の絵はそのまま残す。入店の演出のような大きな表示は、今までどおり元の絵を使う。
- 店ロゴを差し替えたり frame を変えたりした時は、これで作り直す。新しい画像は Git LFS になる。
"""
import json
import subprocess
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[2]
LOGOS_JS = ROOT / "remake" / "js" / "core" / "store-logos.js"
LOGO_DIR = ROOT / "assets" / "ui" / "store_logos"
UI_DIR = ROOT / "assets" / "ui"
LOGO_BOX = (384, 256)
FACILITY_SIDE = 384
FACILITIES = {"kannondo": (21, 87, 815, 561), "home": (842, 125, 663, 556), "kohaku": (1552, 104, 568, 539)}


def cut(path, frame, box):
    """frame（左・上・幅・高さ）を切り出し、比率を保って box に収める。透明な所の色がふちに混ざらないよう、色に透明度を掛けてから縮める。"""
    x, y, w, h = frame
    scale = min(1, box[0] / w, box[1] / h)
    size = (int(w * scale + 0.5), int(h * scale + 0.5))
    art = Image.open(path).convert("RGBA").crop((x, y, x + w, y + h))
    return art.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")


def signs():
    """(書き出し先, 絵) を順に返す。"""
    script = f"process.stdout.write(JSON.stringify((await import({json.dumps(LOGOS_JS.as_uri())})).STORE_LOGOS))"
    logos = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", script], text=True))
    done = set()
    for logo in logos.values():
        if logo.get("pinArt") or logo["file"] in done:
            continue
        done.add(logo["file"])
        yield LOGO_DIR / "map" / f"{logo['file']}.webp", cut(
            LOGO_DIR / f"{logo['file']}.{logo['ext']}", logo.get("pinFrame") or logo["frame"], LOGO_BOX)
    for name, rect in FACILITIES.items():
        art = cut(UI_DIR / "map-facilities-579.png", rect, (FACILITY_SIDE, FACILITY_SIDE))
        # ほかの施設の絵と同じく、ごく薄い外周を消す（四辺の1pxは完全に透明）
        alpha = art.getchannel("A").point(lambda v: 0 if v < 8 else v)
        inner = Image.new("L", art.size, 0)
        inner.paste(255, (1, 1, art.width - 1, art.height - 1))
        art.putalpha(ImageChops.darker(alpha, inner))
        yield UI_DIR / f"map-facilities-{name}.webp", art


def difference(a, b):
    """見える色の差（0〜255）の平均。黒と白の両方の上に置いて比べる。"""
    total = 0
    for tone in ("black", "white"):
        pair = []
        for image in (a, b):
            base = Image.new("RGBA", image.size, tone)
            base.alpha_composite(image.convert("RGBA"))
            pair.append(base.convert("L"))
        histogram = ImageChops.difference(*pair).histogram()
        total += sum(value * count for value, count in enumerate(histogram)) / (a.width * a.height)
    return total / 2


def main():
    check = "--check" in sys.argv[1:]
    stale = []
    for path, art in signs():
        if check:
            old = Image.open(path) if path.is_file() else None
            if old is None or old.size != art.size or difference(old, art) > 3:
                stale.append(str(path.relative_to(ROOT)))
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        data = BytesIO()
        art.save(data, "WEBP", quality=90, alpha_quality=100, method=6)
        path.write_bytes(data.getvalue())
        print(f"{path.relative_to(ROOT)} {art.width}x{art.height} {len(data.getvalue()) / 1024:.1f}KB")
    if stale:
        sys.exit("作り直しが必要な看板の絵: " + ", ".join(stale))
    if check:
        print("看板の絵は元絵とそろっている")


if __name__ == "__main__":
    main()
