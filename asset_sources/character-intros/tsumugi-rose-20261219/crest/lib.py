"""つむぎの紋章（crest.py）で使う作図の部品：折れ線・ベジェ曲線・筆の帯・葉など。"""
import math, sys

def f(v):
    return f"{v:.1f}".rstrip("0").rstrip(".")

def pts(points):
    return " ".join(f"{f(x)} {f(y)}" for x, y in points)

def rot(p, a, c=(0, 0)):
    x, y = p[0] - c[0], p[1] - c[1]
    ca, sa = math.cos(a), math.sin(a)
    return (c[0] + x * ca - y * sa, c[1] + x * sa + y * ca)

def bezier(p0, p1, p2, p3, n=60):
    out = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        out.append((u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                    u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]))
    return out

def chain(*segs):
    out = []
    for s in segs:
        out += s if not out else s[1:]
    return out

def brush(line, w0, w1, wmid=None, power=1.0):
    """中心線に沿って、両端の太さ w0→w1（途中 wmid で膨らむ）の筆の帯を作る。"""
    n = len(line)
    left, right = [], []
    for i, (x, y) in enumerate(line):
        t = i / (n - 1)
        if wmid is None:
            w = w0 + (w1 - w0) * t
        else:
            w = (w0 + (wmid - w0) * math.sin(math.pi * min(t, .5)) if t < .5 else wmid + (w1 - wmid) * math.sin(math.pi * (t - .5)))
        w = max(0.0, w) ** power if power != 1 else w
        a = line[min(i + 1, n - 1)]
        b = line[max(i - 1, 0)]
        dx, dy = a[0] - b[0], a[1] - b[1]
        l = math.hypot(dx, dy) or 1
        nx, ny = -dy / l, dx / l
        left.append((x + nx * w / 2, y + ny * w / 2))
        right.append((x - nx * w / 2, y - ny * w / 2))
    return "M" + pts(left + right[::-1]) + "Z"

def poly(points):
    return "M" + pts(points) + "Z"

def polyline(points):
    return "M" + pts(points)

def rose(cx, cy, r, turn=0.0):
    shapes, carve = [], []
    petals = 6
    sq = .9
    outline = []
    for i in range(petals):
        a0 = turn + i * 2 * math.pi / petals
        for j in range(24):
            t = j / 24
            a = a0 + t * 2 * math.pi / petals
            rr = .84 + .16 * math.sin(math.pi * t) ** .55
            rr += .09 * math.exp(-((t - .84) / .05) ** 2)  # 花びらの先の小さな反り
            outline.append((cx + r * rr * math.cos(a), cy + r * sq * rr * math.sin(a)))
    shapes.append(poly(outline))
    P = lambda a, k, dy=0: (cx + r * k * math.cos(a), cy + dy + r * sq * k * math.sin(a))
    # 花びらの切れ目（谷から内へ）
    for i in range(petals):
        a = turn + i * 2 * math.pi / petals
        carve.append(polyline(bezier(P(a, .86), P(a + .08, .78), P(a + .22, .7), P(a + .3, .64), 16)))
    # 手前の大きな花びらの縁（下側の杯。両端は外へ反る）
    lo = [P(math.radians(a), .66 + .1 * math.sin(math.radians(a))) for a in range(170, 9, -4)]
    carve.append(polyline([P(math.radians(196), .8)] + lo + [P(math.radians(-16), .8)]))
    # 中の杯の縁
    carve.append(polyline([P(math.radians(a), .48 + .06 * math.sin(math.radians(a)), -r * .06) for a in range(160, 19, -5)]))
    carve.append(polyline([P(math.radians(a), .5, -r * .14) for a in range(200, 341, 5)]))
    # 中心の渦
    sp = []
    for i in range(160):
        t = i / 159
        a = turn + .6 + t * 3.4 * math.pi
        rr = r * (.03 + .33 * t)
        sp.append((cx + rr * math.cos(a), cy - r * .14 + rr * .75 * math.sin(a)))
    carve.append(polyline(sp))
    return shapes, carve

def leaf(cx, cy, length, width, angle):
    a = math.radians(angle)
    half = []
    for i in range(41):
        t = i / 40
        w = width * math.sin(math.pi * t) ** .8 * (1 - .25 * t)
        tooth = 1.6 * (i % 4 == 2)
        half.append((t * length, w + tooth))
    top = [rot(p, a) for p in half]
    bot = [rot((x, -y), a) for x, y in half[::-1]]
    shape = poly([(cx + x, cy + y) for x, y in top + bot])
    vein = polyline([(cx + rot((t * length * .92, 0), a)[0], cy + rot((t * length * .92, 0), a)[1]) for t in (0.08, .92)])
    side = []
    for t in (.3, .5, .7):
        s = rot((t * length, 0), a); e = rot((t * length + length * .14, width * .55), a); e2 = rot((t * length + length * .14, -width * .55), a)
        side.append(polyline([(cx + s[0], cy + s[1]), (cx + e[0], cy + e[1])]))
        side.append(polyline([(cx + s[0], cy + s[1]), (cx + e2[0], cy + e2[1])]))
    return shape, [vein] + side

def bud(cx, cy, s, angle):
    a = math.radians(angle)
    body = [(0, -1), (.55, -.62), (.62, .15), (.35, .62), (0, .8), (-.35, .62), (-.62, .15), (-.55, -.62)]
    pts_ = [rot((x * s, y * s), a) for x, y in body]
    shape = poly([(cx + x, cy + y) for x, y in pts_])
    sepal = [rot((x * s, y * s), a) for x, y in [(-.75, .35), (-.2, .55), (0, 1.25), (.2, .55), (.75, .35), (.25, .95), (-.25, .95)]]
    carve = polyline([(cx + x, cy + y) for x, y in [rot((-.1 * s, -.85 * s), a), rot((.15 * s, -.1 * s), a), rot((-.2 * s, .5 * s), a)]])
    return [shape, poly([(cx + x, cy + y) for x, y in sepal])], [carve]

