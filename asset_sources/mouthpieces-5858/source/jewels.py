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

    def cameo(label, outline, surface, stone, border=None, height=.075, gauge=.02):
        """Backplate, girdle, cut shoulders and table in a local relief plane."""
        n = len(outline)
        cx, cy = (sum(axis) / n for axis in zip(*outline))
        area = sum(x*v - y*u for (x, y), (u, v) in zip(outline, outline[1:]+outline[:1]))
        if area < 0:
            outline = outline[::-1]
        rings = [(.97, -.035), (1., 0), (.83, height*.61), (.56, height)]
        verts = [surface(cx+(x-cx)*scale, cy+(y-cy)*scale, d)
                 for scale, d in rings for x,y in outline]
        faces = [tuple(reversed(range(n))), tuple(range(3*n, 4*n))]
        for k in [0, n, 2*n]:
            for i in range(n):
                j = (i+1)%n
                faces.append((k+i,k+j,k+n+j,k+n+i))
        relief_mesh = mesh(label, verts, faces, stone)
        if border:
            wire([surface(x,y,.005) for x,y in outline], gauge, border, True)
        return relief_mesh

    def relief(depth):
        return lambda x,z,d: (x, -depth-d, z+d*.22)

    # A tail fan, with a separate enamel shaft and raised eye on each plume.
    start(16, 'peacock', '孔雀の宮')
    teal = mat('Peacock green', '006860', .55, .20, .50)
    deep = mat('Deep lapis', '0c2541', .53, .22)
    sea = mat('Malachite', '079665', .37, .23, .38)
    body([(0,.68),(.04,.723),(.16,.725),(.42,.679),(.49,.57),(.53,.51),
          (.71,.476),(2.21,.476),(2.35,.505),(2.51,.47),(2.85,.439),
          (3.13,.504),(3.32,.604),(3.38,.596),(3.425,.543),(3.44,.48)],teal)
    band(.27,.31,.744,deep)
    tor(.14,.737,.026,GOLD)
    tor(.395,.737,.026,GOLD)
    for k in turns(24):
        wire([xyz(k-.083,.17,.746), xyz(k+.083,.36,.746)],.016,GOLD)
    tor(.545,.526,.05,brass)
    band(2.45,.125,.531,GOLD)
    tor(2.562,.46,.021,GOLD)

    for k in range(-3,4):
        a = k * radians(33)
        def plume(x,r,d):
            px = x*cos(a) + r*sin(a)
            return (px, -.475 + .192*px**2 - d, 1.121 + (r*cos(a)-x*sin(a))*1.10)
        shade = sea if k%2 == 0 else teal
        outline = cut(.222,.602,36,-.71,y=.632)
        cameo('Fan feather',outline,plume,shade,GOLD,.061,.019)
        wire([plume(0,r,.062) for r in (.05,.50,.80)],.022,GOLD)
        for s in [-1,1]:
            for j in range(3):
                wire([plume(s*t*.123,.3+j*.097+.20*t,.051) for t in [0,.4,.72,.94]],.012,aqua)
        cameo('Ocellus',cut(.176,.225,20,-.31,y=.925),lambda x,z,d: plume(x,z,d+.045),
              aqua,GOLD,.063,.017)
        cameo('Eye',cut(.095,.13,10,-.42,y=.951),lambda x,z,d: plume(x,z,d+.102),
              cobalt,deep,.058,.013)

    # Curved blue throat, crest and little gold beak seen in profile.
    neck=[(.543,.00,.073,.637),(.648,0,.233,.659),(.80,0,.309,.674),
          (.985,-.031,.297,.71),(1.109,-.061,.226,.715),
          (1.24,-.098,.138,.73),(1.372,-.125,.113,.743),
          (1.506,-.087,.119,.748),(1.62,-.015,.155,.753),
          (1.738,.069,.174,.74),(1.855,.084,.127,.715),(1.899,.087,.031,.699)]
    n=32
    verts=[(x+r*sin(a),-y-r*.69*cos(a),z) for z,x,r,y in neck for a in turns(n)]
    faces=[(k+i,k+(i+1)%n,k+n+(i+1)%n,k+n+i)
           for k in range(0,len(verts)-n,n) for i in range(n)]
    mesh('Peacock',verts,faces+[tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))],cobalt,True)
    for s in [-1,1]:
        cameo('Pinion',cut(.096,.243,16,-.3,-s*.426,s*.22,.854),relief(.793),teal,GOLD,.063,.017)
    cameo('Beak',[(.164,1.752),(.25,1.814),(.444,1.673),(.233,1.68)],relief(.83),GOLD,GOLD,.061,.012)
    ball((.126,-.85,1.785),(.061,.018,.057),pearl)
    ball((.142,-.869,1.785),.036,deep)
    for k in range(-1,2):
        tip=(k*.141-.064,-.819,2.101-.063*k*k)
        wire([(.024,-.739,1.843),tip],.016,GOLD)
        ball(tip,.058,GOLD)

    start(17, 'snowbloom', '雪華')
    frost = mat('Ice glaze', 'b9e6f3', .32, .29, .67)
    azure = mat('Glacial enamel', '246baa', .64, .16, .40)
    spark = mat('White sapphire', 'ecfbff', .45, .11, .18, .22)
    body([(0,.68),(.035,.722),(.24,.732),(.35,.665),(.49,.531),
          (.82,.466),(2.45,.466),(2.696,.50),(2.816,.492),
          (2.94,.476),(3.29,.54),(3.40,.521),(3.44,.48)], azure)
    band(.21,.268,.759,SILVER)
    tor(.2,.758,.026,azure)
    tor(.475,.546,.041,SILVER)
    band(2.759,.089,.534,SILVER)
    band(2.916,.084,.514,frost)
    # Each branch is a double fork cut from ice blue metal. The openwork
    # hexagon locks the six branches together while leaving the gaps clear.
    def snow(x,z,d):
        return (x,-.547-d+.104*x*x,1.68+1.048*z+.22*d)
    for t in turns(6):
        def branch(u,v,d):
            return snow(u*cos(t)-v*sin(t), u*sin(t)+v*cos(t),d)
        for k in [-1,1]:
            # Two arms break out of each spine.
            for offset,size in [(.488,.232),(.788,.180)]:
                fork=[(offset,0),(offset+.149,0),(offset+.13+size,k*size),
                      (offset+.083+size,k*(size+.036)),(offset+size,k*size)]
                cameo('Ice fork',fork,branch,frost,SILVER,.044,.018)
        cameo('Crystal spine',[(.094,-.082),(.861,-.076),(1.078,-.055),
              (1.245,0),(1.078,.055),(.861,.076),(.094,.082)],branch,
              spark,SILVER,.061,.022)
        cameo('Spear',cut(.165,.089,4,x=1.094),lambda u,v,d: branch(u,v,d+.04),
              frost,SILVER,.072,.015)
        wire([branch(.356,0,.047),branch(.457,.265,.058),branch(.671,0,.047)],.025,SILVER)
        ball(branch(.457,.265,.059),.051,spark)
    ball((0,-.492,1.68),(.267,.12,.267),SILVER)
    cameo('Sapphire bezel',cut(.397,.397,6),snow,azure,SILVER,.1,.042)
    stone = cameo('Blue ice',cut(.307,.307,6),lambda x,y,d: snow(x,y,d+.076),
                  cobalt,spark,.212,.024)
    stone.data.materials.append(mat('Ice, sunlit facets','36c5ff',.31,.11,.42,.23))
    stone.data.materials.append(mat('Ice, deep facets','082985',.56,.14,.45))
    for i, facet in enumerate(stone.data.polygons[2:]):
        facet.material_index = (1,0,0,2,0,1)[(i+i//6)%6]
    for t in turns(6):
        ball(snow(.343*cos(t),.343*sin(t),.086),.049,SILVER)

    start(18,'regalia','紅の王冠')
    ruby = mat('Pigeon blood', 'cd082b', .34, .16, .68, .09)
    wine = mat('Claret lacquer', '53071c', .46, .24, .69)
    velvet = mat('Crimson velvet', 'ac0024', .01, .76, 0)
    bs = velvet.node_tree.nodes.get("Principled BSDF")
    bs.inputs['Sheen Weight'].default_value=.46
    bs.inputs['Sheen Tint'].default_value=rgb('ff6581')
    body([(0,.68),(.05,.732),(.23,.739),(.4,.695),(.47,.675),
          (.575,.763),(.65,.842),(.861,.832),(1.37,.654),(1.88,.463),
          (2.16,.461),(2.32,.48),(2.46,.47),(2.74,.448),(3.30,.532),
          (3.4,.523),(3.44,.48)],wine)
    band(.25,.197,.748,GOLD)
    tor(.245,.745,.028,ruby)
    # Puffed velvet between six heavy, pearl-studded golden bows.
    lathe('Velvet cap',[(.908,.679),(.867,.832),(1.15,.958),(1.347,.992),
          (1.498,.964),(1.604,.882),(1.714,.756),(1.796,.486),
          (1.799,.427),(1.271,.554)],velvet,144,
          mod=lambda a,z,r: r + (.115*sin(3*a)**2 if r>.74 else 0))
    band(.797,.448,.93,GOLD,.047)
    tor(.59,.91,.05,brass)
    tor(.641,.928,.024,GOLD)
    tor(.967,.921,.051,GOLD)
    band(.794,.205,.944,wine)
    for k in turns(18):
        ball(xyz(k+pi/18,.795,.948),.062,pearl)
        plaque('Coronet ruby',k,.795,.949,cut(.094,.097,4),ruby,GOLD,.064,.019)
    for a in turns(6):
        def bow(t,offset=0):
            z=1.005+1.097*sin(t)
            r=.899+.403*sin(2*t)-.423*(1-cos(t))
            return xyz(a+offset/r,z,r)
        for offset in [-.069,0,.069]:
            wire([bow(i*pi/60,offset) for i in range(31)],.036 if offset else .074,GOLD)
        for j in range(1,12):
            t=j*pi/24
            p=bow(t)+xyz(a,.062*sin(t),.064*cos(t))
            ball(p,.054,pearl)
        # Fleurons rise halfway between the arches.
        b=a+pi/6
        for s in [-1,1]:
            path(b,1.043,[(s*.321,.978),(s*.191,1.033),(s*.069,1.163),
                            (0,1.441)],.054,GOLD)
        plaque('Fleuron',b,1.353,1.118,cut(.242,.389,4),GOLD,GOLD,.063,.031)
        plaque('Garnet',b,1.375,1.16,cut(.145,.237,8),ruby,GOLD,.115,.022)
        ball(xyz(b,1.748,1.126),.079,pearl)
    tor(2.057,.495,.063,GOLD)
    band(2.153,.133,.527,GOLD)
    band(2.29,.149,.521,ruby)
    tor(2.365,.513,.027,GOLD)
    tor(2.449,.464,.024,GOLD)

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
        x=a*1.225
        return Vector((x,-r+.23+.236*x*x,1.60+(z-1.60)*1.45))
    xyz=wing
    a=0
    for s in [-1,1]:
        for upper in [True,False]:
            t = -.823*s if upper else .651*s
            x, y = (s*.341,.266) if upper else (s*.26,-.202)
            w, h = (.22,.406) if upper else (.166,.302)
            uv = cut(w,h,32,-.435 if upper else .298,t,x,y)
            if upper:
                # A pointed forewing swept up at the very tip.
                uv=[(u,v+.14*(abs(u)/.69)**5) for u,v in uv]
            else:
                uv=[(u,v-.18*(abs(u)/.521)**5) for u,v in uv]
            plaque('Wing',a,1.602,.697,uv,orchid if upper else pink,ROSE,.067,.021)
            plaque('Eyespot',a,1.602,.761,cut(w*.486,h*.426,12,0,t,x,y),
                   pink if upper else lilac,ROSE,.043,.012)
            if not upper:
                # Each tapered hindwing carries a golden swallowtail loop.
                trail=[(s*u,z) for u,z in [(.35,1.298),(.418,1.209),(.494,1.117),(.511,1.004),
                                           (.484,.939),(.436,.962),(.369,1.075),(.331,1.191),(.35,1.298)]]
                path(a,.72,trail,.021,ROSE)
                ball(xyz(a+s*.485/.72,.94,.72),.046,pink)
            for j in [-1,0,1]:
                spot = x + s*(.211-.052*j) if upper else x + s*(.16-.031*j)
                z = 1.602+y+(.148+.066*j if upper else -.197+.058*j)
                ball(xyz(a+spot/.697,z,.742),.031 if j else .048,pearl)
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
