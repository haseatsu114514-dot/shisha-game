"""クラウドの紋章：爆煙の堕天使。銀の十字の後ろに、垂れて欠けた黒い翼。十字の頭に割れた光輪、根元から爆ぜる煙。"""
import math, sys
import numpy as np
from svgelements import SVG, Path, Shape, Circle
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union
from shapely.affinity import scale as sscale, rotate as srotate, translate as stranslate
from shapely.validation import make_valid

BASE = sys.argv[1]
OUT = sys.argv[2]

def f(v): return f"{v:.1f}".rstrip("0").rstrip(".")
def pts(P): return " ".join(f"{f(x)} {f(y)}" for x, y in P)

def bez(p0, p1, p2, p3, n=40):
    out = []
    for i in range(n + 1):
        t = i / n; u = 1 - t
        out.append((u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0], u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
    return out

def bez_at(p0, p1, p2, p3, t):
    u = 1 - t
    x = u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0]
    y = u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]
    dx = 3*u*u*(p1[0]-p0[0]) + 6*u*t*(p2[0]-p1[0]) + 3*t*t*(p3[0]-p2[0])
    dy = 3*u*u*(p1[1]-p0[1]) + 6*u*t*(p2[1]-p1[1]) + 3*t*t*(p3[1]-p2[1])
    return (x, y), math.atan2(dy, dx)

def clean(g): return make_valid(g).buffer(0)

# ------------------------------------------------ 残す十字（今の紋章から、十字・百合の端・鎖・ロザリオ・カシス・S字の帯）
def subpolys(e, step=.8):
    p = Path(e)
    out = []
    for sp in p.as_subpaths():
        sp = Path(sp)
        L = sp.length(error=1e-3)
        if L < .5: continue
        n = max(8, int(L / step))
        P = sp.npoint(np.linspace(0, 1, n))
        out.append([(float(x), float(y)) for x, y in P])
    return out

fills, strokes = [], []
for e in SVG.parse(BASE, reify=True).elements():
    if not isinstance(e, Shape): continue
    if e.fill is not None and e.fill.value is not None and str(e.fill) != "none":
        g = None
        for ring in subpolys(e):
            if len(ring) < 3: continue
            pg = clean(Polygon(ring))
            g = pg if g is None else g.symmetric_difference(pg)
        if g is not None: fills.append(g)
    if e.stroke is not None and e.stroke.value is not None and str(e.stroke) != "none":
        sw = float(e.stroke_width)
        dash = e.values.get("stroke-dasharray")
        for line in subpolys(e, .5):
            ls = LineString(line)
            if dash:
                a, b = [float(v) for v in str(dash).replace(",", " ").split()]
                period = a + b; d = 0.0
                beads = []
                while d <= ls.length:
                    beads.append(ls.interpolate(d).buffer(sw / 2, quad_segs=6)); d += period
                strokes.append(unary_union(beads))
            else:
                strokes.append(ls.buffer(sw / 2, quad_segs=4))
cross = unary_union(fills + strokes)

# ------------------------------------------------ 羽根一枚
def feather(base, ang, L, W, asym=.44, broken=0.0, notches=(), bend=0.0):
    ca, sa = math.cos(ang), math.sin(ang)
    nx, ny = -sa, ca
    left, right = [], []
    N = 36
    end = 1 - broken
    for i in range(N + 1):
        t = i / N * end
        w = W * (math.sin(math.pi * min(1, t ** .55)) ** .7 if t < .97 else 0)
        w *= (1 - .15 * t)
        x, y = base[0] + ca * L * t + nx * bend * L * t * t, base[1] + sa * L * t + ny * bend * L * t * t
        left.append((x + nx * w * asym, y + ny * w * asym)); right.append((x - nx * w * (1 - asym), y - ny * w * (1 - asym)))
    if broken:
        # 折れた先はぎざぎざに
        tip = []
        a, b = left[-1], right[-1]
        for k in range(1, 6):
            s = k / 6
            j = (-1) ** k * W * .16
            tip.append((a[0] + (b[0] - a[0]) * s + ca * j, a[1] + (b[1] - a[1]) * s + sa * j))
        P = left + tip + right[::-1]
    else:
        P = left + right[::-1]
    g = clean(Polygon(P))
    # 軸と、羽枝の切れ込み
    shaft = LineString([(base[0] + ca * L * .1, base[1] + sa * L * .1), (base[0] + ca * L * .82 * end, base[1] + sa * L * .82 * end)]).buffer(.75)
    cuts = [shaft]
    for t, side in notches:
        x, y = base[0] + ca * L * t, base[1] + sa * L * t
        w = W * .5 * (asym if side > 0 else 1 - asym)
        ex, ey = x + nx * side * w * 1.3 + ca * 7, y + ny * side * w * 1.3 + sa * 7
        cuts.append(LineString([(x + nx * side * w * .35, y + ny * side * w * .35), (ex, ey)]).buffer(.9))
    return g.difference(unary_union(cuts))

