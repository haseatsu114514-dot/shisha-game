"""待機画面で流すシール見本（SVG）。モデルは店のクマ。背景は purikura-doodle.js の柄と同じ色・模様。
使い方: python build_samples.py <Cherry Bomb One> <Mochiy Pop One> <出力フォルダ>"""
import math, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.misc.transform import Transform
from parts import n, HEART, SPARK, bear, bow, LINE, DEFS

CHERRY, MOCHIY, OUT = sys.argv[1:4]
FONTS = [TTFont(f"{CHERRY}/cherry-bomb-one-japanese-400-normal.woff2"), TTFont(f"{MOCHIY}/mochiy-pop-one-japanese-400-normal.woff2")]
W, H = 320, 250
STAR = "M50 6 L61 38 L95 38 L67 58 L78 92 L50 71 L22 92 L33 58 L5 38 L39 38 Z"

def word(text, cx, base, size, rot=0, gap=0, bounce=0, font=0):
    """落書きの字を1つの path の並びで返す。font は 0=Cherry Bomb One / 1=Mochiy Pop One（無い字は自動で1）"""
    gs = []; x = 0
    for i, ch in enumerate(text):
        f = FONTS[font] if ord(ch) in FONTS[font].getBestCmap() else FONTS[1]
        name = f.getBestCmap()[ord(ch)]; k = size / f["head"].unitsPerEm
        gs.append((f, name, k, x, (-1) ** i * bounce)); x += f["hmtx"][name][0] * k + gap
    total = x - gap; out = []
    for f, name, k, x, dy in gs:
        s = f.getGlyphSet(); pen = SVGPathPen(s, ntos=n)
        t = Transform().translate(cx, base).rotate(math.radians(rot)).translate(x - total / 2, dy).scale(k, -k)
        s[name].draw(TransformPen(pen, t)); out.append(pen.getCommands())
    return " ".join(out)
def ink(d, fill, edges):
    """edges: 外側から (色, 太さ)"""
    return "".join(f'<path d="{d}" fill="{c}" stroke="{c}" stroke-width="{w}" stroke-linejoin="round"/>' for c, w in edges) + f'<path d="{d}" fill="{fill}"/>'
def mark(shape, x, y, k, fill, rot=0, edge="#fff", w=14):
    return f'<path d="{shape}" transform="translate({n(x)} {n(y)}) rotate({rot}) scale({k}) translate(-50 -50)" fill="{fill}" stroke="{edge}" stroke-width="{w}" stroke-linejoin="round" paint-order="stroke"/>'
def pen(d, color, w=6, edge="#fff"):
    return f'<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="{d}" stroke="{edge}" stroke-width="{w + 6}"/><path d="{d}" stroke="{color}" stroke-width="{w}"/></g>'
def grad(stops, diagonal=False):
    s = "".join(f'<stop offset="{i / (len(stops) - 1):.2f}" stop-color="{c}"/>' for i, c in enumerate(stops))
    return f'<linearGradient id="bg" x1="0" y1="0" x2="{1 if diagonal else 0}" y2="1">{s}</linearGradient>'
def tile(w, h, body): return f'<pattern id="pt" width="{w}" height="{h}" patternUnits="userSpaceOnUse">{body}</pattern>'
def at(shape, x, y, k, fill, op=1): return f'<path d="{shape}" transform="translate({x} {y}) scale({k})" fill="{fill}"{"" if op == 1 else f" opacity={chr(34)}{op}{chr(34)}"}/>'

BG = {
    "leopard": grad(["#ff8cc6", "#ff6db3"]) + tile(96, 80, '<g fill="#ffc2e0" stroke="#9e0f58" stroke-width="5"><ellipse cx="25" cy="17" rx="11" ry="8"/><ellipse cx="66" cy="50" rx="10" ry="12"/></g><g fill="#9e0f58"><ellipse cx="76" cy="12" rx="6" ry="5"/><ellipse cx="26" cy="60" rx="6" ry="7"/></g>'),
    "yumekawa": grad(["#ffc6e5", "#dcc8ff", "#c6f1ff"], True) + tile(110, 100, at(SPARK, 10, 12, .2, "#fff") + at(SPARK, 66, 58, .14, "#fff") + '<circle cx="88" cy="20" r="4" fill="#fff" opacity=".8"/><circle cx="34" cy="78" r="3" fill="#fff" opacity=".8"/>'),
    "gold": grad(["#fff0a8", "#ffbe4d"], True) + tile(60, 60, at(SPARK, 6, 6, .2, "#fff") + '<circle cx="43" cy="40" r="3" fill="#fffbe6"/><circle cx="46" cy="10" r="2" fill="#fff"/>'),
    "heart": grad(["#fff3f9", "#ffd0e8"]) + tile(84, 84, at(HEART, 8, 8, .3, "#ff8fc7") + at(HEART, 50, 48, .26, "#ffb3d9")),
    "neon": grad(["#1c0c36", "#3a1260"]) + tile(52, 52, '<path d="M0 0H52" stroke="#ff3d9a" stroke-width="5" opacity=".85"/><path d="M0 0V52" stroke="#3ef0ff" stroke-width="5" opacity=".7"/>' + at(SPARK, 24, 24, .16, "#ff9fe0")),
}
def sheet(name, bg, body):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><defs>{DEFS}{BG[bg]}</defs>'
           f'<rect width="{W}" height="{H}" fill="url(#bg)"/><rect width="{W}" height="{H}" fill="url(#pt)"/>{body}</svg>')
    open(f"{OUT}/{name}.svg", "w").write(svg); print(name, len(svg), "bytes")

