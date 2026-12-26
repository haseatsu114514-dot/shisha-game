"""Carpentry and upholstery, measured in the portrait part of the painted room."""
from math import sin, pi


def solid(g, key, name, front, back):
    n = len(front)
    sides = [(j, (j+1) % n, (j+1) % n+n, j+n) for j in range(n)]
    g.mesh(key, name, front+back, [tuple(range(n)), tuple(reversed(range(n, 2*n)))] + sides)


def slab(g, key, name, top, thickness):
    # Thickness in projected pixels at the nearest edge.
    h = min(p[2] for p in top)*thickness
    solid(g, key, name, top, [(x, y+h/d, d) for x, y, d in top])


def board(g, key, name, a, b, h, depth=.04):
    x, y, d = a
    u, v, e = b
    front = [a, b, (u, v+h*d/e, e), (x, y+h, d)]
    solid(g, key, name, front, [(x, y, d+depth) for x, y, d in front])


def shell(g):
    # Left wall converges on the back wall. Window openings are cut out
    # so that the rails and the skyline can be edited behind the jambs.
    g.mesh("Ceiling", "Plaster", [(-100,-80,4), (800,-80,4), (800,170,10.7), (-100,170,10.7)], [(0,1,2,3)])
    board(g, "Cornice", "Back", (162,160,10.37), (790,154,10.37), 14)
    board(g, "Cornice", "Left", (-40,30,4.15), (169,160,10.4), 35)
    # Shared vertices all around the window reveal.
    def plaster(x,y):
        return (x,y,10.65)
    wall = [plaster(x,y) for y in (163,239,418,523) for x in (166,590,750)]
    g.mesh("Rear plaster","Wall",wall,
           [(i,i+1,i+4,i+3) for i in (0,1,3,6,7)])
    # One continuous surface under the boards avoids light leaks at joints.
    def floor(x, y, lift=0):
        return (x, y, (1506-lift)/(y-350))
    slab(g, "Floor", "Subfloor", [floor(-120,491),floor(880,491),floor(880,980),floor(-120,980)], 10)
    for i in range(-16, 16):
        def joint(i, y):
            return floor(460+(i*53-15)*(y-350)/590, y, 4)
        slab(g, "Floor", "Oak %02d" % (i+17), [joint(i,491),joint(i+.988,491),
             joint(i+.988,980),joint(i,980)], 2)
    slab(g, "Rug", "Woven border", [floor(181,568,12), floor(668,573,12),
         floor(770,798,12), floor(5,781,12)], 3)
    board(g, "Skirting", "Wood", (166,487,10.25),(760,488,10.25), 13)

    def left(x):
        return 2070/(362-x)
    for x, u, y, v, h in [(-40,171,44,163,100), (-40,171,428,419,235),
                          (28,111,106,144,461), (156,169,164,168,368)]:
        board(g, "Side plaster", "Wall", (x,y,left(x)), (u,v,left(u)), h)
    board(g, "Side plaster", "Lintel", (103,170,left(103)), (165,175,left(165)), 76)
    for name, x, u, y, v, b, c, d, e in [
        ("Side A",-60,30,133,179,447,429,left(-60),left(30)),
        ("Side B",109,158,220,234,420,412,left(109),left(158)),
        ("Bay",590,785,237,237,420,420,10.65,10.65)]:
        # Screen positions of the four corners define each skewed window.
        def pos(t, level, offset=0):
            return (x+(u-x)*t, (y+(v-y)*t)*(1-level)+(b+(c-b)*t)*level,
                    1/((1-t)/d+t/e)+offset)
        def panel(group, label, l, r, t, f, z, thickness):
            front = [pos(l,t,z),pos(r,t,z),pos(r,f,z),pos(l,f,z)]
            solid(g, group, label, front, [(x,y,d+thickness) for x,y,d in front])
        panel("City "+name, "View beyond glass", -.05,1.05,-.03,1.04,3,.2)
        if name == "Bay":
            for left_edge,right_edge,top in [(.04,.25,.25),(.22,.32,.38),(.31,.456,.155),
                                              (.47,.56,.43),(.53,.606,.235),(.618,.701,.12)]:
                panel("City "+name,"Roofline", left_edge,right_edge,top,.95,2.5,.28)
            panel("City "+name,"Parapet",.03,.97,.59,.96,2.1,.3)
        k = "Window "+name
        for l,r in [(-.035,.057),(.958,1.03)]:
            panel(k, "Jamb", l,r,-.018,1.025,-.27,.34)
        for t,f in [(-.023,.061),(.936,1.016)]:
            panel(k, "Sill and head", -.026,1.028,t,f,-.34,.38)
        if name == "Bay":
            panel(k, "Mullion", .474,.536,.03,.958,-.24,.2)
        for t in (.71,.83):
            panel("Rail "+name, "Balcony", 0,1,t,t+.017,.16,.042)
        for t in (.139,.415,.657,.906):
            panel("Rail "+name, "Baluster", t,t+.014,.72,1,.18,.031)
    for name, x, y, w, h, d, e, rise in [
            ("Sun print",231,244,68,103,10.48,10.48,-.7),
            ("Botanical print",75.5,257,20,53,left(75)-.17,left(95)-.17,5)]:
        board(g, name, "Print", (x,y,d),(x+w,y+rise,e),h)
        f = 4 if w > 30 else 2
        for a, b in [(0,0),(w-f,rise)]:
            board(g,name,"Upright",(x+a,y+b,d-.1 if not a else e-.1),
                  (x+a+f,y+b,d-.1 if not a else e-.1),h)
        for a in [0,h-f]:
            board(g,name,"Crossbar",(x,y+a,d-.11),(x+w,y+rise+a*d/e,e-.11),f)
    slab(g,"Shelf","Ledge",[(338,288,10.49),(542,288,10.49),(548,292,9.16),(330,292,9.16)],8)
    for x in (361,513):
        board(g,"Shelf","Support",(x,298,9.74),(x+5,298,9.74),10)


