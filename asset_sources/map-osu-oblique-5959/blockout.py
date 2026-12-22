#!/usr/bin/env python3
"""#5959 橙須の地図の立体の下絵（blockout.png）と、看板の足の位置（pins.json）を作る。

オーナー 2026-12-22「マップがグネグネしてたり無理やり主要な建物がこっち向いてるのが気になる　自然にして欲しい」。
道は2方向の直線だけ、建物は店も名所もすべて道と平行に置く。店だけを見る人の方へ向けない。
平行投影（遠近なし）。a は画面の右下へ、b は右上へ伸びる道の向き。旧版の地図と同じ傾き（道の傾き 0.643＝見下ろし40度）。
"""
from __future__ import annotations
import json, math, random
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
N = 2048
C, S, K = math.sqrt(.5), math.sqrt(.5) * math.sin(math.radians(40)), math.cos(math.radians(40))
P = 17.0                      # 道の間隔
STREET, ARCADE = 1.3, 1.9     # 道の半分の幅
def at(a, b, z=0.0): return 50 + (a + b) * C, 50 + (a - b) * S - z * K

# 店: (街区 i, j)。どの店も街区のいちばん手前の角の区画に建ち、2面が道に面する。front は店先のある壁（L=左下の道・R=右下の道）
SHOPS = {
    "minto": (-2, 1, 5.6, "#a9e3cd", "L"), "choizap": (-1, 2, 5.6, "#eef2ea", "R"), "cafe": (-2, 0, 4.6, "#a5603f", "R"),
    "shishark": (-1, 1, 4.6, "#3c6fc4", "R"), "axe_bar": (-1, 0, 7.0, "#a4553d", "L"), "tonari": (-2, -1, 6.0, "#c2a273", "L"),
    "shop": (0, 0, 6.4, "#44474f", "R"), "naru": (0, 1, 5.6, "#a9aaa6", "L"), "adam": (0, -2, 4.4, "#5f9048", "R"),
    "ch5_to_tokyo": (1, -1, 4.8, "#959da5", "L"), "rest": (1, 0, 8.0, "#cfc1aa", "R"), "c_station": (1, -2, 6.8, "#9fd2dc", "R"),
}
SIDE = 3.4                    # 店の区画の半分（ふつうの建物は 2.9〜3.2）


def shade(color, k):
    r, g, b = Image.new("RGB", (1, 1), color).getpixel((0, 0)); return tuple(max(0, min(255, int(v * k))) for v in (r, g, b))


WALLS = ["#d9d3c7", "#cfd2d6", "#c4b8a6", "#dcdad4", "#b9c1c9", "#cdbba6", "#b98f78"]


def split(rnd, a0, a1, b0, b1, n, axis, gap=.4):
    """区画を n 個に、広さをばらして分ける（axis 0 は a、1 は b の向き）。"""
    lo, hi = (a0, a1) if axis == 0 else (b0, b1)
    w = [rnd.uniform(.75, 1.35) for _ in range(n)]; unit = (hi - lo - gap * (n - 1)) / sum(w); out = []
    for x in w:
        out.append((lo, lo + x * unit, b0, b1) if axis == 0 else (a0, a1, lo, lo + x * unit)); lo += x * unit + gap
    return out