EDGE = [("#fff", 22), ("#c3126f", 11)]
sheet("sample-zuttomo", "leopard",
    bear(108, 112, .98, "white", "wink", 7, bowside=-1, paws="peace") + bear(214, 114, .98, "pink", "happy", -7, bowside=1, bowfill="#ffd257")
    + ink(word("ズッ友", 160, 230, 78, -4, 0, 2), "#fff", [("#fff", 24), ("#ff2f9b", 14)]) + mark(HEART, 286, 190, .4, "#ff3fa4", 14) + mark(HEART, 32, 60, .34, "#ff3fa4", -18) + mark(STAR, 288, 38, .36, "#ffe04a", 12))
sheet("sample-yumekawa", "yumekawa",
    '<g fill="none" stroke-width="13" transform="translate(160 208)"><path d="M-128 0A128 128 0 0 1 128 0" stroke="#ff9fcb"/><path d="M-115 0A115 115 0 0 1 115 0" stroke="#ffe08a"/><path d="M-102 0A102 102 0 0 1 102 0" stroke="#a8ecc8"/><path d="M-89 0A89 89 0 0 1 89 0" stroke="#9fd4ff"/></g>'
    + bear(160, 122, 1.04, "pink", "open", 0, bowside=1, bowfill="#c9a4ff", paws="cheek")
    + ink(word("きゅん", 160, 236, 72, 3, 0, 2), "#fff", [("#fff", 24), ("#a45cf0", 14)]) + mark(HEART, 272, 168, .4, "#ff7cc4", 16) + mark(SPARK, 42, 52, .42, "#fff", 0, "#c9a4ff", 9) + mark(SPARK, 280, 50, .32, "#fff", 0, "#c9a4ff", 10))
sheet("sample-saikyo", "gold",
    bear(160, 116, 1.06, "white", "open", -5, crown=True, glasses=True, paws="up")
    + ink(word("うちら最強", 160, 234, 60, -3, -2, 2), "#ff2f9b", [("#fff", 22), ("#5a0f3a", 13), ("#fff", 7)]) + mark(STAR, 44, 60, .46, "#ff4fa8", -14) + mark(STAR, 282, 74, .38, "#ff4fa8", 16) + mark(SPARK, 284, 160, .32, "#fff", 0, "#f59a1c", 9))
sheet("sample-daisuki", "heart",
    bear(110, 112, .98, "pink", "happy", 9, bowside=-1, bowfill="#fff0a6") + bear(212, 112, .98, "white", "happy", -9, bowside=1)
    + mark(HEART, 161, 44, .5, "url(#aurora)", 0, "#ff4fa8", 10)
    + ink(word("だいすき", 160, 234, 68, 2, -1, 2), "#ff3fa4", [("#ff3fa4", 24), ("#fff", 15)]) + mark(HEART, 32, 156, .36, "#ff3fa4", -16) + mark(HEART, 290, 156, .36, "#ff3fa4", 16))
sheet("sample-age", "neon",
    bear(160, 112, 1.04, "pink", "wink", 6, bowside=-1, bowfill="#ffe04a", paws="peace")
    + ink(word("アゲすぎ", 160, 234, 68, -4, -1, 2), "#fff", [("#fff", 23), ("#ff2f9b", 16), ("#5af0ff", 6)]) + pen("M34 96q-14-26 8-34t26 22q4-26 26-18t4 34l-32 26z", "#ffe04a", 6, "#7a4a00") + pen("M262 58l10 24 26 2-20 16 6 26-22-14-22 14 6-26-20-16 26-2z", "#5af0ff", 6, "#123a6b"))
