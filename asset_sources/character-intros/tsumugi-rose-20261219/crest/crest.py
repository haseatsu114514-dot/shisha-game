"""つむぎの紋章（2026-12-19 TSG48）: 斜めのペンに棘のつるが前後に巻き、ペンの尻で薔薇が咲く。後ろに細い枠のひびの入ったタブレット、ペン先から一筆の煙。

使い方: python3 crest.py ../../../../remake/img/ui/character_intros/crests/tsumugi.svg（shapely が要る）
"""
import math, sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from lib import f, pts, rot, bezier, chain, brush, poly, polyline, rose, leaf, bud

def taper(line, w):
    """両端が尖る筆の帯"""
    n = len(line)
    left, right = [], []
    for i, (x, y) in enumerate(line):
        t = i / (n - 1)
        ww = w * math.sin(math.pi * t) ** .7
        a, b = line[min(i + 1, n - 1)], line[max(i - 1, 0)]
        dx, dy = a[0] - b[0], a[1] - b[1]; l = math.hypot(dx, dy) or 1
        nx, ny = -dy / l, dx / l
        left.append((x + nx * ww / 2, y + ny * ww / 2)); right.append((x - nx * ww / 2, y - ny * ww / 2))
    return "M" + pts(left + right[::-1]) + "Z"


# ---------------------------------------------------------------- ペン
PEN_TIP = (60, 348)
PEN_ANGLE = math.radians(-44)
PEN_LEN = 318

def pen_xy(x, y):
    p = rot((x, y), PEN_ANGLE)
    return (PEN_TIP[0] + p[0], PEN_TIP[1] + p[1])

def pen_poly(points):
    return poly([pen_xy(x, y) for x, y in points])

def pen_line(points):
    return polyline([pen_xy(x, y) for x, y in points])

pen_shapes = [
    pen_poly([(0, 0), (30, -5.5), (38, -7.5), (38, 7.5), (30, 5.5)]),                 # 先
    pen_poly([(41, -8.5), (96, -9.5), (96, 9.5), (41, 8.5)]),                         # 握り
    pen_poly([(99, -8.5), (290, -8.5), (PEN_LEN - 10, -6), (PEN_LEN, 0), (PEN_LEN - 10, 6), (290, 8.5), (99, 8.5)]),
    pen_poly([(232, -9.5), (288, -11), (292, -17), (228, -16)]),                       # クリップ
]
pen_carve = [pen_line([(34, -6.5), (34, 6.5)]), pen_line([(97.5, -9.5), (97.5, 9.5)])]
pen_carve += [pen_line([(x, -8.5), (x, 8.5)]) for x in (50, 59, 68, 77, 86)]
pen_carve += [pen_line([(108, -3), (276, -3)]), pen_line([(7, 0), (27, -2.2)]), pen_line([(296, -8.5), (296, 8.5)])]

# ---------------------------------------------------------------- つる（ペンに巻きつく。cos>0 の区間が手前）
AMP, PERIOD, PHASE = 25, 70, 54
def vy(x):
    return AMP * math.sin((x - PHASE) / PERIOD * 2 * math.pi)
def front(x):
    return math.cos((x - PHASE) / PERIOD * 2 * math.pi) > 0

VX0, VX1 = 52, 300
xs = [VX0 + (VX1 - VX0) * i / 400 for i in range(401)]
full = [pen_xy(x, vy(x)) for x in xs]

def width_at(x):
    return 3.4 + 2.6 * (x - VX0) / (VX1 - VX0)

def vine_band(x0, x1):
    seg = [x for x in xs if x0 <= x <= x1]
    line = [pen_xy(x, vy(x)) for x in seg]
    return brush(line, width_at(seg[0]), width_at(seg[-1]))

# 手前・奥の区間に分ける
segments, cur, cur_front = [], [xs[0]], front(xs[0])
for x in xs[1:]:
    if front(x) != cur_front:
        segments.append((cur_front, cur[0], x)); cur, cur_front = [x], front(x)
    else:
        cur.append(x)
segments.append((cur_front, cur[0], cur[-1]))
back_bands = [vine_band(a, b) for fr, a, b in segments if not fr]
front_bands = [vine_band(a, b) for fr, a, b in segments if fr]
front_halo = [vine_band(a - 3, b + 3) for fr, a, b in segments if fr]

