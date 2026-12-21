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

    def plate(name, outline, y, depth, m, bevel=.02):
        # CCW outline in the XZ plane. Extrude and soften the milled edges.
        area = sum(x*z2-z*x2 for (x,z),(x2,z2) in zip(outline,outline[1:]+outline[:1]))
        if area < 0:
            outline = outline[::-1]
        n = len(outline)
        rows = [[(x,y+depth*.5,z) for x,z in outline], [(x,y-depth*.5,z) for x,z in outline]]
        v,f = grid(rows)
        f.extend([tuple(reversed(range(n))),tuple(range(n,2*n))])
        o = mesh(name,v,f,m)
        b = o.modifiers.new('Edge radius','BEVEL')
        b.width = bevel
        b.segments = 4
        b.harden_normals = True
        o.modifiers.new('Face normals','WEIGHTED_NORMAL')
        return o

    def panel(name, x, y, z, w, h, radius, depth, finish, tilt=0):
        outline=[]
        for i in range(4):
            dx = (w/2-radius)*[1,-1,-1,1][i]
            dz = (h/2-radius)*[1,1,-1,-1][i]
            for j in range(9):
                a = (i+j/8)*pi/2
                u,v = dx+radius*cos(a),dz+radius*sin(a)
                outline.append((x+u*cos(tilt)-v*sin(tilt), z+u*sin(tilt)+v*cos(tilt)))
        return plate(name,outline,y,depth,finish,min(.035,depth*.35))

    def bezel(x,y,z,r,t,finish):
        ring=tor(0,r,t,finish)
        ring.location=(x,y,z)
        ring.rotation_euler.x=pi/2

    def arc(x,y,z,r,t,a,b,m):
        wire([(x+r*cos(q),y,z+r*sin(q))
              for q in [a+(b-a)*i/20 for i in range(21)]],t,m)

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
    visor = mat("Smoked visor", "092036", .34, .245, .14)
    amber = mat("Amber signal", "ff9125", .18, .25, .25, .6)
    # Wide ceramic robot helmet, transitioning to a circular drinking rim.
    def helmet(a,z,r):
        if .80 < z < 2.43:
            return r*(sin(a)**6+(cos(a)/.8)**6)**(-1/6)
        return r
    body([(0,.68),(.060,.744),(.22,.744),(.31,.647),(.36,.58),
          (.73,.58),(.8,.63),(.84,.804),(.895,.894),(.972,.95),
          (1.1,.988),(1.25,.998),(1.965,.998),(2.11,.979),(2.23,.911),
          (2.316,.812),(2.38,.705),(2.43,.538),(2.48,.491),
          (2.55,.475),(2.96,.475),(3.09,.487),(3.23,.532),(3.34,.537),
          (3.397,.518),(3.44,.471)],white,n=128,mod=helmet)
    band(.151,.147,.783,teal,.031)
    band(.305,.067,.696,cyan,.018)
    for i in range(3):
        band(.411+.148*i,.113,.671,carbon,.029)
    band(.778,.062,.674,teal,.013)
    band(2.536,.120,.535,teal,.017)
    band(2.636,.058,.494,cyan,.012)
    panel("Visor seal",0,-.742,1.650,1.753,1.085,.39,.221,teal)
    panel("Display",0,-.826,1.650,1.661,.996,.355,.129,visor)
    for side in (-1,1):
        panel("LED eye",side*.349,-.885,1.735,.192,.437,.091,.062,cyan)
        panel("Indicator",side*.529,-.890,1.442,.216,.083,.040,.042,amber)
        ear = lathe("Receiver",[(0,.002),(0,.334),(.033,.406),(.096,.424),
                               (.133,.413),(.169,.363),(.169,.002)],teal)
        ear.location=(side*.941,0,1.575)
        ear.rotation_euler.y=side*pi/2
        ball((side*1.102,0,1.575),(.116,.34,.34),white)
        ball((side*1.190,0,1.575),(.058,.185,.185),cyan)
        panel("Antenna",side*.926,.022,2.463,.305,.996,.150,.245,white,-side*.33)
        panel("Sensor",side*.960,-.111,2.557,.160,.615,.077,.041,teal,-side*.33)
        panel("Sensor light",side*1.011,-.138,2.705,.112,.192,.053,.029,cyan,-side*.33)
    arc(0,-.894,1.56,.181,.029,1.185*pi,1.815*pi,cyan)

    start(8, "turbine", "紅の旋風")
    red = mat("Vermilion enamel", "f52024", .39, .213, .37)
    ivory = mat("Porcelain trim","fff5dc",.21,.245,.32)
    ocean = mat("Porthole","0266a8",.38,.12,.44)
    # Retro rocket fairing, with a pair of swept, detached-tip outriggers.
    body([(0,.68),(.084,.693),(.20,.625),(.302,.546),(.408,.503),
          (.54,.533),(.76,.616),(1.119,.712),(1.39,.764),(1.64,.787),
          (1.823,.782),(2.032,.75),(2.318,.696),(2.76,.574),
          (3.105,.49),(3.228,.468),(3.357,.459),(3.418,.440),(3.44,.424)],red)
    lathe("Nozzle",[(.028,.605),(.028,.711),(.067,.749),(.137,.745),
                    (.344,.574),(.348,.509),(.293,.483)],carbon)
    band(.099,.055,.757,copper,.014)
    band(.405,.095,.573,GOLD,.018)
    lathe("Fuselage stripe",[(.666,.521),(.666,.602),(.770,.641),(.927,.682),
                             (.927,.612)],ivory)
    tor(.646,.591,.018,GOLD)
    tor(.94,.665,.017,GOLD)
    for side in (-1,1):
        # The outer edge forms a pronounced arc down to the landing skid.
        fin=[(.511,.60),(.763,.595),(.931,.482),(1.014,.314),
             (1.075,.129),(1.244,.129),(1.279,.36),(1.260,.609),
             (1.213,.816),(1.122,1.032),(.967,1.223),(.64,1.526)]
        plate("Swept fin",[(side*x,z) for x,z in fin],0,.243,red,.049)
        plate("Fin inlay",[(side*x,z) for x,z in
              [(.872,.861),(1.207,.527),(1.188,.690),(.866,1.00)]],
              -.122,.026,ivory,.009)
        ball((side*1.166,0,.132),(.121,.147,.07),GOLD)
    ball((0,-.737,1.706),(.461,.134,.461),carbon)
    bezel(0,-.815,1.706,.374,.063,GOLD)
    ball((0,-.834,1.706),(.316,.163,.316),ocean)
    arc(0,-.947,1.706,.228,.019,.59*pi,.91*pi,cyan)
    for i in range(8):
        a=tau*i/8
        ball((.375*cos(a),-.875,1.706+.375*sin(a)),.023,SILVER)
    lathe("Nose stripe",[(2.326,.585),(2.326,.707),(2.537,.650),(2.537,.547)],ivory)
    tor(2.559,.636,.019,GOLD)
    tor(2.304,.696,.019,GOLD)

    start(9, "torque", "黄蜂")
    yellow = mat("Honey enamel", "ffc31f", .14, .245, .34)
    wing = mat("Pearl wings","a2ebff",.41,.24,.36)
    # Clockwork bumblebee. The dark stripes follow the curved abdomen.
    profile=[(0,.68),(.037,.727),(.16,.731),(.235,.632),(.325,.533),
             (.389,.512),(.497,.575),(.612,.665),(.734,.731),(.795,.751),
             (.925,.777),(1.064,.783),(1.105,.780),(1.252,.748),(1.336,.713),
             (1.429,.647),(1.57,.511),(1.625,.481),(1.708,.535),(1.824,.609),
             (1.958,.644),(2.127,.648),(2.25,.62),(2.374,.556),
             (2.436,.487),(2.51,.461),(2.93,.461),(3.074,.482),(3.292,.541),
             (3.366,.531),(3.411,.503),(3.44,.462)]
    shell=body(profile,yellow)
    shell.data.materials.append(carbon)
    for j in (8,9,13,14,15,16,17,18,19,20,21,22,23):
        for poly in shell.data.polygons[j*96:(j+1)*96]:
            poly.material_index=2
    band(.136,.111,.759,carbon,.023)
    tor(.32,.536,.023,GOLD)
    tor(1.556,.533,.042,GOLD)
    tor(2.501,.458,.029,carbon)
    for side in (-1,1):
        # Hinged, pearl-blue wings tilted both forward and outward.
        def leaf(x,z,length,width,tilt):
            def point(u,v,y):
                return (side*x + u*cos(tilt)+v*sin(tilt), y,
                        z-u*sin(tilt)+v*cos(tilt))
            ball((side*x,.10,z),(width,.111,length),wing).rotation_euler.y=tilt
            border=[point(width*cos(a),length*sin(a),.10) for a in [i*tau/48 for i in range(48)]]
            wire(border,.031,GOLD,closed=True)
            wire([point(0,v*length,.10-.111*sqrt(1-v*v))
                  for v in (-.84,-.6,-.3,0,.3,.6,.73)],.019,ivory)
            for branch in (-1,1):
                wire([point(0,.045*length,-.011),point(branch*.78*width,.45*length,.04)],.018,ivory)
        leaf(.909,1.240,.374,.220,side*1.28)
        leaf(.875,1.838,.623,.263,side*.53)
        ball((side*.696,-.12,1.407),(.133,.130,.133),GOLD)
        ball((side*.696,-.192,1.407),(.089,.101,.089),carbon)
        ball((side*.313,-.514,2.05),(.215,.132,.234),GOLD)
        ball((side*.313,-.572,2.05),(.170,.114,.188),visor)
        ball((side*.263,-.671,2.11),.047,ivory)
        wire([(side*.43,0,2.234),(side*.712,0,2.613),(side*.936,0,2.727)],.043,carbon)
        ball((side*.936,0,2.727),.111,yellow)
    arc(0,-.612,1.930,.124,.024,1.174*pi,1.826*pi,yellow)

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
    for pos, rgb in [(0,(.095,.13,.21)),(.19,(.28,.06,.84)),
                     (.37,(.021,.12,.74)),(.5,(.015,.64,.84)),
                     (.66,(.04,.075,.48)),(.758,(.31,.045,.69)),
                     (.84,(.78,.10,.315)),(.925,(.92,.48,.17)),
                     (1,(.68,.63,.46))]:
        point = ramp.new(pos) if pos else ramp[0]
        point.color = (*rgb, 1)
    tree.links.new(tc.outputs["Generated"], sep.inputs[0])
    tree.links.new(sep.outputs["Z"], tint.inputs[0])
    tree.links.new(tint.outputs[0], next(n for n in tree.nodes
                                        if n.type == "BSDF_PRINCIPLED").inputs["Base Color"])
    # A single continuous ribbon connecting two collars around a slim flue.
    body([(0,.68),(.056,.722),(.241,.715),(.289,.682),(.344,.545),
          (.413,.442),(.521,.415),(2.56,.415),(2.708,.454),(2.772,.537),
          (2.855,.585),(2.966,.57),(3.103,.508),(3.267,.483),
          (3.372,.481),(3.421,.467),(3.44,.437)],titanium)
    band(.125,.111,.753,carbon,.023)
    tor(.203,.706,.026,SILVER)
    tor(2.878,.579,.029,SILVER)
    rows=[]
    for i in range(257):
        u=i/256
        z=.184+2.683*u
        a=-0.23*pi+tau*2.32*u
        # Compensate pitch near the front of an oval helix so both sides
        # stay distinct in the portrait view as well as the side view.
        z+=.138*cos(a)*sin(pi*u)**.55
        r=.556-.121*u+.675*sin(pi*u)**.43
        rows.append([((r+dr)*sin(a),-(.48+.21*(r-.48)+dr)*cos(a),z-dz) for dr,dz in
                     [(-.085,-.082),(-.059,-.116),(.061,-.116),(.092,-.083),
                      (.092,.083),(.061,.116),(-.059,.116),(-.085,.082)]])
    v,f=grid(rows)
    f.extend([tuple(reversed(range(8))),tuple(range(len(v)-8,len(v)))])
    mesh("Helical ribbon",v,f,titanium,True)
    wire([row[3] for row in rows],.016,SILVER)


machined()
