"""大会公式の銀台。第1章の原画 home-rigs-issue638 / tournament-v3 と
docs/shisha_reference.md §4、stand-russian-03・stand-glassBase-smoke-01 を参照。
人物なし。大会・装備では差し口まで、水入れでは口金を残す。提供時だけ
ハガル、炭入りHMD、右側ポートにつながるホースとチップなしの吸い口を組む。
正面10度、皿の拡大は32度。単位はcm。カメラと水面は render.py と共通。
"""
from itertools import pairwise
from math import cos, pi, sin, sqrt, tau

from render import band, cable, finish, lathe, mesh, mount, rim

# The neck, thick foot and bell share one contour. The water layer follows its inside.
BELL = [
    (.14, 7.54), (.24, 8.04), (.41, 8.43), (.66, 8.74), (.94, 8.95),
    (1.26, 9.06), (1.60, 9.06), (1.85, 8.98), (2.09, 8.79), (2.34, 8.48),
    (2.86, 7.95), (3.24, 7.59), (3.66, 7.25), (4.26, 6.92), (4.86, 6.64),
    (5.48, 6.43), (6.3, 6.26), (7.34, 6.16), (9.2, 6.11), (10.18, 6.04),
    (11.03, 5.85), (11.75, 5.56), (12.48, 5.14), (13.35, 4.46), (14.36, 3.59),
    (15.12, 3.08), (15.88, 2.78), (16.61, 2.60), (17.52, 2.54), (19.04, 2.53),
    (19.64, 2.65), (20.45, 2.76), (21.45, 2.76), (21.65, 2.83),
]


def radius(z):
    for (a, x), (b, y) in pairwise(BELL):
        if z <= b:
            return x + (z - a) * (y - x) / (b - a)
    return BELL[-1][1]


def silver():
    from trays import brushed
    metal = finish("Sterling · burnished", "cdd2d8", .98, .18)
    brushed(metal, 0, polished=True)
    return metal


def glasswork(crystal, foot, gold):
    tree = crystal.node_tree
    bs = tree.nodes["Principled BSDF"]
    bs.inputs["Roughness"].default_value = .105
    bs.inputs["Transmission Weight"].default_value = .26
    ink = finish("Black vitreous enamel", "201d25", .34, .32)
    lathe("Bell · clear blown glass", [(.14, .02), *BELL], crystal, n=192)
    lathe("Thick optical foot", [(.16, .02), (.16, 7.72), (.32, 8.14), (.61, 8.55),
          (1.04, 8.76), (1.58, 8.72), (1.97, 8.48), (2.22, 7.98), (2.26, .01)],
          foot, n=192, flutes=32, depth=.018, twist=.34)
    rim(.51, 8.45, .168, foot)
    rim(1.79, 8.96, .147, foot)
    lathe("Black ribbon", [(z, radius(z) + .055) for z in (2.12, 2.34, 2.86, 2.99)], ink)
    for z, width in [(2.08, .105), (2.25, .045), (2.95, .098), (3.19, .055)]:
        rim(z, radius(z) + .08, width, gold)

    # Interpolate the original asymmetrical gold scrolls in angle/height,
    # then wrap them onto the bell. The stem stays visible between the two plumes.
    def position(angle, z, offset):
        r = radius(z) + offset
        return r * sin(angle), -r * cos(angle), z

    def point(curve, t):
        u = 1 - t
        return tuple(u**3*a + 3*u*u*t*b + 3*u*t*t*c + t**3*d for a, b, c, d in zip(*curve))

    def scroll(curve, width):
        points = [position(*point(curve, i / 80), .074) for i in range(81)]
        stroke = cable("Gilded flourish", points, width, gold)
        for j, pt in enumerate(stroke.data.splines[0].points):
            pt.radius = .21 + .79 * sin(pi * j / 80) ** .56

    upper = [(-1.03, 5.72), (-1.70, 12.65), (.93, 11.08), (1.21, 16.39)]
    lower = [(-1.03, 5.72), (-.99, 14.27), (.25, 4.26), (1.38, 9.12)]
    scroll(upper, .192)
    scroll([point(upper, .48), (.11, 12.4), (1.42, 12.2), (1.36, 15.47)], .145)
    scroll(lower, .199)
    scroll([point(lower, .48), (.20, 8.68), (.63, 6.48), (1.07, 6.82)], .136)

    # The diamonds keep a straight outline in front view, even on the shoulder.
    def facet(x, z, rise):
        return x, -sqrt((radius(z) + rise)**2 - x**2), z

    for x, z in [(-3.17, 12.99), (4.45, 10.02), (-2.06, 6.73)]:
        verts = [facet(x, z, .38)] + [
            facet(x + dx, z + dz, .101) for dx, dz in ((0, .88), (-.59, 0), (0, -.88), (.59, 0))
        ]
        mesh("Gold lozenge", verts, [(0, i + 1, (i + 1) % 4 + 1) for i in range(4)], gold, smooth=False)
        cable("Lozenge bezel", verts[1:], .063, gold, loop=True)

    # Small bevels along the underside break up the reflection in the rolled foot.
    rim(.34, 8.03, .096, gold)
    rim(1.67, 8.96, .087, foot)
    for j in range(30):
        theta = tau * j / 30
        cut = [position(theta + da, z, .015) for da, z in
               ((-.098, 1.2), (0, .63), (.098, 1.2), (0, 1.73), (0, 1.17))]
        mesh("Foot · cut oval", cut, [(i, (i+1) % 4, 4) for i in range(4)], foot, smooth=False)