def pillow(g, key, corners, depth, kind="scatter"):
    # Rounded stuffed panels. The broad faces meet at a pinched seam.
    points, faces = [], []
    n = 14
    for side in [-1,1]:
        for j in range(n+1):
            for i in range(n+1):
                u, v = i/n, j/n
                if kind != "scatter":
                    u += .048*(1-2*u)*(2*v-1)**12
                    v += .054*(1-2*v)*(2*u-1)**12
                else:
                    u += .055*(1-2*u)*sin(v*pi)
                    v += .058*(1-2*v)*sin(u*pi)
                basis = ((1-u)*(1-v), u*(1-v), u*v, (1-u)*v)
                x, y, d = (sum(p[k]*w for p,w in zip(corners,basis)) for k in range(3))
                bump = (sin(pi*u)*sin(pi*v))**.33
                if kind == "scatter":
                    bump *= 1+.13*sin(13*u+5*v)*sin(11*v-6*u)
                offset = side*depth*(.30+.7*bump)
                if kind == "seat":
                    y += offset*850/d
                else:
                    d += offset
                points.append((x,y,d))
                if i*j:
                    p = len(points)-1
                    faces.append((p-n-2,p-n-1,p,p-1))
    m = n+1
    edge = list(range(n))+list(range(n,m*n,m))+list(range(m*m-1,m*n,-1))+list(range(m*n,0,-m))
    faces += [(a,b,b+m*m,a+m*m) for a,b in zip(edge,edge[1:]+edge[:1])]
    g.mesh(key,kind,points,faces)


