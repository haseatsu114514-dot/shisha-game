#!/usr/bin/env python3
"""柚ヶ谷（第2・5章）の下絵。渋谷と名駅を合わせた大きな駅の街。駅裏（線路の向こう）に銭湯とボドゲカフェ、駅前に大きな交差点と高いビル。

県大会ホールと C.STATION は同じ建物の別階、侠煙堂は大通りから一本入った路地の雑居ビル2階（外階段）。
"""
from iso import Iso, SIDE

P, STREET, AVENUE = 17.8, 1.3, 2.7
ga = lambda i: AVENUE if i == 0 else 1.6 if i == -1 else STREET         # i == 0 は駅前の広場の先の大通り
gb = lambda j: AVENUE if j == 1 else STREET                              # j == 1 は駅から右下へ伸びる大通り
SHOPS = {
    "ch2_aquarium": (-2, -1, 6.4, "#6fb4d8"), "ch2_shop": (0, 0, 5.4, "#e9e4da"), "ch2_ageha": (0, 1, 5.0, "#f29cbc"),
    "ch2_kumicho": (1, 0, 5.4, "#d8c9a8"), "ch2_rei": (0, -1, 4.8, "#3a3036"), "rojiura_cinema": (0, -2, 4.6, "#7d4a3c"),
    "ch5_lab": (1, -1, 4.6, "#cfe0ea"), "trpg_bar": (-3, 1, 4.6, "#8a4a38"),
}
SENTO, PLAZA, COMPLEX, TOWERS, MALL = (-3, 0), (-1, 0), ((-1, 1), (-1, 2)), (-2, 2), (0, 2)