def collar(h, gold, *, open_mouth=False):
    metal = silver()
    lacquer = finish("Ebony lacquer", "19171f", .19, .36)
    lathe("Neck ring", [(h + dz, r) for dz, r in [
        (-2.52, 2.49), (-2.45, 2.75), (-2.27, 2.95), (-2.04, 3.02), (-1.82, 3.03),
        (-1.66, 2.97), (1.82, 2.97), (1.91, 3.15), (2.09, 3.18), (2.64, 3.18),
        (2.74, 3.10), (2.76, 2.36), (2.63, 2.21), (1.66, 2.21),
    ]], metal)
    lathe("Enamel grip", [(h - 1.93, 3.02), (h - 1.82, 3.08), (h + 1.98, 3.08),
                          (h + 2.07, 3.01)], lacquer)
    for dz, r, height in [(-1.71, 3.11, .30), (1.12, 3.11, .23), (1.97, 3.26, .77)]:
        lathe("Gilt collar", [(h + dz, r - .08), (h + dz + .05, r), (h + dz + height - .05, r),
                             (h + dz + height, r - .08)], gold)
    for dz, r in [(-2.16, 2.99), (1.90, 3.16), (2.78, 3.16)]:
        rim(h + dz, r, .084, metal)
    if open_mouth:
        lathe("Inside the neck", [(h + 2.67, 2.23), (h + 2.56, 2.18), (h - 2.4, 2.19)], lacquer)
        rim(h + 2.73, 2.27, .087, gold)


