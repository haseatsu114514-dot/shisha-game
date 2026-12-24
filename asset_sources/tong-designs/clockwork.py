from math import acos, atan2, cos, pi, sin, sqrt, tan, tau

from forms import plate, line, circle, slot, metal


def clockwork():
    gold = metal("Sand gold", "#da9336", .30)
    gilt = metal("Polished edges", "#ffda78", .19)
    bronze = metal("Burnished bronze", "#4c281c", .35)
    rose = metal("Copper pinion", "#d47237", .30)
    blue = metal("Blued steel", "#132635", .26)
    gem = metal("Turquoise bearing", "#0ad9db", .16, .38)

    # A single rail around the skeleton movement. The last 24 mm form the serrated jaw.
    teeth = [(205 + i * 2 + dx, -5.7 + i * .11 + dy)
             for i in range(12) for dx, dy in [(0, 0), (.8, 1.8), (1.6, .09)]]
    body = [(0, -7), (6, -7), (13, -9.4), (32, -9.4), (73, -7), (84, -7),
            (91, -10), (157, -10), (165, -6.7), (200, -5.7), *teeth,
            (230, -4), (223, .6), (204, 6.1), (171, 9), (157, 11.2),
            (146, 11.2), (142, 15), (107, 15), (102, 11.2), (91, 11.2),
            (82, 7.4), (73, 7.4), (32, 9.4), (13, 9.4), (6, 7), (0, 7)]
    movement = [(89, -4.5), (93, -7.9), (156, -7.9), (160.3, -4.5),
                (160.3, 5.4), (156, 8.6), (147, 8.6), (142, 13.1),
                (107, 13.1), (102, 8.6), (93, 8.6), (89, 5.4)]
    port = [(27, -4.5), (69, -.55), (69, .55), (27, 4.5), (23, 2.4), (23, -2.4)]
    tip = [(170, -2.7), (196, -.2), (196, .6), (170, 4.7), (167, 2), (167, -.7)]
    plate(body, gold, holes=[circle(12, 0, 3.2), port, movement, tip], bevel=.34)
    for window in [movement, port, tip]:
        line(window, bronze, r=.34, loop=True)

    # Fluted grip and a gold bezel on the hanging eye.
    plate(circle(12, 0, 5.8), bronze, holes=[circle(12, 0, 3.2)], z=1.33, thick=.55, bevel=.18)
    for r in (3.65, 5.45):
        line(circle(12, 0, r), gilt, z=1.61, r=.22, loop=True)
    for side in [-1, 1]:
        stripe = [(20, 5.1), (26, 7.8), (78, 5.3), (82, 2.1), (70, 2.1), (26, 5.9)]
        plate([(x, side*y) for x, y in stripe], bronze, z=1.25, thick=.32, bevel=.13)
        line([(32, side*6.35), (75, side*3.85)], gilt, z=1.44, r=.21)
    plate([(174, 6), (203, 4.7), (222, .3), (203, 1.3), (193, 2.4)],
          bronze, z=1.27, thick=.32, bevel=.1)
    line([(190, 4.2), (203, 3.5), (213, 1.35)], gilt, z=1.45, r=.21)

    def bearing(x, y, radius):
        for size, mat, z, height in [(1, blue, 1.48, .76), (.74, gilt, 1.95, .36),
                                     (.51, gem, 2.25, .56)]:
            plate(circle(x, y, radius * size, 24), mat, z=z, thick=height, bevel=.15)

    for x, y in [(80, 0), (201, -.7)]:
        bearing(x, y, 2.5)

    # Involute flanks. All wheels share a module and pressure angle, with a little
    # backlash. Phase the gap in each next wheel at the previous wheel's pitch point.
    module = 1.05
    pressure = pi / 9

    def wheel(x, y, n, phase, mat):
        pitch = module * n / 2
        root, base, top = pitch - 1.25 * module, pitch * cos(pressure), pitch + module

        def point(r, a):
            return (x + r * cos(a), y + r * sin(a))

        def half(r):
            a = acos(base / r) if r > base else 0
            return .46 * pi / n + tan(pressure) - pressure - (tan(a) - a)

        flank = [root, base, pitch, pitch + module * .55, top]
        teeth = []
        for i in range(n):
            angle = phase + i * tau / n
            teeth.extend(point(r, angle - half(r)) for r in flank)
            teeth.extend(point(r, angle + half(r)) for r in reversed(flank))
        spokes = 5 if n == 16 else 3
        holes = []
        for i in range(spokes):
            a, b = phase + i * tau / spokes, phase + (i + 1) * tau / spokes
            holes.append([point(r, start + (end-start) * j / 8)
                          for r, start, end in [(root-.85, a+.12, b-.12), (2.16, b-.29, a+.29)]
                          for j in range(9)])
        plate(circle(x, y, 1.23, 24), bronze, z=.05, thick=1.25, bevel=.12)
        plate(teeth, mat, holes=holes, z=1.06, thick=1.16, bevel=.055)
        line(circle(x, y, root-.38), gilt, z=1.64, r=.12, loop=True)
        bearing(x, y, 1.95 if n == 16 else 1.62)

    # The back bridge carries five pivots across the opening, leaving the spaces
    # between the spokes clear all the way through the arm.
    plate(slot(87, .2, 162, .2, 1.35), blue, z=-.79, thick=1, bevel=.2)
    x, y, n, phase = 97, .2, 12, 0
    wheel(x, y, n, phase, rose)
    for count, height, material in [(16, 2.4, gilt), (10, 6.35, rose), (16, 2.4, gilt), (12, .2, rose)]:
        distance = module * (n + count) / 2 + .08
        dy = height - y
        dx = sqrt(distance**2 - dy**2)
        theta = atan2(dy, dx)
        phase = theta + pi + (pi - n * (phase - theta)) / count
        x, y, n = x + dx, height, count
        if y > .2:
            plate(slot(x, .2, x, y, 1.35), blue, z=-.76, thick=1, bevel=.2)
        wheel(x, y, n, phase, material)
