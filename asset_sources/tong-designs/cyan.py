"""孔雀。扇を広げた尾羽を、青緑の七宝と金の縁取りで表現。"""
from math import cos, radians, sin

from forms import circle, gem, line, metal, path, plate, slot, spectrum, teeth


def cyan():
    enamel = spectrum("Cloisonne", [(0,"#0eb5b6"),(.22,"#064b76"),(.38,"#20c9db"),
                       (.5,"#055679"),(.64,"#068b98"),(.83,"#42e9e0"),(1,"#044888")], tilt=.64)
    teal = metal("Peacock blue", "#00abb6", .21, .72)
    lagoon = metal("Aquamarine", "#40e5ec", .28,.54)
    gold = metal("Antique gold", "#ffce72", .23)
    navy = metal("Indigo", "#072146", .23)
    blue = metal("Sapphire", "#064b9b", .16, .64)
    body = path((0,7), (11,7), (16,10), (33,10), (41,6.3),
                (61,4,76,7,89,11), (100,13), (109,7),
                (123,8), (137,13), (145,10), (151,12),
                (159,8), (171,10), (185,6,210,11,230,-4),
                *teeth(228,-4.3,9,3.3,1.6), (195,-4.3),
                (173,-4.4,149,-5,141,-8), (131,-7),
                (122,-11), (113,-9.5), (104,-11.5), (93,-10),
                (79,-5,61,-4,41,-6), (33,-10), (16,-10), (11,-7), (0,-7))
    eye = [(8,0),(21,6),(34,0),(21,-6)]
    grip = slot(41,0,73,.3,2.6)
    cut = path((153,1), (167,6,177,4,204,3), (187,1,174,-3,153,1))
    plate(body, enamel, [eye, grip, cut], bevel=.59)
    for hole in [eye, grip, cut]:
        line(hole, gold, r=.47, loop=True)
    line(path((12,6.3), (17,8.9), (32,8.9), (42,5.1), (64,2.9,73,6.8,87,8.9)), gold, r=.32)
    line(path((12,-6.3), (17,-8.9), (32,-8.9), (42,-5.1), (64,-2.9,73,-6,87,-8)), gold, r=.32)
    line(path((95,-9), (117,-6,150,-1.6,187,-2.2), (213,-1.7)), gold, r=.49)
    # 尾羽の芯を放射状に並べ、羽の先に小さな青い目を置く。
    for i in range(7):
        a = radians(24*i + 18)
        length = (25,28,29,31,29,28,25)[i]
        def fan(r, d):
            return (116 + r*cos(a)-d*sin(a), -7.8 + r*sin(a)+d*cos(a))
        points = [fan(r,d) for r,d in [(1,0),(length-8,-4.5),(length-3,-4.4),
                                        (length,0),(length-3,4.4),(length-8,4.5)]]
        plate(points, teal if i%2 else navy,z=1.8,thick=1.6,bevel=.49)
        line(points, gold, z=2.54, r=.39, loop=True)
        x,y = fan(length-5,0)
        plate(circle(x,y,3.15), lagoon,z=2.7,thick=.63,bevel=.28)
        gem(x,y,1.76,1.76,blue,gold,z=2.94)
        line([fan(3,0),fan(length-9,0)], lagoon, z=2.79,r=.45)
    rim = [(94,-2),(109,4),(116,8.1),(123,4),(146,-2),(123,-7),(116,-12.5),(109,-7)]
    plate(rim, navy,z=3.34,thick=1.52,bevel=.52)
    line(rim,gold,z=4.06,r=.57,loop=True)
    gem(116,-2,9,7.6,lagoon,gold,z=4.15,n=4)
    gem(86,0,5.6,4.6,blue,gold,n=4)
    gem(147,1,5.6,4.6,blue,gold,n=4)
    for i in range(3):
        x = 164+12*i
        plate([(x,7.2),(x+3,5.5),(x+9,7.1),(x+4,7.15)],navy,z=1.32,thick=.59,bevel=.18)
    line(path((187,6.7),(206,5.4,217,3.5,228,-3.6)), gold,r=.45)