def stack(pieces, gap=1.5):
    acc = None
    for p in pieces:
        if acc is None: acc = p
        else: acc = unary_union([acc.difference(p.buffer(gap)), p])
    return acc

# ------------------------------------------------ 翼（左。右は鏡写しにして、欠けを入れる）
S, C1, C2, Wr = (186, 112), (170, 48), (112, 22), (48, 40)
def wing(damaged=False):
    pieces = []
    prim = []
    n = 8
    for k in range(n):
        t = .45 + .55 * k / (n - 1)           # 内→外
        (x, y), _ = bez_at(S, C1, C2, Wr, t)
        ang = math.radians(92 + 14 * k / (n - 1))
        L = 186 - 58 * k / (n - 1)
        broken = 0
        notches = [(.5, 1), (.68, -1)] if k % 3 == 1 else [(.6, 1)]
        if damaged and k == 2: broken = .42
        if damaged and k == 5: broken = .34
        if damaged and k in (6, 4): continue   # 抜け落ちている
        prim.append(feather((x, y), ang, L, 24, notches=notches, broken=broken, bend=.06))
    pieces += prim[::-1]                    # 外側が奥
    sec = []
    m = 6
    for k in range(m):
        t = .05 + .4 * k / (m - 1)
        (x, y), _ = bez_at(S, C1, C2, Wr, t)
        ang = math.radians(86 + 6 * k / (m - 1))
        L = 132 + 40 * k / (m - 1)
        broken = .34 if damaged and k == 2 else 0
        sec.append(feather((x, y), ang, L, 23, notches=[(.62, -1)], broken=broken, bend=.04))
    pieces += sec[::-1]
    cov = []
    q = 10
    for k in range(q):
        t = .03 + .94 * k / (q - 1)
        (x, y), _ = bez_at(S, C1, C2, Wr, t)
        ang = math.radians(90 + 10 * t)
        cov.append(feather((x - 1, y + 3), ang, 50 + 12 * math.sin(math.pi * t), 22, asym=.5, bend=.05))
    pieces += cov[::-1]
    arm = bez(S, C1, C2, Wr, 40)
    edge_top = []; edge_bot = []
    for i in range(len(arm)):
        a = arm[min(i + 1, 40)]; b = arm[max(i - 1, 0)]
        dx, dy = a[0] - b[0], a[1] - b[1]; l = math.hypot(dx, dy) or 1
        nx, ny = -dy / l, dx / l
        x, y = arm[i]; w = 10 - 5 * i / 40
        edge_top.append((x - nx * w * .5, y - ny * w * .5)); edge_bot.append((x + nx * w * .5, y + ny * w * .5))
    tip = [(Wr[0] - 14, Wr[1] - 2)]
    pieces.append(clean(Polygon(edge_top + tip + edge_bot[::-1])))
    return stack(pieces)

left = wing()
right = srotate(sscale(wing(damaged=True), xfact=-1, yfact=1, origin=(200, 0)), 0)

# ------------------------------------------------ 落ちる羽根
drift = [feather((316, 14), math.radians(16), 36, 12, notches=[(.5, 1)], bend=-.12),
         feather((64, 22), math.radians(168), 24, 9, bend=.1)]

# ------------------------------------------------ 割れた光輪
HC, HRX, HRY, HA = (200, 24), 46, 10.5, math.radians(-9)
def ell(a, rx, ry):
    x, y = rx * math.cos(a), ry * math.sin(a)
    return (HC[0] + x * math.cos(HA) - y * math.sin(HA), HC[1] + x * math.sin(HA) + y * math.cos(HA))
def halo_arc(a0, a1, n=50):
    outer = [ell(math.radians(a0 + (a1 - a0) * i / n), HRX + 2.2, HRY + 2.2) for i in range(n + 1)]
    inner = [ell(math.radians(a0 + (a1 - a0) * i / n), HRX - 2.2, HRY - 2.2) for i in range(n + 1)]
    return clean(Polygon(outer + inner[::-1]))
# 下半分（手前）は 0〜180 度、上半分（奥）は 180〜360 度。右上で割れて欠ける
halo_front = halo_arc(8, 180)
halo_back = unary_union([halo_arc(180, 300), halo_arc(322, 352)])
shards = [clean(Polygon([ell(math.radians(a), HRX + r, HRY + r) for a, r in [(304, 2), (318, 2.4), (316, -2.2), (306, -1.8)]])).buffer(0)]
shards = [stranslate(s, 5, -6) for s in shards]

