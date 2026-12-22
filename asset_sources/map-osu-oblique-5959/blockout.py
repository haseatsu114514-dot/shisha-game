#!/usr/bin/env python3
"""#5959 橙須の地図の立体の下絵（blockout.png）と、看板の足の位置（pins.json）を作る。

オーナー 2026-12-22
「マップがグネグネしてたり無理やり主要な建物がこっち向いてるのが気になる　自然にして欲しい」
「気持ちもう少しだけ散らしてもいいかも」「もう少し名古屋栄や大須の合体みたいなしたい　観音堂とか外観出してるようなのは見た目合わせたい」

道は2方向の直線だけ、建物は店も名所もすべて道と平行に置く。店だけを見る人の方へ向けない。
右上は栄（テレビ塔の立つ緑の大通り・ガラスの楕円の屋根・観覧車・高いビル）、左下は大須（観音堂・アーケード・低い瓦屋根の店）。間を広い並木道で分ける。
平行投影（遠近なし）。a は画面の右下へ、b は右上へ伸びる道の向き。旧版の地図と同じ傾き（見下ろし40度）。
"""
from __future__ import annotations
import json, math, random
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
N = 2048
C, S, K = math.sqrt(.5), math.sqrt(.5) * math.sin(math.radians(40)), math.cos(math.radians(40))
P = 17.8                      # 道の間隔
STREET, ARCADE, AVENUE, PARKWAY = 1.3, 1.9, 2.9, 2.1   # 道の半分の幅
def at(a, b, z=0.0): return 50 + (a + b) * C, 50 + (a - b) * S - z * K
def gap_a(i): return ARCADE if i == 0 else 2.6 if i == 2 else STREET       # 右上へ伸びる道（i == 0 はアーケード、2 は広い通り）
def gap_b(j): return ARCADE if j == 0 else AVENUE if j == 2 else PARKWAY if j in (3, 4) else STREET   # 右下へ伸びる道（2 が栄と大須の境）

# 店: (街区 i, j, 高さ, 色)。どの店も街区のいちばん手前の角の区画に建ち、2面が道に面する
SHOPS = {
    "minto": (-2, 1, 4.6, "#a9e3cd"), "choizap": (-1, 2, 5.4, "#eef2ea"), "cafe": (-2, 0, 4.2, "#a5603f"),
    "shishark": (-1, 1, 4.2, "#2f7fc4"), "axe_bar": (0, -2, 5.0, "#a4553d"), "tonari": (-2, -1, 5.4, "#c2a273"),
    "shop": (0, 0, 5.8, "#44474f"), "naru": (0, 1, 5.0, "#a9aaa6"), "adam": (0, -3, 4.0, "#5f9048"),
    "ch5_to_tokyo": (1, -1, 4.4, "#959da5"), "rest": (2, -1, 7.6, "#cfc1aa"), "c_station": (1, -2, 6.6, "#9fd2dc"),
}
SIDE = 3.4                    # 店の区画の半分（ふつうの建物は 2.9〜3.2）
TEMPLE, COURT, STATION, WHEEL, CAT, TOWER, OASIS, BELT = (-1, -1), (-1, -2), (-3, 0), (1, 1), (0, -1), (-1, 3), (0, 2), 3
WALLS = ["#d9d3c7", "#cfd2d6", "#c4b8a6", "#dcdad4", "#b9c1c9", "#cdbba6", "#b98f78"]
CITY = ["#dfe3e8", "#c9d3dd", "#e8e4dc", "#b7c6d4", "#d8d2c6"]
def sakae(i, j): return j >= 2 or (i <= -3 and j >= 1) or (i >= 1 and j >= 1)


def shade(color, k):
    r, g, b = Image.new("RGB", (1, 1), color).getpixel((0, 0)); return tuple(max(0, min(255, int(v * k))) for v in (r, g, b))


