"""極光。薄いチタンの翼の風切羽を、抜きと段差の両方で見せる。"""
from forms import plate, line, gem, path, spectrum, metal, teeth


def aurora():
    titanium = spectrum("Anodised titanium", [
        (0,"#364cc7"), (.14,"#22dad0"), (.31,"#5f4ccc"), (.4,"#cb439c"),
        (.5,"#6b2adc"), (.61,"#245ae2"), (.74,"#04d6ca"), (.88,"#87df65"),
        (.97,"#ff8894"), (1,"#c962cd")], tilt=1.8)
    feather = spectrum("Vaned edge", [
        (0,"#312476"), (.3,"#422bb8"), (.41,"#fd65ba"), (.5,"#bc6aff"),
        (.59,"#78baff"), (.72,"#8affef"), (.85,"#f9ffa2"), (1,"#fdbafa")], tilt=1.1)
    quill = metal("Light-catching spine", "#c2edff", .18)
    deep = metal("Iris", "#26115c", .26)
    aqua = metal("Opal", "#05d8df", .17, .39)
    body = path((0,7), (25,5,51,5,76,13), (93,19,113,19,134,14),
                (163,12,193,13,216,14), (211,11,202,8,192,7),
                (217,7), (214,5,209,3.8,204,3.2), (225,3.5), (220,.8),
                (230,-4), *teeth(228,-4.5,8,3,1.55), (201,-4.5),
                (166,-7,143,-12,103,-11), (64,-10,43,-5,0,-7))
    grip = path((14,.3), (36,-.45,56,2.1,76,7.7),
                (68,1.4,34,-4.5,14,.3))
    slits = []
    for i in range(4):
        x = 101 + 12.8*i
        t = 12.7 - i*1.2
        slits.append(path((x,-6.3+i*.47), (x+9,-2.1,x+12,t-3,x+12.9,t),
                         (x+13.8,t+1,x+19.6,t+1,x+18.9,t-2),
                         (x+16,1.5,x+10,-4,x,-6.3+i*.47)))
    flight = path((152,-4), (163,-1,166,7,172,7), (193,9),
                  (181,5,171,-3,152,-4))
    blade = path((177,-2.6), (188,1,194,2.8,207,2), (192,-2,187,-2,177,-2.6))
    plate(body, titanium, [grip, *slits, flight, blade], bevel=.39)
    for slit in slits:
        line(slit, deep, r=.27, loop=True)
    for side in [grip, flight]:
        line(side, feather, r=.29, loop=True)
    spine = path((6,-3.5), (44,-8,64,-5.5,91,-7), (137,-10,186,-2.5,213,-2.4))
    line(spine, deep, r=.71)
    line(spine, quill, z=1.96, r=.25)
    for i in range(5):
        x = 86.6 + 12.85*i
        t = 15.8 - i*1.25
        vane = path((x,-5.5+i*.48), (x+9,0,x+14,t-1,x+14.4,t),
                    (x+18,t), (x+15,5,x+11,-1,x,-5.5+i*.48))
        plate(vane, feather, z=1.44, thick=.52, bevel=.14)
    eye = path((58,.3), (76,1,79,13,95,12), (93,-4,76,-2,58,.3))
    plate(eye, deep, z=1.4, thick=.58, bevel=.2)
    line(eye, feather, z=1.75, r=.32, loop=True)
    gem(86,5.6,5,3.55,aqua,quill,z=1.8)
    for i in range(3):
        line(path((132+14*i,13-i), (159+14*i,11-i*2,176+10*i,12-i*4,205+6*i,12-i*4.6)),
             feather, r=.42)
