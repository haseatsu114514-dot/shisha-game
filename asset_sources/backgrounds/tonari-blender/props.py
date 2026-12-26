"""Reusable projected props for the portrait camera.

Call e.g. mug(g, key, x, y, w, h, d) or build(g, "mug", key, x, y, w, h, d).
The box includes appendages and suspension cords. Depth increases away from the
camera. Geometry only: the caller owns the scene, surfaces and object grouping.
"""
from math import cos, isfinite, pi, sin, sqrt

_FOCAL = 425.
_HORIZON = 175.


def _unit(a):
    length = sqrt(sum(v*v for v in a))
    return tuple(v/length for v in a)


def _cross(a, b):
    x, y, z = a
    i, j, k = b
    return (y*k-z*j, z*i-x*k, x*j-y*i)


def _path(nodes, steps):
    """Interpolating curve through control points, including the exact ends."""
    if steps == 1:
        return nodes
    pts = []
    for i in range(len(nodes)-1):
        a, b, c, e = nodes[max(0,i-1)], nodes[i], nodes[i+1], nodes[min(i+2,len(nodes)-1)]
        for j in range(steps):
            t = j/steps
            pts.append(tuple(v + .5*t*((w-u)+t*((2*u-5*v+4*w-r)+t*(3*(v-w)+r-u)))
                             for u,v,w,r in zip(a,b,c,e)))
    return pts + [nodes[-1]]


class _Model:
    """Local X and depth use fractions of width, local Y fractions of height."""

    def __init__(self, y, width, height):
        self.parts = []
        self.y = y
        self.w = width
        self.h = height

    def emit(self, g, key, x, d):
        # Fit the entire assembly once, preserving intersections and rim angles.
        pts = [v for _,p,_ in self.parts for v in p]
        left, top = min(v[0] for v in pts), min(v[1] for v in pts)
        sx = self.w/(max(v[0] for v in pts)-left)
        sy = self.h/(max(v[1] for v in pts)-top)
        for label, points, faces in self.parts:
            projected = [(x+(u-left)*sx, self.y+(v-top)*sy, d*(1+z*sx/_FOCAL))
                         for u,v,z in points]
            g.mesh(key, label, projected, faces)

    def rings(self, label, points, n, wrap=False):
        # Rings run clockwise about the advancing axis. Tubular shades loop
        # from the interior to the exterior instead of covering their opening.
        faces = []
        for start in range(0, len(points) if wrap else len(points)-n, n):
            for j in range(n):
                a, b = start+j, start+(j+1)%n
                faces.append((a, (a+n)%len(points), (b+n)%len(points), b))
        if not wrap:
            faces.extend([tuple(range(n)), tuple(reversed(range(len(points)-n, len(points))))])
        self.parts.append((label, points, faces))

    def level(self, v, z):
        """Screen height of a level surface displaced in depth from its axis."""
        delta = z*self.w/_FOCAL
        return v+((_HORIZON-self.y)/self.h-v)*delta/(1+delta)

    def turn(self, label, profile, cx=.5, z=0., n=20, aspect=1., lip=0., wrap=False):
        # Profile may begin on the inside floor of a hollow vessel and climb
        # over the rim before descending along its exterior.
        pts = []
        for v, r in profile:
            for j in range(n):
                a = 2*pi*j/n
                nose = lip*max(0., -cos(a))**10*max(0., 1-v/.32)**2
                off = r*aspect*sin(a)
                pts.append((cx+r*cos(a)-nose, self.level(v-.32*nose, off), z+off))
        self.rings(label, pts, n, wrap)

    def tube(self, label, nodes, radius, steps=1, n=8):
        """Sweep a round section along a curve, transporting its radial axes."""
        r0, r1 = radius if isinstance(radius, tuple) else (radius, radius)
        points = []
        path = _path(nodes, steps)
        axis = (0., 0., 1.)
        for i, (x, y, z) in enumerate(path):
            a, b = path[max(0,i-1)], path[min(i+1,len(path)-1)]
            tangent = _unit((b[0]-a[0], (b[1]-a[1])*self.h/self.w, b[2]-a[2]))
            if abs(sum(u*v for u,v in zip(tangent,axis))) > .99:
                axis = min(((1,0,0),(0,1,0),(0,0,1)), key=lambda p: abs(sum(u*v for u,v in zip(tangent,p))))
            side = _unit(_cross(axis, tangent))
            axis = _cross(tangent, side)
            radius_i = r0+(r1-r0)*i/(len(path)-1)
            for j in range(n):
                a = 2*pi*j/n
                u,v,w = (radius_i*(s*cos(a)+t*sin(a)) for s,t in zip(axis,side))
                points.append((x+u, y+v*self.w/self.h, z+w))
        self.rings(label, points, n)

    def plank(self, label, center, v, width, height, depth, yaw=0.):
        """Thin board with chamfered corners and a slight turn about vertical."""
        c, s = cos(yaw), sin(yaw)
        a, b = width/2, depth/2
        e = min(a,b)*.08
        loop = [(-a+e,-b),(a-e,-b),(a,-b+e),(a,b-e),(a-e,b),(-a+e,b),(-a,b-e),(-a,-b+e)]
        points = []
        for y in (v,v+height):
            for u,w in loop:
                x, z = u*c-w*s, w*c+u*s
                points.append((center+x,self.level(y,z),z))
        self.rings(label,points,len(loop))