def hub(h, gold, dark):
    metal = silver()
    lathe("Cast heart", [(h + z, r) for z, r in [
        (2.68, 3.04), (2.88, 3.13), (3.15, 2.98), (3.54, 2.74), (4.23, 2.43),
        (4.88, 2.24), (5.27, 2.23), (5.44, 2.42), (5.63, 2.66), (5.95, 2.91),
        (6.32, 3.04), (6.70, 3.05), (7.03, 2.96), (7.30, 2.79), (7.56, 2.47),
        (7.77, 2.04), (7.99, 1.61), (8.28, 1.49),
    ]], metal, n=144)
    for dz, r, w in [(3.17, 2.96, .086), (5.27, 2.23, .087), (5.54, 2.48, .073),
                     (7.80, 1.92, .078)]:
        rim(h + dz, r, w, metal)
    rim(h + 5.42, 2.38, .065, gold)
    # Slim brass purge valve opposite a swept, flared socket for the hose.
    origin = (-2.08, -.40, h + 7.39)
    axis = (-.41, -.14, .90)
    mount(band(0, .56, 2.86, gold, "Valve shank"), origin, axis)
    mount(lathe("Purge cap", [(1.54,.63), (1.75,.71), (2.80,.73), (2.94,.69),
                             (3.05,.59), (3.07,.42), (2.91,.37)], metal), origin, axis)
    for z in (1.51, 1.84, 2.16, 2.72):
        mount(band(z, .745, .093, metal if z == 1.84 else dark), origin, axis)
    mount(band(2.74, .44, .125, dark, "Valve bore"), origin, axis)
    socket = (4.31, -1.71, h + 9.35)
    direction = (.69, -.25, .68)
    cable("Swept socket", [(1.79, -.28, h + 6.84), (2.67, -.74, h + 7.82),
                           (3.53, -1.34, h + 8.69), socket], .665, metal, True)
    mount(lathe("Hose ferrule", [(-.76,.65), (-.56,.84), (-.4,1.06), (-.26,1.14),
             (-.08,1.11), (.06,.97), (.47,.94), (.62,1.02), (.74,1.02), (.81,.91),
             (.81,.76), (.72,.69), (-.31,.65)], metal), socket, direction)
    mount(band(-.08, 1.055, .123, gold), socket, direction)
    mount(band(.10, .71, .13, dark, "Intake"), socket, direction)


def column(gold, dark):
    metal = silver()
    # Three spun beads separated by slender coves and a cut double cone.
    lathe("Silver baluster", [
        (29.63, 1.82), (29.94, 1.56), (30.32, 1.33), (30.87, 1.16), (31.55, 1.03),
        (32.28, .98), (32.96, 1.02), (33.50, 1.17), (33.94, 1.36), (34.45, 1.69),
        (35.30, 1.38), (36.32, 1.04), (40.33, 1.04), (41.12, 1.44), (42.10, 1.52),
        (42.65, 1.18), (43.24, 1.03), (43.81, .97), (44.44, .94), (45.06, .99),
        (45.72, 1.17), (46.28, 1.51), (47.04, 1.48), (47.66, 1.20),
        (48.31, 1.33), (48.82, 1.56), (49.40, 1.97), (49.76, 2.40), (50.12, 2.90),
        (50.38, 3.57), (50.55, 3.95), (50.82, 4.05), (51.29, 3.05), (51.9, 1.31),
    ], metal, n=128)
    for center in (35.14, 41.58, 46.64):
        lathe("Spun bead", [(center + offset, r) for offset, r in [
            (-.98, 1.42), (-.92, 1.66), (-.78, 1.73), (-.62, 1.91), (-.44, 2.00),
            (-.21, 2.04), (.04, 2.04), (.29, 1.97), (.48, 1.81), (.62, 1.57),
            (.68, 1.52), (.78, 1.56), (.87, 1.46), (.97, 1.20),
        ]], metal, n=128)
        rim(center - .88, 1.69, .070, dark)
        rim(center + .61, 1.57, .057, dark)
        rim(center + .73, 1.53, .052, gold)
    lathe("Cut silver spindle", [(36.01, 1.23), (36.25, 1.35), (36.62, 1.48), (38.18, 2.43),
          (38.31, 2.48), (38.42, 2.46), (40.02, 1.40), (40.30, 1.29), (40.75, 1.21)],
          metal, n=24, smooth=False)
    rim(38.32, 2.46, .048, dark)
    rim(38.39, 2.45, .044, gold)
    for z, r in [(32.52, 1.02), (36.22, 1.32), (40.58, 1.33), (44.19, .962), (47.68, 1.25)]:
        rim(z, r, .064, gold)
    rim(50.66, 4.06, .135, metal)
    rim(47.76, 1.25, .057, dark)
    rim(50.76, 4.14, .088, dark)
    rim(50.85, 4.28, .092, gold)