# ------------------------------------------------ 爆煙（十字の根元から左右へ湧き上がる）
def taper(P, w, w0=.15, w1=.0):
    """太さが途中で膨らみ、両端がすぼむ筆の帯"""
    ls = LineString(P)
    n = 60; parts = []
    for i in range(n):
        a = ls.interpolate(i / n, normalized=True); b = ls.interpolate((i + 1) / n, normalized=True)
        t = (i + .5) / n
        ww = w * (w0 + (1 - w0) * math.sin(math.pi * min(t / .45, 1) / 2) ** 1.2) * (1 - (1 - w1) * max(0, (t - .55) / .45) ** 1.3)
        parts.append(LineString([a, b]).buffer(max(.35, ww / 2), quad_segs=3))
    return unary_union(parts)
def spiral(cx, cy, r0, r1, a0, turns, n=50, flip=1):
    return [(cx + (r0 + (r1 - r0) * i / n) * math.cos(a0 + flip * turns * 2 * math.pi * i / n),
             cy + (r0 + (r1 - r0) * i / n) * math.sin(a0 + flip * turns * 2 * math.pi * i / n)) for i in range(n + 1)]
def chainp(*segs):
    out = []
    for sg in segs: out += sg if not out else sg[1:]
    return out
# 左側。十字の根元から外へ流れ、翼の先へ向かって立ち上がり、渦を巻く（爆煙）
A = chainp(bez((198, 386), (118, 394), (36, 380), (24, 326), 40), spiral(52, 298, 28, 4, math.radians(172), 1.2, flip=1))
B = chainp(bez((196, 376), (146, 382), (98, 366), (92, 330), 30), spiral(110, 312, 19, 3, math.radians(170), 1.15, flip=1))
C = chainp(bez((190, 358), (170, 356), (154, 346), (150, 330), 20), spiral(162, 320, 11, 2, math.radians(175), 1.0, flip=1))
# 渦から翼の先へ、細く立ちのぼる煙の尾
E = bez((24, 300), (6, 262), (30, 240), (14, 196), 30)
G = bez((84, 300), (70, 278), (92, 262), (80, 236), 30)
H = bez((140, 318), (130, 300), (146, 290), (138, 270), 24)
# 太い帯に沿う細い筋（煙の層）
A2 = chainp(bez((186, 379), (120, 383), (52, 374), (40, 332), 40))
B2 = bez((184, 368), (146, 370), (110, 360), (104, 338), 30)
strands_l = [taper(A, 26), taper(B, 17), taper(C, 10), taper(E, 6, w0=.7), taper(G, 5, w0=.7), taper(H, 4, w0=.7)]
echo_l = unary_union([taper(A2, 3.2, w0=.4), taper(B2, 2.6, w0=.4)])
smoke_l = stack(strands_l[::-1], gap=1.6)
smoke_l = smoke_l.difference(echo_l.buffer(1.1))
smoke = unary_union([smoke_l, sscale(smoke_l, xfact=-1, yfact=1, origin=(200, 0))])
wisps = Polygon()

# ------------------------------------------------ 重ねる（奥→手前。手前の形の周りを細く空ける）
GAP = 2.2
wings = unary_union([left, right])
back = wings
back = unary_union([back.difference(smoke.buffer(GAP)), smoke])
for d in drift:
    back = unary_union([back.difference(d.buffer(GAP)), d])
back = back.difference(cross.buffer(GAP))
back = unary_union([back, halo_back.difference(cross.buffer(GAP))])
front_cross = cross.difference(halo_front.buffer(GAP))
body = unary_union([back, front_cross, halo_front, *shards])

def d_of(geom, tol=.15):
    geom = geom.simplify(tol)
    polys = [geom] if isinstance(geom, Polygon) else list(getattr(geom, "geoms", []))
    out = []
    for p in polys:
        if not isinstance(p, Polygon) or p.is_empty or p.area < .8: continue
        for ring in [p.exterior, *p.interiors]:
            out.append("M" + pts(list(ring.coords)[:-1]) + "Z")
    return " ".join(out)

svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" fill="#fff" fill-rule="evenodd">\n'
       '  <title>†黒羅雨℃†・爆煙の堕天使。欠けた翼を垂らした銀の十字に、割れた光輪とカシスの実</title>\n'
       '  <!-- 銀の十字（百合の端・鎖・ロザリオ・カシスの房）の後ろに、垂れた翼。右の翼は羽根が折れて抜け、根元から煙が爆ぜる -->\n'
       f'  <path d="{d_of(body)}"/>\n'
       '</svg>\n')
open(OUT, "w").write(svg)
print(len(svg))
