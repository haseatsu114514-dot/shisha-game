"""Chapter one. Two keepsakes per friend, with a common open airway and socket."""


def tonari_keepsakes():
    brass = mat('Antique brass', 'd59649', .86, .27)
    honey = mat('Lamp honey', 'ffaf37', .17, .22, .55, .25)
    cream = mat('Double cream', 'fff2d9', .08, .28, .29)
    espresso = mat('Espresso', '402121', .09, .22, .5)
    scarlet = mat('Candy apple', 'de142a', .18, .19, .69)
    apple = mat('Granny Smith', '87ce20', .16, .18, .62)
    pine = mat('Leaf enamel', '087845', .14, .24, .48)
    ink = mat('Jet lacquer', '171725', .36, .2, .57)
    signs = (-1, 1)

    def steps(n):
        return [i / n for i in range(n + 1)]

    def plate(label, outline, y, depth, material, edge=.025):
        # Small cast pieces face the player. The back is set into the sleeve.
        n = len(outline)
        verts = [(x, y + d, z) for d in (0, depth) for x, z in outline]
        faces = [tuple(range(n)), tuple(reversed(range(n, n * 2)))]
        faces += [(j, n + j, n + (j + 1) % n, (j + 1) % n) for j in range(n)]
        ob = mesh(label, verts, faces, material)
        bevel = ob.modifiers.new('Soft enamel edges', 'BEVEL')
        bevel.width, bevel.segments = edge, 3
        ob.modifiers.new('Polish', 'WEIGHTED_NORMAL')
        return ob

    def petal(base, end, width, color, seam=None, depth=.06):
        p = Vector(base)
        axis = Vector(end) - p
        side = Vector((0, -1, 0)).cross(axis).normalized()
        front = axis.cross(side).normalized()

        def loc(t, s):
            swell = sin(pi * t)
            return p + axis * t + swell * (s * width * side + front * depth * (1.25 - s*s))

        verts = [loc(.001 + .998*t, i/4) for t in steps(14) for i in range(-4, 5)]
        faces = [(i,i+9,i+10,i+1) for i in range(126) if i % 9 != 8]
        o = mesh('Petal', verts, faces, color, True)
        o.modifiers.new('Petal thickness', 'SOLIDIFY').thickness = .04
        if seam:
            wire([loc(t, 0) for t in steps(14)], .014, seam)

    def rim(x, y, z, w, h, t, color):
        wire([(x+w*cos(a*tau/48), y, z+h*sin(a*tau/48)) for a in range(48)], t, color, True)

    def ferrule(color, trim):
        band(.137,.21,.717,color)
        for z in (.048,.226):
            tor(z,.7,.031,trim)

    # A folded baker boy cap, square spectacles and swept moustache.
    start(1, 'bond_sumi_a', '髭と丸帽')
    walnut = mat('Toasted walnut', '9c582d', .12, .32)
    tweed = mat('Charcoal tweed', '302e39', .1, .47, .07)
    glass = mat('Bottle green lenses', '174348', .46, .16, .5)
    body([(0,.662),(.04,.683),(.2,.68),(.34,.75),(.46,.823),(.66,.856),
          (1.81,.87),(1.95,.8),(2.04,.609),(2.28,.5),(2.47,.459),
          (3.18,.484),(3.395,.532),(3.44,.492)], walnut)
    tor(.203,.706,.046,brass)
    band(.418,.1,.834,BLACK)
    lathe('Newsboy cap', [(1.88,.82),(1.917,.935),(2.103,1.1),(2.26,1.105),
          (2.45,.968),(2.565,.715),(2.59,.491),(2.55,.437),(1.87,.536)], tweed,
          128, mod=lambda a,z,r: r+.036*cos(a*8) if r>.7 else r)
    band(1.928,.166,.965,ink)
    tor(1.989,.96,.024,brass)
    ball((0,-.737,1.882),(.868,.378,.084),BLACK)
    for s in signs:
        # Rounded-square frame bent to match the cylindrical face.
        def corner(v):
            return copysign(abs(v)**.48,v)
        outline = [(.55*s+.443*corner(cos(t*tau/48)),1.532+.257*corner(sin(t*tau/48)))
                   for t in range(48)]
        verts = [xyz(a,z,.886) for a,z in outline]+[xyz(.55*s,1.532,1.004)]
        mesh('Lens', verts, [(i,(i+1)%48,48) for i in range(48)],glass,True)
        wire([xyz(a,z,.91) for a,z in outline], .063,ink,True)
        wire([xyz(a,z,.944) for a,z in outline], .015,brass,True)
        ball(xyz(.983*s,1.666,.957),.044,GOLD)
        ball((s*.313,-.872,.948),(.437,.184,.181),espresso).rotation_euler.y = s*.29
        wire([(s*(.44+.508*t),-.804+.291*t,.902-.091*sin(pi*t)+.166*t*t)
              for t in steps(20)],.094,espresso)
        ball((s*.943,-.514,1.06),.095,espresso)
    wire([(-.12,-.902,1.566),(0,-.932,1.603),(.12,-.902,1.566)],.05,ink)
    ball((0,-.889,1.142),(.153,.112,.092),brass)
    band(2.69,.122,.531,ink)
    tor(2.648,.521,.023,brass)

    # The one entrance lamp left on at closing, and the old shop key.
    start(2, 'bond_sumi_b', '店の灯り')
    oil = mat('Green patina', '1c4a42', .65, .31)
    amber = mat('Lit amber', 'ffd077', .07, .2, .57, .58)
    body([(0,.664),(.05,.718),(.27,.68),(.39,.74),(.54,.826),(.72,.848),
          (1.851,.848),(2.08,.8),(2.365,.495),(2.56,.469),(3.36,.503),(3.44,.449)],oil)
    lathe('Amber panes',[(.47,.766),(.546,.911),(1.95,.936),(2.01,.817),(2,.717),(.467,.69)],amber,12,True)
    for i in range(8):
        a=(i+.5)*tau/8
        wire([xyz(a,z,r) for z,r in ((.407,.76),(.555,.903),(1.95,.938),(2.12,.809))],.044,brass)
    for z,r in ((.511,.96),(1.99,1.036)):
        band(z,.112,r,oil)
        tor(z,r,.033,GOLD)
    lathe('Reflector',[(2,.53),(2,1.073),(2.04,1.079),(2.41,.659),
          (2.455,.552),(2.463,.457)],oil,16,True)
    tor(2.055,1.067,.04,brass)
    tor(2.431,.61,.06,brass)
    tor(2.621,.484,.036,GOLD)
    ferrule(oil,brass)
    for s in signs:
        wire([(s*(.805+.374*sin(pi*t)),0,.535+t*1.427) for t in steps(32)],.06,brass)
    rim(-.113,-.994,1.687,.261,.252,.07,brass)
    rim(-.113,-1.026,1.687,.248,.242,.025,GOLD)
    wire([(-.062,-1.009,1.456),(.132,-1.021,.582)],.079,brass)
    for z in (.711,.916):
        x=.126-(z-.585)*.22
        wire([(x,-1.016,z),(x+.233,-1.016,z+.061)],.067,brass)
    for i in range(6):
        ball((-.113+.223*cos(i*pi/3),-1.063,1.687+.223*sin(i*pi/3)),.033,GOLD)

    # Naru's pastry shop. A crimped crust, chocolate ganache, vanilla piping and cherries.
    start(3, 'bond_naru_a', 'バニラタルト')
    biscuit = mat('Baked pastry', 'd38638', .08, .33)
    fondant = mat('Caramel', '9f4b20', .09, .2, .48)
    body([(0,.662),(.045,.689),(.267,.631),(.415,.589),(.522,.744),
          (1.647,.742),(1.938,.609),(2.33,.474),(3.08,.455),(3.39,.502),(3.44,.461)],cream)
    ferrule(espresso,GOLD)
    lathe('Fluted tart',[(.49,.579),(.48,.836),(.512,.899),(1.024,1.134),(1.138,1.117),
          (1.171,.967),(1.073,.846),(.68,.572)],biscuit,180,
          mod=lambda a,z,r:r+.044*cos(a*30))
    band(1.23,.25,1.075,espresso,.05)
    tor(1.343,1.032,.065,fondant)
    for i in range(12):
        a=i*tau/12
        scoop=ball(xyz(a,1.508,.792),(.243,.304,.26),cream)
        scoop.rotation_euler=(0,.4,a)
        ball(xyz(a,1.518,1.099),.05,honey)
    lathe('Vanilla cream',[(1.52,.71),(1.652,.842),(1.888,.803),(2.164,.672),
          (2.318,.55),(2.35,.449),(1.909,.451)],cream,110,
          mod=lambda a,z,r:r+.067*cos(a*10+z*8) if r>.53 else r)
    for s in signs:
        ball((s*.339,-.693,2.029),(.302,.304,.325),scarlet)
        wire([(s*.339,-.69,2.288),(s*.227,-.604,2.514),(.033,-.494,2.812)],.028,espresso)
    petal((.05,-.477,2.624),(.784,-.349,2.69),.158,pine,apple)
    for i in range(2):
        ball((-.788+.167*i,-.225,2.115),(.113,.128,.625-.06*i),espresso).rotation_euler.y=-.42
    tor(2.843,.472,.032,biscuit)

    # A real open wire cage around a black and white stem, two fine chains on the handle.
    start(4, 'bond_naru_b', '銀の泡立て器')
    body([(0,.669),(.052,.726),(.269,.617),(.449,.507),(.685,.467),
          (1.93,.446),(2.165,.517),(2.324,.63),(2.522,.61),(2.715,.51),
          (3.207,.476),(3.413,.485),(3.44,.455)],ink)
    ferrule(ink,SILVER)
    lathe('White jacket',[(.335,.478),(.47,.534),(1.848,.481),(2.223,.566),
          (2.236,.44),(.385,.389)],cream)
    band(1.324,.726,.528,ink)
    for z in (1.028,1.589):
        tor(z,.528,.025,honey)
    ball((0,-.513,1.298),(.195,.088,.224),honey,10)
    for i in range(10):
        a=(i+.5)*tau/10
        wire([xyz(a,.243+2.056*t,.55+.565*max(0,sin(t**.73*pi))**.86)
              for t in steps(48)],.054,SILVER)
    for z in (.28,2.269):
        tor(z,.614,.048,brass)
    band(2.454,.299,.679,ink)
    for i in range(2):
        wire([xyz(1.43*t,2.318+.126*t*t+.088*i,.699) for t in [k/18 for k in range(-18,19)]],.024,SILVER)
    tor(2.643,.586,.046,SILVER)

    # Adam wears red on his right (viewer left) and green on his left.
    start(5, 'bond_adam_a', '双子の林檎')
    body([(0,.672),(.06,.712),(.257,.69),(.415,.598),(.846,.458),(1.62,.464),
          (2.36,.508),(2.676,.448),(3.304,.487),(3.414,.551),(3.44,.51)],cream)
    ferrule(ink,GOLD)
    band(.322,.122,.714,ink)
    tor(.386,.671,.036,GOLD)
    tor(2.51,.501,.04,GOLD)
    band(2.692,.254,.494,ink)
    for s,color in zip(signs,(scarlet,apple)):
        # Carve the back of each fruit to fit the barrel, keeping the bore clear.
        fruit = lathe('Orchard', [(-.645,.015),(-.689,.165),(-.71,.266),(-.668,.33),
                     (-.549,.425),(-.368,.493),(-.037,.575),(.227,.584),(.449,.546),
                     (.596,.423),(.662,.296),(.639,.206),(.494,.027)],color,90,
                     mod=lambda a,z,r:r*(1+.034*cos(5*a)))
        for v in fruit.data.vertices:
            x,y,z = v.co
            x = s*.544+x*.987
            y = y*.742-.311
            if hypot(x,y) < .403:
                y = -sqrt(.403**2-x*x)
            v.co = (x,y,1.298+1.168*z+s*.066)
        wire([(s*(.544+.19*t-.16*t*t),-.315,1.767+s*.066+.635*t) for t in steps(12)],.057,espresso)
        petal((s*.542,-.314,2.253+s*.066),(s*1.123,-.28,2.521+s*.066),.183,
              pine if s<0 else apple,GOLD)
        for i in range(7):
            ball(xyz((i+.5)*s*pi/7,.148,.726),.04,color)

    start(6, 'bond_adam_b', '八角の銀河')
    galaxy = mat('Midnight sky','182955',.46,.21,.57)
    anise = mat('Star anise','cb602a',.53,.21,.59)
    body([(0,.663),(.045,.73),(.339,.708),(.487,.644),(.796,.497),
          (2.375,.47),(2.727,.578),(2.85,.557),(3.31,.467),(3.415,.511),(3.44,.481)],galaxy)
    ferrule(galaxy,GOLD)
    tor(.38,.696,.033,GOLD)
    tor(2.666,.571,.041,GOLD)
    for i in range(8):
        theta = i*pi/4
        dx,dz = sin(theta),cos(theta)
        outline = [(u*dx+v*dz,1.52+u*dz-v*dx)
                   for u,v in ((.073,0),(.311,-.183),(.593,-.195),(.998,0),
                               (.593,.195),(.311,.183))]
        plate('Star anise',outline,-.68,.264,anise,.048)
        wire([(x,-.681,z) for x,z in outline],.027,GOLD,True)
        stone=ball((.534*dx,-.709,1.52+.534*dz),(.102,.065,.214),honey,10)
        stone.rotation_euler.y=theta
    ball((0,-.753,1.52),.232,GOLD,12)
    ball((0,-.875,1.52),.188,galaxy,10)
    wire([(1.145*cos(t),-.805*sin(t),1.52+.575*cos(t)+.104*sin(t))
          for t in [i*tau/100 for i in range(100)]],.031,GOLD,True)
    for s,color in zip(signs,(scarlet,apple)):
        ball((s*.895,-.503,1.586+s*.448),.218,color)
        for j in range(6):
            ball(xyz(.448*j*s,2.638+.125*sin(j*1.4),.56),.042,GOLD)

    # Tsumugi's rose is built from distinct cupped petals and a winding thorn vine.
    start(7, 'bond_tsumugi_a', '棘の薔薇')
    plum=mat('Plum glaze','512346',.32,.21,.58)
    garnet=mat('Garnet petals','840c38',.27,.23,.6)
    rose=mat('Wild rose','cd0b34',.21,.23,.51)
    blush=mat('Rose horizon','ff6065',.2,.24,.47)
    body([(0,.658),(.068,.705),(.254,.662),(.394,.548),(.65,.474),
          (1.824,.483),(2.178,.543),(2.351,.545),(2.866,.44),(3.298,.493),
          (3.409,.541),(3.44,.47)],plum)
    ferrule(garnet,ROSE)
    tor(2.49,.523,.033,ROSE)
    wire([xyz(.24+t*2.7*pi,.277+t*2.157,.523+.101*(1-t)) for t in steps(88)],.046,ROSE)
    for s in signs:
        petal((s*.358,-.211,1.882),(s*1.177,-.164,2.411),.249,pine,ROSE)
        petal((s*.218,-.422,.957),(s*1.114,-.339,.483),.185,pine,ROSE)
        for i in range(2):
            petal((s*.492,-.065,.52+i*1.625),(s*.806,-.083,.365+i*1.704),.056,ROSE)
    # The rim of each petal rolls away from its high centre.
    for j,(n,r,y,shade) in enumerate([(7,.979,-.612,garnet),(6,.758,-.793,rose),
                                     (5,.517,-.925,scarlet),(4,.293,-1.05,blush)]):
        for i in range(n):
            a=(i/n+j*.136)*tau
            def bloom(t,u):
                width = 3.86/n
                phi = a + width*u + t*.39
                rad = r*(.172 + t*(.864-.236*u*u))
                depth = y + .122*(1-t) - .145*sin(t*pi) + .065*u
                return (rad*sin(phi), min(-.405,depth+.166*rad*cos(phi)), 1.481+rad*cos(phi))
            v=[bloom(t,-1+u*2) for t in steps(9) for u in steps(12)]
            f=[(k,k+1,k+14,k+13) for k in range(117) if k%13!=12]
            p=mesh('Folded rose petal',v,f,shade,True)
            p.modifiers.new('Velvet', 'SOLIDIFY').thickness=.03
            wire([bloom(1,-1+u*2) for u in steps(12)],.013,blush if j<2 else rose)
    ball((0,-1.05,1.482),(.138,.097,.146),rose)

    start(8, 'bond_tsumugi_b', '夜の絵具')
    porcelain=mat('Porcelain palette','ffe5bd',.12,.24,.48)
    cobalt=mat('Prussian blue','263ed2',.19,.18,.55)
    lilac=mat('Iris','b870ed',.2,.18,.54)
    teal=mat('Viridian','1cb193',.18,.2,.51)
    body([(0,.661),(.066,.692),(.22,.665),(.457,.531),(.58,.48),
          (2.038,.507),(2.376,.616),(2.49,.598),(2.777,.46),(3.346,.488),
          (3.415,.538),(3.44,.471)],plum)
    ferrule(plum,ROSE)
    for z in (2.287,2.411):
        tor(z,.614,.036,ROSE)
    outline=[]
    for a in [tau*i/76 for i in range(76)]:
        notch = exp(-((a-4.002)/.373)**2)
        outline.append((.961*cos(a)+.235*notch, 1.468+.233*cos(a)+.794*sin(a)+.341*notch))
    plate('Palette edge',outline,-.582,.209,ROSE,.069)
    plate('Ivory palette',[(x*.967,1.46+.964*(z-1.46)) for x,z in outline],-.612,.162,porcelain,.048)
    for i,(a,c) in enumerate(zip((3.08,2.49,1.823,1.117,.424,-.259), (plum,cobalt,teal,honey,scarlet,rose))):
        x=.742*cos(a)
        z=1.482+.605*sin(a)+.19*cos(a)
        ball((x,-.639,z),(.153,.086,.141),c)
        ball((x+.036,-.676,z+.066),(.093,.059,.093),c)
    ball((.4,-.633,1.156),(.124,.034,.165),plum)
    rim(.4,-.65,1.156,.122,.166,.027,ROSE)
    # A fine brush crosses the palette from point to ferrule.
    wire([(-.881,-.748,.376),(.346,-.774,1.64)],.056,plum)
    wire([(.198,-.78,1.484),(.493,-.787,1.801)],.087,ROSE)
    petal((.436,-.791,1.739),(.857,-.785,2.263),.158,espresso)
    petal((.633,-.871,1.968),(.887,-.815,2.282),.113,rose)

    # The wing hair clips and heart choker on Minto's café costume.
    start(9, 'bond_minto_a', '小悪魔の翼')
    neon = mat('Green ribbon','75ea36',.21,.21,.52,.09)
    violet = mat('Violet wing','68337f',.31,.22,.42)
    body([(0,.665),(.052,.706),(.223,.685),(.45,.541),(.714,.57),(.985,.669),
          (1.531,.611),(2.11,.523),(2.347,.572),(2.438,.551),(2.807,.448),
          (3.285,.472),(3.389,.518),(3.44,.48)],ink)
    ferrule(violet,neon)
    for z,r in ((.54,.554),(.692,.571),(2.45,.539)):
        tor(z,r,.033,neon)
    for s in signs:
        # Scalloped enamel bat wing. Flat enough to clear the hole behind the heart.
        edge=[(.411,.984),(.596,1.307),(.723,1.128),(.83,1.47),(.984,1.377),
              (1.029,1.725),(1.196,1.645),(1.159,2.056),(.929,2.434),
              (.696,2.093),(.362,1.858)]
        outline = [(x*s,z) for x,z in edge]
        plate('Bat wing',outline,-.199,.352,ink,.055)
        wire([(x,-.209,z) for x,z in outline],.033,ink,True)
        for k in (2,4,6):
            xe,ze=edge[k]
            petal((s*.445,-.226,1.621),(s*xe,-.214,ze+.064),.113,violet)
            wire([(s*(.426*(1-t)+xe*t),-.306,1.594*(1-t)+(ze+.038)*t+.267*sin(pi*t))
                  for t in steps(12)],.024,neon)
        # Curved, tapering lacquer horns.
        horn=lathe('Little horn',[(0,.04),(.005,.206),(.084,.224),(.278,.192),
                   (.411,.133),(.579,.069),(.706,.012),(.636,.009)],ink,48)
        for v in horn.data.vertices:
            q=v.co.z/.706
            v.co.x+=s*(.589+.382*q*q)
            v.co.z+=2.084
            v.co.y-=.201
        for z in (2.117,2.194):
            wire([(s*(.592+.208*cos(t*tau/32)),-.203+.211*sin(t*tau/32),z)
                  for t in range(32)],.025,SILVER,True)
        # Two folded ribbon loops and a trailing point on either side.
        ball((s*.409,-.507,1.288),(.346,.15,.316),neon).rotation_euler.y=-s*.35
        plate('Tail',[(x*s,z) for x,z in ((.18,1.216),(.815,.579),(.61,.634),
              (.588,.386),(.104,.93))],-.556,.145,neon)
    def heart(a):
        return (sin(a)**3,(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))/16)
    heart_shape=[heart(-i*tau/72) for i in range(72)]
    plate('Choker',[(x*.513,1.633+z*.531) for x,z in heart_shape],-.764,.244,GOLD,.048)
    plate('Candy heart',[(x*.458,1.627+z*.455) for x,z in heart_shape],-.843,.13,neon,.048)
    ball((-.206,-.848,1.781),(.097,.029,.048),cream).rotation_euler.y=-.456
    ball((.017,-.807,1.048),.085,GOLD)
    ball((.017,-.799,.88),(.091,.09,.142),violet,8)

    # Her family's original café speciality. Fluted sundae glass, mint scoops,
    # chocolate curls, two mint leaves, cherry and a striped wafer.
    start(10, 'bond_minto_b', '喫茶のパフェ')
    mint = mat('Chocolate mint','54d9b6',.095,.26,.52)
    eau = mat('Pressed soda glass','9bedde',.35,.15,.63)
    body([(0,.666),(.05,.709),(.192,.706),(.298,.621),(.344,.491),(.534,.469),
          (.632,.546),(.785,.764),(1.364,1.019),(1.426,.997),(1.59,.693),
          (1.944,.595),(2.463,.434),(3.293,.458),(3.403,.473),(3.44,.44)],eau)
    ferrule(eau,GOLD)
    for i in range(24):
        a=i*tau/24
        wire([xyz(a,z,r) for z,r in ((.58,.467),(.807,.773),(1.291,.993))],.038,eau)
    tor(1.334,1.01,.067,GOLD)
    band(1.46,.238,1.029,espresso)
    for i in range(12):
        a=i*tau/12
        ball(xyz(a,1.349,1.018),(.049,.047,.123+.14*(i%3)),espresso)
        scoop=ball(xyz(a,1.668,.824),(.231,.211,.179),cream)
        scoop.rotation_euler=(0,.4,a)
    for i in range(7):
        a=i*tau/7
        ball(xyz(a,1.973,.731),(.377,.369,.397),mint)
        for j in range(5):
            az=a+.199*sin(j*2.4)
            h=.217*cos(j*2.4)
            r=.736+sqrt(.13-h*h-.024*sin(j*2.4)**2)
            ball(xyz(az,1.973+h,r),(.065,.063,.081),espresso,6)
    for i in range(12):
        a=i*tau/12
        puff=ball(xyz(a,2.349,.509),(.156,.142,.177),cream)
        puff.rotation_euler=(0,.57,a)
    ball((.085,-.724,2.36),.247,scarlet)
    wire([(.084,-.687,2.54),(.162,-.597,2.704),(.127,-.422,2.862)],.025,espresso)
    petal((.312,-.474,2.256),(1.023,-.298,2.704),.202,pine,neon)
    petal((.247,-.521,2.331),(.581,-.434,2.841),.137,neon,pine)
    wafer=lathe('Rolled wafer',[(-.553,.013),(-.55,.122),(.553,.122),(.552,.051)],biscuit,40)
    wafer.location=(-.75,-.112,2.334)
    wafer.rotation_euler.y=-.476
    wire([(-.75+.125*cos(t*6*pi)-.469*(t-.5),-.112+.125*sin(t*6*pi),
           2.334+.925*(t-.5)+.059*cos(t*6*pi)) for t in steps(84)],.036,espresso)
    tor(2.59,.448,.029,espresso)
    tor(2.682,.45,.026,espresso)


tonari_keepsakes()
