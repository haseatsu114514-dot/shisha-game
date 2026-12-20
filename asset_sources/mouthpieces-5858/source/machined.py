"""Five turned / milled finishes for the mouthpiece collection."""


def machined():
    def grid(rows, close=False):
        # The column direction runs around a profile. Fold successive rows into quads.
        width = len(rows[0])
        faces = []
        for i in range(len(rows) if close else len(rows)-1):
            for j in range(width):
                a, b = i*width + j, i*width + (j+1) % width
                total = len(rows)*width
                faces.append((a, b, (b+width)%total, (a+width)%total))
        return [pt for row in rows for pt in row], faces

    def knurl(z, r, count, height, courses, finish):
        # Truncated diamond teeth with room at each end for the ferrules.
        vv, ff = [], []
        for j in range(courses):
            center = z + (j + 1) * height / (courses + 1)
            for i in range(count):
                a = tau * (i + .5*(j % 2)) / count
                rows = [[xyz(a+x*pi*k/count, center+y*k*height/(courses+1), r+dr)
                         for x, y in [(1, 0), (0, 1), (-1, 0), (0, -1)]]
                        for k, dr in [(1, -.003), (.33, .032)]]
                v, f = grid(rows)
                f += [(4, 5, 6, 7), (0, 3, 2, 1)]
                ff.extend(tuple(len(vv)+i for i in face) for face in f)
                vv.extend(v)
        mesh("Diamond mill", vv, ff, finish)

    def window(a, x, z, radius, width, height, depth, finish):
        # Racetrack profile tangent to the shell, with a thin bevel around the rim.
        h = (height - width)*.5
        rows = []
        for rad, dx in [(radius-.012, 0), (radius+.002, 0), (radius+depth, .009)]:
            row = []
            for j in range(2):
                for i in range(13):
                    t = (j+i/12)*pi
                    row.append(xyz(a, z+h*(1-2*j)+(width/2-dx)*sin(t), rad) +
                               xyz(a+pi/2, 0, x+(width/2-dx)*cos(t)))
            rows.append(row)
        v, f = grid(rows)
        n = len(rows[0])
        # Stitch the front across its width to follow the cylindrical curvature.
        f += [(2*n+i, 2*n+i+1, 3*n-2-i, 3*n-1-i) for i in range(12)]
        f += [tuple(reversed(range(n)))]
        mesh("Inset", v, f, finish)

    def vane(a, finish):
        # Twisted blade, partially buried in the black hub.
        rows = []
        for i in range(25):
            u = i / 24
            s = sin(pi*u)
            z = .69 + u*1.32
            t = a + 1.21*(u - .5) + .14*s
            r = .75 + .327*s**.8
            half = .149 + .077*s
            points = [(-half, .648), (half, .648), (half, r-.065),
                      (half-.025, r-.018)]
            points += [(half-.048 - (2*half-.075)*k/6, r-.005+.005*k/6)
                       for k in range(7)]
            points += [(-half, r-.019)]
            rows.append([xyz(t+da, z, rad) for da, rad in reversed(points)])
        v, f = grid(rows)
        w = len(rows[0])
        f += [tuple(reversed(range(w))), tuple(range(len(v)-w, len(v)))]
        mesh("Swept turbine", v, f, finish)

    def fastener(a, z, r, finish):
        # Recessed hex key socket on a flat face.
        axis, tangent = xyz(a, 0, 1), xyz(a+pi/2, 0, 1)
        def ring(count, outer, depth):
            return [axis*(r+depth) + tangent*(outer*cos(tau*i/count)) +
                    Vector((0, 0, z+outer*sin(tau*i/count))) for i in range(count)]
        for name, data, m in (
            ("Gasket", [(12, .155, -.015), (12, .155, .004),
                        (12, .144, .017), (12, .001, .017), (12, .001, -.015)], BLACK),
            ("Bolt", [(6, .129, .008), (6, .129, .047),
                      (6, .112, .06), (6, .062, .06), (6, .057, .047),
                      (6, .057, .008)], finish)
        ):
            rows = [ring(*spec) for spec in data]
            v, f = grid(rows, close=True)
            mesh(name, v, f, m)

    steel = mat("Brushed alloy", "a9b6c6", .88, .245)
    carbon = mat("DLC", "252636", .72, .28)
    copper = mat("Copper", "ef9354", .9, .21)
    dark_steel = mat("Black nickel", "535463", .9, .26)
    rubber = mat("Grip", "181923", .08, .46, .04)

    start(6, "knurl", "黒鉄の綾")
    # Short knurled chuck and a long uninterrupted cone.
    body([(0,.68),(.04,.73),(.13,.73),(.18,.745),(.22,.751),(.698,.751),
          (.755,.718),(.812,.636),(.86,.606),(.93,.601),(1.0,.599),
          (1.12,.59),(2.86,.455),(3.30,.446),(3.39,.444),
          (3.422,.436),(3.44,.417)], carbon)
    band(.090,.074,.745,steel,.012)
    band(.202,.105,.783,copper,.021)
    knurl(.228,.751,32,.446,5,dark_steel)
    band(.696,.116,.783,copper,.021)
    band(.874,.090,.638,rubber,.016)
    tor(.99,.596,.019,copper)
    tor(1.06,.591,.013,copper)
    for i in range(24):
        t = tau*i/24
        length = .29 if i % 4 == 0 else .115
        wire([xyz(t,1.14+u,.588-u*.0776) for u in (0,length)],
             .012 if i % 4 == 0 else .009,copper)
    band(2.847,.046,.463,copper,.008)

    start(7, "cryo", "氷結炉")
    white = mat("White ceramic", "f3f7ff", .09, .215, .36)
    cyan = mat("Coolant", "3eeaff", .22, .19, .25, 1.5)
    teal = mat("Polar blue", "117493", .76, .23)
    # Four planar faces with three backlit slots per face.
    body([(0,.68),(.05,.729),(.25,.729),(.34,.7),(.49,.7),(.56,.67),
          (2.1,.67),(2.15,.64),(2.19,.558),(2.24,.525),(2.58,.523),
          (2.67,.576),(2.75,.62),(2.82,.628),(3.32,.628),
          (3.39,.602),(3.425,.541),(3.44,.482)],white)
    band(.137,.216,.776,steel,.031)
    band(.347,.182,.75,teal,.02)
    band(.347,.055,.758,cyan,.01)
    band(.47,.083,.764,carbon,.019)
    rows=[]
    for z,r in [(.49,.69),(.58,.876),(1.995,.876),(2.124,.682),
                (2.124,.58),(.49,.58)]:
        rows.append([(x*r,y*r,z) for x,y in
                     [(-.61,-1),(.61,-1),(1,-.61),(1,.61),
                      (.61,1),(-.61,1),(-1,.61),(-1,-.61)]])
    v,f=grid(rows, close=True)
    mesh("Ceramic shroud",v,f,white)
    for i in range(4):
        a = i*pi/2
        for x in (-.315,0,.315):
            window(a,x,1.28,.876,.237,1.17,.012,steel)
            window(a,x,1.28,.888,.196,1.12,.012,carbon)
            window(a,x,1.21,.900,.096,.802,.009,cyan)
            window(a,x,1.73,.900,.092,.096,.009,teal)
    band(2.172,.096,.66,teal,.016)
    band(2.275,.083,.588,carbon,.012)
    band(2.37,.068,.565,cyan,.008)
    band(2.46,.102,.561,steel,.015)

    start(8, "turbine", "紅の旋風")
    red = mat("Vermilion anodize", "e02924", .68, .21, .37)
    body([(0,.68),(.039,.73),(.23,.73),(.27,.702),(.55,.702),
          (.6,.699),(.74,.678),(2.02,.678),(2.1,.733),(2.19,.733),
          (2.27,.705),(2.32,.665),(2.4,.578),(2.47,.556),(2.6,.53),
          (2.91,.487),(3.04,.495),(3.25,.593),(3.37,.593),
          (3.414,.556),(3.44,.49)], carbon)
    band(.139,.141,.758,red,.024)
    for z in (.269,.349,.429):
        band(z,.053,.741,dark_steel,.009)
    band(.56,.184,.779,red,.022)
    band(.673,.064,.766,steel,.012)
    for i in range(10):
        vane(i*tau/10, red)
    band(2.022,.08,.769,steel,.012)
    band(2.148,.17,.76,red,.027)
    band(2.51,.098,.566,steel,.013)
    band(2.623,.101,.547,red,.013)

    start(9, "torque", "黄蜂")
    yellow = mat("Safety enamel", "ffbc17", .175, .23, .34)
    # Reverse taper, dark bellows and a high hexagonal lock.
    body([(0,.68),(.036,.731),(.24,.731),(.33,.68),(.41,.608),
          (.51,.581),(1.32,.581),(1.475,.712),(2.34,.718),
          (2.448,.663),(2.58,.583),(2.635,.555),(3.29,.555),
          (3.37,.545),(3.42,.517),(3.44,.48)],rubber)
    band(.17,.188,.757,yellow,.021)
    band(.322,.123,.731,carbon,.019)
    tor(.463,.605,.023,steel)
    for i,rad in enumerate([.659,.651,.650,.651,.659]):
        band(.593+i*.154,.097,rad,carbon,.024)
    band(1.359,.105,.684,steel,.016)
    nut=lathe("Hex drive",[(1.405,.627),(1.405,.828),(1.558,1.079),
                           (2.265,1.079),(2.445,.831),(2.445,.63)],
              yellow,n=6,flat=True)
    nut.rotation_euler.z=pi/6
    for i in range(6):
        fastener(i*tau/6,1.909,1.079*cos(pi/6),steel)
    band(2.482,.116,.695,carbon,.019)
    band(2.624,.087,.594,steel,.012)
    band(2.73,.062,.572,yellow,.011)

    start(10, "spectrum", "陽炎")
    titanium = mat("Heat tinted titanium", "6e73cc", .81, .204, .32)
    tree = titanium.node_tree
    tc = tree.nodes.new("ShaderNodeTexCoord")
    tc.location = (-960, 0)
    sep = tree.nodes.new("ShaderNodeSeparateXYZ")
    sep.location = (-745, 0)
    tint = tree.nodes.new("ShaderNodeValToRGB")
    tint.location = (-480, 0)
    tint.color_ramp.interpolation = "EASE"
    ramp = tint.color_ramp.elements
    ramp.remove(ramp[1])
    for pos, rgb in [(0,(.095,.13,.21)),(.25,(.10,.32,.68)),
                     (.43,(.021,.12,.64)),(.53,(.015,.64,.84)),
                     (.66,(.04,.075,.48)),(.758,(.31,.045,.69)),
                     (.84,(.78,.10,.315)),(.925,(.92,.48,.17)),
                     (1,(.68,.63,.46))]:
        point = ramp.new(pos) if pos else ramp[0]
        point.color = (*rgb, 1)
    tree.links.new(tc.outputs["Generated"], sep.inputs[0])
    tree.links.new(sep.outputs["Z"], tint.inputs[0])
    tree.links.new(tint.outputs[0], next(n for n in tree.nodes
                                        if n.type == "BSDF_PRINCIPLED").inputs["Base Color"])
    body([(0,.68),(.044,.727),(.42,.727),(.49,.702),(.57,.643),
          (1.59,.643),(1.66,.714),(1.73,.722),(1.80,.692),
          (1.935,.605),(2.122,.528),(2.31,.486),(2.5,.472),
          (2.73,.49),(2.84,.529),(3.16,.686),(3.253,.708),(3.32,.697),
          (3.391,.598),(3.423,.563),(3.44,.49)], titanium)
    band(.177,.213,.766,carbon,.023)
    band(.177,.053,.777,SILVER,.011)
    band(.471,.09,.729,steel,.013)
    for i,(r,color) in enumerate(zip([1.076,.879,1.007,.811,.919,.745,.831],
                                    ["9458d5","774ce1","4857eb","237eee",
                                     "13b9ee","50dcfe","acebfc"])):
        fin = mat("Heat sink",color,.736,.19,.38)
        z = .612+i*.167
        lathe("Radiator",[(z-.046,.619),(z-.046,r-.048),(z-.03,r-.009),
                          (z-.015,r),(z+.015,r),(z+.03,r-.009),
                          (z+.046,r-.048),(z+.046,.619)],fin)
    tor(1.714,.718,.024,steel)
    tor(1.802,.684,.02,carbon)


machined()
