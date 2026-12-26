"""Mosaic pendants and ceiling rails. Coordinates refer to the 720 × 940 tracing frame."""
from math import cos, hypot, pi, sin


_FOCAL = 850


# Centre x, depth, hanger eye y, cap radius, bottom collar y and radius,
# tip y, turned glass profile (y and radius in source pixels). Ordering is
# left to right. The last globe is only partly on screen.
_SHADES = (
    (74.3, 3.47, 98.0, 24.4, 197.0, 21.5, 242.0,
     [(136, 22), (139, 31), (144, 39), (151, 45), (159, 48.7),
      (168, 49.8), (177, 48), (185, 43), (194, 32), (200, 21.2)]),
    (150.5, 5.35, 176.0, 14.8, 236.9, 13.8, 265.0,
     [(198, 14), (201, 21), (207, 27.1), (214, 30), (221, 30.4),
      (228, 27.8), (232.5, 22), (238, 13.5)]),
    (159.4, 4.18, -5.0, 22.0, 84.3, 17.8, 120.5,
     [(24, 20), (28, 26), (36, 33), (46, 37), (56, 38.1),
      (65, 36.6), (74, 31.5), (81, 24.8), (85.5, 17.6)]),
    (196.0, 6.38, 217.0, 12.4, 270.8, 10.8, 293.2,
     [(238, 11.5), (240, 16), (246, 21.5), (252, 23.6),
      (258, 23.1), (265, 19.7), (269.4, 14.6), (271.6, 10.4)]),
    (235.7, 3.88, 58.5, 22.1, 153.1, 18.7, 193.1,
     [(89.3, 21), (94, 28.8), (101.4, 36.9), (112, 41.4),
      (122, 43.2), (132, 42.6), (142, 38), (149, 31.2), (156, 18.6)]),
    (293.6, 7.33, 169.4, 10.4, 215.5, 10.0, 235.6,
     [(184, 10), (188, 15.4), (194, 18.7), (201, 19.4),
      (206, 18.7), (212, 15.2), (216.5, 9.9)]),
    (350.6, 3.94, 28.0, 22.1, 115.4, 20.1, 155.2,
     [(58, 20), (64, 28.8), (71, 36.8), (79.5, 41),
      (90, 42.4), (101, 40.1), (110, 33.2), (116, 25), (120, 19)]),
    (405.9, 7.12, 178.3, 9.8, 223.4, 9.4, 242.4,
     [(193.6, 9.1), (197, 15.4), (202.2, 18.9), (209, 20.4),
      (214.4, 19), (220, 14.9), (224.3, 9.2)]),
    (462.4, 4.99, 107.1, 15.1, 173.8, 14.6, 203.5,
     [(132.3, 14.9), (137, 23.7), (142.8, 28.8), (151, 32),
      (157, 31.7), (165, 28), (170, 22.3), (175.6, 14.3)]),
    (529.5, 3.61, 170.2, 20.0, 247.7, 18.2, 280.6,
     [(200.8, 19.8), (203, 29), (207, 35.7), (214, 39.6),
      (223.6, 41.4), (232, 40.2), (240, 36.1), (245.4, 28.2), (250, 17.9)]),
    (584.1, 3.72, 66.5, 22.0, 158.8, 19.8, 200.8,
     [(101.6, 21.7), (105, 31.3), (112.3, 40.2), (121.4, 46),
      (132, 47.7), (141.7, 45), (150.5, 39), (157.4, 29.5), (162, 19.3)]),
    (655.4, 6.72, 207.1, 11.8, 255.2, 10.4, 276.0,
     [(225, 11.4), (228.2, 16.2), (234, 20.9), (241, 22.2),
      (248, 20.1), (252, 16.8), (256.9, 10.2)]),
    (674.5, 6.13, 66.0, 13.5, 121.5, 11.6, 147.0,
     [(85, 13), (89.2, 19.4), (96, 23.3), (103.7, 24.8),
      (110.9, 23.2), (118, 18.9), (123.4, 11.4)]),
    (724.2, 7.95, 180.4, 9.0, 218.0, 8.0, 234.0,
     [(193.6, 8.8), (196, 13), (200.7, 16.8), (206, 18.1),
      (212, 16.8), (217, 12.5), (219, 7.8)]),
)


