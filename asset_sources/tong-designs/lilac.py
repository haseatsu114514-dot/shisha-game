"""夜藤。紫紺の夜空を横切る星座と、銀の三日月。"""
from math import cos, pi, sin

from forms import circle, gem, line, metal, path, plate, spectrum, teeth


def lilac():
    night = spectrum("Nightfall", [(0, "#a26dd9"), (.23,"#43257f"), (.39, "#8250e8"),
                                   (.58,"#301962"), (.79,"#9959ec"), (1,"#382168")], tilt=.78)
    silver = metal("Silver moon", "#cbd5ef", .24)
    iris = metal("Violet", "#9554fc", .26, .51)
    black = metal("Eclipse", "#190d39", .29)
    ice = metal("Starlight", "#efddff", .22, .35)
    pale = metal("Lavender", "#dd9eff", .19, .42)

    def star(x, y, radius, angle=0):
        return [(x + r*cos(angle+i*pi/4), y + r*sin(angle+i*pi/4)) for i in range(8)
                for r in [radius if i%2 == 0 else radius*.32]]

    body = path((0,7), (7,7), (24,11), (43,7), (77,8), (88,4),
                (92,3), (93,16,109,23,119,18),
                (103,13,106,-7,121,-6), (129,-5,136,5,142,7),
                (160,14,181,8,203,3), (195,3), (213,-.2), (230,-4),
                *teeth(228,-4.7,10,2.75,1.85), (197,-4.7), (152,-4),
                (139,-4,130,-10,118,-13), (103,-17,95,-9,90,-5),
                (84,-5), (78,-8), (41,-7), (24,-10), (7,-7), (0,-7))
    arc = path((135,-1), (154,13,165,5,185,3), (165,3,156,-3,135,-1))
    holes = [star(24,0,6,.22), star(49,1,3.3), star(76,-.5,4.25,.12), arc]
    plate(body, night, holes, bevel=.52)
    for hole in holes:
        line(hole, silver, r=.39, loop=True)
    line([(5,0), (14,4.8), (25,8.8), (48,5.8), (70,6.3), (89,2.5)], pale, r=.31)
    line([(5,0), (24,-8.3), (45,-5.5), (79,-6.1), (90,-3.1)], silver, r=.33)
    moon = path((118,18), (93,22,83,-9,109,-12), (115,-12,120,-11,125,-7),
                (106,-9,98,9,118,18))
    plate(moon, silver, z=1.91, thick=2.6, bevel=.74)
    line(path((113,16), (94,17,89,-8,111,-11)), pale, z=3.21, r=.53)
    line(path((120,-11.5), (146,1,149,-8,201,-2.9)), pale, r=.42)
    line(path((140,4.2), (163,16,180,1,224,-3)), silver, r=.39)

    # 流れ星の軌跡。銀の線で石をつないで、三日月の内側は空ける。
    chain = [(109,-8), (120,1.2), (127,8.6), (141,3.8), (156,9.4), (171,6.5), (194,.2)]
    line(chain, silver, z=2.1, r=.60)
    for x,y,r,a in [(120,1.2,4.2,.18), (127,8.6,9.4,.18), (141,3.8,3.9,.18),
                    (156,9.4,7.4,-.2), (171,6.5,3.2,-.2), (194,.2,4.6,.11)]:
        gleam = star(x,y,r,a)
        plate(gleam, ice, z=2.13, thick=2.04, bevel=.29)
        line(gleam, silver, z=3.07, r=.23, loop=True)
        gem(x,y,r*.34,r*.34,iris,black,z=3.04,n=4)
    for x,y,r in [(13,-1,.85), (38,-2,1.3), (55,3,.88), (63,-2,1.5), (85,1.6,.95),
                  (147,-1.8,.79), (183,1.2,1.3), (201,-1.4,1.04)]:
        plate(circle(x,y,r), ice, z=1.54, thick=.97, bevel=.38)
