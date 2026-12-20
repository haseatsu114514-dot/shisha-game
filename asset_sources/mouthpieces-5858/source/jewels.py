"""Jeweller's series. Distances in cm. Decorations wrap the outside only."""


def jewels():
    cylindrical = globals()["xyz"]
    xyz = cylindrical

    def turns(n):
        return [tau * k / n for k in range(n)]

    def plaque(label, a, z, r, perimeter, stone, rim, h=.075, edge=.018):
        # Girdle, offset crown facets and a flat table on a curved setting.
        def surface(uv, scale, lift):
            return xyz(a + uv[0] * scale / r, z + uv[1] * scale, r + lift)

        n = len(perimeter)
        mids = [((u + v) / 2, (s + t) / 2)
                for (u, s), (v, t) in zip(perimeter, perimeter[1:] + perimeter[:1])]
        vertices = ([surface(q, 1, -.032) for q in perimeter]
                    + [surface(q, 1, .011) for q in perimeter]
                    + [surface(q, .77, .73 * h) for q in mids]
                    + [surface(q, .48, h) for q in perimeter])
        faces = [tuple(reversed(range(n))), tuple(range(n * 3, n * 4))]
        for i in range(n):
            j = (i + 1) % n
            faces.extend([(i, j, n + j, n + i),
                          (n + i, n + j, 2 * n + i),
                          (n + j, 2 * n + j, 2 * n + i),
                          (2 * n + i, 2 * n + j, 3 * n + j),
                          (2 * n + i, 3 * n + j, 3 * n + i)])
        mesh(label, vertices, faces, stone)
        if rim:
            wire([surface(q, 1, .01) for q in perimeter], edge, rim, True)

    def cut(w, h, n=8, taper=0, angle=0, x=0, y=0):
        return [(x + u * cos(angle) - v * sin(angle), y + u * sin(angle) + v * cos(angle))
                for u, v in [(w * cos(t) * (1 - taper * sin(t)), h * sin(t)) for t in turns(n)]]

    def oval(a, z, r, w, h, depth, m, taper=0):
        wire([xyz(a + u / r, z + v, r) for u, v in cut(w, h, 48, taper)], depth, m, True)

    def path(a, r, points, width, m):
        wire([xyz(a + x / r, z, r) for x, z in points], width, m)

    pearl = mat('Seed pearl', 'ffefd5', .28, .22, .5)
    brass = mat('Old vermeil', 'b47630', .88, .23)
    cobalt = mat('Blue spinel', '1648d2', .46, .16, .5, .09)
    aqua = mat('Paraiba', '13ebb6', .37, .17, .38, .08)
    start(16, 'peacock', '孔雀の宮')
    teal = mat('Peacock green', '006860', .55, .20, .50)
    deep = mat('Deep lapis', '0c2541', .53, .22)
    # Raised peacock feathers on the surface of a round enamel bead.
    def orb(z):
        return .92 * sqrt(1-((z-1.40)/.90)**2)
    body([(0,.68),(.04,.723),(.16,.725),(.42,.679),(.49,.57),(.53,.51)]
         + [(z,orb(z)) for z in [.66+.02*i for i in range(76)]]
         + [(2.215,.46),(2.276,.438),(2.51,.433),(2.85,.439),
            (3.13,.504),(3.32,.604),(3.38,.596),(3.425,.543),(3.44,.48)],teal)
    band(.27,.31,.744,deep)
    tor(.14,.737,.026,GOLD)
    tor(.395,.737,.026,GOLD)
    for k in turns(24):
        wire([xyz(k-.083,.17,.746), xyz(k+.083,.36,.746)],.016,GOLD)
    tor(.545,.526,.05,brass)
    tor(.647,.531,.029,GOLD)
    tor(2.166,.499,.031,GOLD)
    band(2.28,.125,.49,GOLD)
    tor(2.408,.435,.021,GOLD)
    xyz = lambda a,z,r: cylindrical(a,z,orb(z)+r-.74)
    for a in turns(8):
        oval(a,1.4,.749,.258,.613,.023,GOLD,.36)
        plaque('Fan',a,1.37,.751,cut(.2,.47,20,.41),aqua,None,.036)
        plaque('Peacock eye',a,1.252,.789,cut(.148,.262,12,.36),cobalt,GOLD,.101,.019)
        ball(xyz(a+pi/8,1.67,.751),.064,GOLD)
        path(a+pi/8,.748,[(0,1.68),(0,2.036)],.016,GOLD)
        ball(xyz(a+.392,1.92,.759),.038,pearl)

    xyz = cylindrical
    start(17, 'snowbloom', '雪華')
    frost = mat('Ice glaze', 'b9e6f3', .32, .29, .67)
    azure = mat('Glacial enamel', '246baa', .64, .16, .40)
    spark = mat('White sapphire', 'ecfbff', .45, .11, .18, .22)
    # A tapered double-ended crystal set between a pair of silver prongs.
    body([(0,.68),(.035,.722),(.24,.732),(.35,.665),(.49,.531),
          (.82,.48),(2.45,.48),(2.61,.536),(2.70,.606),(2.76,.60),
          (2.94,.532),(3.29,.54),(3.40,.521),(3.44,.48)], frost)
    band(.21,.268,.759,SILVER)
    tor(.2,.758,.026,azure)
    tor(.475,.546,.041,SILVER)
    lathe("Octagonal ice",[(.552,.46),(.604,.554),(1.15,.992),(1.21,1.01),
          (1.981,1.01),(2.043,.992),(2.54,.531),(2.54,.46)],azure,8,True)
    for z in [.59,2.544]:
        tor(z,.518,.037,SILVER)
    for a in turns(8):
        wire([cylindrical(a,z,r) for z,r in [(.586,.532),(1.154,.99),(1.213,1.01),
              (1.98,1.01),(2.042,.993),(2.534,.534)]],.016,SILVER)
    def ice(a,z,r):
        # Follow the planar faces rather than a cylindrical approximation.
        d=abs(z-1.598)
        radius=min(1.01,1.01-max(0,d-.416)*.838)
        return cylindrical(a,z,radius*cos(pi/8)/cos(a%(.25*pi)-pi/8)+r-.692)
    xyz=ice
    for a in turns(4):
        for t in turns(6):
            def aim(x, y):
                return (x*cos(t)-y*sin(t),1.6+x*sin(t)+y*cos(t))
            path(a,.711,[aim(0,.09),aim(0,.505)],.027,spark)
            for sign in [-1,1]:
                path(a,.713,[aim(0,.252),aim(sign*.108,.351)],.017,SILVER)
            plaque('Ice crystal',a,1.6,.718,cut(.074,.117,4,angle=t,
                   x=-.476*sin(t),y=.476*cos(t)),spark,SILVER,.05,.012)
        plaque('Rosette',a,1.6,.739,cut(.184,.184,12),frost,SILVER,.112,.027)
        for z in [1.125,1.6,2.075]:
            ball(xyz(a+pi/4,z,.7),.047,spark)
    xyz=cylindrical
    tor(.332,.744,.038,SILVER)

    start(18,'regalia','紅の王冠')
    ruby = mat('Pigeon blood', 'cd082b', .34, .16, .68, .09)
    wine = mat('Claret lacquer', '53071c', .46, .24, .69)
    body([(0,.68),(.05,.732),(.23,.739),(.4,.695),(.48,.625),
          (.52,.62),(.63,.671),(.735,.754),(.83,.765),(1.128,.765),
          (1.245,.674),(1.42,.533),(1.58,.461),(2.05,.456),
          (2.16,.508),(2.25,.594),(2.35,.62),(2.46,.594),(2.53,.529),
          (2.66,.47),(2.84,.469),(3.30,.532),(3.4,.523),(3.44,.48)],wine)
    band(.25,.197,.748,GOLD)
    tor(.245,.745,.028,ruby)
    tor(.805,.747,.067,brass)
    band(1.005,.338,.803,GOLD)
    band(1.001,.159,.813,ruby)
    for k in turns(28):
        ball(xyz(k,1,.824),.044,pearl)
    # Free-standing openwork crown. Each point is tipped with a pearl.
    xyz=lambda a,z,r: cylindrical(a,z,r+max(0,z-1.17)*.278)
    for a in turns(7):
        for sign in [-1,1]:
            path(a,.786,[(sign*.355*(1-sin(t)),1.193+.715*(1-cos(t)))
                          for t in [i*pi/32 for i in range(17)]],.044,GOLD)
        plaque('Gothic arch',a,1.398,.784,cut(.218,.319,4),GOLD,None,.046)
        plaque('Ruby',a,1.389,.827,cut(.132,.22,8),ruby,GOLD,.082,.014)
        ball(xyz(a,1.918,.79),.083,pearl)
        ball(xyz(a+pi/7,1.432,.771),.048,GOLD)
    xyz=cylindrical
    tor(2.189,.551,.04,GOLD)
    tor(2.364,.615,.023,GOLD)
    tor(2.584,.505,.025,brass)

    start(19,'papillon','花蝶')
    lilac = mat('Wisteria', '67359d', .4, .23, .54)
    orchid = mat('Orchid', 'ea62cb', .4, .19, .52, .09)
    pink = mat('Sakura', 'ffd9e5', .29, .2, .58)
    body([(0,.68),(.06,.73),(.19,.719),(.45,.589),(.62,.569),
          (.76,.484),(.93,.464),(2.21,.463),(2.33,.51),(2.47,.591),
          (2.57,.578),(2.73,.502),(2.83,.491),(3.30,.555),(3.4,.537),(3.44,.48)],lilac)
    tor(.15,.707,.043,ROSE)
    tor(.496,.573,.059,ROSE)
    band(.625,.135,.607,pink)
    tor(.713,.528,.024,ROSE)
    tor(2.687,.528,.047,ROSE)
    # Extend the wings outward with a gentle fold towards the back.
    def wing(a,z,r):
        x=(a-center)*.97
        side=cos(center)
        return Vector((x*side,(-r+.23+.32*x*x)*side,1.60+(z-1.60)*1.17))
    xyz=wing
    for center in (0,pi):
        a=center
        for s in [-1,1]:
            for upper in [True,False]:
                t = -.823*s if upper else .651*s
                x, y = (s*.341,.266) if upper else (s*.26,-.202)
                w, h = (.22,.406) if upper else (.166,.302)
                uv = cut(w,h,20,-.435 if upper else .298,t,x,y)
                plaque('Wing',a,1.602,.697,uv,orchid if upper else pink,ROSE,.067,.021)
                plaque('Eyespot',a,1.602,.761,cut(w*.496,h*.45,12,0,t,x,y),
                       pink if upper else lilac,ROSE,.043,.012)
            path(a,.71,[(s*(.05+.18*(i/12)**2),1.796+.371*(i/12)) for i in range(13)],.012,ROSE)
            ball(xyz(a+s*.33,2.167,.723),.043,pink)
        oval(a,1.579,.716,.071,.291,.029,ROSE)
        plaque('Thorax',a,1.587,.724,cut(.067,.298,12,-.25),pink,None,.082)
        ball(xyz(a,1.885,.728),.087,ROSE)
    xyz=cylindrical
    for z,rad in [(.864,.471),(2.475,.586)]:
        wire([xyz(t,z+.05*cos(6*t),rad) for t in turns(168)],.022,ROSE,True)

    start(20,'eclipse','黒陽')
    onyx = mat('Obsidian', '181622', .60, .235, .37)
    sun = mat('Burnt citrine','ff8f0b',.31,.17,.51,.33)
    body([(0,.68),(.06,.737),(.22,.742),(.34,.690),(.446,.539),(.51,.447),
          (.79,.441),(1.02,.479),(1.20,.57),(1.33,.62),(1.72,.62),(1.84,.59),
          (2.01,.477),(2.127,.442),(2.57,.44),(2.69,.477),
          (3.085,.61),(3.29,.628),(3.372,.58),(3.44,.48)],onyx)
    band(.21,.16,.75,brass)
    tor(.214,.749,.026,GOLD)
    # The tilted sun dial hangs between the upper and lower mounts.
    for z in [.54,2.514]:
        band(z,.13,.524,GOLD)
        tor(z,.522,.021,sun)
    for radius,tube,metal in [(1.024,.045,GOLD),(.913,.016,brass)]:
        wire([(radius*cos(t),.32*radius*sin(t),1.527+radius*sin(t)) for t in turns(144)],tube,metal,True)
    for t in turns(12):
        wire([(radius*cos(t),.32*radius*sin(t),1.527+radius*sin(t)) for radius in [.913,1.022]],.021,GOLD)
        ball((1.02*cos(t),.32*1.02*sin(t),1.527+1.02*sin(t)),.064,sun)
    for a in (0,pi):
        xyz=lambda angle,z,r: cylindrical(angle,z,r-.171-.326*(z-1.527)**2)
        for k, t in enumerate(turns(16)):
            inner=.328
            outer=.665 if k%2==0 else .518
            poly=[(u*cos(t)-v*sin(t),u*sin(t)+v*cos(t))
                  for u,v in [(0,inner),(.075,.403),(0,outer),(-.075,.403)]]
            plaque('Ray',a,1.527,.782,poly,GOLD if k%2==0 else brass,None,.059)
            if k%2:
                ball(xyz(a-.604*sin(t)/.78,1.527+.604*cos(t),.779),.033,sun)
        plaque('Nimbus',a,1.527,.785,cut(.321,.321,32),sun,GOLD,.037,.021)
        plaque('Black Sun',a,1.527,.824,cut(.237,.237,12),onyx,GOLD,.08,.018)


jewels()