def _prop(make):
    def add(g, key, x, y, w, h, d):
        if not all(map(isfinite,(x,y,w,h,d))) or min(w,h,d) <= 0:
            raise ValueError("Props require finite coordinates and positive dimensions and depth")
        shape = _Model(y,w,h)
        make(shape)
        shape.emit(g,key,x,d)
    add.__name__ = make.__name__
    add.__doc__ = make.__doc__
    return add


@_prop
def hookah(p):
    """Hookah with a broad flask, tray, coal bowl and a hose looping to the left."""
    cx = .604
    p.turn("Water chamber", [(.578,.096),(.606,.12),(.69,.128),(.72,.147),
          (.752,.196),(.792,.298),(.83,.36),(.872,.387),(.924,.38),(.96,.334),
          (.977,.318),(.986,.351),(.997,.352),(1,.326)],cx,n=24)
    p.turn("Seal and valve body", [(.454,.055),(.477,.078),(.485,.122),(.502,.126),
          (.509,.111),(.56,.111),(.566,.134),(.584,.136),(.593,.125),(.622,.125),
          (.634,.149),(.644,.14)],cx)
    p.turn("Turned brass stem", [(.142,.058),(.181,.081),(.19,.074),(.206,.042),
          (.239,.044),(.254,.069),(.281,.081),(.302,.07),(.324,.04),(.409,.04),
          (.426,.064),(.438,.066),(.451,.049),(.475,.059)],cx,n=16)
    p.turn("Ash tray", [(.152,.084),(.141,.257),(.127,.29),(.125,.311),
          (.132,.313),(.157,.276),(.169,.086)],cx,n=24)
    p.turn("Ceramic bowl", [(.045,.085),(.012,.125),(.004,.154),(.014,.165),
          (.05,.155),(.08,.126),(.101,.074),(.116,.065),(.128,.072),(.158,.068)],cx)
    p.tube("Purge valve",[(.695,.534,0),(.779,.509,0),(.795,.486,0)],(.049,.032))
    p.tube("Purge cap",[(.79,.495,0),(.808,.478,0)],.048)
    p.tube("Hose socket",[(.537,.543,-.059),(.444,.515,-.102),(.396,.515,-.115)],(.057,.044))
    p.tube("Braided hose",[(.414,.514,-.115),(.346,.524,-.18),(.308,.588,-.202),
          (.342,.783,-.303),(.299,.892,-.331),(.202,.921,-.306),(.105,.885,-.265),
          (.04,.798,-.184),(.035,.667,-.097),(.102,.562,-.052),(.184,.506,-.035)],
          .021,steps=4)
    p.tube("Hose grip",[(.177,.512,-.036),(.226,.472,-.03),(.268,.435,-.024)],(.036,.029))
    p.tube("Mouthpiece",[(.265,.438,-.024),(.351,.356,-.015)],(.027,.013))


