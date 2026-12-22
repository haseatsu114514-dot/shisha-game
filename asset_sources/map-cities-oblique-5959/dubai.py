#!/usr/bin/env python3
"""ドバイ（第4・5章）の下絵。まっすぐなクリークが右上の海へ抜け、左の岸が旧市街と高いビル、右の岸が街の中心・大会会場・空港。左下の角は砂漠。

シェイクの屋敷は奥の1棟に中庭・客間まで入る。FESTA は大会会場の前庭の出張ブース。ラクダの待ち合わせは Dr.fookah の店先の広場、レース場は砂漠。
"""
import math
from iso import Iso, SIDE, shade

P, STREET = 17.8, 1.3
SAND = ["#e2cda4", "#d9c094", "#e8d8b4", "#d2b68a", "#eadcc0"]
SHOPS = {"ch4_dubai_souq": (-2, -1, 2.8, "#c98f52"), "ch4_dubai_longlong": (0, -1, 4.2, "#a23a36"), "ch4_dubai_shop": (0, 0, 4.4, "#efe9dc"), "ch4_dubai_cafe": (0, 1, 4.6, "#f6f2e6")}
RESIDENCE, INN, MOSQUE, TALL = ((-3, 0), (-3, 1)), (-2, 1), (-2, 0), (-2, 2)
VENUE, FESTA, PLAZA, DESK, ALLEY, AIRPORT = (1, 0), ((2, -1), (2, 0)), (1, -1), (0, -2), (1, -2), ((0, 2), (0, 3), (1, 1), (1, 2), (1, 3))
W0, W1 = -14.2, -4.0                                       # クリークの水面（まっすぐ右上へ）


