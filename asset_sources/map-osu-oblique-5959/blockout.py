#!/usr/bin/env python3
"""#5959 橙須の地図の立体の下絵（blockout.png）と、看板の足の位置（pins.json）を作る。

オーナー 2026-12-22
「マップがグネグネしてたり無理やり主要な建物がこっち向いてるのが気になる　自然にして欲しい」
「気持ちもう少しだけ散らしてもいいかも」「もう少し名古屋栄や大須の合体みたいなしたい　観音堂とか外観出してるようなのは見た目合わせたい」

道は2方向の直線だけ、建物は店も名所もすべて道と平行に置く。店だけを見る人の方へ向けない。
右上は栄（テレビ塔の立つ緑の大通り・ガラスの楕円の屋根・観覧車・高いビル）、左下は大須（観音堂・アーケード・低い瓦屋根の店）。間を広い並木道で分ける。
平行投影（遠近なし）。a は画面の右下へ、b は右上へ伸びる道の向き。旧版の地図と同じ傾き（見下ろし40度）。

栄の名所の配置は案ごとに変える（PLANS）。python3 blockout.py a → blockout_a.png・pins_a.json・landmarks_a.png（名所だけの拡大図）
実際の位置（緯度経度から。1街区を約100mと見る）: テレビ塔から見て、オアシス21は南へ169m・東へ101m、観覧車は南へ316m・西へ194m。
久屋大通の公園は南北に伸び、オアシス21の屋根（106×36mの楕円）の長い向きもそれと平行。
"""
from __future__ import annotations
import json, math, random, sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
N = 2048
C, S, K = math.sqrt(.5), math.sqrt(.5) * math.sin(math.radians(40)), math.cos(math.radians(40))
P = 17.8                      # 道の間隔
STREET, ARCADE, AVENUE, PARKWAY = 1.3, 1.9, 2.9, 2.1   # 道の半分の幅
def at(a, b, z=0.0): return 50 + (a + b) * C, 50 + (a - b) * S - z * K
def gap_a(i, j=0): return PARKWAY if PLAN["belt"][0] == "b" and j >= 2 and i in (PLAN["belt"][1], PLAN["belt"][1] + 1) else ARCADE if i == 0 else 2.6 if i == 2 else STREET   # 右上へ伸びる道（i == 0 はアーケード、2 は広い通り、公園の両側は広い）
def gap_b(j): return ARCADE if j == 0 else AVENUE if j == 2 else PARKWAY if j in (3, 4) else STREET   # 右下へ伸びる道（2 が栄と大須の境）

