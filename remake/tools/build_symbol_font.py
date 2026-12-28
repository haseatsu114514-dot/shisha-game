"""文中の記号（♥★←▶✓ など）を、共通の印（js/core/ui-icons.js）と同じ Phosphor Icons の形で描く小さな書体を作る。

使い方:
    pip install fonttools brotli skia-pathops
    python3 remake/tools/build_symbol_font.py <@phosphor-icons/core の assets フォルダ>
      （npm の @phosphor-icons/core 2.1.1。MIT・remake/js/core/LICENSE-PhosphorIcons.txt）
    python3 remake/tools/build_css_bundles.py

css/base.css の "Suien Gothic" の最後の @font-face へ埋め込む（約2KB。別ファイルにしないので、記号だけ遅れて出ない）。
同じ書体名で範囲が重なる時は後ろの @font-face が勝つため、本文の字はそのまま、下の表の記号だけがこの形になる。
字送りは本文の書体と同じ（‹›だけ広げた）で、文の折り返しは変わらない。
"""
import base64
import io
import math
import re
import sys
from pathlib import Path

import pathops
from fontTools.fontBuilder import FontBuilder
from fontTools.misc.transform import Transform
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path

CSS = Path(__file__).resolve().parents[1] / "css" / "base.css"
# 記号: (Phosphor の名前, 太さ, 右回りの角度, 字送り, 長い方の辺の大きさ, 縦の中心, 線を太らせる幅)
# 大きさは全角＝1000、漢字の縦の中心が 380。細い線は、隣の太字と同じ濃さに見えるまで太らせる（形の幅は 256）
SYMBOLS = {
    "←": ("arrow-left", "bold", 0, 1000, 810, 380, 4), "→": ("arrow-right", "bold", 0, 1000, 810, 380, 4),
    "↑": ("arrow-up", "bold", 0, 1000, 810, 380, 4), "↓": ("arrow-down", "bold", 0, 1000, 810, 380, 4),
    "↗": ("arrow-up-right", "bold", 0, 1000, 660, 380, 2),
    "♥": ("heart", "fill", 0, 1000, 890, 376, 0), "♡": ("heart", "bold", 0, 1000, 900, 376, 0),
    "★": ("star", "fill", 0, 1000, 920, 386, 0), "☆": ("star", "bold", 0, 1000, 930, 386, 0),
    "▶": ("play", "fill", 0, 1000, 850, 380, 0), "▼": ("play", "fill", 90, 1000, 850, 362, 0),
    "◀": ("play", "fill", 180, 1000, 850, 380, 0), "▲": ("play", "fill", 270, 1000, 850, 398, 0),
    "✓": ("check", "bold", 0, 723, 715, 380, 12),
    "✕": ("x", "bold", 0, 1000, 700, 380, 5), "✗": ("x", "bold", 0, 1000, 700, 380, 5),
    "‹": ("caret-left", "bold", 0, 440, 640, 380, 8), "›": ("caret-right", "bold", 0, 440, 640, 380, 8),
    "⚠": ("warning", "fill", 0, 1000, 930, 400, 0), "⚙": ("gear", "fill", 0, 1000, 920, 380, 0),
}
FACE = '@font-face {{ font-family: "Suien Gothic"; src: url("data:font/woff2;base64,{data}") format("woff2"); font-weight: 100 900; font-display: block; unicode-range: {ranges}; }}'


def outline(assets, name, weight, angle, thicker):
    svg = (assets / weight / f"{name}-{weight}.svg").read_text(encoding="utf-8")
    paths = re.findall(r'<path d="([^"]+)"', svg)
    if len(paths) != 1:
        sys.exit(f"{name} の形を読めません（path が {len(paths)} 個）")
    shape = pathops.Path()
    # SVG は下が正、書体は上が正
    parse_path(paths[0], TransformPen(shape.getPen(), Transform(1, 0, 0, -1, 0, 0).rotate(math.radians(angle))))
    if thicker:
        edge = pathops.Path(shape)
        edge.stroke(thicker, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
        edge.convertConicsToQuads()
        edge.simplify()
        shape = pathops.op(shape, edge, pathops.PathOp.UNION)
    return shape


def main():
    if len(sys.argv) != 2 or not Path(sys.argv[1], "bold").is_dir():
        sys.exit(__doc__)
    assets = Path(sys.argv[1])
    glyphs, widths, cmap = {".notdef": TTGlyphPen(None).glyph()}, {".notdef": (500, 0)}, {}
    for char, (name, weight, angle, advance, size, middle, thicker) in SYMBOLS.items():
        shape = outline(assets, name, weight, angle, thicker)
        box = BoundsPen(None)
        shape.draw(box)
        x0, y0, x1, y1 = box.bounds
        k = size / max(x1 - x0, y1 - y0)
        pen = TTGlyphPen(None)
        shape.draw(TransformPen(Cu2QuPen(pen, 0.8), (k, 0, 0, k, advance / 2 - (x0 + x1) / 2 * k, middle - (y0 + y1) / 2 * k)))
        key = f"u{ord(char):04X}"
        glyphs[key], cmap[ord(char)] = pen.glyph(), key
        widths[key] = (advance, 0)
    font = FontBuilder(1000, isTTF=True)
    font.setupGlyphOrder(list(glyphs))
    font.setupCharacterMap(cmap)
    font.setupGlyf(glyphs)
    font.setupHorizontalMetrics({key: (width, font.font["glyf"][key].xMin if font.font["glyf"][key].numberOfContours else 0) for key, (width, _) in widths.items()})
    # 行の高さが本文の書体（NotoSansJP-Bold）と変わらないように、同じ値にする
    font.setupHorizontalHeader(ascent=1160, descent=-288)
    font.setupOS2(sTypoAscender=880, sTypoDescender=-120, sTypoLineGap=0, usWinAscent=1160, usWinDescent=288, usWeightClass=700)
    font.setupNameTable({"familyName": "Suien Symbols", "styleName": "Regular", "copyright": "Glyph shapes from Phosphor Icons, Copyright (c) 2023 Phosphor Icons (MIT License)"})
    font.setupPost(keepGlyphNames=False)
    font.font.flavor = "woff2"
    out = io.BytesIO()
    font.save(out)
    ranges = ",".join(f"U+{code:04X}" for code in sorted(cmap))
    face = FACE.format(data=base64.b64encode(out.getvalue()).decode(), ranges=ranges)
    css = CSS.read_text(encoding="utf-8")
    css, count = re.subn(r'@font-face \{ font-family: "Suien Gothic"; src: url\("data:font/woff2;base64,[^\n]*', lambda _: face, css)
    if count != 1:
        sys.exit("css/base.css に、記号の @font-face が1つ見つかりません")
    CSS.write_text(css, encoding="utf-8")
    print(f"記号 {len(cmap)}字・{len(out.getvalue())} バイト")


if __name__ == "__main__":
    main()