def main():
    rnd = random.Random(5959)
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

    def house(a0, a1, b0, b1, h, depth):   # 瓦屋根の家。棟は長い辺の向き
        roof = rnd.choice(["#5b6472", "#6d6f78", "#7a5a4c", "#4f5f78"]); along = a1 - a0 >= b1 - b0
        box(a0, a1, b0, b1, h, rnd.choice(["#e4dccb", "#d8c9b0", "#c9b79c"]), depth=depth, floors=1)
        def draw():
            am, bm, t = (a0 + a1) / 2, (b0 + b1) / 2, h + 1.3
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

    # 街区の地面。道は残った隙間。線路の手前まで
    rail = -53.6
    taken = {}
    for k, (i, j, h, color, front) in SHOPS.items(): taken[(i, j)] = k
    parks = {(-1, 3), (0, 2)}                                        # タワーの公園・ガラス屋根の広場
    TEMPLE, GATE, STATION, WHEEL, CAT = (-1, -1), (-1, -2), (-3, 0), (1, 1), (0, -1)
    for i in range(-9, 9):
        for j in range(-9, 10):
            a0, b0 = i * P, j * P
            ga = lambda e: ARCADE if e == 0 else STREET
            A0, A1, B0, B1 = a0 + ga(i), a0 + P - ga(i + 1), b0 + ga(j), b0 + P - ga(j + 1)
            if i <= -4: continue                                    # 線路の帯と、その向こう
            x, y = at(a0 + P / 2, b0 + P / 2)
            if not (-22 < x < 122 and -22 < y < 130): continue
            flat(A0, A1, B0, B1, "#c9c6bf" if (i, j) not in parks else "#8fbb6e")
            if (i, j) in parks or (i, j) in (TEMPLE, GATE, STATION, WHEEL): continue
            if (i, j) == CAT:                                       # 招き猫の小さな広場を奥の角に空ける
                for u, v in ((0, 0), (1, 1), (1, 0)):
                    ca, cb = A0 + (A1 - A0) * (.25 + u / 2), B0 + (B1 - B0) * (.25 + v / 2)
                    box(ca - 3, ca + 3, cb - 3, cb + 3, rnd.uniform(3, 4), rnd.choice(WALLS), floors=2)
                continue
            # 店の手前の街区と、店のある街区の中は低くして、店先を隠さない
            front = any((i - di, j + dj) in taken or (i - di, j + dj) == TEMPLE for di, dj in ((1, 0), (0, 1), (1, 1)))
            lots, depth0 = [], (i - j) * P
            if (i, j) in taken:
                k = taken[(i, j)]; _, _, h, color, _ = SHOPS[k]
                ca, cb = A0 + (A1 - A0) * .75, B0 + (B1 - B0) * .25
                lots.append((ca - SIDE, ca + SIDE, cb - SIDE, cb + SIDE, h, color, "shop"))
                back, side = (A0 + .3, ca - SIDE - .4, B0 + .3, B1 - .3), (ca - SIDE, A1 - .3, cb + SIDE + .4, B1 - .3)
                rest = split(rnd, *back, rnd.choice([1, 2, 2, 3]), 1) + split(rnd, *side, rnd.choice([1, 1, 2]), 0)
                lots += [(*r, rnd.uniform(2.2, 3.8), None, None) for r in rest]
            else:
                inner = (A0 + .3, A1 - .3, B0 + .3, B1 - .3); kind = rnd.random()
                if kind < .2: rest = [r for half in split(rnd, *inner, 2, 0) for r in split(rnd, *half, 3, 1)]      # 小さな家並み
                elif kind < .4: rest = [r for n, half in enumerate(split(rnd, *inner, 2, 1)) for r in split(rnd, *half, 1 + n, 0)]
                elif kind < .6: rest = [r for n, half in enumerate(split(rnd, *inner, 2, 0)) for r in split(rnd, *half, 3 - n * 2, 1)]
                elif kind < .7 and not front: rest = [inner]                                                          # 街区いっぱいのビル
                else: rest = [r for half in split(rnd, *inner, 2, 0) for r in split(rnd, *half, 2, 1)]
                for n, r in enumerate(rest):
                    small = (r[1] - r[0]) * (r[3] - r[2]) < 30
                    h = rnd.uniform(2.2, 4.0) if front or small else rnd.uniform(3.4, 8.5)
                    lots.append((*r, h, None, "lot" if len(rest) == 4 and n == 2 and rnd.random() < .3 else None))
            done = 0
            while lots:                                             # 奥の建物から順に（X が手前 = X.a0>=Y.a1 か X.b1<=Y.b0）
                y = next(q for q in lots if not any(o is not q and (q[0] >= o[1] - .01 or q[3] <= o[2] + .01) and not (o[0] >= q[1] - .01 or o[3] <= q[2] + .01) for o in lots))
                lots.remove(y); done += 1
                a, a2, b, b2, h, color, tag = y; dep = depth0 + done * .01
                if tag == "lot":
                    items.append((dep, lambda y=y: parking(*y[:4])))
                elif tag != "shop" and (a2 - a) * (b2 - b) < 30 and rnd.random() < .6:
                    house(a, a2, b, b2, min(h, 2.4), dep)
                else:
                    box(a, a2, b, b2, h, color or rnd.choice(WALLS), floors=max(1, round(h / 1.8)), depth=dep, windows="#ffd98a" if tag == "shop" else "#5f6f86")

    # 線路（a が一定の帯。b の向きへまっすぐ）と駅
    for n in range(-12, 16):
        b0 = n * 8.0
        box(rail - 2.6, rail + 2.6, b0, b0 + 8, 3.0, "#8b8f96", depth=rail - b0 - 4)
        items.append((rail - b0 - 3.9, lambda b0=b0: [flat(rail + o - .25, rail + o + .25, b0, b0 + 8, "#6b4a38", 3.0) for o in (-1.8, -.8, .8, 1.8)]))
    box(rail - .2, rail + 2.4, 2, 24, 1.0, "#3f6fc9", z=4.6, depth=rail - 2)
    for n in range(3): box(rail - 2.2, rail - .5, 30 + n * 7.2, 36.8 + n * 7.2, 1.7, "#a5493a", z=3.0, depth=rail - 30 - n * 7.2)
    a0, b0 = STATION[0] * P, STATION[1] * P
    box(a0 + 2.2, a0 + 9.2, b0 + 1.5, b0 + 15.5, 4.2, "#4a78cd", floors=2, windows="#ffe2a0")

    # 観音堂（道と平行の本堂。正面は左下の参道）と、手前の境内
    a0, b0 = TEMPLE[0] * P, TEMPLE[1] * P
    box(a0 + 3.2, a0 + 13.6, b0 + 5.0, b0 + 14.6, 3.6, "#d5452f")
    box(a0 + 2.4, a0 + 14.4, b0 + 4.2, b0 + 15.4, 1.6, "#6d737d", z=3.6, depth=a0 + 8.5 - b0 - 9.7)
    box(a0 + 4.6, a0 + 12.2, b0 + 6.4, b0 + 13.2, 2.2, "#7c828c", z=5.2, depth=a0 + 8.6 - b0 - 9.6)
    ga, gb = GATE[0] * P, GATE[1] * P
    flat(ga + 1.4, ga + 15.6, gb + 1.4, gb + 17.0, "#ddd6c8")
    box(ga + 6.0, ga + 11.0, gb + 4.0, gb + 5.0, 3.6, "#d5452f")

    # アーケード（道にガラスの屋根を架けただけ。十字に交わる）と招き猫
    for n in range(-6, 6):
        for along in (0, 1):
            t = n * 4.6
            seg = (t, t + 4.6, -ARCADE, ARCADE) if along == 0 else (-ARCADE, ARCADE, t, t + 4.6)
            box(*seg, 2.6, "#bfe6f2", windows="#ffd98a", floors=1)
    cx, cy = at(5.4, -5.4)
    def cat():
        d.ellipse([(cx - 2.6) * s, (cy - 1.7) * s, (cx + 2.6) * s, (cy + 1.7) * s], fill="#a9b39f", outline="#666")
        d.ellipse([(cx - 1.5) * s, (cy - 4.4) * s, (cx + 1.5) * s, (cy + .5) * s], fill="#fff", outline="#c33", width=4)
        d.ellipse([(cx - 1.2) * s, (cy - 6.2) * s, (cx + 1.2) * s, (cy - 3.9) * s], fill="#fff", outline="#c33", width=4)
    items.append((10.8, cat))

    # 端の名所: タワー・ガラス屋根の広場・観覧車のビル・ドームの公園
    tx, ty = at(-P + 8.5, 3 * P + 8.5)
    items.append((-P - 3 * P, lambda: [poly([(tx - 3.2, ty), (tx + 3.2, ty), (tx + .7, ty - 11), (tx + .3, ty - 19), (tx - .3, ty - 19), (tx - .7, ty - 11)], "#7f8b98", "#333"),
                                      poly([(tx - 1.4, ty - 11), (tx + 1.4, ty - 11), (tx + 1.4, ty - 9.6), (tx - 1.4, ty - 9.6)], "#5d6874")]))
    ox, oy = at(8.5, 2 * P + 8.5)
    items.append((8.5 - 2 * P - 8.5, lambda: d.ellipse([(ox - 7) * s, (oy - 6.2) * s, (ox + 7) * s, (oy + 1.4) * s], fill="#58c6dc", outline="#e8f6fa", width=14)))
    a0, b0 = WHEEL[0] * P, WHEEL[1] * P
    box(a0 + 2.0, a0 + 15.0, b0 + 2.0, b0 + 15.0, 6.0, "#b8d4e4", floors=3)
    wx, wy = at(a0 + 8.5, b0 + 8.5, 6.0)
    items.append((a0 + 8.5 - b0 - 8.4, lambda: d.ellipse([(wx - 3.2) * s, (wy - 10.5) * s, (wx + 3.2) * s, (wy - .5) * s], outline="#3f87d0", width=16)))
    dx, dy = at(-74, 9)
    items.append((-300, lambda: [flat(-84, -61, -8, 26, "#8fbb6e"), d.ellipse([(dx - 4.4) * s, (dy - 7) * s, (dx + 4.4) * s, (dy + 1.6) * s], fill="#ccd3dc", outline="#667", width=4)]))
    for i in range(-9, -4):  # 線路の向こうの家並み（公園の外）
        for j in range(-8, 10):
            for u in (0, 1):
                for v in (0, 1):
                    ca, cb = i * P + 8.5 + (u - .5) * 7.2 - (0 if i < -4 else 0), j * P + 8.5 + (v - .5) * 7.2
                    if -87 < ca < -58 and -11 < cb < 29: continue
                    if ca > -58.5: continue
                    x, y = at(ca, cb)
                    if not (-10 < x < 110 and -10 < y < 110): continue
                    w = rnd.uniform(2.7, 3.1); h = rnd.uniform(3.4, 6.5)
                    box(ca - w, ca + w, cb - w, cb + w, h, rnd.choice(["#d9d3c7", "#cfd2d6", "#c4b8a6", "#b9c1c9"]), floors=max(1, round(h / 1.8)))

    for _, draw in sorted(items, key=lambda it: it[0]): draw()
    im.save(ROOT / "blockout.png")

    # 看板の足＝屋根の中央。名所と、建物を持たない行き先もここで決める
    pins = {}
    for k, (i, j, h, _, _) in SHOPS.items():
        g = lambda e: ARCADE if e == 0 else STREET
        a0, a1, b0, b1 = i * P + g(i), (i + 1) * P - g(i + 1), j * P + g(j), (j + 1) * P - g(j + 1)
        pins[k] = at((a0 + a1) / 2 + (a1 - a0) / 4, (b0 + b1) / 2 - (b1 - b0) / 4, h)
    pins["station"] = at(STATION[0] * P + 5.7, STATION[1] * P + 8.5, 4.2)
    pins["kannon"] = at(TEMPLE[0] * P + 8.4, TEMPLE[1] * P + 9.8, 6.0)
    pins["ch5_call"] = at(2 * P + 12, -P + 5, 3.5)
    pins["work"] = at(2 * P + 8.5, -2 * P + 8.5, 3.5)
    pins = {k: [round(x, 1), round(y, 1)] for k, (x, y) in pins.items()}
    (ROOT / "pins.json").write_text(json.dumps(pins, indent=1) + "\n"); print(pins)


if __name__ == "__main__":
    main()
