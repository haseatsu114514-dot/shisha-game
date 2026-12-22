"""Pairs from the tea table, Enmaku, the dunes, Smoke & Glory and the long northern night."""


def tokyo_pairs():
    milk = mat('Ivory enamel', 'fff5dc', .04, .27)
    chalk = mat('White glaze', 'fffefe', .07, .19, .48)
    tea = mat('Earl Grey', '532539', .24, .21, .42)
    ink = mat('Midnight ink', '101d32', .39, .24)
    garnet = mat('Garnet lacquer', 'aa1547', .18, .18, .51)
    honey = mat('Amber drops', 'ffae32', .17, .20)
    leaf = mat('Garden sage', '5da480', .17, .25)
    ice = mat('Glacial light', '85f8ff', .19, .16, .45, .57)

    def shell(m, points, lip=.51):
        body([(0, .633), (.018, .689), (.058, .709), (.108, .71), (.145, .665)] + points +
             [(3.18, lip-.025), (3.38, lip), (3.415, lip-.008), (3.44, lip-.041)], m)

    def plaque(name, x, y, z, w, h, d, radius, m, angle=0):
        # Rounded plates extruded along Y for cards, labels and dials.
        loop = []
        for i, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            for j in range(7):
                a = (i + j/6)*pi/2
                loop.append((sx*(w/2-radius)+radius*cos(a), sz*(h/2-radius)+radius*sin(a)))
        n = len(loop)
        faces = [tuple(range(n)), tuple(reversed(range(n, 2*n)))]
        faces += [(i, n+i, n+(i+1)%n, (i+1)%n) for i in range(n)]
        p = mesh(name, [(u, v*d/2, a) for v in (-1, 1) for u, a in loop], faces, m)
        p.location = x, y, z
        p.rotation_euler.y = angle
        b = p.modifiers.new('Rounded edge', 'BEVEL')
        b.width, b.segments, b.angle_limit = min(.024, d*.3), 3, .55
        return p

    def sparkle(x, y, z, r, m):
        vertices = [(x, y-.045, z), (x, y+.09, z)]
        for i in range(8):
            k = r if i % 2 == 0 else .31*r
            vertices.append((x+k*sin(pi*i/4)*.81, y, z+k*cos(pi*i/4)))
        faces = [(0, 2+(i+1)%8, 2+i) for i in range(8)]
        faces += [(1, 2+i, 2+(i+1)%8) for i in range(8)]
        mesh('Star', vertices, faces, m)

    def disc(x, y, z, r, d, m):
        obj = ball((x, y, z), (r, d, r), m)
        for p in obj.data.vertices:
            p.co.y = copysign(abs(p.co.y)**.33, p.co.y)
        return obj

    def bezel(x, y, z, r, thickness, m):
        wire([(x+r*cos(a*tau/60), y, z+r*sin(a*tau/60)) for a in range(60)], thickness, m, True)

    def petal(x, y, z, r, angle, m):
        p = ball((x, y, z), (r*.46, r*.24, r), m)
        p.rotation_euler.y = angle
        for v in p.data.vertices:
            v.co.x *= 1-.47*abs(v.co.z)
        return p

    # The Aries tea which Mashiro brews for Hajime. A dark ceramic teapot,
    # cream on the lid and four stars joined across the front.
    start(21, 'bond_mashiro_a', '星読みポット')
    night = mat('Tea sky', '284275', .22, .18, .55)
    shell(milk, [(.24,.55), (1.96,.51), (2.21,.49), (2.39,.61), (2.47,.59),
                 (2.54,.45), (2.76,.45)])
    lathe('Teapot', [(.22,.48), (.27,.59), (.45,.71), (.72,.793), (1.05,.822),
                     (1.32,.785), (1.52,.698), (1.68,.579), (1.76,.51), (1.78,.47),
                     (.22,.46)], night)
    # The cast spout curves up opposite the fine loop handle.
    spout = [(.61+.48*t+.06*sin(pi*t), 0, .77+1.02*t) for t in [k/32 for k in range(33)]]
    pipe = wire(spout, .156, night)
    for i, pt in enumerate(pipe.data.splines[0].points):
        t = i/32
        pt.radius = 1.97-1.32*sin(t*pi*.72)
    ball((1.09,0,1.785), (.145,.162,.068), GOLD).rotation_euler.y = .32
    ball((1.10,0,1.81), (.105,.11,.059), ink).rotation_euler.y = .32
    wire([(-.625-.492*cos(t),0,1.14+.559*sin(t)) for t in [(i/40-.5)*pi for i in range(41)]],
         .093, GOLD)
    lathe('Tea lid', [(1.72,.5), (1.76,.62), (1.81,.67), (1.91,.64), (2.02,.55),
                      (2.08,.48), (2.08,.415), (1.72,.419)], milk)
    for z, r, d in [(.106,.689,.04),(.31,.61,.04),(1.81,.662,.045),(2.08,.484,.032),(2.45,.574,.042)]:
        tor(z,r,d,GOLD)
    stars = [(-.71, .986), (-.28, 1.256), (.30, 1.038), (.505, .781)]
    chain = []
    for (a0,z0), (a1,z1) in zip(stars, stars[1:]):
        for step in range(12):
            t = step / 12
            chain.append(xyz(a0+(a1-a0)*t, z0+(z1-z0)*t, .834))
    chain.append(xyz(*stars[-1], .834))
    wire(chain, .021, GOLD)
    for j,(a,z) in enumerate(stars):
        x,y,_ = xyz(a,z,.846)
        sparkle(x,y,z,.213 if j == 1 else .126,GOLD)
    for j in range(15):
        a = j*2.4
        ball(xyz(a,1.04+.37*sin(j*3.34),.819-.051*sin(j*3.34)**2),.033,milk)

    start(22, 'bond_mashiro_b', 'おやすみ羊')
    wool = mat('Warm wool', 'fff1c5', .02, .34)
    shell(leaf, [(.205,.66),(.416,.737),(.556,.695),(1.76,.61),(2.32,.601),(2.59,.49),(2.86,.468)])
    tor(.134,.683,.038,GOLD)
    tor(.501,.69,.069,milk)
    lathe('Fleece',[(.52,.66),(.686,.81),(1.36,.917),(1.98,.79),(2.29,.59),
                    (2.31,.51),(.55,.49)],wool)
    for i in range(12):
        a = i*tau/12
        ball(xyz(a,2.086,.671), (.31,.31,.333+.052*cos(3*a)), wool)
        ball(xyz(a,.871,.711), .289, wool)
        if 1.14<a<5.17:
            ball(xyz(a,1.45,.753),.39,wool)
    ball((0,-.748,1.51),(.664,.35,.674),milk)
    for s in [-1,1]:
        ball((s*.795,-.172,1.675),(.396,.33,.535),honey)
        pts=[]
        for i in range(54):
            a = 1.47+i*.16
            r = .336-.005*i
            pts.append((s*(.799+r*cos(a)), -.499-.001*i, 1.673+r*1.22*sin(a)))
        wire(pts,.068,GOLD)
        ball((s*.48,-.834,1.36),(.126,.048,.067),ROSE).rotation_euler.z = s*.55
        wire([(s*(.14+.251*t),-1.091+.069*t,1.593-.062*sin(pi*t))
              for t in [i/16 for i in range(17)]],.027,tea)
        ball((.15*s,-.753,.615),(.18,.098,.12),leaf).rotation_euler.y = -.33*s
    for x in [-.32,0,.32]:
        ball((x,-.796,2.044+.069*cos(x*9)),.215,wool)
    ball((0,-1.099,1.345),(.08,.042,.052),tea)
    ball((0,-.855,.585),.081,GOLD)

    # Enmaku: a pocket notebook with the blank tasting cards and a pencil.
    start(23, 'bond_ayatori_a', '煙幕手帖')
    shell(ink, [(.224,.615),(.33,.542),(2.316,.523),(2.45,.646),
                (2.557,.642),(2.68,.478),(2.84,.459)], .469)
    for i in range(3):
        band(2.39+.113*i,.045,.662,ROSE)
    band(.136,.116,.72,ROSE)
    plaque('Book block',0,-.527,1.31,1.59,1.791,.268,.123,milk)
    for y in [-.412,-.67]:
        plaque('Leather cover',0,y,1.31,1.702,1.862,.095,.107,tea)
    for i in range(6):
        z = .608+i*.275
        wire([(-.727-.173*cos(a),-.497-.294*sin(a),z)
              for a in [j*tau/32 for j in range(32)]],.037,GOLD,True)
    for i in range(3):
        # Three diagonal jacket tabs across the spine.
        plaque('Tab',-.428,-.751,1.763-.456*i,.29,.108,.072,.039,garnet,-.49)
        ball((-.338,-.796,1.808-.456*i),.046,GOLD)
    plaque('Taste card',.234,-.743,1.799,.62,1.55,.052,.044,milk,-.33)
    plaque('Taste card',.272,-.798,1.697,.625,1.37,.058,.048,chalk,.203)
    plaque('Pocket',.262,-.824,1.004,.735,.943,.109,.056,ink)
    for k in range(6):
        plaque('Stitch',.013+.104*k,-.886,1.384,.066,.023,.024,.01,honey)
    sparkle(.253,-.91,.944,.225,GOLD)
    plaque('Pencil',.874,-.28,1.33,.15,2.16,.154,.071,honey,.143)
    ball((1.021,-.28,2.352),(.088,.092,.135),garnet)
    ball((.722,-.28,.295),(.056,.064,.139),ink)
    for z in [.73,1.82]:
        plaque('Band',.84,-.342,z,.369,.149,.321,.059,tea)

    # The lemon cake that isn't in the bowl: piped frosting and candied citrus.
    start(24, 'bond_ayatori_b', '幻のケーキ')
    lemon = mat('Lemon sugar', 'ffcf25', .027, .19, .47)
    cake = mat('Lemon sponge', 'e28634', .08, .34)
    shell(tea, [(.195,.65),(.25,.585),(2.12,.544),(2.45,.479),(2.86,.472)])
    band(.149,.168,.728,GOLD)
    lathe('Sponge', [(.22,.555),(.24,.799),(.285,.898),(1.377,.897),
                     (1.46,.843),(1.47,.502),(.227,.496)],cake)
    for z in [.34,.813,1.32]:
        band(z,.154,.936,milk,.042)
        tor(z+.068,.915,.019,lemon)
    for j in range(14):
        a=j*tau/14
        ball(xyz(a,1.47,.721),(.259,.245,.23),milk)
        ball(xyz(a,.535,.904),.071,GOLD,6)
    for j in range(2):
        a=j*.62-.31
        petal(.286+j*.362,-.434,1.984+.125*j,.439,.65+j*.44,leaf)
    disc(-.251,-.505,2.004,.59,.131,lemon)
    disc(-.251,-.634,2.004,.529,.034,milk)
    disc(-.251,-.663,2.004,.466,.038,lemon)
    for i in range(8):
        a=tau*i/8
        wire([(-.251,-.706,2.004),(-.251+.477*cos(a),-.696,2.004+.477*sin(a))],.017,milk)
    ball((-.251,-.699,2.004),.067,milk)
    tor(2.714,.474,.035,GOLD)

    # The board is tipped up out of the dunes in front of the sunset.
    start(25, 'bond_noor_a', '砂丘の夕日')
    sand = mat('Dune', 'f4ab51', .42, .33)
    sunset = mat('Desert glow', 'ff571d', .17, .22, .42, .15)
    aqua = mat('Oasis blue', '008698', .33, .183)
    shell(aqua, [(.244,.67),(.366,.564),(2.11,.472),(2.65,.483),(2.77,.518)])
    tor(.107,.691,.052,GOLD)
    disc(.18,-.521,1.826,.713,.146,sunset)
    bezel(.18,-.532,1.826,.683,.037,GOLD)
    for j in range(7):
        a = .18+pi*j/7
        wire([(.18+u*cos(a),-.495,1.826+u*sin(a)) for u in [.709,.824]],.022,GOLD)
    for j in range(3):
        # Sloping dune edges in different shades of ochre.
        points, faces = [], []
        for k in range(80):
            a = tau*k/80
            z = .768+.341*j+.245*sin(a+.17+j*1.4)
            for r,h in [(.51,.258+.25*j),(.808+.034*j,.242+.25*j),
                        (.932+.029*j,z-.099),(.929+.029*j,z-.042),
                        (.911+.029*j,z),(.481,z-.12)]:
                points.append(xyz(a,h,r))
            for i in range(6):
                a1,b1=k*6,(k+1)%80*6
                faces.append((a1+i,b1+i,b1+(i+1)%6,a1+(i+1)%6))
        mesh('Dune',points,faces,[sand,honey,milk][j],True)
    # Sweep a rounded board around the sand without closing the bore.
    def deck(u,v,r):
        return xyz(.782*v + .466*u, 1.216 + .517*v - .843*u, r)
    hull,faces = [], []
    for j in range(41):
        v = 1.125 * (j/20-1)
        scale = sqrt(1 - (max(0,abs(v)-.865)/.261)**2)
        for u,r in [(-.26,.951),(.26,.951),(.26,1.073),(-.26,1.073)]:
            hull.append(deck(scale*u,v,r))
        if j:
            for k in range(4):
                i=4*j+k
                l=4*j+(k+1)%4
                faces.append((i-4,l-4,l,i))
    faces.extend([(3,2,1,0),(160,161,162,163)])
    mesh('Sandboard',hull,faces,aqua,True)
    for s in [-1,1]:
        for v in [.37,.515]:
            wire([deck(u*.024,s*v,1.117-.049*(u/10)**2) for u in range(-10,11)],
                 .063,ink)
        x,y,z=deck(0,s*.445,1.159)
        plaque('Buckle',x,y,z,.152,.098,.056,.027,GOLD,1.02)
        for amount in [.74,.82]:
            wire([deck(u*.024,s*amount,1.073) for u in range(-10,11)],.021,milk)
    sparkle(0,-1.101,1.216,.186,GOLD)

    # Two five-petalled apple blossoms set in an openwork gold trellis.
    start(26, 'bond_noor_b', '林檎の花園')
    orchard = mat('Orchard glass', '006d5d', .27, .19, .5)
    petalred = mat('Apple red', 'f72952', .15, .16, .51)
    shell(orchard, [(.225,.697),(.284,.596),(.655,.512),(1.58,.54),
                    (2.213,.615),(2.418,.54),(2.568,.446),(2.81,.443)], .456)
    for z,r in [(.125,.679),(.235,.667),(2.248,.581),(2.443,.494)]:
        tor(z,r,.052,GOLD)
    for j in range(8):
        a = tau*j/8
        wire([xyz(a+.29*sin(2*pi*t),.257+2.013*t,.55+.429*sin(t*pi))
              for t in [k/45 for k in range(46)]],.039,GOLD)
        wire([xyz(a-.29*sin(2*pi*t),.257+2.013*t,.56+.408*sin(t*pi))
              for t in [k/45 for k in range(46)]],.024,GOLD)
    for x,z,r,m in [(.305,1.104,.493,petalred),(-.336,1.863,.494,milk)]:
        for i in range(5):
            a = tau*i/5+.1
            petal(x+r*.522*sin(a),-.861,z+r*.522*cos(a),r*.649,a,m)
        ball((x,-.982,z),r*.255,GOLD)
        for i in range(7):
            a = tau*i/7
            ball((x+.159*sin(a),-.979,z+.159*cos(a)),.043,honey)
    for x,z,a in [(-.695,.865,-1.05),(.761,1.963,.674),(-.65,2.298,-.782),(.73,.574,1.179)]:
        petal(x,-.471,z,.395,a,leaf)
        wire([(x+.34*t*sin(a),-.553,z+.34*t*cos(a)) for t in (-1,1)],.018,GOLD)

    # A lemon dial set to ten minutes and lime-coloured side buttons.
    start(27, 'bond_steve_a', '十分の針')
    diner = mat('Retro turquoise', '0a9095', .234, .175, .51)
    lime = mat('Lime soda', 'a1dc39', .198, .222)
    tomato = mat('Tomato enamel', 'e32c26', .12, .21, .53)
    shell(diner, [(.28,.669),(.643,.607),(1.952,.597),(2.464,.527),
                  (2.52,.625),(2.67,.626),(2.737,.485)],.503)
    band(.191,.182,.706,SILVER)
    band(2.584,.166,.649,lime)
    disc(0,-.528,1.436,1.01,.164,diner)
    bezel(0,-.616,1.436,.937,.085,SILVER)
    disc(0,-.713,1.436,.888,.037,milk)
    for i in range(30):
        a = tau*i/30
        major = i%5 == 0
        t = .688 if major else .751
        plaque('Tick',t*sin(a),-.752,1.436+t*cos(a),.054 if major else .03,
               .172 if major else .082,.033,.011,ink if major else diner,a)
    for i in range(12):
        a = tau*i/12
        x,z = .392*sin(a),1.436+.392*cos(a)
        petal(x,-.753,z,.213,a,lime if i > 5 else lemon)
    wire([(u*sin(pi/3),-.813,1.436+u*cos(pi/3)) for u in (-.302,.764)],.044,tomato)
    ball((0,-.816,1.436),.117,ink)
    ball((0,-.915,1.436),.059,SILVER)
    for s in [-1,1]:
        plaque('Timer key',s*.809,-.436,2.237,.382,.196,.305,.079,lime if s==1 else lemon,s*.809)
        ball((s*.592,-.318,.414),(.197,.148,.19),ink)

    start(28, 'bond_steve_b', '父の火番')
    shell(ink, [(.224,.61),(.356,.554),(.638,.534),(2.357,.461),(2.828,.495)])
    band(.134,.129,.711,SILVER)
    lathe('Firebox', [(.61,.522),(.62,.612),(.707,.733),(.946,.855),
                      (1.228,.954),(1.41,.959),(1.44,.512)],ink)
    lathe('Kettle lid',[(1.417,.52),(1.42,.949),(1.573,.962),(1.903,.877),
                        (2.056,.767),(2.161,.546),(2.19,.44)],tomato)
    tor(1.42,.956,.083,SILVER)
    tor(1.579,.949,.028,milk)
    for s in [-1,1]:
        wire([(s*.721,-.06,1.838),(s*1.14,-.06,1.838),(s*1.14,-.06,1.316),
              (s*.842,-.06,1.316)],.049,SILVER)
        plaque('Lid handle',1.13*s,-.05,1.577,.186,.462,.334,.091,ink)
        wire([(s*.454,-.425,.154),(s*.744,-.347,.992)],.065,SILVER)
        disc(s*.608,-.39,.385,.232,.079,BLACK)
        disc(s*.608,-.463,.385,.107,.039,SILVER)
    for i in range(6):
        a=(i-2.5)*.216
        plaque('Vent',.827*sin(a),-.833*cos(a),1.032,.071,.228,.126,.035,BLACK,-.217)
    wire([(-.429,-.296,2.056),(-.429,-.441,2.413),(.429,-.441,2.413),
          (.429,-.296,2.056)],.054,SILVER)
    plaque('Kettle grip',0,-.523,2.418,.916,.191,.206,.083,tea)
    disc(0,-.884,1.869,.201,.067,SILVER)
    disc(0,-.939,1.869,.166,.028,milk)
    wire([(-.051,-.974,1.826),(.098,-.974,1.96)],.021,tomato)

    # A calibrated probe protected by a pair of steel rails.
    start(29, 'bond_volk_a', '極夜の温度')
    steel = mat('Blued steel', '2c414e', .857, .252)
    arctic = mat('Arctic blue', '046fd6', .48, .175)
    shell(steel, [(.25,.717),(.473,.835),(.706,.814),(.942,.562),
                  (1.327,.49),(2.089,.528),(2.241,.754),(2.458,.747),
                  (2.612,.545),(2.697,.485)],.488)
    band(.321,.133,.791,SILVER)
    band(2.338,.131,.788,SILVER)
    for z,r in [(.195,.684),(.436,.793),(.583,.807),(2.467,.714),(2.622,.491)]:
        tor(z,r,.046,ice if z in (.436,2.467) else arctic)
    for s in [-1,1]:
        wire([(s*.64,0,.384),(s*.971,0,.683),(s*.769,0,2.099),
              (s*.599,0,2.446)],.088,steel)
        wire([(s*.947,-.085,.818),(s*.783,-.085,1.989)],.025,ice)
        ball((s*.853,-.024,.599),.145,SILVER,10)
        ball((s*.777,-.018,2.095),.111,SILVER,10)
    plaque('Instrument',0,-.669,1.645,.773,2.109,.299,.3,ink)
    plaque('Capillary',-.093,-.823,1.711,.27,1.697,.092,.132,SILVER)
    plaque('Temperature',-.093,-.878,1.521,.122,1.373,.075,.059,ice)
    for j in range(9):
        plaque('Scale',.18,-.839,1.22+.15*j,.249 if j%2==0 else .13,.033,.049,.014,chalk)
    disc(-.093,-.765,.825,.411,.148,SILVER)
    disc(-.093,-.911,.825,.347,.101,arctic)
    disc(-.093,-1.006,.825,.264,.059,ice)

    # The only serving he never measures. Ruby preserves and a tiny silver spoon.
    start(30, 'bond_volk_b', '祖母のジャム')
    jam = mat('Berry preserves', '9b0030', .25, .132, .59)
    velvet = mat('Cherry velvet', 'da1f53', .11, .274)
    shell(jam, [(.268,.756),(.384,.843),(.476,.869),(1.734,.865),
                (1.929,.814),(2.114,.627),(2.276,.594),(2.49,.49),(2.851,.465)])
    band(.125,.141,.711,SILVER)
    band(.442,.077,.881,velvet)
    # Scalloped cloth under the jar's lid.
    fabric = lathe('Scallops',[(1.77,.902),(1.785,.971),(2.157,.762),
                               (2.221,.728),(2.221,.565),(1.77,.613)],milk,144)
    for p in fabric.data.vertices:
        a=atan2(p.co.x,-p.co.y)
        if p.co.z < 1.86:
            p.co.z+=.086*cos(12*a)
            p.co.xy=p.co.xy*(1-.043*cos(12*a))
    band(2.262,.185,.763,steel)
    tor(2.143,.754,.045,SILVER)
    tor(2.358,.658,.045,SILVER)
    for j in range(26):
        a=tau*j/26
        ball(xyz(a,2.271,.753),(.027,.027,.083),SILVER)
    disc(0,-.794,1.135,.519,.098,GOLD)
    disc(0,-.866,1.135,.473,.058,milk)
    for i,(x,z) in enumerate([(-.163,1.198),(.163,1.174),(.021,.962)]):
        ball((x,-.949,z),(.162,.117,.181),[garnet,jam,velvet][i])
    for s in [-1,1]:
        petal(s*.121,-.958,1.381,.181,s*.989,leaf)
    wire([(.648,-.355,.441),(1.027,-.213,2.106)],.052,SILVER)
    wire([(.774,-.41,1.32),(.905,-.394,1.32),(.931,-.276,1.32),
          (.785,-.099,1.32)],.066,GOLD)
    spoon=ball((1.059,-.201,2.189),(.161,.082,.339),SILVER)
    spoon.rotation_euler.y=.186
    for p in spoon.data.vertices:
        p.co.y+=.784*(1-p.co.x**2-p.co.z**2)
    ball((.703,-.37,.664),(.186,.117,.069),GOLD)


tokyo_pairs()