def saucer(z, metal, gold):
    from trays import brushed
    # Rolled rim with a dished underside, flat seat for the removable head.
    lip = [(.17, 6.68), (.39, 7.04), (.78, 7.50), (1.39, 8.08), (1.54, 8.33)]
    lathe("Spun silver saucer", [(z + dz, r) for dz, r in [
        (-.51, .02), (-.57, 2.55), (-1.17, 3.95), (-1.18, 4.48), (-1.03, 4.78),
        (-.82, 4.93), (-.76, 5.48), (-.68, 5.90), (-.48, 6.42), (-.25, 6.90),
        (.19, 7.40), (.70, 7.84), (1.05, 8.26), (1.23, 8.56), (1.43, 8.69),
        (1.53, 8.60), *reversed(lip), (.07, 6.18), (0, 2.1), (0, .02),
    ]], metal, n=192)
    champagne = finish("Champagne copper", "ebbf92", .97, .21)
    brushed(champagne, z)
    rim(z + 1.38, 8.58, .152, champagne)
    rim(z + 1.51, 8.50, .083, metal)
    rim(z - .61, 6.05, .077, gold)
    rim(z - 1.08, 4.66, .09, metal)
    rim(z + .01, 2.53, .044, metal)
    rim(z + .031, 4.82, .048, metal)
    rim(z + .24, 6.78, .068, champagne)
    rim(z + 1.41, 8.11, .074, champagne)

    # Roll a champagne-copper border between the two beads. The bas-relief
    # rises from the lip itself. Three rounded petals share the same bud.
    verts, faces = [], []
    count, steps = 24, 28
    n = count * steps
    for row in range(23):
        t = row / 22
        r = 6.75 + t * 1.4
        h = next(a + (r - x) * (b - a) / (y - x)
                 for (a, x), (b, y) in pairwise(lip) if x <= r <= y)
        for j in range(n):
            a = tau * j / n
            x = (j % steps) / steps - .5
            spread = .12 + .29 * sin(pi * t * .77)
            u = min(1, abs(x) / spread)
            dome = 1 - u**2
            lobe = (.58 + .42 * cos(3 * pi * u)) * dome
            relief = sin(pi * t)**1.2 * (.063 * dome + .055 * lobe) - .007
            verts.append(((r - relief) * cos(a), (r - relief) * sin(a), z + h + relief))
            if row:
                i = row * n + j
                k = row * n + (j + 1) % n
                faces.append((i - n, i, k, k - n))
    mesh("Embossed bud border", verts, faces, champagne)

    # Pressed in the same silver sheet as the saucer. Each raised flame
    # echoes the curling plumes on the glass, between the brass lozenges.
    verts, faces = [], []
    for i in range(12):
        angle = tau * i / 12
        for side in (-1, 1):
            for j in range(33):
                t = j / 32
                r = 2.75 + 1.94 * t
                sweep = .097 * sin(tau * t) + .055 * t
                taper = sin(pi * t) ** .69
                for k in range(7):
                    u = k / 3 - 1
                    a = angle + sweep + side * .078 * taper + .019 * u * taper
                    h = z + .017 * (r - 2.1) - .007 + .066 * taper * (1 - u * u)
                    verts.append((r * cos(a), r * sin(a), h))
                    if j and k:
                        n = len(verts)
                        faces.append((n - 9, n - 2, n - 1, n - 8))
    mesh("Twelve chased flames", verts, faces, metal)


def nozzle(z, gold):
    metal = silver()
    lathe("Top connector", [(z + dz, r) for dz, r in [
        (.32, 1.30), (.73, 1.07), (1.03, 1.06), (1.20, 1.30), (1.53, 1.45),
        (1.78, 1.43), (2.01, 1.25), (2.15, .99), (2.37, .83), (3.77, .70),
        (3.83, .66), (3.84, .47), (3.70, .44), (1.14, .44),
    ]], metal)
    for dz, r in [(.94, 1.08), (2.21, .952), (2.41, .841)]:
        rim(z + dz, r, .064, gold)
