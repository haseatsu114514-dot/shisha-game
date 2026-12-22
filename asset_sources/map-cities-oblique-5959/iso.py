"""#5959 柚ヶ谷・東京・ドバイの地図の下絵を描く部品。橙須（../map-osu-oblique-5959/blockout.py）と同じ斜め見下ろし・同じ決まり。

道は2方向の直線だけ、建物はすべて道と平行。a は画面の右下へ、b は右上へ伸びる道の向き、z は高さ。平行投影（見下ろし40度）。
"""
from __future__ import annotations
import json, math, random
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
N = 2048
C, S, K = math.sqrt(.5), math.sqrt(.5) * math.sin(math.radians(40)), math.cos(math.radians(40))
SIDE = 3.4                    # 店の区画の半分（どの店も同じ大きさ）


def shade(color, k):
    r, g, b = Image.new("RGB", (1, 1), color).getpixel((0, 0)); return tuple(max(0, min(255, int(v * k))) for v in (r, g, b))


class Iso:
    def __init__(self, seed, ground="#8d929a", oy=50.0, walls=(), roofs=("#5b6472", "#6d6f78", "#7a5a4c", "#4f5f78")):
        self.rnd = random.Random(seed); self.oy = oy; self.walls = list(walls); self.roofs = list(roofs)
        self.im = Image.new("RGB", (N, N), ground); self.d = ImageDraw.Draw(self.im); self.items = []; self.pins = {}; self.s = N / 100

    def at(self, a, b, z=0.0): return 50 + (a + b) * C, self.oy + (a - b) * S - z * K
    def poly(self, pts, fill, line=None): self.d.polygon([(x * self.s, y * self.s) for x, y in pts], fill=fill, outline=line)
    def line(self, pts, fill, w): self.d.line([(x * self.s, y * self.s) for x, y in pts], fill=fill, width=w)
    def oval(self, x, y, rx, ry, fill=None, line=None, w=4): self.d.ellipse([(x - rx) * self.s, (y - ry) * self.s, (x + rx) * self.s, (y + ry) * self.s], fill=fill, outline=line, width=w)
    def flat(self, a0, a1, b0, b1, fill, z=0.0, line=None): self.poly([self.at(a0, b0, z), self.at(a0, b1, z), self.at(a1, b1, z), self.at(a1, b0, z)], fill, line)
    def add(self, depth, draw): self.items.append((depth, draw))
    def pin(self, name, a, b, z=0.0): self.pins[name] = [round(v, 1) for v in self.at(a, b, z)]

    def box(self, a0, a1, b0, b1, h, color, z=0.0, floors=0, depth=None, windows="#5f6f86", cols=4):
        at, poly = self.at, self.poly
        def draw():
            line = shade(color, .45)
            poly([at(a0, b0, z), at(a1, b0, z), at(a1, b0, z + h), at(a0, b0, z + h)], shade(color, .86), line)   # 左下の壁
            poly([at(a1, b0, z), at(a1, b1, z), at(a1, b1, z + h), at(a1, b0, z + h)], shade(color, .68), line)   # 右下の壁
            for f in range(floors):
                lo, hi = z + h * (f + .32) / floors, z + h * (f + .78) / floors
                for t in range(cols):
                    u, v = (t + .22) / cols, (t + .78) / cols
                    A, B = lambda k: a0 + (a1 - a0) * k, lambda k: b0 + (b1 - b0) * k
                    poly([at(A(u), b0, lo), at(A(v), b0, lo), at(A(v), b0, hi), at(A(u), b0, hi)], windows)
                    poly([at(a1, B(u), lo), at(a1, B(v), lo), at(a1, B(v), hi), at(a1, B(u), hi)], shade(windows, .82))
            self.flat(a0, a1, b0, b1, shade(color, 1.0), z + h, line)
        self.add((a0 + a1) / 2 - (b0 + b1) / 2 if depth is None else depth, draw)

    def hip(self, a0, a1, b0, b1, z, h, inset, color, depth):   # 四方へ流れる屋根。棟は長い辺の向き
        at = self.at
        def draw():
            if a1 - a0 >= b1 - b0: m = (b0 + b1) / 2; p, q = (a0 + inset, m), (a1 - inset, m)
            else: m = (a0 + a1) / 2; p, q = (m, b0 + inset), (m, b1 - inset)
            P, Q = at(*p, z + h), at(*q, z + h); w, x, y, v = at(a0, b0, z), at(a1, b0, z), at(a1, b1, z), at(a0, b1, z)
            faces = [([v, y, Q, P], .8), ([w, v, P], 1.0), ([x, y, Q], .75), ([w, x, Q, P], 1.15)] if a1 - a0 >= b1 - b0 else [([v, y, Q], .8), ([w, v, Q, P], 1.05), ([x, y, Q, P], .75), ([w, x, P], 1.15)]
            for pts, k in faces: self.poly(pts, shade(color, k), "#333")
        self.add(depth, draw)

    def house(self, a0, a1, b0, b1, h, depth, roof=None, wall=None, floors=1, rise=1.3):   # 切妻の家。棟は長い辺の向き
        roof = roof or self.rnd.choice(self.roofs); along = a1 - a0 >= b1 - b0; at, poly = self.at, self.poly
        self.box(a0, a1, b0, b1, h, wall or self.rnd.choice(["#e4dccb", "#d8c9b0", "#c9b79c"]), depth=depth, floors=floors)
        def draw():
            am, bm, t = (a0 + a1) / 2, (b0 + b1) / 2, h + rise
            if along:
                poly([at(a0, b1, h), at(a1, b1, h), at(a1, bm, t), at(a0, bm, t)], shade(roof, .8), "#333"); poly([at(a0, b0, h), at(a1, b0, h), at(a1, bm, t), at(a0, bm, t)], shade(roof, 1.1), "#333")
                poly([at(a1, b0, h), at(a1, b1, h), at(a1, bm, t)], "#b3a48c", "#333")
            else:
                poly([at(a0, b0, h), at(a0, b1, h), at(am, b1, t), at(am, b0, t)], shade(roof, 1.1), "#333"); poly([at(a1, b0, h), at(a1, b1, h), at(am, b1, t), at(am, b0, t)], shade(roof, .85), "#333")
                poly([at(a0, b0, h), at(a1, b0, h), at(am, b0, t)], "#cbbda4", "#333")
        self.add(depth + .001, draw)

    def barrel(self, a0, a1, b0, b1, z, h, color, depth, axis="a"):   # かまぼこ形の屋根。axis は棟の向き
        at, n = self.at, 14
        def draw():
            arc = [(math.cos(math.pi * t / n), math.sin(math.pi * t / n)) for t in range(n + 1)]
            if axis == "a":
                m, r = (b0 + b1) / 2, (b1 - b0) / 2; pt = lambda e, c, u: at(e, m + r * c, z + h * u); e0, e1 = a0, a1
            else:
                m, r = (a0 + a1) / 2, (a1 - a0) / 2; pt = lambda e, c, u: at(m - r * c, e, z + h * u); e0, e1 = b1, b0
            for (c0, u0), (c1, u1) in zip(arc, arc[1:]): self.poly([pt(e0, c0, u0), pt(e0, c1, u1), pt(e1, c1, u1), pt(e1, c0, u0)], shade(color, .8 + .3 * u0), shade(color, .5))
            self.poly([pt(e1, c, u) for c, u in arc], shade(color, .72), shade(color, .4))
        self.add(depth, draw)

    def drum(self, a, b, r, h, color, depth=None, z=0.0, cap=None):   # 円柱（cap は丸屋根の高さ）
        x, y = self.at(a, b, z); ry = r * S / C
        def draw():
            line = shade(color, .45); k = h * K
            self.oval(x, y, r, ry, shade(color, .8), line); self.d.rectangle([(x - r) * self.s, (y - k) * self.s, (x + r) * self.s, y * self.s], fill=shade(color, .8), outline=None)
            for f in range(1, int(h / 1.4)): self.d.arc([(x - r) * self.s, (y - f * 1.4 * K - ry) * self.s, (x + r) * self.s, (y - f * 1.4 * K + ry) * self.s], 0, 180, fill=line, width=3)
            self.oval(x, y - k, r, ry, shade(color, 1.0), line)
            if cap: self.d.pieslice([(x - r) * self.s, (y - k - cap) * self.s, (x + r) * self.s, (y - k + cap) * self.s], 180, 360, fill=shade(color, 1.05), outline=line)
        self.add(a - b if depth is None else depth, draw)

    def tree(self, a, b, r=1.0, color="#6ea24c", depth=None):
        x, y = self.at(a, b); self.add(a - b if depth is None else depth, lambda: self.oval(x, y - 1.1 * r, r, r, color, shade(color, .6), 2))

    def parking(self, a0, a1, b0, b1, depth):
        def draw():
            self.flat(a0, a1, b0, b1, "#7b8087")
            for n in range(3):
                x = a0 + .8 + n * (a1 - a0 - 1) / 3; self.flat(x, x + 1.1, b0 + .8, b0 + 3, ["#f2f2f2", "#c9483a", "#4468a8"][n], .5, "#333")
        self.add(depth, draw)

    def split(self, a0, a1, b0, b1, n, axis, gap=.4):   # 区画を n 個に、広さをばらして分ける（axis 0 は a、1 は b の向き）
        lo, hi = (a0, a1) if axis == 0 else (b0, b1)
        w = [self.rnd.uniform(.75, 1.35) for _ in range(n)]; unit = (hi - lo - gap * (n - 1)) / sum(w); out = []
        for x in w:
            out.append((lo, lo + x * unit, b0, b1) if axis == 0 else (a0, a1, lo, lo + x * unit)); lo += x * unit + gap
        return out

    def block(self, A0, A1, B0, B1, heights=(3.0, 5.8), low=None, shop=None, big=.0, houses=.0, lot=.0, depth=None, pave="#c9c6bf", windows="#5f6f86", walls=None):
        """1街区を建物で埋める。shop=(名前, 高さ, 色) は手前の角に建つ。low はその街区の高さの上限（店の手前の街区）。"""
        rnd = self.rnd; self.flat(A0, A1, B0, B1, pave)
        a0, a1, b0, b1 = A0 + .3, A1 - .3, B0 + .3, B1 - .3; da, db = a1 - a0, b1 - b0; lots = []; cap = low or 99
        def fill(r, n=None):
            u, v = r[1] - r[0], r[3] - r[2]
            if u < 1.6 or v < 1.6: return
            small = u * v < 34; h = min(cap, rnd.uniform(*heights) * (.72 if small else 1)); lots.append((*r, h, None, "lot" if small and rnd.random() < lot else None))
        if shop:
            name, h, color = shop; ca, cb = a1 - SIDE, b0 + SIDE
            lots.append((a1 - 2 * SIDE, a1, b0, b0 + 2 * SIDE, h, color, "shop")); self.pin(name, ca, cb, h); cap = min(cap, 4.0 if not big else 5.4)
            if da > 2 * SIDE + 2:
                for r in self.split(a0, a1 - 2 * SIDE - .4, b0, b1, rnd.choice([2, 2, 3]) if db > 10 else 1, 1): fill(r)
            for r in self.split(a1 - 2 * SIDE, a1, b0 + 2 * SIDE + .4, b1, rnd.choice([1, 1, 2]), 0): fill(r)
        else:
            k = rnd.random(); na, nb = max(1, round(da / 7)), max(1, round(db / 7))
            if k < big: rest = [(a0, a1, b0, b1)] if rnd.random() < .5 else self.split(a0, a1, b0, b1, 2, 0 if da > db else 1)
            elif k < big + houses: rest = [r for half in self.split(a0, a1, b0, b1, na, 0) for r in self.split(*half, max(2, round(db / 4)), 1)]
            else: rest = [r for half in self.split(a0, a1, b0, b1, na, 0) for r in self.split(*half, rnd.choice([nb, nb, max(1, nb - 1)]), 1)]
            for r in rest: fill(r)
        base = (A0 + A1 - B0 - B1) / 2 if depth is None else depth; done = 0
        while lots:                                             # 奥の建物から順に（X が手前 = X.a0>=Y.a1 か X.b1<=Y.b0）
            y = next(q for q in lots if not any(o is not q and (q[0] >= o[1] - .01 or q[3] <= o[2] + .01) and not (o[0] >= q[1] - .01 or o[3] <= q[2] + .01) for o in lots))
            lots.remove(y); done += 1; a, a2, b, b2, h, color, tag = y; dep = base + done * .01
            if tag == "lot": self.parking(a, a2, b, b2, dep)
            elif tag != "shop" and houses and (a2 - a) * (b2 - b) < 34 and rnd.random() < .75: self.house(a, a2, b, b2, min(h, 2.6), dep)
            else: self.box(a, a2, b, b2, h, color or rnd.choice(walls or self.walls), floors=max(1, round(h / 1.6)), depth=dep, windows="#ffd98a" if tag == "shop" else windows)

    def rail(self, a, b0, b1, train=(), z=3.0, color="#8b8f96", roof=None, half=2.6):   # 右上へまっすぐ伸びる高架の線路
        b = b0
        while b < b1:
            self.box(a - half, a + half, b, b + 8, z, color, depth=a - b - 4)
            self.add(a - b - 3.9, lambda b=b: [self.flat(a + o - .25, a + o + .25, b, b + 8, "#6b4a38", z) for o in (-1.8, -.8, .8, 1.8)]); b += 8
        for t0, n, c in train:
            for k in range(n): self.box(a - 2.2, a - .5, t0 + k * 7.2, t0 + 6.8 + k * 7.2, 1.7, c, z=z, depth=a - t0 - k * 7.2)
        if roof: self.box(a - .2, a + 2.4, roof[0], roof[1], 1.0, "#c8d6de", z=z + 1.6, depth=a - roof[0])

    def viaduct(self, b, a0, a1, train=(), z=3.4, color="#a9573f", half=2.6, door=()):   # 右下へまっすぐ伸びる、れんがのアーチの高架
        a = a0
        while a < a1:
            self.box(a, a + 6, b - half, b + half, z, color, depth=a + 3 - b)
            def draw(a=a):
                m, r = a + 3, 2.1; pts = [self.at(m - r, b - half, 0)] + [self.at(m - r * math.cos(math.pi * t / 10), b - half, 1.2 + 1.6 * math.sin(math.pi * t / 10)) for t in range(11)] + [self.at(m + r, b - half, 0)]
                self.poly(pts, "#ffd98a" if any(a <= d < a + 6 for d in door) else "#5a4038", "#e8d8c0")
                for o in (-1.8, -.8, .8, 1.8): self.flat(a, a + 6, b + o - .25, b + o + .25, "#6b4a38", z)
            self.add(a + 3 - b + .1, draw); a += 6
        for t0, n, c in train:
            for k in range(n): self.box(t0 + k * 7.2, t0 + 6.8 + k * 7.2, b - 2.2, b - .5, 1.7, c, z=z, depth=t0 + 3.4 + k * 7.2 - b + 4)

    def zebra(self, a, b, w, r):   # 四方の横断歩道と斜めの横断歩道（交差点）
        for k in range(5):
            o = -r + (k + .25) * 2 * r / 5
            for e in (-1, 1):
                self.flat(a + e * w - .5, a + e * w + .5, b + o, b + o + r / 5, "#f4f4f4"); self.flat(a + o, a + o + r / 5, b + e * w - .5, b + e * w + .5, "#f4f4f4")
        self.line([self.at(a - r, b), self.at(a + r, b)], "#e8e8e8", 14); self.line([self.at(a, b - r), self.at(a, b + r)], "#e8e8e8", 14)

    def save(self, name):
        for _, draw in sorted(self.items, key=lambda it: it[0]): draw()
        self.im.save(ROOT / f"{name}_blockout.png"); (ROOT / f"{name}_pins.json").write_text(json.dumps(self.pins, indent=1) + "\n"); print(name, self.pins)