def _loop(g, group, name, x, y, d, rx, ry, metal, twist=0):
    # Adjacent oblong chain links alternate their planes.
    points = []
    for i in range(12):
        t = pi * i / 6
        dx = rx * cos(t)
        points.append((x + dx * cos(twist), y + ry * sin(t),
                       d * (1 + dx * sin(twist) / _FOCAL)))
    g.tube(group, name, points + [points[0]], metal)


def _chain(g, group, d, start, end, count, width, metal, bend=0):
    x, y = start
    dx, dy = end[0] - x, end[1] - y
    for i in range(count):
        t = (i + .5) / count
        _loop(g, group, 'Chain link', x + dx*t + bend*sin(pi*t), y + dy*t,
              d, width/2, dy/(2*count) + metal*.35, metal, 1.14 if i % 2 else -.2)


def _turned(g, group, name, x, d, start, end, r, rows):
    g.lathe(group, name, x, d, [(start + (end-start)*u, r*v) for u, v in rows])


def _hardware(g, group, index, item):
    x, d, eye, radius, base, r, tip, glass = item
    # Broad shoulders on the shallow globes. Smaller caps have a raised neck.
    wide = index in (1, 2, 7, 10, 11, 14)
    shoulder = .67 if wide else .54
    if eye > 0:
        _loop(g, group, 'Suspension eye', x, eye, d, .263*radius,
              .261*radius, .061*radius)
    _turned(g, group, 'Crown', x, d, eye + .07*radius, glass[0][0] + .105*radius,
            radius, [(0, .09), (.04, .18), (.12, .2), (.19, .18),
                     (.29, .45), (.41, shoulder), (.47, shoulder+.035),
                     (.53, shoulder-.05), (.65, shoulder), (.71, .78),
                     (.76, .76), (.84, .97), (.89, 1), (1, .99)])
    g.lathe(group, 'Mosaic glass', x, d, glass)
    _turned(g, group, 'Collar', x, d, base, tip, r,
            [(0, .91), (.038, 1), (.10, .99), (.16, .91), (.26, .85),
             (.29, .90), (.34, .87), (.37, .75), (.45, .56),
             (.54, .30), (.58, .24), (.62, .20)])
    _turned(g, group, 'Finial', x, d, base + (tip-base)*.59, tip, r,
            [(0, .17), (.11, .24), (.22, .25), (.36, .16), (.43, .09),
             (.51, .17), (.57, .18), (.72, .09), (.88, .07), (1, .018)])


def _cord(g, group, d, xy, thickness=.76):
    g.tube(group, 'Cable', [(x, y, d) for x, y in xy], thickness)


def _canopy(g, group, x, y, r, d):
    _turned(g, group, 'Ceiling rose', x, d, y, y + r*1.32, r,
            [(0, .47), (.10, .91), (.23, 1), (.36, .96),
             (.63, .69), (.77, .39), (.87, .27), (1, .27)])


