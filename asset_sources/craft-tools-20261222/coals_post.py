"""調整の炭（coals.py の出力）を、置き方ごとに1枚へまとめる。横＝炭の番号、縦＝焼きたて・赤熱・燃え尽き。
使い方: python coals_post.py <出力フォルダ> [組…]
"""
import sys
from pathlib import Path
from PIL import Image
HERE, OUT = Path(__file__).resolve().parent, Path(sys.argv[1])
SETS = {"cube-snug3": 3, "cube-ring3": 3, "cube-ring4": 4, "flat-ring3": 3, "flat-ring4": 4, "cube3-pot": 3, "cube4-pot": 4, "flat4-pot": 4}
for name in sys.argv[2:] or SETS:
    cells = [[Image.open(HERE/"cells"/f"{name}-{look}-{i}.png").convert("RGBA") for i in range(SETS[name])] for look in ("new", "hot", "old")]
    px = cells[0][0].width; sheet = Image.new("RGBA", (px*SETS[name], px*3))
    for r, row in enumerate(cells):
        for i, cell in enumerate(row): sheet.paste(cell, (px*i, px*r))
    sheet.save(OUT/f"care-coals-{name}.webp", quality=86, method=6)
