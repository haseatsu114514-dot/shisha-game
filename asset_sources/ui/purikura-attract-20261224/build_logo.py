"""メルティプリの機種ロゴ（SVG）を組む。文字は Cherry Bomb One（SIL OFL 1.1）の輪郭を変形して使う。
使い方: python build_logo.py <Cherry Bomb One の woff2 があるフォルダ> <出力.svg>"""
import math, sys
import pathops
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.misc.transform import Transform
from parts import n, HEART, SPARK, bear, LINE, DEFS

W, H = 720, 620
FONT_DIR, OUT = sys.argv[1:3]
JP = TTFont(f"{FONT_DIR}/cherry-bomb-one-japanese-400-normal.woff2")
LA = TTFont(f"{FONT_DIR}/cherry-bomb-one-latin-400-normal.woff2")

def glyph(ch, t, font=JP, contours=None):
    gs = font.getGlyphSet(); raw = pathops.Path()
    gs[font.getBestCmap()[ord(ch)]].draw(TransformPen(raw.getPen(glyphSet=gs), t))
    if contours is None: return raw
    out = pathops.Path()
    for i, c in enumerate(raw.contours):
        if i in contours: c.draw(out.getPen())
    return out
def to_d(path):
    pen = SVGPathPen(None, ntos=n); path.draw(pen); return pen.getCommands()
def place(x, base, s, rot, w):
    """x は字の左端、base は並び線。字の真ん中を軸に傾ける"""
    return Transform().translate(x + w * s / 2, base - 350 * s).rotate(math.radians(rot)).translate(-w * s / 2 - 25 * s, 350 * s).scale(s, -s)
def drip(x, y, w, h):
    """字の下端から垂れるしずく（根元は字の中に隠す）"""
    p = pathops.Path(); r = w / 2; q = p.getPen()
    q.moveTo((x - r * .92, y - r * 2)); q.lineTo((x - r * .92, y + h - r * 1.7))
    q.curveTo((x - r * 1.45, y + h + r * .5), (x + r * 1.45, y + h + r * .5), (x + r * .92, y + h - r * 1.7))
    q.lineTo((x + r * .92, y - r * 2)); q.closePath()
    return p
def soften(shape, r):
    """r だけふくらませてから戻す。しずくの付け根など、へこんだ角だけが丸くなる"""
    def ring(p):
        q = pathops.Path(p); q.stroke(r * 2, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4); q.convertConicsToQuads(); return q
    fat = pathops.op(shape, ring(shape), pathops.PathOp.UNION, fix_winding=True)
    return pathops.op(fat, ring(fat), pathops.PathOp.DIFFERENCE, fix_winding=True)

# ── 字の並び（傾きと高さをずらして弾ませる）: 字・左端・並び線・倍率・傾き・字の幅・しずく（x, y, 太さ, 長さ） ──
A, B = .23, .345
ROWS = [
    ("メ", 40, 284, A, -9, 680, [(72, 270, 17, 38)]), ("ル", 186, 264, A * 1.02, -4, 801, [(330, 250, 17, 36)]),
    ("テ", 368, 262, A * 1.02, 3, 700, []), ("ィ", 526, 282, A * 1.13, 9, 511, [(592, 268, 15, 34)]),
    ("プ", 166, 540, B, -5, 827, [(248, 524, 23, 54), (288, 520, 15, 32)]), ("リ", 462, 534, B, 5, 644, [(584, 514, 22, 52), (552, 514, 14, 30)]),
]
letters = []
for i, (ch, x, base, s, rot, w, drips) in enumerate(ROWS):
    t = place(x, base, s, rot, w)
    shape = glyph(ch, t, contours=(0,) if ch == "プ" else None)
    for d in drips: shape = pathops.op(shape, drip(*d), pathops.PathOp.UNION, fix_winding=True)
    if drips: shape = soften(shape, 5)
    letters.append({"ch": ch, "t": t, "s": s, "big": i > 3, "d": to_d(shape)})
gem_x, gem_y = letters[4]["t"].transformPoint((716, 660))       # プの半濁点は宝石のハート
GEM = f'transform="translate({n(gem_x)} {n(gem_y)}) rotate(12) scale(1.04) translate(-50 -48)"'