def main():
    g = Iso(5963, ground="#a9a49a", oy=56, walls=SAND); PALM = "#5f9a4a"; taken = {(i, j): k for k, (i, j, *_) in SHOPS.items()}
    cell = lambda i, j: (i * P + STREET, (i + 1) * P - STREET, j * P + STREET, (j + 1) * P - STREET)
    special = {*RESIDENCE, TALL, INN, MOSQUE, VENUE, *FESTA, PLAZA, DESK, ALLEY, *AIRPORT}
    def tower(a, b, z, depth, h=2.8):                      # 風の塔
        g.box(a - .9, a + .9, b - .9, b + .9, h, "#dcc296", z=z, depth=depth, floors=1, windows="#5a4430", cols=2)
    for i in range(-8, 8):
        for j in range(-8, 9):
            A0, A1, B0, B1 = cell(i, j); x, y = g.at((A0 + A1) / 2, (B0 + B1) / 2)
            if not (-20 < x < 120 and -18 < y < 128) or i == -1 or (i, j) in special or (i >= 0 and j <= -3): continue
            front = any((i - p, j + q) in taken or (i - p, j + q) in special for p, q in ((1, 0), (0, 1), (1, 1)))
            shop = (k := taken.get((i, j))) and (k, *SHOPS[k][2:]); down = i <= -2 and j >= 2; east = i >= 0 and not down
            base = (A0 + A1 - B0 - B1) / 2
            g.block(A0, A1, B0, B1, (6.5, 15.0) if down else (2.2, 4.4), low=6.0 if (i, j) == (-2, 2) else 3.0 if front else None, shop=shop, big=.4 if down else 0, lot=0,
                    pave="#d9cbb0", windows="#5f8fb4" if down else "#8a6a48", walls=["#cfe0ea", "#b9d3e2", "#e6e2d6", "#a9c6d8"] if down else ["#efe6d2", "#e2cda4", "#f2ede0", "#d9c094"] if east else None)
            if not down and not shop and g.rnd.random() < .7: tower(A0 + g.rnd.uniform(3, 11), B0 + g.rnd.uniform(3, 11), 2.6, base + .5)
            for a, b in ((A0 + .2, B0 - .4), (A1 + .4, B1 - 2)): g.tree(a, b, .8, PALM)
    # クリークと両岸の遊歩道・橋・船
    g.flat(-P + STREET, 0 - STREET, -140, 140, "#ddcfb0"); g.flat(W0, W1, -140, 140, "#2f9fae"); g.poly([g.at(W0, 2 * P + 8), g.at(W0 - 1, 140), g.at(60, 140), g.at(P * 0 - 1, 3.2 * P)], "#2f9fae")
    for b in (P, -2 * P): g.box(-P + 1, -1, b - 1.7, b + 1.7, .9, "#cdbb98", z=.9, depth=-9 - b)
    for b, c in ((-14, "#8a5a34"), (26, "#8a5a34"), (43, "#8a5a34")):
        g.box(-10.6, -8.2, b, b + 7, .9, c, depth=-9 - b); g.box(-10.3, -8.5, b + 1.4, b + 5.4, .5, "#e9dcc0", z=1.7, depth=-9 - b + .1)
    g.box(W0 - .2, W0 + 3.6, 6.4, 10.0, .5, "#9a6a40", depth=-20); g.box(W0 - 1.6, W0 + 1.4, 6.6, 9.8, .4, "#c98f52", z=2.4, depth=-19.8); g.pin("ch4_dubai_creek", W0 + 3.0, 8.0, .5)
    for n in range(-9, 12):
        if abs(n * 5 - P) > 3 and abs(n * 5 + 2 * P) > 3: g.tree(-P + 2.0, n * 5, .9, PALM); g.tree(-2.2, n * 5 + 2, .9, PALM)
    # シェイクの屋敷: 2街区を通した塀の中に、客間の2階棟・中庭・主屋
    A0, _, B0, _ = cell(-3, 0); _, A1, _, B1 = cell(-3, 1); g.flat(A0, A1, B0, B1, "#d9cbb0"); base = A1 - B1 + 6
    g.box(A0, A1, B0, B0 + 9, 4.4, "#e6d2a8", floors=2, depth=base + 14, windows="#6a4a30", cols=5); g.box(A0, A1, B1 - 11, B1, 5.2, "#ead8b2", floors=2, depth=base - 8, windows="#6a4a30", cols=5); g.box(A0, A0 + 4, B0 + 9, B1 - 11, 3.6, "#e2cda4", floors=1, depth=base - 6)
    g.box(A1 - .8, A1, B0 + 9, B1 - 11, 1.3, "#d9c094", depth=base + 2); m = (B0 + B1) / 2; pool = [g.at(A0 + 7, m - 3), g.at(A0 + 7, m + 3), g.at(A0 + 10, m + 3), g.at(A0 + 10, m - 3)]
    g.add(base - 5, lambda: [g.flat(A0 + 4, A1 - .8, B0 + 9, B1 - 11, "#efe3c8"), g.poly(pool, "#4fb3c0", "#fff")])
    for a, b in ((A0 + 6, m + 4.4), (A0 + 11.5, m + 4), (A0 + 11.5, m - 3.6), (A0 + 6, m - 4)): g.tree(a, b, 1.3, PALM, base - 1)
    tower(A0 + 3, B1 - 3, 5.2, base - 7, 3.6); tower(A1 - 3, B0 + 6, 4.4, base + 15)
    g.pin("ch5_dubai_guest", A1 - 6.6, B0 + 2.6, 4.4); g.pin("ch5_dubai_taiyo", A1 - 3.6, m, 0); g.pin("ch5_dubai_sheikh", A1 - 5.0, B1 - 4.6, 4.6)
    # 宿: 中庭を囲む2階建て。右の端に低いロビーの棟
    A0, A1, B0, B1 = cell(*INN); g.flat(A0, A1, B0, B1, "#d9cbb0"); base = (A0 + A1 - B0 - B1) / 2
    g.box(A0 + .4, A1 - 5, B1 - 5, B1 - .4, 4.6, "#e8d8b4", floors=2, depth=base - 4, windows="#6a4a30"); g.box(A0 + .4, A1 - .4, B0 + .4, B1 - 6, 4.8, "#e2c898", floors=2, depth=base, windows="#ffd98a", cols=5); g.box(A1 - 5, A1 - .4, B1 - 5.4, B1 - .4, 2.4, "#4f8a72", floors=1, depth=base - 1, windows="#ffd98a"); tower(A0 + 4, B1 - 3, 4.6, base - 3)
    g.pin("ch4_dubai_inn", A1 - 7, B0 + 2.6, 4.8); g.pin("ch4_dubai_naru", A1 - 1.4, B1 - 1.6, 2.4)
    # モスク: 大きな丸屋根と、細い塔
    A0, A1, B0, B1 = cell(*MOSQUE); g.flat(A0, A1, B0, B1, "#e2d5ba"); base = (A0 + A1 - B0 - B1) / 2
    g.box(A0 + 1, A1 - 4, B0 + 3, B1 - 1, 3.6, "#efe3c6", floors=1, depth=base, windows="#7a5a3a", cols=6); g.drum((A0 + A1 - 3) / 2, (B0 + B1 + 2) / 2, 3.6, 1.2, "#e6d3a6", base + .1, z=3.6, cap=3.4); g.box(A1 - 3.4, A1 - 1.6, B0 + 1.4, B0 + 3.2, 10.0, "#efe3c6", floors=5, depth=base + 1, windows="#7a5a3a", cols=1); g.drum(A1 - 2.5, B0 + 2.3, .8, .8, "#e6d3a6", base + 1.1, z=10, cap=1.0)
    g.pin("ch4_dubai_mosque", A1 - 4.6, (B0 + B1) / 2 - 1.4, 2.2)
    # 高い塔（段々に細くなる）と、海に建つ帆の形のホテル
    A0, A1, B0, B1 = cell(*TALL); g.flat(A0, A1, B0, B1, "#e2ddd0"); a, b, z = (A0 + A1) / 2, (B0 + B1) / 2, 0
    for r, h in ((5.0, 3), (3.8, 5), (2.9, 5), (2.0, 4), (1.2, 4), (.4, 4)): g.drum(a, b, r, h, "#c4d6e0", a - b + z * .01, z=z); z += h
    for e in ((A0 + 1, B0 + 1), (A1 - 1, B0 + 1), (A1 - 1, B1 - 1)): g.tree(*e, 1.0, PALM)
    a, b = -6.5, 4.05 * P; x, y = g.at(a, b); g.add(-60, lambda: (g.oval(x, y, 6.2, 3.6, "#e2d5ba", "#b8a888"), g.poly([(x - 3.6, y), (x - 2.8, y - 15.5)] + [(x - 2.8 + 6.2 * math.sin(t * math.pi / 16), y - 15.5 * math.cos(t * math.pi / 16)) for t in range(9)], "#eef3f6", "#6f8ea0"), g.poly([(x - 3.6, y), (x - 2.8, y - 15.5), (x - 2.2, y)], "#6f9fc0", "#6f8ea0")))
    # 龍々水煙館・Dr.fookah・カフェは block が建てる。Dr.fookah の店先の広場
    A0, A1, B0, B1 = cell(*PLAZA); g.flat(A0, A1, B0, B1, "#ece0c6"); g.pin("camel_meeting", A0 + 5.6, (B0 + B1) / 2 + 1, 0)
    for a in (A0 + 1.2, A1 - 1.2):
        for b in (B0 + 1.2, (B0 + B1) / 2, B1 - 1.2): g.tree(a, b, 1.2, PALM)
    fx, fy = g.at(A0 + 9.5, (B0 + B1) / 2); g.add(A0 + 9 - (B0 + B1) / 2, lambda: (g.oval(fx, fy, 2.2, 1.4, "#d9cbb0", "#8a7a5a"), g.oval(fx, fy, 1.6, 1.0, "#4fb3c0")))
    # 砂漠ツアーの窓口（砂漠へ出る道の手前）と、路地裏のカフェ
    A0, A1, B0, B1 = cell(*DESK); g.flat(A0, A1, B0, B1, "#d9cbb0"); base = (A0 + A1 - B0 - B1) / 2
    g.box(A0 + .4, A0 + 7.0, B1 - 6, B1 - .4, 3.4, "#e2cda4", floors=2, depth=base - 5); g.box(A0 + .6, A0 + 7.2, B0 + 2.2, B0 + 8.8, 3.4, "#d98a4a", floors=1, depth=base, windows="#ffd98a"); g.pin("ch4_dubai_tour_desk", A0 + 3.4, B0 + 6.4, 3.4)
    g.box(A0 + 8.2, A1 - .4, B0 + 7, B1 - .4, 3.0, "#eadcc0", floors=1, depth=base + 1)
    for n in range(2): g.box(A0 + 9 + n * 3, A0 + 10.6 + n * 3, B0 + 1.6, B0 + 4.8, 1.2, ["#efe9dc", "#b88a54"][n], depth=base + 4 + n)
    A0, A1, B0, B1 = cell(*ALLEY); g.flat(A0, A1, B0, B1, "#d9cbb0"); base = (A0 + A1 - B0 - B1) / 2
    g.box(A0 + .4, A0 + 7.0, B0 + 4.6, B0 + 11.2, 3.6, "#b8743c", floors=2, depth=base, windows="#ffd98a"); g.pin("ch4_dubai_alley", A0 + 3.7, B0 + 7.9, 3.6)
    for k, (a, a2, b, b2, h, c) in enumerate([(A0 + .4, A0 + 7, B1 - 3.6, B1 - .4, 3.0, SAND[0]), (A0 + 8.2, A1 - .4, B1 - 7, B1 - .4, 2.8, SAND[2]), (A0 + .4, A0 + 7, B0 + .4, B0 + 3.6, 2.0, SAND[1]), (A0 + 8.2, A1 - .4, B0 + .4, B1 - 8.2, 2.6, SAND[3])]): g.box(a, a2, b, b2, h, c, floors=1, depth=base + (-2, -1, 1, 2)[k])
    # 大会会場（大きな丸屋根のホール）と、道を挟んだ前庭の FESTA の出張ブース
    A0, A1, B0, B1 = cell(*VENUE); g.flat(A0, A1, B0, B1, "#e2d5ba"); base = (A0 + A1 - B0 - B1) / 2; g.box(A0 + .6, A1 - .6, B0 + .6, B1 - .6, 3.8, "#efe6d2", floors=1, depth=base, windows="#c99a4a", cols=8); g.drum((A0 + A1) / 2, (B0 + B1) / 2, 6.2, 1.0, "#d8b468", base + .1, z=3.8, cap=3.4); g.pin("ch4_dubai_practice", A1 - 4.8, B0 + 5.2, 4.6)
    A0, _, B0, _ = cell(*FESTA[0]); _, A1, _, B1 = cell(*FESTA[1]); g.flat(A0, A1, B0, B1, "#ece0c6")
    g.box(A0 + 2.4, A0 + 9.0, B0 + 6, B0 + 12.6, 2.8, "#3f8a4e", floors=1, depth=A0 - B0, windows="#ffd98a"); g.hip(A0 + 1.8, A0 + 9.6, B0 + 5.4, B0 + 13.2, 2.8, 1.8, 3.4, "#e8c23a", A0 - B0 + .1); g.pin("ch4_dubai_festa", A0 + 5.7, B0 + 9.3, 4.2)
    for n in range(4): g.hip(A0 + 3, A0 + 6, B0 + 17 + n * 4, B0 + 20 + n * 4, 1.4, 1.4, 1.5, "#f6f2e6", A0 - B0 - 12 - n * 4)
    for b in (B0 + 1.4, B0 + 15, B1 - 2): g.tree(A0 + 1.4, b, 1.2, PALM); g.tree(A1 - 1.2, b, 1.2, PALM)
    # 空港: カフェの奥の長いターミナル・管制塔・飛行機
    A0, A1, B0, _ = cell(0, 2); B1 = 4 * P; b0 = P + 9.4; g.flat(A0, 3 * P, 2 * P + 1, 4 * P, "#c6c8ca"); g.flat(P + STREET, 3 * P, P + STREET, 4 * P, "#c6c8ca")
    g.box(A0 + 3, A1, b0, B1, 3.2, "#eef2f4", floors=1, depth=A0 + 7 - b0 - 9, windows="#6fa8c8", cols=16); g.barrel(A0 + 2.4, A1 + .4, b0 - .4, B1, 3.2, 1.8, "#dfe8ee", A0 + 7 - b0 - 8.9, axis="b"); g.pin("ch5_dubai_home", A0 + 9, b0 + 1.6, 4.6)
    g.box(A0 + .4, A0 + 2, b0 + 1, b0 + 2.6, 8.5, "#eef2f4", floors=0, depth=A0 - b0 - 9); g.drum(A0 + 1.2, b0 + 1.8, 1.7, 1.4, "#6fa8c8", A0 - b0 - 8, z=8.5)
    for a, b in ((P + 9, P + 12), (P + 9, P + 26)):
        g.flat(a - 6, a + 6, b - .8, b + .8, "#fafafa", 1.2, "#888"); g.poly([g.at(a - 1, b - 6, 1.2), g.at(a + 1.4, b - .6, 1.2), g.at(a + 1.4, b + .6, 1.2), g.at(a - 1, b + 6, 1.2), g.at(a - 2, b, 1.2)], "#e8ecef", "#888")
    # 左下の角の砂漠: 道の先が砂丘、右がラクダのレース場
    e = -2 * P - STREET; g.flat(-STREET, 140, -160, e, "#e8c078")
    for a, b, r in ((6, e - 9, 5), (1, e - 15, 6), (12, e - 22, 7), (22, e - 30, 8)): x0, y0 = g.at(a, b); g.oval(x0, y0, r, r * .42, "#f0cf90", "#d2a45c", 3)
    g.flat(1.0, 3.4, e - 5, e, "#a9a49a"); g.box(1.2, 3.0, e - 3.8, e - 1.2, 1.2, "#efe9dc", depth=100); g.pin("ch4_dubai_dunes", 1.8, e - 1.8, 0)
    g.flat(10, 60, e - 13, e - 3.4, "#d9a860", line="#fff"); g.flat(13, 60, e - 10.4, e - 6, "#e8c078", line="#fff"); g.box(12.6, 21, e - 2.6, e - .6, 1.8, "#f2ede0", floors=1, depth=101, windows="#8a6a48", cols=8); g.box(12.2, 21.4, e - 3.0, e - .2, .3, "#d9583f", z=2.8, depth=101.1); g.pin("camel_game", 17.8, e - 1.6, 2.6)
    g.save("dubai")


if __name__ == "__main__":
    main()