def _hang(g, group, i, d):
    if i == 1:
        _chain(g, group, d, (78, -10), (76, 93), 6, 4.5, 1.14, .8)
    elif i == 2:
        _chain(g, group, d, (150, 94), (151, 173), 8, 2.45, .82)
        _cord(g, group, d, [(149, 94), (145, 117), (140, 157), (139, 178), (140, 193)])
    elif i == 3:
        _cord(g, group, d, [(144.4, -3), (140.4, 21)], 1.1)
    elif i == 4:
        _cord(g, group, d, [(195.8, 118), (195.1, 154), (196.3, 182), (196, 215)])
        _cord(g, group, d, [(196.3, 166), (193, 183), (189, 204), (187.2, 234)])
    elif i == 5:
        _chain(g, group, d, (235.9, -10), (236, 53), 4, 4.9, 1.19)
        _chain(g, group, d, (224.5, -4), (219, 83), 7, 3.6, 1)
    elif i == 6:
        _canopy(g, group, 293.7, 112.5, 7.1, d)
        _cord(g, group, d, [(294, 120), (293.5, 172)])
        _cord(g, group, d, [(284, 182), (286, 157), (293.7, 129),
                             (300, 154), (303.3, 182)])
    elif i == 7:
        _cord(g, group, d, [(350.8, -3), (350.7, 23)], .72)
        _chain(g, group, d, (336, -4), (335.2, 53.4), 5, 3.8, 1.13, -2.4)
        _chain(g, group, d, (365, -4), (368.2, 53.4), 5, 3.6, 1.12, 2.1)
    elif i == 8:
        _canopy(g, group, 406, 137.3, 7.35, d)
        _chain(g, group, d, (406, 146), (405.9, 176.4), 4, 2, .74)
    elif i == 9:
        _canopy(g, group, 462.8, 27.8, 10, d)
        _chain(g, group, d, (462.9, 39.7), (462.5, 103.5), 6, 3.9, .99)
    elif i == 10:
        _chain(g, group, d, (533.3, -8), (529.7, 166), 13, 3.7, 1.01, .6)
        # The far attachment passes behind the edge of the adjacent globe.
        _chain(g, group, 3.99, (546.1, -7), (545.4, 184), 13, 4, 1.03, -.45)
        g.tube(group, 'Rear attachment', [(545.4, 184, 3.99), (545.2, 193, d)], 1)
        _canopy(g, group, 519.8, 120.4, 7, d)
        _cord(g, group, d, [(514, 190), (512, 169), (512.2, 153),
                             (514.7, 139), (519.7, 127), (526, 139), (530, 152)], .98)
    elif i == 11:
        _chain(g, group, d, (584.9, -10), (584.2, 61), 5, 4.6, 1.2)
    elif i == 12:
        _cord(g, group, d, [(658, 104), (656.4, 126), (653.7, 154),
                             (649.3, 176), (646.1, 193), (645.1, 207), (646.4, 220)], .93)
        _cord(g, group, d, [(656.4, 126), (659.9, 157), (664, 182),
                             (666.1, 202), (664.7, 220)], .97)
    elif i == 13:
        _canopy(g, group, 675.2, 8.6, 10.1, d)
        _chain(g, group, d, (675.3, 20), (674.6, 63), 4, 3.1, .86)
    else:
        _cord(g, group, d, [(724, -4), (724.2, 179)])


def _tracks(g):
    group = 'Tracks'
    g.tube(group, 'Left rail', [(-4, 13.9, 4.95), (95.8, 87.8, 5.21)], 3.35)
    g.tube(group, 'Right rail', [(709.6, 88.2, 5.2), (727, 67.6, 5.06)], 3.2)
    g.lathe(group, 'Swivel', 62.8, 5.06,
            [(62.2, 4.8), (65, 5.7), (71.4, 4.8), (73.1, 2), (80.5, 1.95)])
    # The light on the left rail tilts down and toward the viewer.
    dx, dy = -7.7, 26.1
    length = hypot(dx, dy)
    a, b = dx/length, dy/length
    n = 16
    verts, faces = [], []
    for offset, radius in [(0, 7.8), (1.8, 9.8), (5, 10.1), (22, 9.65),
                           (24, 10.25), (26, 10.25), (27, 9.3), (26.8, 8.1)]:
        for k in range(n):
            theta = 2*pi*k/n
            u, v = radius*cos(theta), radius*sin(theta)
            t = offset + .415*v
            verts.append((65.4 + a*t + b*u, 78.8 + b*t - a*u,
                          5.05 + (.91*v - .456*offset)*5.05/_FOCAL))
        j = len(verts)-n
        if j:
            for k in range(n):
                p, q = j+k, j+(k+1)%n
                faces.append((p-n, p, q, q-n))
    faces += [tuple(range(n)), tuple(reversed(range(j, j+n)))]
    g.mesh(group, 'Spotlight', verts, faces)


def lanterns(g):
    """Build one collection per visible lamp, preserving clipped silhouettes."""
    _tracks(g)
    for i, item in enumerate(_SHADES, 1):
        group = f'Lamp {i:02d}'
        _hardware(g, group, i, item)
        _hang(g, group, i, item[1])