def sofas(g):
    for title,x,right,top,split in [("Centre",216,567,403,413),("Right",607,930,421,751)]:
        k = title+" frame"
        slab(g,k,"Base",[(x+23,488,9.25),(right-16,488,9.25),
                         (right-14,511,7.74),(x+14,511,7.74)],20)
        for a in [x,right-21]:
            slab(g,k,"Armrest",[(a+4,442,9.3),(a+20,442,9.3),
                    (a+21,457,7.62),(a,457,7.62)],91)
        for i,(a,b) in enumerate([(280 if x==216 else x+16,split),(split,right-20)]):
            pillow(g,title+" back "+str(i+1),[(a,top,9.35),(b,top+1,9.35),
                     (b,479,8.8),(a-4,478,8.8)],.21,"back")
            l = x+22 if i==0 else split-8
            r = split-8 if i==0 else right-21
            pillow(g,title+" seat "+str(i+1),[(l+4,481,8.91),(r,481,8.91),
                          (r,507,7.72),(l,507,7.72)],.087,"seat")
    slab(g,"Left frame","Base",[(-75,540,6.83),(196,522,6.63),
            (65,614,4.67),(-97,634,4.67)],26)
    slab(g,"Left frame","Near arm",[(-86,529,5.62),(55,531,5.35),(73,538,4.55),(-86,538,4.55)],136)
    slab(g,"Left frame","Far arm",[(93,478,7.05),(198,478,7.05),
                                              (209,482,6.16),(108,482,6.16)],63)
    for i,(a,b,c,d) in enumerate([(-114,17,-69,51),(14,78,45,122)]):
        pillow(g,"Left back "+str(i+1),[(a,444-i*10,5.2+i),(b,434-i*6,6.04+i),
                    (d,522-i*9,5.9+i),(c,541-i*9,5.04+i)],.15,"back")
    for i, corners in enumerate([
            [(38,542,5.5),(143,539,5.48),(70,584,4.63),(-30,584,4.63)],
            [(46,530,6.58),(198,518,6.58),(143,553,5.48),(38,553,5.48)]]):
        pillow(g,"Left seat "+str(i+1),corners,.098,"seat")
    for i,(d,outline) in enumerate([
        (5.01,[(-53,457),(-8,470),(28,534),(-45,540)]),
        (5.56,[(58,459),(112,453),(134,513),(78,524)]),
        (8.31,[(243,429),(299,427),(311,474),(262,481)]),
        (8.03,[(280,431),(335,428),(347,474),(290,478)]),
        (8.20,[(493,422),(555,429),(542,481),(474,475)])]):
        pillow(g,"Pillow %d"%(i+1),[(x,y,d-.22*(j>1)) for j,(x,y) in enumerate(outline)],.145)


def tables(g):
    for k, top, t, leg in [
        ("Coffee", [(250,510,5.86),(367,512,5.86),(306,570,4.64),(155,567,4.64)],12,18),
        ("Centre table", [(401,501,7.25),(515,501,7.25),(513,526,6.12),(381,524,6.12)],9,12),
        ("Right table", [(628,498,7.30),(740,498,7.30),(772,521,6.14),(640,521,6.14)],8,12),
        ("Foreground", [(-156,670,3.10),(129,679,3.10),(-29,809,2.26),(-240,810,2.26)],24,24)]:
        slab(g,k,"Top",top,t)
        x,y,d = top[3]
        u,v,e = top[2]
        board(g,k,"Apron",(x+14,y+t,d+.13),(u-12,v+t,e+.13),t*1.24)
        for i,(x,y,d) in enumerate(top):
            w = leg*e/d
            a = x+w*.60 if i in (0,3) else x-w*1.03
            y += t*.68
            d += .095 if i>=2 else -.075
            foot = 350+1494/d
            slab(g,k,"Leg",[(a,y,d+.09),(a+w,y,d+.09),(a+w,y+2,d),(a,y+2,d)],
                 foot-y-2)
    for index,(x,b,d,s) in enumerate([(276,554,4.91,1),(429.5,513,6.59,.74),(664,507.5,6.86,.715)]):
        key = "Votive %d"%(index+1)
        def turn(name, profile):
            g.lathe(key,name,x,d,[(b-h*s,r*s) for h,r in profile])
        turn("Glass", [(32,9.6),(32,10.6),(30,10.6),(2,10.3),(0,9.5),(0,1)])
        turn("Wax", [(14,6),(12,6.5),(2,6.5)])
        turn("Flame", [(26,.08),(21,1.5),(17,2),(15,.5)])


def room(g):
    shell(g)
    sofas(g)
    tables(g)