def split(rnd, a0, a1, b0, b1, n, axis, gap=.4):
    """区画を n 個に、広さをばらして分ける（axis 0 は a、1 は b の向き）。"""
    lo, hi = (a0, a1) if axis == 0 else (b0, b1)
    w = [rnd.uniform(.75, 1.35) for _ in range(n)]; unit = (hi - lo - gap * (n - 1)) / sum(w); out = []
    for x in w:
        out.append((lo, lo + x * unit, b0, b1) if axis == 0 else (a0, a1, lo, lo + x * unit)); lo += x * unit + gap
    return out


def main():
    rnd = random.Random(5960)
    im = Image.new("RGB", (N, N), "#8d929a"); d = ImageDraw.Draw(im); s = N / 100
    poly = lambda pts, fill, line=None: d.polygon([(x * s, y * s) for x, y in pts], fill=fill, outline=line)
    flat = lambda a0, a1, b0, b1, fill, z=0.0, line=None: poly([at(a0, b0, z), at(a0, b1, z), at(a1, b1, z), at(a1, b0, z)], fill, line)
    items = []                # (奥行き, 描く関数)

    def box(a0, a1, b0, b1, h, color, z=0.0, floors=0, depth=None, windows="#5f6f86"):
        def draw():
            line = shade(color, .45)
            poly([at(a0, b0, z), at(a1, b0, z), at(a1, b0, z + h), at(a0, b0, z + h)], shade(color, .86), line)   # 左下の壁
            poly([at(a1, b0, z), at(a1, b1, z), at(a1, b1, z + h), at(a1, b0, z + h)], shade(color, .68), line)   # 右下の壁
            for f in range(floors):
                lo, hi = z + h * (f + .32) / floors, z + h * (f + .78) / floors
                for t in range(4):
                    u, v = (t + .22) / 4, (t + .78) / 4
                    A, B = lambda k: a0 + (a1 - a0) * k, lambda k: b0 + (b1 - b0) * k
                    poly([at(A(u), b0, lo), at(A(v), b0, lo), at(A(v), b0, hi), at(A(u), b0, hi)], windows)
                    poly([at(a1, B(u), lo), at(a1, B(v), lo), at(a1, B(v), hi), at(a1, B(u), hi)], shade(windows, .82))
            flat(a0, a1, b0, b1, shade(color, 1.0), z + h, line)
        items.append(((a0 + a1) / 2 - (b0 + b1) / 2 if depth is None else depth, draw))

    def hip(a0, a1, b0, b1, z, h, inset, color, depth):   # 四方へ流れる瓦屋根。棟は a の向き
        def draw():
            bm, r0, r1 = (b0 + b1) / 2, a0 + inset, a1 - inset
            for pts, k in (([at(a0, b1, z), at(a1, b1, z), at(r1, bm, z + h), at(r0, bm, z + h)], .8), ([at(a0, b0, z), at(a0, b1, z), at(r0, bm, z + h)], 1.0),
                           ([at(a1, b0, z), at(a1, b1, z), at(r1, bm, z + h)], .75), ([at(a0, b0, z), at(a1, b0, z), at(r1, bm, z + h), at(r0, bm, z + h)], 1.15)):
                poly(pts, shade(color, k), "#333")
        items.append((depth, draw))

    def house(a0, a1, b0, b1, h, depth, roof=None, wall=None, floors=1, rise=1.3):   # 切妻の瓦屋根の家。棟は長い辺の向き
        roof = roof or rnd.choice(["#5b6472", "#6d6f78", "#7a5a4c", "#4f5f78"]); along = a1 - a0 >= b1 - b0
        box(a0, a1, b0, b1, h, wall or rnd.choice(["#e4dccb", "#d8c9b0", "#c9b79c"]), depth=depth, floors=floors)
        def draw():
            am, bm, t = (a0 + a1) / 2, (b0 + b1) / 2, h + rise
            if along:
                poly([at(a0, b1, h), at(a1, b1, h), at(a1, bm, t), at(a0, bm, t)], shade(roof, .8), "#333")
                poly([at(a0, b0, h), at(a1, b0, h), at(a1, bm, t), at(a0, bm, t)], shade(roof, 1.1), "#333")
                poly([at(a1, b0, h), at(a1, b1, h), at(a1, bm, t)], "#b3a48c", "#333")
            else:
                poly([at(a0, b0, h), at(a0, b1, h), at(am, b1, t), at(am, b0, t)], shade(roof, 1.1), "#333")
                poly([at(a1, b0, h), at(a1, b1, h), at(am, b1, t), at(am, b0, t)], shade(roof, .85), "#333")
                poly([at(a0, b0, h), at(a1, b0, h), at(am, b0, t)], "#cbbda4", "#333")
        items.append((depth + .001, draw))

    def parking(a0, a1, b0, b1):
        flat(a0, a1, b0, b1, "#7b8087")
        for n in range(3):
            x = a0 + .8 + n * (a1 - a0 - 1) / 3
            flat(x, x + 1.1, b0 + .8, b0 + 3, ["#f2f2f2", "#c9483a", "#4468a8"][n], .5, "#333")

    def tree(a, b, r=1.0, depth=None):
        x, y = at(a, b)
        items.append((a - b if depth is None else depth, lambda: d.ellipse([(x - r) * s, (y - 2.1 * r) * s, (x + r) * s, (y - .1 * r) * s], fill="#6ea24c", outline="#3f6a2c", width=2)))

    # 街区の地面。道は残った隙間。線路の手前まで
    rail = -3 * P - 2.6
    taken = {(i, j): k for k, (i, j, *_) in SHOPS.items()}
    for i in range(-9, 9):
        for j in range(-9, 10):
            if i <= -4: continue                                    # 線路の帯と、その向こう
            A0, A1, B0, B1 = i * P + gap_a(i), (i + 1) * P - gap_a(i + 1), j * P + gap_b(j), (j + 1) * P - gap_b(j + 1)
            x, y = at((A0 + A1) / 2, (B0 + B1) / 2)
            if not (-22 < x < 122 and -22 < y < 130): continue
            if j == BELT:                                           # テレビ塔の立つ緑の大通り。中央に石畳の道と池、両側に並木
                flat(A0, A1, B0, B1, "#8fbb6e"); flat(A0, A1, (B0 + B1) / 2 - 1.3, (B0 + B1) / 2 + 1.3, "#ddd6c8")
                if (i, j) != TOWER:
                    flat(A0 + 5, A1 - 5, (B0 + B1) / 2 - .8, (B0 + B1) / 2 + .8, "#7fcbe0")
                    for n in range(4):
                        for b in (B0 + 1.5, B1 - 1.5): tree(A0 + 1.8 + n * (A1 - A0 - 3.6) / 3, b, 1.2)
                continue
            flat(A0, A1, B0, B1, "#8fbb6e" if (i, j) == OASIS else "#c9c6bf")
            if (i, j) in (TEMPLE, COURT, STATION, WHEEL, OASIS): continue
            if (i, j) == CAT:                                       # 招き猫の小さな広場を奥の角に空ける
                for u, v in ((0, 0), (1, 1), (1, 0)):
                    ca, cb = A0 + (A1 - A0) * (.25 + u / 2), B0 + (B1 - B0) * (.25 + v / 2)
                    box(ca - 3, ca + 3, cb - 3, cb + 3, rnd.uniform(3, 4), rnd.choice(WALLS), floors=2)
                continue
            # 店の手前の街区と、店のある街区の中は低くして、店先を隠さない
            front = any((i - di, j + dj) in taken or (i - di, j + dj) in (COURT, OASIS) for di, dj in ((1, 0), (0, 1), (1, 1)))
            city = sakae(i, j); lots, depth0 = [], (i - j) * P
            inner = (A0 + .3, A1 - .3, B0 + .3, B1 - .3)
            if (i, j) in taken:
                k = taken[(i, j)]; _, _, h, color = SHOPS[k]
                ca, cb = A1 - .3 - SIDE, B0 + .3 + SIDE
                lots.append((ca - SIDE, ca + SIDE, cb - SIDE, cb + SIDE, h, color, "shop"))
                back, side = (A0 + .3, ca - SIDE - .4, B0 + .3, B1 - .3), (ca - SIDE, A1 - .3, cb + SIDE + .4, B1 - .3)
                rest = split(rnd, *back, rnd.choice([1, 2]) if city else rnd.choice([2, 2, 3]), 1) + split(rnd, *side, rnd.choice([1, 1, 2]), 0)
                lots += [(*r, rnd.uniform(3.4, 5.4) if city else rnd.uniform(2.2, 3.6), None, None) for r in rest]
            else:
                kind = rnd.random()
                if city:                                            # 栄: 百貨店や事務所の大きなビル
                    rest = [inner] if kind < .35 else split(rnd, *inner, 2, rnd.choice([0, 1])) if kind < .75 else [r for half in split(rnd, *inner, 2, 0) for r in split(rnd, *half, 2, 1)]
                elif kind < .5: rest = [r for half in split(rnd, *inner, 2, 0) for r in split(rnd, *half, rnd.choice([3, 4]), 1)]   # 大須: 小さな店の並び
                elif kind < .72: rest = [r for n, half in enumerate(split(rnd, *inner, 2, 1)) for r in split(rnd, *half, 1 + n * 2, 0)]
                else: rest = [r for half in split(rnd, *inner, 2, 0) for r in split(rnd, *half, 2, 1)]
                for n, r in enumerate(rest):
                    small = (r[1] - r[0]) * (r[3] - r[2]) < 34
                    if city: h = rnd.uniform(3.6, 5.0) if front else rnd.uniform(4.6, 6.6) if j == 2 else rnd.uniform(6.5, 12.0)
                    else: h = rnd.uniform(2.2, 3.8) if front or small else rnd.uniform(3.0, 5.8)
                    lots.append((*r, h, None, "lot" if len(rest) == 4 and n == 2 and not city and rnd.random() < .35 else None))
            done = 0
            while lots:                                             # 奥の建物から順に（X が手前 = X.a0>=Y.a1 か X.b1<=Y.b0）
                y = next(q for q in lots if not any(o is not q and (q[0] >= o[1] - .01 or q[3] <= o[2] + .01) and not (o[0] >= q[1] - .01 or o[3] <= q[2] + .01) for o in lots))
                lots.remove(y); done += 1
                a, a2, b, b2, h, color, tag = y; dep = depth0 + done * .01
                if tag == "lot":
                    items.append((dep, lambda y=y: parking(*y[:4])))
                elif tag != "shop" and not city and (a2 - a) * (b2 - b) < 34 and rnd.random() < .7:
                    house(a, a2, b, b2, min(h, 2.6), dep)
                else:
                    box(a, a2, b, b2, h, color or rnd.choice(CITY if city else WALLS), floors=max(1, round(h / 1.6)), depth=dep, windows="#ffd98a" if tag == "shop" else "#5f7f9e" if city else "#5f6f86")
    for n in range(-14, 16):                                        # 栄と大須の境の並木道と、右下の広い通りの中央の並木
        t = n * P / 3
        if t > rail + 6 and n % 3: tree(t, 2 * P, .9)
        if n % 3: tree(2 * P, t, .9)

    # 線路（a が一定の帯。b の向きへまっすぐ）と駅舎（切妻の瓦屋根の2階建て）
    for n in range(-12, 16):
        b0 = n * 8.0
        box(rail - 2.6, rail + 2.6, b0, b0 + 8, 3.0, "#8b8f96", depth=rail - b0 - 4)
        items.append((rail - b0 - 3.9, lambda b0=b0: [flat(rail + o - .25, rail + o + .25, b0, b0 + 8, "#6b4a38", 3.0) for o in (-1.8, -.8, .8, 1.8)]))
    box(rail - .2, rail + 2.4, 2, 24, 1.0, "#9fb4c4", z=4.6, depth=rail - 2)
    for n in range(3): box(rail - 2.2, rail - .5, 32 + n * 7.2, 38.8 + n * 7.2, 1.7, "#a5493a", z=3.0, depth=rail - 32 - n * 7.2)
    a0, b0 = STATION[0] * P, STATION[1] * P
    house(a0 + 2.2, a0 + 9.0, b0 + 2.4, b0 + 16.0, 4.0, a0 + 5.6 - b0 - 9.2, roof="#59626f", wall="#e6d9be", floors=2, rise=1.9)

    # 観音堂。手前の境内とひと続きの敷地。2段の瓦屋根の本堂は左下（境内）を向き、石の大階段・白いのぼり・屋根つきの朱い門が一列に並ぶ
    a0, a1 = -P + STREET, -ARCADE; am = (a0 + a1) / 2
    flat(a0, a1, -2 * P + STREET, -ARCADE, "#ddd6c8")
    base = am + 7.0                                                 # 境内と本堂の奥行きの基準
    box(a0 + .6, a1 - .6, -11.4, -2.8, 1.3, "#cfc8ba", depth=base)
    for n in range(4): box(am - 3.4, am + 3.4, -14.2 + n * .7, -11.4, .32, "#d9d3c6", z=n * .32, depth=base + .1 + n * .01)
    box(a0 + 1.6, a1 - 1.6, -10.2, -3.6, 2.2, "#d5452f", z=1.3, depth=base + .2)
    hip(a0 + .2, a1 - .2, -11.6, -2.4, 3.5, 1.5, 3.4, "#69717d", base + .3)
    box(a0 + 3.2, a1 - 3.2, -9.0, -4.8, 1.3, "#d5452f", z=4.6, depth=base + .4)
    hip(a0 + 1.6, a1 - 1.6, -10.4, -3.4, 5.9, 2.3, 3.0, "#5d6570", base + .5)
    for n in range(4):                                              # のぼり
        for a in (am - 5.0, am + 5.0): box(a, a + .15, -15.4 - n * 1.6, -14.6 - n * 1.6, 2.6, "#ffffff", depth=base + 1 + n * .1)
    box(am - 2.6, am + 2.6, -31.4, -29.4, 2.4, "#d5452f", depth=base + 20)
    hip(am - 3.4, am + 3.4, -32.4, -28.4, 2.4, 1.6, 1.6, "#5d6570", base + 20.1)
    for a, b in ((a0 + 1.5, -21), (a0 + 1.5, -25), (a1 - 1.5, -21), (a1 - 1.5, -25), (a1 - 1.5, -29)): tree(a, b, 1.3)

    # アーケード（道にガラスの屋根を架けただけ。十字に交わる）と招き猫
    for n in range(-7, 7):
        for along in (0, 1):
            t = n * 4.4
            seg = (t, t + 4.4, -ARCADE, ARCADE) if along == 0 else (-ARCADE, ARCADE, t, t + 4.4)
            box(*seg, 2.6, "#bfe6f2", windows="#ffd98a", floors=1)
    cx, cy = at(5.4, -5.4)
    def cat():
        d.ellipse([(cx - 2.6) * s, (cy - 1.7) * s, (cx + 2.6) * s, (cy + 1.7) * s], fill="#a9b39f", outline="#666")
        d.ellipse([(cx - 1.7) * s, (cy - 4.4) * s, (cx + 1.7) * s, (cy + .5) * s], fill="#fbf3e4", outline="#c33", width=4)
        d.ellipse([(cx - 1.4) * s, (cy - 6.4) * s, (cx + 1.4) * s, (cy - 3.9) * s], fill="#fbf3e4", outline="#c33", width=4)
    items.append((10.8, cat))

    # 栄の名所: テレビ塔・ガラスの楕円の屋根（柱で持ち上がる）・壁に観覧車の付いたビル
    tx, ty = at((TOWER[0] + .5) * P, (TOWER[1] + .5) * P)
    items.append(((TOWER[0] - TOWER[1]) * P + 1, lambda: [poly([(tx - 3.2, ty), (tx + 3.2, ty), (tx + .7, ty - 10), (tx + .3, ty - 18), (tx - .3, ty - 18), (tx - .7, ty - 10)], "#9aa6b2", "#333"),
                                                      poly([(tx - 1.4, ty - 10), (tx + 1.4, ty - 10), (tx + 1.4, ty - 8.6), (tx - 1.4, ty - 8.6)], "#6d7884")]))
    ox, oy = at((OASIS[0] + .5) * P, (OASIS[1] + .5) * P)
    items.append(((OASIS[0] - OASIS[1]) * P, lambda: [poly([(ox + o - .3, oy - 2), (ox + o + .3, oy - 2), (ox + o + .3, oy + 2), (ox + o - .3, oy + 2)], "#eef4f7", "#667") for o in (-4.5, -1.5, 1.5, 4.5)]
                  + [d.ellipse([(ox - 7) * s, (oy - 6.4) * s, (ox + 7) * s, (oy + .6) * s], fill="#58c6dc", outline="#e8f6fa", width=14)]))
    A0, A1, B0, B1 = WHEEL[0] * P + STREET + .4, 2 * P - gap_a(2) - .4, WHEEL[1] * P + STREET + .4, 2 * P - AVENUE - .4
    box(A0, A1, B0, B1, 7.0, "#e6e8ec", floors=4, depth=0)
    bm = (B0 + B1) / 2
    items.append((.1, lambda: [d.line([(x * s, y * s) for x, y in (at(A1 + .3, bm + r * math.cos(t / 24 * math.tau), 7.2 + r * math.sin(t / 24 * math.tau)) for t in range(25))], fill="#4f8fd4", width=12) for r in (4.6,)]
                 + [d.line([(x * s, y * s) for x, y in (at(A1 + .3, bm - 4.6 * math.cos(t), 7.2 - 4.6 * math.sin(t)), at(A1 + .3, bm + 4.6 * math.cos(t), 7.2 + 4.6 * math.sin(t)))], fill="#4f8fd4", width=4) for t in (0, .79, 1.57, 2.36)]))
    # 線路の向こう: 緑の公園と銀色の球（科学館）、その外の家並み
    dx, dy = at(rail - 20.4, 9)
    items.append((-300, lambda: [flat(rail - 32, rail - 7.4, -8, 26, "#8fbb6e"), d.ellipse([(dx - 4.4) * s, (dy - 7) * s, (dx + 4.4) * s, (dy + 1.6) * s], fill="#ccd3dc", outline="#667", width=4)]))
    for i in range(-9, -4):
        for j in range(-8, 10):
            for u in (0, 1):
                for v in (0, 1):
                    ca, cb = i * P + P / 2 + (u - .5) * 7.4, j * P + P / 2 + (v - .5) * 7.4
                    if (rail - 35 < ca < rail - 4 and -11 < cb < 29) or ca > rail - 5: continue
                    x, y = at(ca, cb)
                    if not (-10 < x < 110 and -10 < y < 110): continue
                    w = rnd.uniform(2.7, 3.1); h = rnd.uniform(4.0, 9.0)
                    box(ca - w, ca + w, cb - w, cb + w, h, rnd.choice(CITY), floors=max(1, round(h / 1.6)))

    for _, draw in sorted(items, key=lambda it: it[0]): draw()
    im.save(ROOT / "blockout.png")

    # 看板の足＝屋根の中央。名所もここで決める
    pins = {}
    for k, (i, j, h, _) in SHOPS.items(): pins[k] = at((i + 1) * P - gap_a(i + 1) - .3 - SIDE, j * P + gap_b(j) + .3 + SIDE, h)
    pins["station"] = at(STATION[0] * P + 5.6, STATION[1] * P + 9.2, 5.4)
    pins["kannon"] = at(am, -6.9, 7.2)
    pins = {k: [round(x, 1), round(y, 1)] for k, (x, y) in pins.items()}
    (ROOT / "pins.json").write_text(json.dumps(pins, indent=1) + "\n"); print(pins)


if __name__ == "__main__":
    main()