def thorns():
    out = []
    for k in range(8):
        x = PHASE + PERIOD * (k / 2 + .25) - 4
        if not (VX0 + 6 < x < VX1 - 8):
            continue
        y = vy(x)
        side = 1 if y > 0 else -1
        size = 6.5 + 4 * (x - VX0) / (VX1 - VX0)
        out.append(pen_poly([(x - 4.5, y), (x + size * .7, y + side * size * 1.25), (x + 3.5, y)]))
        x2 = x + PERIOD * .25
        if x2 < VX1 - 8:
            y2 = vy(x2)
            out.append(pen_poly([(x2 - 2.5, y2 - 1.5), (x2 + 6, y2 - side * 7), (x2 + 2.5, y2 + 1.5)]))
    return out

# ---------------------------------------------------------------- タブレット（細い枠・ひび）
TAB_C = (180, 238)
TAB_ANGLE = math.radians(-12)
def tab_xy(x, y):
    return rot((TAB_C[0] + x, TAB_C[1] + y), TAB_ANGLE, TAB_C)
def rounded_rect(w, h, r, steps=6):
    out = []
    for cx, cy, a0 in [(w / 2 - r, -h / 2 + r, -90), (w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180)]:
        for i in range(steps + 1):
            a = math.radians(a0 + 90 * i / steps)
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out
tablet = poly([tab_xy(x, y) for x, y in rounded_rect(206, 142, 18)]) + " " + poly([tab_xy(x, y) for x, y in rounded_rect(197, 133, 13)][::-1])
tablet_cam = poly([tab_xy(0 + 2.4 * math.cos(a / 6 * math.pi), -66 + 2.4 * math.sin(a / 6 * math.pi)) for a in range(12)])
IMPACT = (52, 30)
crack_paths = [
    [IMPACT, (26, 20), (4, 27), (-20, 12), (-44, 18), (-68, 4), (-92, 0)],
    [IMPACT, (57, 6), (49, -16), (58, -38), (55, -60)],
    [IMPACT, (66, 44), (68, 60)],
    [IMPACT, (76, 26), (92, 20)],
    [(-20, 12), (-25, -2)],
    [(49, -16), (70, -24)],
]
cracks = [polyline([tab_xy(x, y) for x, y in c]) for c in crack_paths]
crack_ring = polyline([tab_xy(IMPACT[0] + 10 * math.cos(math.radians(a)), IMPACT[1] + 8 * math.sin(math.radians(a))) for a in range(-30, 260, 12)])
frame_gap = polyline([tab_xy(x, y) for x, y in [(121, 26), (126, 22), (133, 27)]])

# ---------------------------------------------------------------- 煙
smoke_line = chain(
    bezier(pen_xy(-7, 0), (30, 336), (8, 296), (34, 262), 40),
    bezier((34, 262), (60, 228), (108, 236), (96, 196), 40),
    bezier((96, 196), (86, 160), (30, 172), (36, 128), 40),
    bezier((36, 128), (42, 88), (108, 92), (116, 56), 40),
    bezier((116, 56), (122, 30), (100, 16), (88, 30), 24),
)
smoke = brush(smoke_line, 1.2, .5, wmid=10)
smoke_echo = taper(chain(bezier((20, 300), (0, 250), (40, 236), (30, 196), 30), bezier((30, 196), (22, 168), (6, 150), (16, 118), 30)), 5)
smoke_echo2 = taper(chain(bezier((58, 112), (96, 112), (112, 84), (138, 70), 30), bezier((138, 70), (160, 58), (166, 36), (150, 26), 20)), 5.5)
smoke_tail = taper(bezier((72, 246), (96, 236), (98, 214), (84, 206), 24), 4.5)
guides = [polyline([tab_xy(-90, 71), tab_xy(-140, 71)]), polyline([tab_xy(103, 30), tab_xy(103, 96)]), polyline([tab_xy(-103, -40), tab_xy(-103, -92)])]
smoke_thin = [polyline(bezier((26, 292), (6, 246), (46, 214), (22, 176), 40)), polyline(bezier((124, 82), (136, 54), (126, 30), (110, 22), 30))]