o = []; a = o.append
a(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">')
a(f'<defs>{DEFS}')
a('<linearGradient id="gel1" gradientUnits="userSpaceOnUse" x1="0" y1="112" x2="0" y2="297"><stop offset="0" stop-color="#ffa3d9"/><stop offset=".4" stop-color="#ff4db0"/><stop offset="1" stop-color="#e80d7b"/></linearGradient>')
a('<linearGradient id="gel2" gradientUnits="userSpaceOnUse" x1="0" y1="290" x2="0" y2="568"><stop offset="0" stop-color="#ff93d2"/><stop offset=".42" stop-color="#ff40a8"/><stop offset="1" stop-color="#df0a72"/></linearGradient>')
for i, L in enumerate(letters):
    k = 9.5 if L["big"] else 6.5
    a(f'<path id="g{i}" d="{L["d"]}"/><clipPath id="c{i}"><use href="#g{i}"/></clipPath>')
    a(f'<mask id="h{i}"><use href="#g{i}" fill="#fff"/><use href="#g{i}" fill="#000" transform="translate({n(k)} {n(k * 1.25)})"/></mask>')
    a(f'<mask id="s{i}"><use href="#g{i}" fill="#fff"/><use href="#g{i}" fill="#000" transform="translate({n(-k)} {n(-k * 1.3)})"/></mask>')
a('<g id="all" stroke-linejoin="round" stroke-linecap="round">' + "".join(f'<use href="#g{i}"/>' for i in range(len(letters))) + f'<path d="{HEART}" {GEM}/></g></defs>')

# ── もこもこの煙（PUFF）の台座 ──
puffs = [(92,206,60),(160,150,60),(256,122,62),(366,112,66),(474,122,64),(570,160,62),(636,228,58),(654,318,54),(656,408,54),(630,492,56),(556,556,50),(466,568,42),(384,568,42),(302,568,42),(212,558,48),(126,520,60),(64,440,50),(54,356,46),(56,276,46)]
dots = lambda dx, dy, k: "".join(f'<circle cx="{n(x + dx)}" cy="{n(y + dy)}" r="{n(r * k)}"/>' for x, y, r in puffs)
a(f'<g fill="#ff8fc6">{dots(0, 10, 1)}</g><g fill="#fff">{dots(0, 0, 1)}<rect x="70" y="170" width="580" height="390" rx="80"/></g>')
a('<g fill="none" stroke="#ffcfe6" stroke-width="6" stroke-linecap="round"><path d="M608 178q38 14 42 50"/><path d="M664 396q6 34-20 52"/><path d="M516 588q26 6 44-12"/><path d="M344 590q22 8 44-4"/><path d="M196 588q-24 2-38-14"/><path d="M34 300q-6-26 12-46"/><path d="M52 176q10-26 38-34"/></g>')

# 雲の空いた所に散らす、うすいハートと粒
for x, y, k, r, c in [(438, 404, .34, -14, "#ff9fd0"), (470, 474, .22, 16, "#ffc4e0"), (424, 470, .16, -8, "#ff7cc0"), (222, 436, .2, 12, "#ffc4e0"), (236, 474, .14, -12, "#ff9fd0"), (664, 402, .16, 12, "#ff9fd0"), (30, 330, .16, -14, "#ff9fd0")]:
    a(f'<path d="{HEART}" transform="translate({x} {y}) rotate({r}) scale({k}) translate(-50 -48)" fill="{c}"/>')
a('<g fill="#ffb8da">' + "".join(f'<circle cx="{x}" cy="{y}" r="{r}"/>' for x, y, r in [(454, 442, 4), (412, 436, 3), (446, 506, 4), (482, 440, 3), (240, 452, 3), (214, 466, 4), (676, 376, 4), (44, 306, 3)]) + "</g>")

# ── 立体（濃いベリー色を斜め下へ重ねる）→ 金 → クリーム ──
use = lambda extra: f'<use href="#all" {extra}/>'
for i in range(14, 0, -2): a(use(f'fill="#650a3b" stroke="#650a3b" stroke-width="33" transform="translate({n(i * .55)} {n(i * 1.15)})"'))
a(use('fill="url(#gold)" stroke="url(#gold)" stroke-width="34"'))
a(use('fill="#fffaf0" stroke="#fffaf0" stroke-width="24"'))

# ── 字（下から: クリームの境目 → 地の色 → ヒョウ柄 → 影 → 艶） ──
for i, L in enumerate(letters):
    big = L["big"]
    a(f'<use href="#g{i}" fill="none" stroke="#fffaf0" stroke-width="{12 if big else 9}" stroke-linejoin="round"/>')
    a(f'<use href="#g{i}" fill="url(#gel{2 if big else 1})" stroke="#b00a5f" stroke-width="{3 if big else 2.4}" stroke-linejoin="round"/>')
    if big: a(f'<rect x="150" y="270" width="560" height="330" fill="url(#leo)" opacity=".6" clip-path="url(#c{i})"/>')
    a(f'<rect width="{W}" height="{H}" fill="#a3004f" opacity=".42" mask="url(#s{i})"/><rect width="{W}" height="{H}" fill="#fff" opacity=".6" mask="url(#h{i})"/>')
SHINE = {"メ": [(520, 610, 44, 22, -38), (100, 470, 34, 19, -44)], "ル": [(150, 612, 24, 46, 6), (462, 620, 24, 50, 2)], "テ": [(190, 642, 58, 19, 0), (110, 420, 50, 18, -2)],
         "ィ": [(405, 482, 44, 19, -30)], "プ": [(150, 590, 62, 21, -12), (250, 613, 15, 15, 0)], "リ": [(100, 610, 21, 62, 5), (92, 500, 14, 16, 0), (512, 625, 21, 58, 5), (505, 520, 14, 16, 0)]}
for L in letters:
    for x, y, w, h, r in SHINE[L["ch"]]:
        px, py = L["t"].transformPoint((x, y))
        a(f'<ellipse cx="{n(px)}" cy="{n(py)}" rx="{n(w * L["s"])}" ry="{n(h * L["s"])}" transform="rotate({r} {n(px)} {n(py)})" fill="#fff" opacity=".94"/>')
a(f'<g {GEM}><path d="{HEART}" fill="url(#aurora)" stroke="url(#gold)" stroke-width="13" stroke-linejoin="round" paint-order="stroke"/><path d="M50 20 L26 32 L50 88 L74 32 Z M8 32 H92 M29 8 L26 32 M71 8 L74 32" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round" opacity=".8"/><path d="M17 27q3-10 13-11" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></g>')

# ── 店のクマ（オーロラのハートを抱く） ──
a(bear(90, 412, 1.12, "white", "happy", -8, bowside=1, paws="heart"))

# ── 店名のリボン（字は弧に沿わせる） ──
def arc(x, lift=24, y=62): return y - lift * (1 - ((x - 360) / 210) ** 2), math.degrees(math.atan(2 * lift * (x - 360) / 210 ** 2))
band = lambda dy: " ".join(f"{n(x)} {n(arc(x)[0] + dy)}" for x in range(154, 567, 16))
line = lambda dy: " ".join(f"{n(x)} {n(arc(x)[0] + dy)}" for x in range(176, 545, 16))
back = lambda dy: " ".join(f"{n(x)} {n(arc(x)[0] + dy)}" for x in range(566, 153, -16))
a(f'<g stroke="{LINE}" stroke-width="4" stroke-linejoin="round"><path d="M186 44 L98 60 L122 86 L106 116 L190 102Z M534 44 L622 60 L598 86 L614 116 L530 102Z" fill="#ffa62b"/><path d="M186 44 L190 102 L168 105 L160 49Z M534 44 L530 102 L552 105 L560 49Z" fill="#c9660d" stroke="none" opacity=".75"/>'
  f'<path d="M{band(-28)} L{back(30)}Z" fill="url(#goldBand)"/></g><path d="M{line(-21)}" fill="none" stroke="#fffbe3" stroke-width="3" stroke-linecap="round" opacity=".9"/><path d="M{line(23)}" fill="none" stroke="#c96f0e" stroke-width="3" stroke-linecap="round" opacity=".7"/>')
word, scale, gap = "MELTY PUFF", .05, 6
adv = [LA["hmtx"][LA.getBestCmap()[ord(c)]][0] * scale + (gap if c != " " else -4) for c in word]
x = 360 - (sum(adv) - gap) / 2
for c, w in zip(word, adv):
    if c != " ":
        y, r = arc(x + w / 2)
        a(f'<path d="{to_d(glyph(c, Transform().translate(x + w / 2, y + 1).rotate(math.radians(r)).translate(-w / 2 + gap / 2, 20).scale(scale, -scale), LA))}" fill="#a40a58" stroke="#fffbe3" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/>')
    x += w

# ── きらめき ──
for x, y, k, c in [(676, 122, .42, "#fff"), (648, 76, .2, "#ffe07a"), (42, 168, .34, "#fff"), (30, 226, .18, "#ffe07a"), (694, 452, .3, "#fff"), (436, 592, .24, "#ffe07a"), (232, 316, .24, "#fff"), (646, 352, .22, "#fff"), (330, 140, .16, "#fff"), (586, 226, .16, "#fff")]:
    a(f'<path d="{SPARK}" transform="translate({x} {y}) scale({k}) translate(-50 -50)" fill="{c}"/>')
a('</svg>')
svg = "".join(o)
open(OUT, "w").write(svg); print(OUT, len(svg), "bytes")
