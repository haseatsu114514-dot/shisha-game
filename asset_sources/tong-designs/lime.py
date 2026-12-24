"""若草。若竹の節を留め金にして二本の竹を組む。"""
from forms import plate, line, path, slot, metal, spectrum, teeth, gem


def lime():
    bamboo = spectrum("Spring bamboo", [(0,"#707b16"),(.18,"#cad63a"),(.53,"#629019"),
                      (.72,"#b1d12e"),(1,"#506118")], tilt=1.45)
    rind = metal("Lime silk", "#c4e83c", .37, .38)
    ink = metal("Patinated steel", "#193a2a", .31)
    bright = metal("Champagne gold", "#f9d278", .21)
    blade = metal("Dark nickel", "#808487", .27)
    bamboo_nodes = [(16,8.8), (54,8), (92,10), (138,10.6), (175,7.85)]
    body = path((0,7), (13,8.3), (29,6.3,39,6.7,54,7.6),
                (74,6.7,83,6.7,94,9.5), (109,9,124,8,135,10.7),
                (151,9,163,8,175,7.55), (197,5,210,10,230,-4.4),
                *teeth(228,-4.85,11,2.86,1.7), (191,-4.9),
                (185,-5,180,-7,175,-7.4), (160,-7,148,-8,138,-9.2),
                (119,-7.6,109,-8,92,-8.9), (73,-7,61,-6.9,54,-7.6),
                (34,-7,22,-7,16,-8.3), (0,-7))
    window = path((144,-4.5),(151,5.9,162,3.3,170,5.25),(166,-2.7,153,-1.5,144,-4.5))
    plate(body, bamboo, [window,slot(23,0,46,0,2.75)], bevel=.79)
    line(window, bright, r=.41, loop=True)
    line(slot(23,0,46,0,2.75), ink, r=.4, loop=True)
    # 黒金の節と幅の違う竹の表皮を交互に置く。
    for x,r in bamboo_nodes:
        h = r+1.5
        node = path((x-3,-h), (x,-h-1.6,x+2,-h,x+4,-h),
                    (x+.2,-3,x+.2,3,x+4,h), (x+2,h,x,h+1.6,x-3,h),
                    (x-1,4,x-1,-4,x-3,-h))
        plate(node, ink, z=.35, thick=4.5, bevel=.7)
        for k in (-1.4,2.35):
            line(path((x+k,-h), (x+k*.3,-2,x+k*.3,2,x+k,h)), bright, z=2.58, r=.36)
    for a,b,y in [(19,50,5.9),(58,87,5.4),(96,133,6.65),(142,170,6.9)]:
        line(path((a,y), (a+7,y-1,b-8,y-1,b,y)), rind, r=.85)
        line([(a,-y), (b,-y)], ink, r=.51)
    for i in range(5):
        x = 60 + i*5
        plate([(x,-4),(x+3,0),(x,4),(x-2,0)], ink, z=1.32, thick=.42, bevel=.15)
    # 一枚は外縁から跳ねる笹の葉。漆黒の下地に浮かせる。
    leaves = [path((101,-2), (112,17,126,13,136,21), (128,6,117,7,101,-2)),
              path((104,-1), (119,4,127,-3,132,-6), (121,-5,110,-8,104,-1))]
    for leaf in leaves:
        plate(leaf, ink, z=1.55, thick=1.12, bevel=.43)
        line(leaf, bright, z=2.03, r=.4, loop=True)
    line(path((103,-1), (115,10,122,10,134,19)), rind, z=2.23, r=.76)
    line(path((105,-1), (115,-3,118,-2,130,-5.5)), rind, z=2.21, r=.55)
    gem(102,-1.5,4,3.2,rind,bright,z=2.3,n=6)
    plate([(178,6.8),(204,5.3),(216,2.4),(229,-4.1),(199,-1.9),(178,-6.2),(181,.1)],
          blade,z=1.45,thick=.7,bevel=.28)
    line([(180,4.8),(201,2.7),(221,-1)], bright,z=1.84,r=.43)
