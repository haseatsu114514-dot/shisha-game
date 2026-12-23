#!/usr/bin/env python3
"""東京（第3・5章）の下絵。れんがのアーチの高架が右下へまっすぐ通り、左上に東京駅と駅前広場、高架ぞいに池の公園。季節は秋（いちょう・もみじ）。

mukai と奥の部屋・屋根裏は同じ木造の長い建物。ジムは高架下。雲窯は公園へ抜ける通り、配送車は東京店の裏の置き場、空港バスは駅前広場。
"""
from iso import Iso, SIDE

P, STREET, AVENUE = 17.8, 1.3, 2.6
ga = lambda i: AVENUE if i == -1 else STREET            # 駅前広場の右を通る大通り
gb = lambda j: 1.7 if j == 0 else STREET
SHOPS = {
    "shop": (-3, 0, 4.6, "#e9e4da"), "saku": (-1, 0, 4.8, "#4c5158"), "kumogama": (0, 0, 3.2, "#c8a27c"), "volk": (1, 0, 5.0, "#33363c"),
    "steve": (0, -1, 4.8, "#d9b066"), "club": (0, -2, 5.0, "#4a4450"),
}
RAIL, STATION, PLAZA, PARK, MUKAI, YARD = 2 * P - .6, ((-3, 1), (-2, 1)), (-2, 0), ((-1, 1), (0, 1)), (-1, -2), (-2, -1)
GINKGO, MAPLE = "#e8b83a", "#c8502e"


