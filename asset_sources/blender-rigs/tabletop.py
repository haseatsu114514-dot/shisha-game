"""Compact table model. Proportions and finishes from the supplied photo 5.
docs/shisha_reference.md §4.2. The rim and the stem meet at h, the tray sits at t.
人物　なし
場面　家の卓上台。水入れはボトルのみ。提供時は組み上げた台
台　　青い型吹きガラスと銀色の短い軸。パッキンと側面ポートは本体と共通
HMD　 提供時のみ、選択したハガルの口に対応するヒーマネを載せる
炭　　提供時、ヒーマネの中に収める
ホース 右ポートから奥を回り手前のハンドルまで1本
吸い口 チップなし
構図　正面から10度俯瞰。受け皿の拡大のみ32度
"""
from math import cos, sin, tau

from render import band, lathe, mesh, rim


def bottle(h, crystal, foot):
    # Height, outer radius, depth of each flute (cm). The pressed channels
    # fade into a smooth collar and heel. The inner wall is added in render.py.
    rows = [
        (0, .01, 0), (0, 4.83, 0), (.06, 5.25, 0), (.18, 5.66, 0),
        (.32, 5.78, .012), (.52, 5.8, .022), (.68, 5.75, .036),
        (.79, 5.72, .068), (1.1, 5.78, .13), (1.6, 5.9, .17),
        (2.5, 6.13, .2), (3.63, 6.45, .22), (4.8, 6.75, .23),
        (5.72, 6.92, .23), (6.56, 6.98, .23), (7.18, 6.97, .23),
        (7.75, 6.91, .23), (8.24, 6.79, .225), (8.62, 6.59, .22),
        (8.99, 6.27, .21), (9.31, 5.84, .19), (9.57, 5.32, .16),
        (9.79, 4.71, .13), (9.95, 4.07, .092), (10.07, 3.53, .022),
        (10.15, 3.41, 0), (10.26, 3.39, 0), (10.34, 3.47, 0),
        (10.41, 3.62, 0), (10.52, 3.67, 0), (10.65, 3.58, 0), (h, 3.48, 0),
    ]
    ribs = 24
    n = ribs * 12
    vertices, faces = [], []
    for i, (z, radius, depth) in enumerate(rows):
        for j in range(n):
            a = tau * j / n
            groove = (.5 - .5 * cos(ribs * a))**2
            r = radius - depth * groove
            vertices.append((r * cos(a), r * sin(a), z))
            if i:
                p, q = (i - 1) * n + j, (i - 1) * n + (j + 1) % n
                faces.append((p, q, q + n, p + n))
    mesh("Cobalt glass", vertices, faces, crystal)
    lathe("Glass heel", [(.04, .01), (.04, 5.3), (.14, 5.58), (.33, 5.68),
                         (.6, 5.57), (.74, 5.09), (.79, 4.41), (.8, .01)], foot, n=144)


def stem(h, t, metal, dark, accent):
    # The bell of the hub narrows into two opposing turned silver pinches.
    base = h + 4.86
    profile = [
        (0, 1.92), (.18, 1.9), (.41, 1.71), (.66, 1.41), (.96, 1.19),
        (1.27, 1.08), (1.76, 1.06), (2.18, 1.12), (2.46, 1.27),
        (3.67, 2.18), (3.94, 2.31), (4.19, 2.34), (4.5, 2.28),
        (4.91, 2.1), (6.46, 1.22), (6.82, 1.11), (7.26, 1.07),
        (7.59, 1.13), (7.89, 1.29), (9.02, 2.11), (9.36, 2.22),
        (9.7, 2.18), (9.98, 1.98), (10.24, 1.54), (10.55, 1.36),
        (10.76, 1.34), (10.94, 1.45), (11.15, 1.8), (11.21, 1.99),
        (11.41, 2.03), (11.64, 2), (11.75, 1.6), (12.12, 1.52),
        (12.36, 1.64), (12.79, 2.11), (13.21, 2.4), (13.53, 2.54),
    ]
    lathe("Turned silver", [(base + (t - base) * z / 13.75, r) for z, r in profile], metal, n=128)


def tray(z, metal, dark, accent, *, bare=False):
    # Pressed sheet with a flat floor, a rounded transition and a rolled lip.
    section = [
        (-.34, .01), (-.34, 4.99), (-.33, 5.68), (-.27, 6.08), (-.16, 6.34),
        (.04, 6.54), (.44, 6.75), (1.21, 7.07), (1.42, 7.21), (1.57, 7.49),
        (1.64, 7.62), (1.72, 7.64), (1.79, 7.58), (1.79, 7.42),
        (1.68, 7.13), (1.51, 6.96), (.48, 6.44), (.23, 6.25),
        (.08, 5.95), (.02, 5.63), (0, 4.9), (0, .01),
    ]
    lathe("Ash tray", [(z + dz, r) for dz, r in section], metal, n=192)
    band(z, 1.9, .42, metal, "Bowl seat")
    band(z + .36, 1.38, .9, metal, "Adapter")
    rim(z + .48, 1.35, .057, metal)
    lathe("Grommet", [(z + 1, 1.31), (z + 1.3, 1.31), (z + 3.77, .91),
                      (z + 3.83, .8), (z + 3.83, .55), (z + 1, .55)], dark)