def rose3(cx, cy, s, angle):
    a = math.radians(angle)
    T = lambda x, y: (cx + rot((x * s, y * s), a)[0], cy + rot((x * s, y * s), a)[1])
    def bz(*segs):
        out = []
        for seg in segs:
            out += bezier(*[T(*p) for p in seg], 24)[(1 if out else 0):]
        return out
    L, R, B = (-60, -8), (60, -8), (0, 50)
    outline = bz((L, (-64, -36), (-42, -56), (-20, -50)), ((-20, -50), (-12, -64), (12, -64), (20, -50)),
                 ((20, -50), (42, -56), (64, -36), R), (R, (58, 12), (44, 38), (16, 47)), ((16, 47), (8, 52), (-8, 52), (-16, 47)),
                 ((-16, 47), (-44, 38), (-58, 12), L))
    shapes = [poly(outline)]
    carve = [
        polyline(bz(((-56, -6), (-46, 28), (46, 28), (56, -6)))),
        polyline(bz(((-43, -18), (-33, 10), (33, 10), (43, -18)))),
        polyline(bz(((-28, -29), (-20, -9), (20, -9), (28, -29)))),
        polyline(bz(((-34, -40), (-16, -51), (16, -51), (34, -40)))),
        polyline(bz(((-52, -26), (-46, -20), (-44, -12), (-46, -2)))),
        polyline(bz(((52, -26), (46, -20), (44, -12), (46, -2)))),
        polyline(bz(((-30, 30), (-22, 36), (-10, 40), (0, 40)))),
    ]
    sp = []
    for i in range(120):
        t = i / 119
        th = 1.2 + t * 2.6 * math.pi
        rr = 2 + 13 * t
        sp.append(T(rr * math.cos(th), -30 + rr * .55 * math.sin(th)))
    carve.append(polyline(sp))
    # 萼（がく）
    sepals = [poly(bz(((-14, 44), (-30, 52), (-40, 50), (-50, 58)), ((-50, 58), (-30, 64), (-14, 58), (-4, 50)))),
              poly(bz(((14, 44), (30, 52), (40, 50), (50, 58)), ((50, 58), (30, 64), (14, 58), (4, 50)))),
              poly(bz(((-5, 48), (-4, 60), (0, 66), (0, 74)), ((0, 74), (2, 66), (6, 58), (5, 48))))]
    return shapes + sepals, carve, T

# ---------------------------------------------------------------- 組み立て
R_C = pen_xy(PEN_LEN + 52, 0)
rose_shapes, rose_carve, RT = rose3(R_C[0], R_C[1], .9, 30)
leafA, leafA_c = leaf(*pen_xy(268, 22), 48, 14, 96)
leafB, leafB_c = leaf(*pen_xy(250, -26), 44, 13, -10)
leafC, leafC_c = leaf(*pen_xy(140, 30), 34, 10, 120)
def thorny(line, w, every, size, side=1, start=.12, end=.9):
    shapes = [taper(line, w)]
    n = len(line)
    k = 0
    i = int(n * start)
    while i < int(n * end):
        x, y = line[i]
        a, b = line[min(i + 2, n - 1)], line[max(i - 2, 0)]
        dx, dy = a[0] - b[0], a[1] - b[1]; l = math.hypot(dx, dy) or 1
        ux, uy = dx / l, dy / l
        sd = side if k % 2 == 0 else -side
        nx, ny = -uy * sd, ux * sd
        t = i / (n - 1)
        sz = size * (1.15 - .5 * t)
        tip = (x + nx * sz + ux * sz * .55, y + ny * sz + uy * sz * .55)
        shapes.append(poly([(x - ux * 3.5, y - uy * 3.5), tip, (x + ux * 3, y + uy * 3)]))
        i += every; k += 1
    return shapes

sweep_up = chain(bezier(RT(-34, 40), (258, 116), (230, 62), (184, 50), 40), bezier((184, 50), (150, 42), (146, 14), (170, 12), 24))
sweep_dn = chain(bezier(RT(34, 44), (346, 156), (372, 196), (360, 236), 40), bezier((360, 236), (350, 262), (324, 258), (328, 242), 24))
sweeps = thorny(sweep_up, 6.5, 9, 10, side=1) + thorny(sweep_dn, 6.5, 9, 10, side=-1)
def petal(cx, cy, s, a):
    A = math.radians(a)
    shape = [rot((x * s, y * s), A) for x, y in [(0, -1), (.5, -.55), (.62, .1), (.32, .7), (0, .9), (-.32, .7), (-.62, .1), (-.5, -.55)]]
    curl = [rot((x * s, y * s), A) for x, y in [(-.35, -.35), (0, -.1), (.3, .25)]]
    return poly([(cx + x, cy + y) for x, y in shape]), polyline([(cx + x, cy + y) for x, y in curl])
pet1, pet1_c = petal(308, 294, 17, 150)
pet2, pet2_c = petal(348, 334, 12, 210)
pet3, pet3_c = petal(300, 362, 9, 120)
tendrils = [
    polyline(bezier(pen_xy(120, -20), pen_xy(126, -46), pen_xy(104, -60), pen_xy(96, -46), 30)),
    polyline(bezier(pen_xy(200, 22), pen_xy(206, 48), pen_xy(230, 52), pen_xy(232, 38), 30)),
]
def spiral(cx, cy, r0, r1, a0, turns, n=40, sq=1):
    return [(cx + (r0 + (r1 - r0) * i / n) * math.cos(a0 + turns * 2 * math.pi * i / n), cy + sq * (r0 + (r1 - r0) * i / n) * math.sin(a0 + turns * 2 * math.pi * i / n)) for i in range(n + 1)]