def main():
    g = Iso(5962, oy=56, walls=["#d9d3c7", "#cfd2d6", "#c4b8a6", "#dcdad4", "#b9c1c9", "#cdbba6", "#b8735c", "#e6e1d6"]); taken = {(i, j): k for k, (i, j, *_) in SHOPS.items()}
    for i in range(-8, 8):
        for j in range(-8, 9):
            A0, A1, B0, B1 = i * P + ga(i), (i + 1) * P - ga(i + 1), j * P + gb(j), (j + 1) * P - gb(j + 1)
            if j == 1: B1 = RAIL - 7.0                                   # 高架の手前に、アーチの店が見える通りを残す
            if j == 2: B0 = RAIL + 4.0
            x, y = g.at((A0 + A1) / 2, (B0 + B1) / 2)
            if not (-20 < x < 120 and -18 < y < 128) or (i, j) in (*STATION, PLAZA, *PARK, MUKAI): continue
            front = any((i - p, j + q) in taken or (i - p, j + q) in (*STATION, *PARK, MUKAI, YARD) for p, q in ((1, 0), (0, 1), (1, 1)))
            shop = (k := taken.get((i, j))) and (k, *SHOPS[k][2:]); down = j >= 2
            if (i, j) == YARD:      # 東京店の裏の、配送車の置き場
                g.flat(A0, A1, B0, B1, "#9a9ea4"); base = (A0 + A1 - B0 - B1) / 2
                g.box(A0 + .4, A0 + 5.4, B0 + .4, B1 - .4, 3.4, "#cfd2d6", floors=2, depth=base - 8); g.box(A0 + 6, A1 - .4, B1 - 5.4, B1 - .4, 3.0, "#d9d3c7", floors=2, depth=base - 7)
                g.box(A1 - 7.4, A1 - 3.4, B0 + 3.2, B0 + 5.8, 2.2, "#f1efe8", z=.5, depth=base + 2); g.box(A1 - 3.3, A1 - 1.5, B0 + 3.2, B0 + 5.8, 1.7, "#3f9f8e", z=.5, depth=base + 2.1); g.pin("home", A1 - 5.0, B0 + 4.5, 2.7); continue
            g.block(A0, A1, B0, B1, (7.0, 13.0) if down else (3.0, 5.8), low=2.4 if j == 1 else 3.7 if front else None, shop=shop, big=.55 if down else .1, houses=0 if down else .4 if j < -1 else .25, lot=.12,
                    windows="#5f7f9e" if down else "#5f6f86", walls=["#dfe3e8", "#c9d3dd", "#e8e4dc", "#b7c6d4", "#d8c3b0"] if down else None)
    g.viaduct(RAIL, -110, 100, train=((8, 5, "#7fb24f"),), door=(-11.5,)); g.pin("gym", -11, RAIL - 1.5, 3.4)
    # 東京駅: 赤れんがと白い石の長い駅舎。中央に大きな半円の窓、正面に黒い庇
    b0, b1 = P + 9.0, RAIL - 2.8; A0, A1 = -3 * P + 2.2, -P - 3.4; g.flat(A0 - 1, A1 + 1, P + 1.6, b1, "#d6d2c9"); w = (A1 - A0 - 9) / 4
    for k in range(4):
        a = A0 + k * w + (9 if k > 1 else 0); d = a + w / 2 - (b0 + b1) / 2
        g.box(a, a + w, b0, b1, 4.2, "#b8573f", floors=2, windows="#f3e6cf", depth=d); g.hip(a, a + w, b0, b1, 4.2, 1.6, 2.4, "#5a6068", d + .1) if k in (0, 3) else g.box(a, a + w, b0 + .8, b1, .8, "#5a6068", z=4.2, depth=d + .1)
        g.box(a, a + w, b0 - 1.8, b0, .3, "#3c4046", z=1.7, depth=d + .2)
    m = A0 + 2 * w; d = m + 4.5 - (b0 + b1) / 2; g.box(m, m + 9, b0 - .8, b1, 4.6, "#e6dccb", floors=2, windows="#8a6a50", depth=d + .3); g.barrel(m + .3, m + 8.7, b0 - .8, b1, 4.6, 3.4, "#7f8a94", d + .4, axis="b"); g.box(m - .4, m + 9.4, b0 - 2.8, b0 - .8, .3, "#3c4046", z=1.7, depth=d + .5)
    # 駅前広場と空港バス
    A0, A1, B0, B1 = -2 * P + STREET, -P - AVENUE, 1.7, P + 6.0; g.flat(A0, A1, B0, B1, "#ddd8cd"); g.flat(A0 + 1, A1 - 1, B0 + 1, B0 + 7, "#8d929a")
    d = (A0 + A1) / 2 - 5; g.box(A0 + 3.0, A0 + 10.0, B0 + 3.4, B0 + 5.6, 2.0, "#f0f2f4", z=.4, depth=d, floors=1, windows="#4a7fb0", cols=7); g.pin("ch5_to_dubai", A0 + 6.5, B0 + 4.5, 2.4)
    for a, b in ((A0 + 1.5, B0 + 9.5), (A0 + 6, B0 + 9.5), (A1 - 1.5, B0 + 9.5), (A1 - 1.5, B0 + 14), (A0 + 1.5, B0 + 14)): g.tree(a, b, 1.3, GINKGO)
    # 池の公園: 高架ぞいの2街区。左に並木とベンチの広場、右に池と、橋で渡る弁天堂
    A0, A1, B0, B1 = -P + AVENUE, P - STREET, P + STREET, RAIL - 5.4; g.flat(A0, A1, B0, B1, "#a9b06a"); g.flat(A0, A1, B0 + 3.4, B0 + 5.0, "#dccaa4"); g.flat(A0 + 7, A0 + 8.8, B0, B1, "#dccaa4")
    g.flat(A0 + 10.5, A1 - 1.6, B0 + .8, B1 - .8, "#e6dcc4"); g.flat(A0 + 11.1, A1 - 2.2, B0 + 1.4, B1 - 1.4, "#4f9fa8"); m, q = A1 - 9.0, (B0 + B1) / 2
    g.flat(m - 2.6, m + 2.6, q - 2.4, q + 2.4, "#9a6a44", .5); g.box(m - 1.8, m + 1.8, q - 1.6, q + 1.6, 1.8, "#a8543a", z=.5, depth=m - q + 1); g.hip(m - 2.8, m + 2.8, q - 2.6, q + 2.6, 2.3, 1.8, 2.2, "#5a6068", m - q + 1.1); g.box(m - .7, m + .7, B0 + .8, q - 2.4, .3, "#9a6a44", z=.4, depth=m - q + 1.2)
    g.pin("shrine", m, q, 4.0); g.pin("park", A0 + 8.0, B0 + 1.9, 0)
    for k, (a, b) in enumerate([(A0 + 1.5, B0 + 1.2), (A0 + 5, B0 + 1.2), (A0 + 1.5, B0 + 7), (A0 + 5, B0 + 7.6), (A0 + 2.5, B1 - 1), (A0 + 9.6, B1 - 1), (A0 + 9.6, B0 + 1.2), (A1 - .8, B0 + 1), (A1 - .8, B1 - 1), (A1 - .8, q), (A0 + 15, B1 - .3), (A0 + 20, B1 - .3), (A0 + 25, B1 - .3)]): g.tree(a, b, 1.35, (GINKGO, MAPLE, "#d98a34")[k % 3])
    # mukai: 1街区を通しで使う、瓦屋根の古い木造の店。奥の端だけ、屋根裏のある一段高い棟
    A0, A1, B0, B1 = -P + AVENUE, -STREET, -2 * P + STREET, -P - STREET; g.flat(A0, A1, B0, B1, "#c9c6bf"); base = (A0 + A1 - B0 - B1) / 2; a = A1 - 7.6
    g.box(A0 + .3, a - 1.6, B0 + .3, B0 + 6.8, 3.4, "#cfd2d6", floors=2, depth=base - 6); g.box(A0 + .3, a - 1.6, B0 + 7.2, B1 - .3, 4.4, "#c4b8a6", floors=3, depth=base - 9)
    g.house(a, A1 - .3, B1 - 6.0, B1 - .3, 5.0, base + 1, roof="#4f5a68", wall="#d8cdb8", floors=2, rise=2.0); g.house(a, A1 - .3, B0 + .3, B1 - 6.0, 3.0, base + 2, roof="#4f5a68", wall="#d8cdb8", floors=2, rise=1.7)
    g.pin("mukai", (a + A1) / 2 + .6, B0 + 1.0, 3.0); g.pin("attic", (a + A1) / 2, B1 - 2.6, 6.8); g.pin("saku", -5.4, 4.4, 4.2)
    for n in range(-9, 10):
        g.tree(-P, n * P / 3 + 2, .85, GINKGO) if not RAIL - 4 < n * P / 3 + 2 < RAIL + 4 else None
        if n % 3: g.tree(n * P / 3, 0, .8, GINKGO)
    g.save("tokyo")


if __name__ == "__main__":
    main()