# 店: (街区 i, j, 高さ, 色)。どの店も街区のいちばん手前の角の区画に建ち、2面が道に面する
SHOPS = {
    "minto": (-2, 1, 4.6, "#a9e3cd"), "choizap": (-1, 2, 5.4, "#eef2ea"), "cafe": (-2, 0, 4.2, "#a5603f"),
    "shishark": (-1, 1, 4.2, "#2f7fc4"), "axe_bar": (0, -2, 5.0, "#a4553d"), "tonari": (-2, -1, 5.4, "#c2a273"),
    "shop": (0, 0, 5.8, "#44474f"), "naru": (0, 1, 5.0, "#a9aaa6"), "adam": (0, -3, 4.0, "#5f9048"),
    "ch5_to_tokyo": (1, -1, 4.4, "#959da5"), "rest": (2, -1, 7.6, "#cfc1aa"), "c_station": (1, -2, 6.6, "#9fd2dc"),
}
# 栄の名所の街区。belt は久屋大通の公園の帯（"a" は右下へ伸びる帯で北が左上、"b" は右上へ伸びる帯で北が右上）
PLANS = {
    "a": {"belt": ("a", 2), "tower": (-2, 2), "oasis": (-1, 3), "wheel": (1, 1), "high": 20.5, "move": {"choizap": (-1, 0)}},
    "b": {"belt": ("b", -1), "tower": (-1, 3), "oasis": (0, 2), "wheel": (-2, 2), "high": 20.5, "move": {"choizap": (-1, 0)}},
    "c": {"belt": ("b", 0), "tower": (0, 2), "oasis": (1, 1), "wheel": (-1, 1), "high": 30.0, "move": {"shishark": (-1, 0)}},
}
NAME = sys.argv[1] if len(sys.argv) > 1 else "a"
PLAN = PLANS[NAME]
for _k, _cell in PLAN["move"].items(): SHOPS[_k] = (*_cell, *SHOPS[_k][2:])
TOWER, OASIS, WHEEL = PLAN["tower"], PLAN["oasis"], PLAN["wheel"]
def in_belt(i, j): return j == PLAN["belt"][1] if PLAN["belt"][0] == "a" else i == PLAN["belt"][1] and j >= 2
SIDE = 3.4                    # 店の区画の半分（ふつうの建物は 2.9〜3.2）
TEMPLE, COURT, STATION, CAT = (-1, -1), (-1, -2), (-3, 0), (0, -1)
WALLS = ["#d9d3c7", "#cfd2d6", "#c4b8a6", "#dcdad4", "#b9c1c9", "#cdbba6", "#b98f78"]
CITY = ["#dfe3e8", "#c9d3dd", "#e8e4dc", "#b7c6d4", "#d8d2c6"]
def sakae(i, j): return j >= 2 or (i <= -3 and j >= 1) or (i >= 1 and j >= 1) or (NAME == "c" and i >= -1 and j >= 1)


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
    im = Image.new("RGB", (N * 2, N * 2), "#8d929a"); d = ImageDraw.Draw(im); s = N * 2 / 100   # 2倍で描いて縮める
    poly = lambda pts, fill, line=None: d.polygon([(x * s, y * s) for x, y in pts], fill=fill, outline=line, width=3)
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
        items.append((a - b if depth is None else depth, lambda: d.ellipse([(x - r) * s, (y - 2.1 * r) * s, (x + r) * s, (y - .1 * r) * s], fill="#6ea24c", outline="#3f6a2c", width=4)))

    # 街区の地面。道は残った隙間。線路の手前まで
    rail = -3 * P - 2.6
    taken = {(i, j): k for k, (i, j, *_) in SHOPS.items()}
    for i in range(-9, 9):
        for j in range(-9, 10):
            if i <= -4: continue                                    # 線路の帯と、その向こう
            A0, A1, B0, B1 = i * P + gap_a(i, j), (i + 1) * P - gap_a(i + 1, j), j * P + gap_b(j), (j + 1) * P - gap_b(j + 1)
            x, y = at((A0 + A1) / 2, (B0 + B1) / 2)
            if not (-22 < x < 122 and -22 < y < 130): continue
            if in_belt(i, j):                                       # 久屋大通の公園。中央に石畳の道と池、両側に並木。テレビ塔の足元は石畳の広場
                am, bm, along = (A0 + A1) / 2, (B0 + B1) / 2, PLAN["belt"][0] == "a"
                flat(A0, A1, B0, B1, "#8fbb6e")
                flat(*((A0, A1, bm - 1.4, bm + 1.4) if along else (am - 1.4, am + 1.4, B0, B1)), "#ddd6c8")
                if (i, j) == TOWER:
                    flat(am - 4.6, am + 4.6, bm - 4.6, bm + 4.6, "#ddd6c8")
                else:
                    flat(*((A0 + 3, A1 - 3, bm - .8, bm + .8) if along else (am - .8, am + .8, B0 + 3, B1 - 3)), "#7fcbe0")
                for n in range(4):
                    for side in (0, 1):
                        ta, tb = (A0 + 1.6 + n * (A1 - A0 - 3.2) / 3, (B0 + 1.4, B1 - 1.4)[side]) if along else ((A0 + 1.4, A1 - 1.4)[side], B0 + 1.6 + n * (B1 - B0 - 3.2) / 3)
                        if (i, j) != TOWER or (n in (0, 3) and not (ta > am and tb < bm)): tree(ta, tb, 1.15)
                continue
            flat(A0, A1, B0, B1, "#8fbb6e" if (i, j) == OASIS else "#c9c6bf")
            if (i, j) in (TEMPLE, COURT, STATION, WHEEL, OASIS): continue
            if (i, j) == CAT:                                       # 招き猫の小さな広場を奥の角に空ける
                for u, v in ((0, 0), (1, 1), (1, 0)):
                    ca, cb = A0 + (A1 - A0) * (.25 + u / 2), B0 + (B1 - B0) * (.25 + v / 2)
                    box(ca - 3, ca + 3, cb - 3, cb + 3, rnd.uniform(3, 4), rnd.choice(WALLS), floors=2)
                continue
            # 店の手前の街区と、店のある街区の中は低くして、店先を隠さない
            front = any((i - di, j + dj) in taken or (i - di, j + dj) in (COURT, OASIS, TOWER, WHEEL) for di, dj in ((1, 0), (0, 1), (1, 1)))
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
        if t > rail + 6 and n % 3 and not (PLAN["belt"][0] == "b" and in_belt(math.floor(t / P), 2)): tree(t, 2 * P, .9)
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

    # 栄の名所。どれも寸法どおりの立体を同じ平行投影で描く
    seg = lambda p, q, color, w: d.line([(x * s, y * s) for x, y in (at(*p), at(*q))], fill=color, width=max(1, round(w * s)))
    lerp = lambda p, q, k: tuple(u + (v - u) * k for u, v in zip(p, q))
    ta, tb, H = (TOWER[0] + .5) * P, (TOWER[1] + .5) * P, PLAN["high"]
    def half(k):                                                    # 塔の半分の幅。高さ H に対する割合 k。裾は広く、展望台（半分の高さ）へ向けて細くなる
        prof = ((0, .122), (.1, .094), (.2, .071), (.33, .049), (.5, .034), (.57, .026), (.8, .013), (.86, .009))
        for (k0, w0), (k1, w1) in zip(prof, prof[1:]):
            if k <= k1: return H * (w0 + (w1 - w0) * (k - k0) / (k1 - k0))
        return H * .009
    def tower():
        corner = lambda n, k: (ta + half(k) * (1, 1, -1, -1)[n], tb + half(k) * (-1, 1, 1, -1)[n], H * k)
        levels = [0, .1, .2, .265, .33, .39, .445, .5, .57, .615, .66, .705, .75, .8, .86]
        for faces, color in (((1, 2), "#8793a0"), ((3, 0), "#e3e8ee")):   # 奥の2面、手前の2面。0-1 が右下、3-0 が左下
            for n in faces:
                m = (n + 1) % 4
                for k0, k1 in zip(levels, levels[1:]):
                    if k0 == .5: continue
                    p0, q0, p1, q1 = corner(n, k0), corner(m, k0), corner(n, k1), corner(m, k1)
                    if k0 > 0: seg(p0, q1, color, .1); seg(q0, p1, color, .1); seg(p0, q0, color, .13)
                    else:                                           # 足元は四本の脚の間がアーチになって抜ける
                        arch = [lerp(p0, q0, .5 - .5 * math.cos(t / 12 * math.pi)) for t in range(13)]
                        arch = [(x, y, H * k1 * .92 * math.sin(t / 12 * math.pi)) for t, (x, y, _) in enumerate(arch)]
                        for u, v in zip(arch, arch[1:]): seg(u, v, color, .16)
                    seg(p0, p1, shade(color, .92), .26); seg(q0, q1, shade(color, .92), .26)
            if faces == (1, 2): cube(ta, tb, half(.2) * 1.25, H * .115, H * .065, "#c9d0d8", 2)     # 脚の上に乗る低い階
        cube(ta, tb, H * .056, H * .5, H * .05, "#c9d0d8", 2); cube(ta, tb, H * .044, H * .55, H * .024, "#eef2f5", 1)   # 展望台とその上のバルコニー
        seg((ta, tb, H * .86), (ta, tb, H), "#e3e8ee", .3)
    def cube(a, b, r, z, h, color, floors):
        line = shade(color, .45)
        poly([at(a - r, b - r, z), at(a + r, b - r, z), at(a + r, b - r, z + h), at(a - r, b - r, z + h)], shade(color, .9), line)
        poly([at(a + r, b - r, z), at(a + r, b + r, z), at(a + r, b + r, z + h), at(a + r, b - r, z + h)], shade(color, .72), line)
        for f in range(floors):
            lo, hi = z + h * (f + .3) / floors, z + h * (f + .75) / floors
            poly([at(a - r * .94, b - r, lo), at(a + r * .94, b - r, lo), at(a + r * .94, b - r, hi), at(a - r * .94, b - r, hi)], "#4f7196")
            poly([at(a + r, b - r * .94, lo), at(a + r, b + r * .94, lo), at(a + r, b + r * .94, hi), at(a + r, b - r * .94, hi)], "#41607f")
        flat(a - r, a + r, b - r, b + r, color, z + h, line)
    items.append((ta - tb, tower))

    # オアシス21: 通りと平行な細長い楕円のガラスの大屋根。上に水、縁に手すりの回廊。内側へ傾いた白い柱で持ち上がり、下は芝生の丘と楕円の吹き抜けの広場
    oa, ob, LONG, WIDE, TOP = (OASIS[0] + .5) * P, (OASIS[1] + .5) * P, 7.3, 3.5, 4.0
    def oval(long, wide, z, n=72):
        ring = [(long * math.cos(t / n * math.tau), wide * math.sin(t / n * math.tau)) for t in range(n)]
        return [(oa + u, ob + v, z) if PLAN["belt"][0] == "a" else (oa + v, ob + u, z) for u, v in ring]
    def oasis():
        P2 = lambda pts: [at(*q) for q in pts]
        poly(P2(oval(LONG * .8, WIDE * .8, .05)), "#d9d2c4", "#6f7a66"); poly(P2(oval(LONG * .6, WIDE * .55, .06)), "#8d8a86", "#5c5a57")
        for k in (.17, .39, .61, .83):                             # 柱: 左右の足元から開いて屋根を受ける V 字
            u = LONG * (2 * k - 1)
            for side in (-1, 1):
                for lean in (-.8, .8):
                    foot, head = (u, side * WIDE * .42, 0), (u + lean, side * WIDE * .8 * math.sqrt(max(.1, 1 - (u / LONG) ** 2)), TOP - .35)
                    f = lambda q: (oa + q[0], ob + q[1], q[2]) if PLAN["belt"][0] == "a" else (oa + q[1], ob + q[0], q[2])
                    seg(f(foot), f(head), "#8a97a4", .42); seg(f(foot), f(head), "#fbfdff", .28)
        for z, color in ((TOP - .45, "#aebcc8"), (TOP - .3, "#c3d0da"), (TOP - .15, "#dbe5ec")): poly(P2(oval(LONG, WIDE, z)), color)
        poly(P2(oval(LONG, WIDE, TOP)), "#f4f9fb", "#7e8d9a"); poly(P2(oval(LONG * .925, WIDE * .84, TOP)), "#4fc3dc", "#2f8fae")
        inner = oval(LONG * .925, WIDE * .84, TOP)
        for t in range(3, 36, 3): seg(inner[t], inner[72 - t], "#a9e6f1", .09)
        seg(inner[0], inner[36], "#a9e6f1", .12)
        for x0, x1 in ((.55, 1), (.2, 1)):                          # 縦の桟
            for sgn in (-1, 1):
                v = sgn * WIDE * .84 * (.33 if x0 == .55 else .66); u = LONG * .925 * math.sqrt(1 - (v / (WIDE * .84)) ** 2)
                f = lambda q: (oa + q[0], ob + q[1], TOP) if PLAN["belt"][0] == "a" else (oa + q[1], ob + q[0], TOP)
                seg(f((-u, v)), f((u, v)), "#a9e6f1", .08)
    items.append((oa - ob, oasis))
    for u, v in ((-1, -1), (-1, 1), (1, 1), (1, -1), (0, 1), (0, -1)):
        q = (u * 6.0, v * 5.4) if PLAN["belt"][0] == "a" else (v * 5.4, u * 6.0)
        tree(oa + q[0], ob + q[1], .95, oa - ob + (.5 if q[0] - q[1] > 0 else -.5))

    # 観覧車の付いた商業ビル。輪は右下の壁と平行な面に立ち、壁から少し離れる。骨組みは壁から支える
    i, j = WHEEL
    A0, A1, B0, B1 = i * P + gap_a(i, j) + .4, (i + 1) * P - gap_a(i + 1, j) - 1.8, j * P + gap_b(j) + .4, (j + 1) * P - gap_b(j + 1) - .4
    BH, R, HUB = 7.6, 5.1, 8.2; bm, depth = (B0 + B1) / 2, (i - j) * P
    box(A0, A1, B0, B1, BH, "#e6e8ec", floors=5, depth=depth, windows="#7f9bb8")
    def wheel():
        near = A1 + 1.3; spot = lambda r, t, a=near: (a, bm + r * math.cos(t), HUB + r * math.sin(t))
        for t in (-.22, .22): seg((A1, bm + 2.8 * t / .22, 3.4), (near, bm, HUB), "#c9d2dc", .4)
        for r, w in ((R, .3), (R * .9, .16), (R * .45, .14)):
            pts = [spot(r, t / 72 * math.tau) for t in range(73)]
            for p, q in zip(pts, pts[1:]): seg(p, q, "#3f78cf", w)
        for n in range(20): seg(spot(.4, n / 20 * math.tau), spot(R, n / 20 * math.tau), "#6fa3e6", .1)
        for n in range(20):
            x, y = at(*spot(R + .45, (n + .5) / 20 * math.tau)); g = .42
            d.ellipse([(x - g) * s, (y - g) * s, (x + g) * s, (y + g) * s], fill="#eef6fc", outline="#4a6a94", width=3)
        x, y = at(near + .2, bm, HUB); d.ellipse([(x - .5) * s, (y - .62) * s, (x + .5) * s, (y + .62) * s], fill="#f4f7fa", outline="#4a6a94", width=3)
    items.append((depth + .2, wheel))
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
    views = []                                                      # 名所だけの拡大図。同じ下絵から切り出す
    for (x, y), up, down, wide in ((at(ta, tb), H * K + 1, 5, 9), (at(oa, ob), 8, 7, 9), (at(A1, bm), 12, 7, 9)):
        views.append(im.crop([round(v * s) for v in (x - wide, max(0, y - up), x + wide, y + down)]).resize((1000, round(1000 * (min(y, up) + down) / wide / 2)), Image.LANCZOS))
    sheet = Image.new("RGB", (3040, max(v.height for v in views)), "#ffffff")
    for n, v in enumerate(views): sheet.paste(v, (n * 1020, 0))
    sheet.save(ROOT / f"landmarks_{NAME}.png")
    im = im.resize((N, N), Image.LANCZOS); im.save(ROOT / f"blockout_{NAME}.png")

    # 看板の足＝屋根の中央。名所もここで決める
    pins = {}
    for k, (i, j, h, _) in SHOPS.items(): pins[k] = at((i + 1) * P - gap_a(i + 1, j) - .3 - SIDE, j * P + gap_b(j) + .3 + SIDE, h)
    pins["station"] = at(STATION[0] * P + 5.6, STATION[1] * P + 9.2, 5.4)
    pins["kannon"] = at(am, -6.9, 7.2)
    pins |= {"_tower": at(ta, tb), "_oasis": at(oa, ob, TOP), "_wheel": at(A1, bm, HUB)}   # 名所の場所（下絵の説明用。看板ではない）
    pins = {k: [round(x, 1), round(y, 1)] for k, (x, y) in pins.items()}
    (ROOT / f"pins_{NAME}.json").write_text(json.dumps(pins, indent=1) + "\n"); print(pins)


if __name__ == "__main__":
    main()