@_prop
def bottle(p):
    """Long-necked bottle with a raised collar, shoulder and paper band."""
    p.turn("Glass bottle",[(.022,.159),(.092,.168),(.26,.17),(.311,.19),
          (.351,.249),(.399,.42),(.441,.487),(.481,.497),(.961,.497),
          (.987,.471),(1,.396)],n=16)
    p.turn("Stopper",[(0,.178),(.009,.203),(.062,.203),(.074,.218),(.089,.212),
          (.097,.178)],n=16)
    p.turn("Label",[(.525,.5),(.846,.5)],n=16)


@_prop
def mug(p):
    """Cylindrical coffee cup with an open right-hand handle."""
    p.turn("Porcelain",[(.8,.297),(.695,.329),(.035,.347),(.008,.354),(0,.37),
          (.011,.379),(.094,.377),(.745,.357),(.863,.324),(.939,.263),(.953,.233),
          (.992,.232),(1,.218)],.379)
    p.turn("Coffee",[(.084,.343),(.164,.341)],.379)
    p.tube("Loop handle",[(.71,.21,0),(.823,.15,0),(.944,.218,0),(.955,.4,0),
          (.908,.572,0),(.793,.719,0),(.699,.756,0)],.047,steps=3)


@_prop
def vase(p):
    """Round-bellied vase with recessed neck and a flared lip."""
    p.turn("Glazed clay",[(.285,.132),(.197,.113),(.099,.129),(.021,.19),
          (0,.21),(.007,.233),(.028,.227),(.103,.166),(.188,.148),(.241,.162),
          (.305,.222),(.386,.373),(.46,.445),(.548,.488),(.652,.5),(.761,.47),
          (.851,.405),(.928,.313),(.965,.249),(.993,.249),(1,.237)],n=24)


@_prop
def jug(p):
    """Pitcher with a pulled spout to the left and a curved grip to the right."""
    p.turn("Pitcher",[(.695,.278),(.46,.235),(.19,.177),(.067,.203),(.009,.222),
          (0,.246),(.015,.253),(.093,.226),(.179,.21),(.27,.227),(.409,.275),
          (.559,.338),(.668,.354),(.794,.334),(.885,.295),(.965,.215),
          (.991,.214),(1,.201)],.355,n=24,lip=.127)
    p.tube("Strap handle",[(.55,.14,0),(.717,.08,0),(.873,.098,0),(.951,.201,0),
          (.942,.367,0),(.832,.552,0),(.676,.667,0)],(.039,.053),steps=3)


@_prop
def glass(p):
    """Tumbler with a heavy base and inset liquid surface."""
    p.turn("Blown glass",[(.87,.365),(.031,.468),(.003,.476),(0,.493),
          (.012,.5),(.958,.411),(.992,.39),(1,.365)],n=16)
    p.turn("Drink",[(.269,.446),(.862,.37)],n=16)


@_prop
def bowl(p):
    """Open serving bowl on a raised foot."""
    p.turn("Stoneware",[(.733,.144),(.696,.235),(.541,.339),(.32,.416),
          (.062,.465),(.009,.477),(0,.493),(.027,.5),(.175,.49),(.408,.451),
          (.634,.38),(.807,.28),(.889,.187),(.975,.186),(1,.171)],n=24)


@_prop
def candle(p):
    """Votive with a glass wall, dropped wax pool, wick and flame."""
    p.turn("Votive glass",[(.88,.385),(.104,.449),(.085,.461),(.089,.493),
          (.116,.5),(.965,.452),(1,.406)],n=16)
    p.turn("Wax pool",[(.494,.421),(.892,.39)],n=16)
    p.tube("Wick",[(.489,.5,0),(.5,.425,0)],.016,n=6)
    p.turn("Flame",[(0,.008),(.149,.068),(.256,.107),(.343,.103),
          (.405,.065),(.433,.016)],n=12)


