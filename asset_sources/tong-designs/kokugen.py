"""黒弦。黒檀色のウォールナットと、弦を張った弓なりのフレーム。"""
from math import sin

from forms import plate, line, path, teeth, gem, circle, metal, slot


def kokugen():
    iron = metal("Blackened steel", "#282938", .22)
    onyx = metal("Black rhodium", "#11111b", .22)
    edge = metal("Palladium", "#9ea7b8", .18)
    brass = metal("Smoked brass", "#c88754", .27)
    walnut = metal("Black walnut", "#462c27", .41, .12)
    rings = metal("Heartwood", "#805040", .52, .14)
    body = path((0,7), (14,7), (18,9), (40,10,60,8,68,7), (72,4),
                (82,4), (123,4,119,21,146,18),
                (176,15,197,5,206,4), (215,5.4), (230,-4.2),
                *teeth(228,-4.6,9,3.15,1.8), (196,-4.6), (188,-1.8),
                (100,-5), (90,-8), (80,-5), (74,-5), (68,-8),
                (23,-9), (16,-7), (0,-7))
    bow = path((100,-1), (126,3,128,15,151,11.5),
               (168,9,180,5,191,2), (100,-1))
    plate(body, iron, [bow, slot(13,0,21,0,3.6)], bevel=.61)
    line(slot(13,0,21,0,4.1), edge, r=.37, loop=True)
    line(path((0,6.8), (14,6.8), (18,8.8), (40,9.8,60,7.8,68,6.8),
              (72,4), (82,4), (123,4,119,21,146,18),
              (176,15,197,5,206,4), (215,5.4), (229,-3.6)), edge, r=.54)
    line(bow, edge, r=.37, loop=True)
    # 弦の端を留める金具と、根元の六角形の鋲。
    plate([(91,-4), (195,-.5), (190,1.25), (96,-2.8)], onyx, z=1.42, thick=.54, bevel=.21)
    line([(92,-3.3), (195,.23)], edge, z=1.79, r=.26)
    for x, y in [(89,-1.9), (196,1.6)]:
        plate(circle(x,y,3.4,6), onyx, z=1.5, thick=1.01, bevel=.32)
        gem(x,y,1.72,1.72,iron,brass,z=1.9,n=6)
    # 油仕上げのグリップ。木目の走り方を少しずつずらす。
    grip = path((23,-6), (28,-1), (28,2), (23,6.8), (46,7.1,57,6.4,66,5.3),
                (77,0), (66,-5.8), (23,-6))
    plate(grip, walnut, z=1.6, thick=1.25, bevel=.45)
    line(grip, onyx, z=2.16, r=.53, loop=True)
    for i in range(11):
        y = i*.87-4
        grain = [(30+j, y + .31*sin(j*.16+i*.2)+.14*sin(j*.4+i*.37)+.18*sin(j*.35))
                 for j in range(37)]
        line(grain, rings if i%3 else onyx, z=2.23, r=.08+i%3*.025)
    for x in (34, 61):
        gem(x,0,1.45,1.45,onyx,brass,z=2.15,n=6)
    limb = path((95,3.8), (123,5.9,121,19,146,16.2), (161,15,182,9,202,4),
                (178,8,165,12.8,147,13.4), (124,15,125,3,95,3.8))
    plate(limb, walnut, z=1.4, thick=.67, bevel=.23)
    line(path((111,5.9), (129,11,127,18,151,14.1), (164,12.75,179,9,190,6.4)),
         rings, z=1.76, r=.16)
    # 弓の中央に黒い菱形の石。先端は矢じりの二面に磨き分ける。
    gem(140,14.8,9,2.88,onyx,edge,n=4)
    point = [(201,.6), (214,4.6), (229,-4.2), (210,-.45), (200,-2.85)]
    plate(point, onyx, z=1.45, thick=.72, bevel=.26)
    plate(point[:3], edge, z=1.84, thick=.35, bevel=.12)
    line([(197,-4.4),(201,-4.4)], edge, r=.4)
    for i in range(3):
        line([(73+3*i,-4.3), (77+3*i,3.4)], edge, r=.46 if i==0 else .24)