def main():
    g = Iso(5961, oy=56, walls=["#d9d3c7", "#cfd2d6", "#c4b8a6", "#dcdad4", "#b9c1c9", "#cdbba6", "#c08a72"]); taken = {(i, j): k for k, (i, j, *_) in SHOPS.items()}
    rail = -2 * P + 3.0
    for i in range(-8, 8):
        for j in range(-8, 9):
            A0, A1, B0, B1 = i * P + ga(i), (i + 1) * P - ga(i + 1), j * P + gb(j), (j + 1) * P - gb(j + 1)
            if i == -2: A0 = rail + 3.4                                     # 線路のすぐ手前の、奥行きの浅い街区
            x, y = g.at((A0 + A1) / 2, (B0 + B1) / 2)
            if not (-20 < x < 120 and -18 < y < 128): continue
            if (i, j) in ((-2, 0), (-2, 1), SENTO, PLAZA, TOWERS, MALL, *COMPLEX): continue
            front = any((i - p, j + q) in taken or (i - p, j + q) in (COMPLEX[0], PLAZA) for p, q in ((1, 0), (0, 1), (1, 1)))
            shop = (k := taken.get((i, j))) and (k, *SHOPS[k][2:]); down = i >= -1 and j >= 1 or j >= 2      # 右上は高いビルの並ぶ繁華街
            g.block(A0, A1, B0, B1, (6.0, 12.0) if down else (3.0, 6.0), low=3.9 if front else None, shop=shop, big=.55 if down else .12, houses=0 if down else .22, lot=.1, windows="#5f7f9e" if down else "#5f6f86",
                    walls=["#dfe3e8", "#c9d3dd", "#e8e4dc", "#b7c6d4"] if down else None)
    g.rail(rail, -110, 100, train=((-52, 4, "#4fa3a8"),))
    # 駅: ガラスのかまぼこ屋根の大きな駅舎と、左右に伸びる低い駅ビル
    a0, a1 = rail + 3.0, -P - 2.0
    g.flat(rail + 2.6, -P - 1.6, 1.3, 2 * P - 1.3, "#d6d2c9")
    g.box(a0, a1, 2.0, 2 * P - 2.0, 4.0, "#cfd8de", floors=2, depth=a0 - P, windows="#8fc4dc", cols=9)
    g.barrel(a0 - 1.0, a1 + 1.4, P - 7.5, P + 6.0, 2.6, 6.2, "#9fd4ea", a0 - P + .5); g.pin("station", a1, P - .8, 5.0)
    # 駅前広場
    A0, A1, B0, B1 = -P + 1.6, -AVENUE, STREET, P - AVENUE
    g.flat(A0, A1, B0, B1, "#ddd8cd")
    for a, b in ((A0 + 2, B0 + 2), (A0 + 2, B1 - 2), (A1 - 2, B0 + 2), (A1 - 2, B1 - 2), (A0 + 7, B0 + 2)): g.tree(a, b, 1.3)
    # C.STATION と県大会ホール（同じ建物。左の低いガラスの棟が C.STATION、右がかまぼこ屋根のホール）と、駅から渡る歩道橋
    A0, A1, B0, B1 = -P + 1.9, -AVENUE - .3, P + AVENUE + .3, 3 * P - STREET - .3; m = 2 * P - 1.5
    g.flat(A0 - .3, A1 + .3, B0 - .3, B1 + .3, "#c9c6bf")
    g.box(A0, A1, B0, B1, 4.6, "#d5e6ec", floors=3, depth=-P * 2.4, windows="#7fc4cf", cols=9)
    g.barrel(A0 + .8, A1 + .2, m + 1.0, B1 - .6, 4.6, 4.2, "#b9dcea", -P * 2.4 + .1); g.box(A0 + 1, A1 - 3, B0 + 1.2, m - .6, 1.6, "#e9eef0", z=4.6, depth=-P * 2.4 + .1)
    g.pin("ch2_c_station", A1 - 4.0, B0 + 5.0, 5.4); g.pin("ch2_tournament_hall", (A0 + A1) / 2, (m + B1) / 2, 8.4)
    g.box(-P - 3.0, -P - 1.4, P + 6, P + 12, .7, "#e6e6e2", z=3.0, depth=-P * 2.1); g.box(-P - 1.4, -P + 2.0, P + 10, P + 12, .7, "#e6e6e2", z=3.0, depth=-P * 2.1 + .1)
    # 駅の右の2本のタワー（角いガラスのタワーと丸いタワー）
    A0, B0, B1 = rail + 3.4, 2 * P + 1.6, 3 * P - 1.6; g.flat(A0, -P - 1.6, B0, B1, "#c9c6bf"); base = A0 - 2.5 * P
    g.box(A0, -P - 2.0, B0, B1, 4.0, "#dfe6ea", floors=2, depth=base, windows="#8fc4dc", cols=6); g.box(A0 + .8, A0 + 7.4, B0 + 7.6, B1 - .4, 15.0, "#8fbcd6", z=4, floors=10, depth=base + .1, windows="#cfe6f2"); g.drum(A0 + 4.4, B0 + 3.6, 3.4, 11.0, "#a8d0e2", base + .2, z=4)
    # 交差点の角の、角の丸い商業ビル（大きな画面が壁に付く）
    A0, A1, B0, B1 = AVENUE, P - STREET, 2 * P + STREET, 3 * P - STREET; g.flat(A0, A1, B0, B1, "#c9c6bf")
    g.box(A0 + .4, A1 - .4, B0 + .4, B1 - .4, 9.0, "#eee9e2", floors=5, windows="#f3cfa0", cols=6, depth=A0 - 2.5 * P + 8); screen = [g.at(A1 - .3, B0 + 3, 3.4), g.at(A1 - .3, B0 + 10, 3.4), g.at(A1 - .3, B0 + 10, 8), g.at(A1 - .3, B0 + 3, 8)]; g.add(A0 - 2.5 * P + 8.1, lambda: g.poly(screen, "#c78fe0", "#333"))
    g.zebra(0, P, AVENUE + .9, AVENUE)
    # 駅裏の銭湯: 瓦屋根の大きな木造の湯屋、露天風呂の庭、煙突
    A0, A1, B0, B1 = -3 * P + STREET, -2 * P - STREET, STREET, P - STREET; g.flat(A0, A1, B0, B1, "#cfc6b4"); base = (A0 + A1 - B0 - B1) / 2
    g.flat(A0 + .6, A0 + 5.0, B0 + .6, B1 - .6, "#8fb06e"); bath = g.at(A0 + 2.8, (B0 + B1) / 2); g.add(base - 3, lambda: g.oval(*bath, 2.6, 1.6, "#8fd0dc", "#777"))
    g.box(A0 + 5.6, A1 - .8, B0 + 1.0, B1 - 1.0, 2.4, "#a87848", depth=base, floors=1); g.hip(A0 + 4.8, A1, B0 + .2, B1 - .2, 2.4, 2.4, 3.6, "#5a6472", base + .1); g.box(A0 + 1.0, A0 + 2.2, B1 - 2.4, B1 - 1.2, 8.5, "#b86a4a", depth=base - 6)
    g.pin("ch2_sento", (A0 + 4.8 + A1) / 2, (B0 + B1) / 2, 4.4)
    for n in range(-6, 8):
        if n % 3: g.tree(n * P / 3, P, .8); g.tree(0, n * P / 3 - 3, .8)
    g.save("yuzugaya")


if __name__ == "__main__":
    main()