@_prop
def plant(p):
    """Asymmetric cluster of folded leaves above a tapered terracotta pot."""
    p.turn("Tapered pot",[(.716,.212),(.67,.211),(.66,.223),(.66,.25),
          (.672,.26),(.724,.257),(.737,.236),(.985,.19),(1,.177)])
    p.turn("Soil",[(.679,.21),(.75,.2)],n=16)
    for x,y,z,r in [(.49,.154,0,.016),(.295,.36,.072,.012),
                    (.703,.304,-.018,.012),(.51,.458,-.132,.01)]:
        p.tube("Stalk",[(.5,.712,0),(.489+.16*(x-.5),.55,.4*z),
                       (.5+.73*(x-.5),y+.069,z), (x,y,z)],(r,.005),steps=2,n=6)
    blades = [
        (.49,.157,0, .388,.0,.095,.068), (.49,.159,0, .703,.038,-.071,.082),
        (.497,.246,.0, .174,.126,.02,.073), (.497,.272,.0, .813,.167,.133,.084),
        (.298,.358,.072, .025,.248,.049,.079), (.298,.358,.072, .018,.41,.084,.067),
        (.703,.304,-.018, .936,.197,.12,.063), (.703,.306,-.018, .998,.361,-.11,.084),
        (.483,.393,0, .245,.228,-.154,.09), (.483,.42,0, .646,.212,-.26,.083),
        (.404,.488,.06, .061,.544,.089,.066), (.614,.483,-.02, .92,.54,.04,.089),
        (.51,.454,-.13, .137,.412,-.311,.079), (.51,.456,-.13, .82,.447,-.306,.069),
        (.495,.517,-.12, .318,.645,-.224,.077), (.49,.518,-.12, .624,.63,-.25,.073)]
    for a,b,c,x,y,z,r in blades:
        # A short midrib joins two bowed half-blades. Drooping tips point
        # downward on horizontal leaves and outward on the upright shoots.
        dx, dy = x-a, (y-b)*p.h/p.w
        nx, ny, _ = _unit((-dy, dx, 0))
        pts, faces = [(a,b,c)], []
        for i in range(1,6):
            t = i/6
            k = sin(pi*t)
            for side in (-1,0,1):
                spread = side*r*k*(1.25-.49*t)
                pts.append((a+t*dx+nx*spread,
                            b+t*(y-b)-.064*k*abs(ny)+ny*spread*p.w/p.h,
                            c+t*(z-c)-k*r*(.56-.38*abs(side))))
            j = len(pts)-3
            for s in (j,j+1):
                faces.append((0,s+1,s) if i == 1 else (s-3,s-2,s+1,s))
        pts.append((x,y,z))
        faces.extend([(13,14,16),(14,15,16)])
        p.parts.append(("Folded leaf",pts,faces))


@_prop
def pendant(p):
    """Suspended factory shade with a curled lower rim and exposed bulb."""
    p.turn("Ceiling rose",[(0,.082),(.011,.087),(.021,.078),(.036,.039),(.04,.023)],n=12)
    p.tube("Flex",[(.50,.034,0),(.50,.53,0)],.008,n=6)
    p.turn("Lampholder",[(.509,.03),(.528,.042),(.548,.061),(.559,.098),
          (.62,.1),(.633,.128),(.65,.132),(.665,.108)],n=16)
    p.turn("Reflector",[(.647,.098),(.653,.14),(.677,.179),(.74,.27),
          (.811,.426),(.837,.487),(.849,.5),(.859,.497),(.863,.479),(.847,.46),
          (.826,.411),(.754,.258),(.688,.165),(.676,.112)],n=24,wrap=True)
    p.turn("Socket",[(.671,.081),(.797,.079),(.816,.072)],n=12)
    p.turn("Pear bulb",[(.796,.057),(.836,.068),(.88,.106),(.926,.117),
          (.971,.084),(.993,.048),(1,.009)],n=16)


@_prop
def lantern(p):
    """Hanging round paper lantern with bamboo hoops and a knotted tassel."""
    p.tube("Suspension",[(.5,0,0),(.5,.142,0)],.012,n=6)
    p.turn("Top collar",[(.104,.069),(.119,.074),(.13,.169),(.153,.186),(.175,.17)],n=16)
    # Shallow corrugations share one continuous skin.
    profile = []
    for i in range(25):
        theta = -1.23+2.46*i/24
        profile.append((.49+.367*sin(theta),.5*cos(theta)+(.008 if i%2 else 0)))
    p.turn("Pleated paper",profile,n=20)
    p.turn("Bottom collar",[(.827,.178),(.85,.184),(.872,.165),(.877,.094)],n=16)
    p.turn("Knot",[(.874,.035),(.893,.04),(.913,.025)],n=12)
    for i in range(-2,3):
        p.tube("Tassel",[(.5,.905,0),(.5+.012*i,.95,.01*i),(.5+.028*i,.999-.004*i*i,.012*i)],
               (.011,.015),n=5)


