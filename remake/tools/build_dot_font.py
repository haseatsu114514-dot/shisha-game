"""水煙VSの数字と短い英字に使うドットの書体（Jersey）を、画面で使う大きさに合わせて切り出す。

使い方:
    pip install fonttools brotli
    python3 remake/tools/build_dot_font.py <npm を展開したフォルダ>
      （npm の @fontsource/jersey-10・jersey-15・jersey-25 の 6.0.1。SIL OFL 1.1・remake/fonts/OFL-Jersey.txt）

元の書体は「1ドットがちょうど1px」になる文字サイズが 18.67px・27px・41px と半端なので、
    Jersey10 = 14px / Jersey15 = 20px / Jersey25 = 34px で1ドット＝1px（2倍・3倍の大きさなら2px・3px）
になるよう、1文字の升目（unitsPerEm）だけを変える。文字の形は変えない。
上下の余白は本文の書体（Suien Gothic）と同じ比率にして、隣の日本語と行の高さ・並びの線をそろえる。
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

OUT = Path(__file__).resolve().parents[1] / "fonts"
TEXT = "".join(map(chr, range(0x20, 0x7F))) + "×"
# 書体: (1ドットが1pxになる文字サイズ, 元の書体での1ドットの大きさ)
SIZES = {10: (14, 75), 15: (20, 50), 25: (34, 30)}


def build(source: Path, name: int) -> Path:
    em, dot = SIZES[name]
    font = TTFont(source)
    options = subset.Options(layout_features=["kern"], hinting=False, name_IDs=[0, 1, 2, 4, 5, 13, 14], notdef_outline=True)
    sub = subset.Subsetter(options)
    sub.populate(text=TEXT)
    sub.subset(font)
    upm = font["head"].unitsPerEm = em * dot
    up, down = round(upm * 1.16), round(upm * 0.288)
    hhea, os2 = font["hhea"], font["OS/2"]
    hhea.ascent, hhea.descent, hhea.lineGap = up, -down, 0
    os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap = up, -down, 0
    os2.usWinAscent, os2.usWinDescent = up, down
    font.flavor = "woff2"
    path = OUT / f"Jersey{name}-Versus.woff2"
    font.save(path)
    return path


if __name__ == "__main__":
    root = Path(sys.argv[1])
    for name in SIZES:
        files = sorted(root.rglob(f"jersey-{name}-latin-400-normal.woff2"))
        if not files:
            sys.exit(f"jersey-{name} の woff2 が見つかりません: {root}")
        path = build(files[0], name)
        print(path.name, path.stat().st_size, "bytes")
