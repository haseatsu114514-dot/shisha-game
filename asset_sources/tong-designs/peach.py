"""白桃。桜の枝を透かし、切れ込みのある五弁花を重ねた桃色の七宝。"""
from math import cos, pi, sin, tau

from forms import circle, gem, line, metal, path, plate, spectrum, teeth


def peach():
    pink = spectrum("Rose shell", [(0, "#f9839c"), (.21, "#ffe8db"), (.43, "#d54276"),
                                   (.68, "#ff8faf"), (.86, "#ffded2"), (1, "#e9537f")], tilt=1)
    plum = metal("Plum lacquer", "#802245", .34, .56)
    edge = metal("Rose gold", "#ffab69", .24)
    pollen = metal("Pollen", "#ffcf43", .22, .58)
    cream = metal("Nacre", "#ffcfce", .28, .5)
    coral = metal("Coral", "#ff86ac", .25, .53)
    eye = metal("Tourmaline", "#f82769", .18, .47)
    body = path((0,7), (23,6,30,13,58,8), (76,6,82,3,101,2),
                (120,2,127,13,148,7), (166,3,180,14,201,6),
                (193,6,191,4,187,3), (209,5,220,4,230,-4),
                *teeth(228,-4.5,10,2.75,1.65), (197,-4.5),
                (174,-6,157,-9,144,-6), (129,-3,119,-6,108,-9),
                (86,-14,73,-4,53,-6), (28,-12,17,-7,0,-7))
    handle = path((17,-1), (26,6,48,9,66,3), (43,4,45,-5,17,-1))
    branch = path((119,-2), (128,4,144,6,158,1), (145,-4,142,1,119,-2))
    leaf = path((156,-4), (164,1,183,3,198,-1.5), (181,0,179,-6,156,-4))
    plate(body, pink, [handle, branch, leaf], bevel=.56)
    for opening in [handle, branch, leaf]:
        line(opening, plum, r=.47, loop=True)
    twig = path((11,-4), (42,-9,45,-1,64,-3), (96,-9,101,-10,118,-5),
                (140,3,151,-10,169,-5))
    line(twig, plum, r=1.03)
    line(twig, edge, z=2.12, r=.32)
    line(path((149,4), (166,3,177,12,192,7)), cream, r=.44)
    line(path((186,2), (205,3,215,3,229,-3.7)), edge, r=.6)

    def blossom(x, y, size, angle, enamel, z):
        plate(circle(x, y, size*.34), plum, z=1.33, thick=1, bevel=.22)
        for i in range(5):
            a = angle + tau*i/5
            def place(u, v):
                return x+size*(u*cos(a)-v*sin(a)), y+size*(u*sin(a)+v*cos(a))

            # 花弁の先の V 字と花弁間のすき間を残す。
            outline = path((.10, 0), (.32, -.25, .91, -.55, 1, -.13),
                           (.82, 0), (1, .13), (.91, .55, .32, .25, .10, 0))
            petal = [place(u, v) for u, v in outline]
            plate(petal, enamel, z=z, thick=1.24, bevel=.35)
            line(petal, edge, z=z+.52, r=.30, loop=True)
            for v in (-.10, .10):
                end = place(.46, v)
                line([(x,y), end], plum, z=z+.69, r=.29)
                plate(circle(*end, size*.063, 16), pollen, z=z+.98, thick=.78, bevel=.26)
        gem(x, y, size*.207, size*.207, eye, pollen, z=z+.52, n=10)

    blossom(71, 2.6, 8.3, .75, coral, 1.68)
    blossom(103, 2.3, 16.6, pi/2, cream, 1.91)
    blossom(135, 5.3, 11.5, .62, coral, 1.67)
    blossom(167, 5.1, 7.7, .25, cream, 1.55)
    for x,y,r in [(14,2,2.35), (81,-3,1.7), (85,1,1.1), (180,4.8,1.5)]:
        gem(x,y,r,r,eye,edge)
