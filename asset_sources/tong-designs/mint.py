"""柚葉。柚子の輪切りを軸に、金の葉脈が通る二枚の葉を広げる。"""
from math import cos, sin, tau

from forms import circle, gem, line, metal, path, plate, spectrum, teeth


def mint():
    jade = spectrum("Jade enamel", [
        (0,"#097354"), (.2,"#13be8d"), (.35,"#03856c"),
        (.52,"#15c792"), (.65,"#078766"), (.8,"#0eb692"), (1,"#055f55")], tilt=1.2)
    young = spectrum("New growth", [
        (0,"#3ed699"), (.38,"#4aeaa7"), (.52,"#0db080"),
        (.7,"#60efae"), (.87,"#2ce2a5"), (1,"#149573")], tilt=-1)
    pine = metal("Evergreen", "#063d35", .27)
    gold = metal("Gilt veins", "#ffc358", .235)
    rind = metal("Yuzu rind", "#ed970a", .27, .58)
    pith = metal("Pith", "#fff3b9", .27, .51)
    juice = metal("Citrus", "#ffbf19", .24, .37)
    drop = metal("Emerald", "#05db96", .18, .49)
    body = path((0,7), (16,7), (35,13,63,3,78,6),
                (83,14,92,17,104,15), (114,13,117,9,122,8.8),
                (147,26,159,14,187,17.8), (180,13,175,10,166,7.6),
                (181,9,190,4,201,4), (211,9,224,4,230,-4.4),
                *teeth(228,-4.7,9,2.9,1.63), (200,-4.7),
                (194,-3,191,-1,182,-1), (160,-1,146,-16.5,112,-9),
                (93,-16,85,-10,76,-6.5), (59,.3,33,-11.5,16,-7), (0,-7))
    stem = path((9,.1), (19,6,35,6,58,3), (38,2,26,-7,9,.1))
    top = path((116,4.2), (130,8,139,17,169,14.25),
               (153,6.5,139,1.8,116,4.2))
    bottom = path((116,-2), (135,1,145,-2.4,159,-3.6),
                  (142,-7.9,128,-10,116,-2))
    plate(body, jade, [stem,top,bottom], bevel=.56)
    for window in [top,bottom,stem]:
        line(window, gold, r=.53, loop=True)
    # 内側に反る葉裏と外側に反る葉表。金線は透かしの向こう岸に渡す。
    leaf = path((69,1), (82,3,85,18,106,12), (92,11,85,2,69,1))
    plate(leaf, young, z=1.58, thick=.94, bevel=.32)
    line(path((36,6.6), (60,6,65,-5,87,7.6), (93,11,98,11,102,10.7)),
         gold, z=2.01, r=.54)
    line(path((70,-1), (84,-3,89,-12,104,-9)), pine, r=1.1)
    line(path((72,-1.2), (84,-3.4,90,-12,104,-9)), gold, z=2.24, r=.33)
    spine = path((114.6,1), (130,0,179,5,203,2))
    line(spine, pine, r=1.43)
    line(spine, gold, z=2.52, r=.66)
    upper = path((121,8.55), (146,24,163,14.9,182,16.6),
                 (159,16.1,148,16,121,8.55))
    lower = path((115,-8), (142,-8.5,149,-6.4,174,-1.6),
                 (151,-7.3,142,-14.9,115,-8))
    for half in [upper,lower]:
        plate(half, young, z=1.49, thick=.73, bevel=.25)
    for curve in [
        path((113,1.2), (129,5,139,12.1,157,13.45)),
        path((119,1.1), (132,-2,140,-4,149,-4.9)),
        path((143,2), (151,3.3,164,6.6,173,11.8)),
    ]:
        line(curve, gold, z=1.49, r=.52)
    # 輪切りの皮と房を別の高さに留める。先端にもひと粒だけ雫を残す。
    x,y = 103,1.8
    plate(circle(x,y,12.4), pine, z=1.58, thick=1.22, bevel=.5)
    line(circle(x,y,11.65), gold, z=2.16, r=.64, loop=True)
    plate(circle(x,y,10.65), rind, z=2.34, thick=1.11, bevel=.39)
    plate(circle(x,y,9.1), pith, z=2.99, thick=.56, bevel=.24)
    for i in range(8):
        a = i*tau/8
        wedge = [(x+r*cos(a+t),y+r*sin(a+t)) for t,r in
                 [(.39,1.35),(.065,7.7),(.15,8.25),(.4,8.64),(.63,8.25),(.72,7.7)]]
        plate(wedge, juice if i%2 else rind, z=3.51, thick=.75, bevel=.29)
    gem(x,y,1.9,1.9,drop,gold,z=3.52)
    line(path((2,-5), (29,-10,47,-1,63,-3)), gold, r=.52)
    line(path((2,5), (23,7,36,8,60,5)), young, r=.91)
    gem(65,1.3,4,2.55,drop,gold,n=6)
    gem(208,1.9,5.3,2.74,drop,gold,z=1.68,n=6)
    line(path((213.8,1.8), (220,1.3,224,0,229,-3.6)), pine, r=.95)
    line(path((212,5), (220,5,226,0,229,-3.6)), gold, r=.58)