curls = [polyline(spiral(170, 22, 10, 2, math.pi * .5, .9)), polyline(spiral(336, 248, 9, 2, -math.pi * .2, .9))]
filigree = [
    polyline(bezier((236, 20), (276, -2), (338, 8), (372, 44), 30)),
    polyline(bezier((388, 82), (398, 120), (392, 160), (376, 186), 30)),
]
dots = [(380, 300, 2.2), (388, 284, 1.5), (254, 360, 2), (330, 384, 1.7), (372, 44, 2.2), (376, 186, 2.2)]

# ---------------------------------------------------------------- 書き出し（白だけ。刻み線と前後の重なりは形の引き算で作る）
import re
from shapely.geometry import Polygon, LineString, MultiPolygon
from shapely.ops import unary_union
from shapely.validation import make_valid

def area_of(d):
    """「M x y x y … Z」の塗りの形を、evenodd の重なりのまま多角形にする。"""
    geom = None
    for sub in re.findall(r"M[^M]*", d):
        nums = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", sub)]
        ring = list(zip(nums[0::2], nums[1::2]))
        if len(ring) < 3:
            continue
        g = make_valid(Polygon(ring)).buffer(0)
        geom = g if geom is None else geom.symmetric_difference(g)
    return geom

def line_of(d, width):
    nums = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", d)]
    return LineString(list(zip(nums[0::2], nums[1::2]))).buffer(width / 2, quad_segs=4)

def d_of(geom, tol=.18):
    geom = geom.simplify(tol)
    polys = [geom] if isinstance(geom, Polygon) else list(getattr(geom, "geoms", []))
    out = []
    for p in polys:
        if not isinstance(p, Polygon) or p.is_empty:
            continue
        for ring in [p.exterior, *p.interiors]:
            out.append("M" + pts(list(ring.coords)[:-1]) + "Z")
    return " ".join(out)

def open_d(d, tol=.18):
    """線のまま描く折れ線の点を間引く"""
    nums = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", d)]
    return "M" + pts(list(LineString(list(zip(nums[0::2], nums[1::2]))).simplify(tol).coords))

def path(d, indent="  "):
    return f'{indent}<path d="{d}"/>'

def svg():
    carve = pen_carve + rose_carve + leafA_c + leafB_c + leafC_c + [pet1_c, pet2_c, pet3_c]
    cut = unary_union([line_of(d, 2.4) for d in carve])
    halo = unary_union([area_of(d).buffer(2) for d in front_halo])
    behind = unary_union([area_of(d) for d in back_bands + pen_shapes]).difference(halo)
    front = unary_union([area_of(d) for d in front_bands + thorns() + sweeps + [leafA, leafB, leafC, pet1, pet2, pet3] + rose_shapes])
    body = unary_union([behind, front]).difference(cut)
    L = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" fill="#fff" fill-rule="evenodd">',
         '  <title>棘つむぎ・ひびの入ったタブレットの上で、棘のつるが巻いたペンの尻に薔薇が咲き、ペン先から一筆の煙が立つ</title>',
         '  <!-- 細い枠のタブレット。画面は抜き、ひびだけを白で描く -->',
         path(d_of(unary_union([area_of(tablet), area_of(tablet_cam)]))),
         '  <g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">',
         *[path(open_d(c), "    ") for c in cracks + [crack_ring]],
         '  </g>',
         '  <!-- ペン先から立つ一筆の煙 -->',
         path(d_of(unary_union([area_of(d) for d in (smoke, smoke_echo, smoke_echo2, smoke_tail)]))),
         '  <g fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="6 4">',
         *[path(open_d(c), "    ") for c in smoke_thin + guides + filigree],
         '  </g>',
         '  <!-- 棘のつるが前後に巻いたスタイラスペンと、尻に咲く薔薇・葉・散る花びら。花びらの縁・葉脈・ペンの節は抜いて描く -->',
         path(d_of(body)),
         '  <g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round">',
         *[path(open_d(c), "    ") for c in tendrils + curls],
         '  </g>',
         *[f'  <circle cx="{x}" cy="{y}" r="{r}"/>' for x, y, r in dots],
         '</svg>']
    return "\n".join(L) + "\n"

open(sys.argv[1], "w").write(svg())
