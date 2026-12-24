"""紅玉。革のループ、真紅の石と黒い額縁。"""
from forms import path, plate, line, gem, teeth, metal, circle, slot


def strap():
    # 二枚革をばねに巻く。左右のアームでひとつのタブを共有。
    cordovan = metal("Cordovan", "#e7214d", .48, .04)
    piping = metal("Piping", "#5d0f26", .48, .08)
    silk = metal("Waxed stitch", "#ff98a0", .5, .12)
    nickel = metal("Black nickel", "#393139", .2)
    rose = metal("Rose stud", "#eeae85", .19)
    tag = path((-14,-6.6), (-2,-7), (5,-7,7,7,-2,7), (-15,6.8),
               (-37,3.6), (-44,2.4,-41,-13,-35,-11.5), (-14,-6.6))
    hole = slot(-33,-3.55,-16,-.15,1.5)
    plate(tag, piping, [hole], z=18.7, thick=2.4, bevel=.65)
    plate(tag, cordovan, [hole], z=20, thick=.94, bevel=.38)
    for direction in (-1,1):
        for i in range(14):
            x = -37+i*2.35
            def hem(at):
                return (at, min(0, (at+14)*.2)+direction*5.34)
            line([hem(x),hem(x+1.45)], silk, 20.51, .22)
    plate(circle(-4,0,5.6), nickel, z=21, thick=1.9, bevel=.68)
    line(circle(-4,0,4.6), rose, z=21.8, r=.32, loop=True)
    gem(-4,0,3.4,3.4,cordovan,rose,z=21.8,n=4)


def ruby():
    steel = metal("Gunmetal", "#514954", .28)
    silver = metal("Mirror steel", "#a9a1a6", .18)
    enamel = metal("Black lacquer", "#18101c", .19)
    leather = metal("Wine leather", "#9d133d", .43, .04)
    rose = metal("Rose gold", "#ffa581", .25)
    ruby = metal("Pigeon blood", "#ff0435", .165, .55)
    body = path((0,7), (16,7), (22,12), (34,10,58,6,73,10),
                (83,14), (88,13,97,16,103,19), (111,13,119,10,131,12),
                (127,9), (142,6,175,10,187,9), (203,8,219,3,230,-4),
                *teeth(227,-4.6,12,3.05,2.0), (185,-4.6),
                (161,-5,134,-2.5,121,-8), (125,-11),
                (115,-9,110,-11,103,-15), (92,-9,88,-11,83,-12),
                (76,-9), (60,-5,30,-8,22,-10), (15,-7), (0,-7))
    slot1 = path((132,1), (150,2,176,10,193,6), (169,5,137,-5,132,1))
    diamonds = [[(x-s,1),(x,1+s*.65),(x+s,1),(x,1-s*.65)]
                for x,s in [(119,5.3),(128,2.3)]]
    plate(body, steel, [slot1,*diamonds], bevel=.85)
    panel = path((8,0), (24,8.8), (45,5,66,5.5,81,9.7), (95,1),
                 (82,-7.7), (57,-3,44,-4,24,-7), (8,0))
    plate(panel, leather, z=1.6, thick=1.3, bevel=.45)
    line(panel, enamel, z=2.13, r=1.02, loop=True)
    for side in (-1,1):
        for i in range(17):
            x = 27+3.15*i
            y = side*(3.5+.0033*(x-52)**2)+.85
            line([(x,y),(x+1.85,y+side*.012*(x-52))],rose,z=2.26,r=.23)
        ridge = [(65,1), (86,1+side*9), (103,1+side*15),
                 (95,1+side*7), (82,1+side*5)]
        plate(ridge, enamel, z=2.55, thick=1.4, bevel=.58)
        line(ridge[:3], silver, z=3.2, r=.47)
    gem(24,1,8,4.6,enamel,rose,z=2.38,n=4)
    crown = [(80,1),(103,16.8),(111,7.8),(132,1),(111,-5.8),(103,-12.6)]
    plate(crown, enamel, diamonds, z=1.66, thick=1.26, bevel=.41)
    line(crown, rose, z=2.3, r=.53, loop=True)
    gem(102,1,13,10,ruby,rose,z=2.8,n=6)
    line(slot1, silver, r=.4, loop=True)
    line(path((129,-2.5), (151,-4,181,-2,215,-1)), rose, r=.38)
    blade = path((141,-.9), (183,-4,208,1,227,-3.3), (208,3,185,4.5,141,-.9))
    plate(blade, silver, z=1.25, thick=.45, bevel=.18)
    line(path((186,8.8),(205,8.2,221,1,229,-3.7)), rose, r=.45)