@_prop
def lamp(p):
    """Table lamp with a pierced fabric shade and a turned foot."""
    p.turn("Foot",[(.727,.074),(.838,.097),(.878,.133),(.921,.216),
          (.944,.31),(.958,.328),(.989,.321),(1,.283)])
    p.turn("Stem",[(.336,.072),(.399,.079),(.42,.052),(.693,.052),
          (.716,.086),(.746,.094),(.771,.072)],n=12)
    p.turn("Shade",[(0,.291),(.012,.307),(.425,.496),(.444,.5),
          (.449,.483),(.018,.29),(.008,.277)],n=24,wrap=True)


def _legs(p, top, base, radius):
    """Tapered splayed legs and a pair of side stretchers."""
    for sign in (-1,1):
        pair = []
        for side in (-1,1):
            start = (.5+sign*top,base-.024*side,.27*side)
            end = (.5+sign*(.445 if side<0 else .39),.942-.058*side,.375*side)
            p.tube("Tapered leg",[start,end],radius,n=8)
            pair.append(tuple(a*.42+b*.58 for a,b in zip(start,end)))
        p.tube("Side stretcher",pair,radius[1]*.71,n=8)


@_prop
def stool(p):
    """Bar stool with four splayed legs, foot rail and padded round seat."""
    _legs(p,.286,.161,(.05,.034))
    p.tube("Foot rail",[(.116,.706,-.344),(.884,.706,-.344)],.029,n=8)
    p.tube("Rear rail",[(.147,.624,.338),(.853,.624,.338)],.022,n=8)
    p.turn("Seat frame",[(.093,.438),(.115,.465),(.159,.446),(.178,.418)])
    p.turn("Padded seat",[(0,.35),(.012,.44),(.039,.491),(.075,.5),
          (.109,.479),(.117,.442)],n=24)


@_prop
def chair(p):
    """Cafe chair with a curved back, vertical spindles and a rounded seat."""
    _legs(p,.35,.507,(.043,.028))
    p.turn("Seat apron",[(.464,.465),(.521,.46),(.538,.424)],aspect=.838)
    p.turn("Round seat",[(.415,.38),(.429,.469),(.45,.5),(.481,.496),(.491,.466)],
           n=24,aspect=.854)
    for sign in (-1,1):
        p.tube("Back post",[(.5+sign*.352,.5,.254),(.5+sign*.364,.265,.356),
               (.5+sign*.421,.038,.39)],(.043,.036))
    p.tube("Crest rail",[(.065,.055,.366),(.221,.015,.432),(.5,.002,.465),
           (.779,.015,.432),(.935,.055,.366)],.061,steps=4,n=10)
    p.tube("Lower rail",[(.142,.345,.325),(.5,.328,.365),(.858,.345,.325)],.031,steps=4)
    for i in range(-2,3):
        p.tube("Spindle",[(.5+i*.132,.333,.365-.008*i*i),(.5+i*.148,.196,.427-.012*i*i),
               (.5+i*.155,.014+.002*i*i,.464-.011*i*i)],.018,steps=2,n=6)


@_prop
def books(p):
    """Uneven stack of four hardbacks with separate boards and inset page blocks."""
    for cx, top, width, height, yaw in [(.54,0,.79,.207,.078),(.48,.207,.87,.25,-.091),
                                        (.54,.457,.86,.21,.035),(.5,.667,.968,.333,-.028)]:
        thickness = .122*height
        depth = width*.636
        p.plank("Upper cover",cx,top,width,thickness,depth,yaw)
        p.plank("Pages",cx,top+thickness,width*.962,height-2*thickness,depth*.937,yaw)
        p.plank("Lower cover",cx,top+height-thickness,width,thickness,depth,yaw)


TYPES = {f.__name__: f for f in (hookah, bottle, mug, vase, plant, pendant, lantern,
                                stool, chair, books, jug, glass, candle, bowl, lamp)}


def build(g, kind, key, x, y, w, h, d):
    """Dispatch an entry from a measured-prop list by its type name."""
    TYPES[kind](g, key, x, y, w, h, d)
