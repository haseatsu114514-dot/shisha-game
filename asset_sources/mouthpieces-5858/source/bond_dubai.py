"""Paired gifts for 王煙楼, 太陽, シェイク and ひより. Coordinates in centimetres."""
def bond_dubai():
    pearl = mat("Porcelain pearl", "fff7e3", .14, .24, .39)
    jet = mat("Ink", "23142b", .25, .27)
    jade = mat("Jadeite", "06886b", .36, .19)
    leaf = mat("Spring leaf", "8ec82c", .21, .30)
    ruby = mat("Dragon lacquer", "ac0f22", .30, .22, .5)
    amber = mat("Marigold", "ffae09", .14, .23, .41)
    coral = mat("Guava", "ff4061", .19, .23)
    midnight = mat("Royal blue", "182952", .49, .22)
    aqua = mat("Pool blue", "19c9cc", .40, .18)
    blush = mat("Rose quartz", "ffacbd", .16, .27)

    def panel(name, points, y, depth, finish, bevel=.018):
        # Front relief with rounded edges, independent of path winding.
        n = len(points)
        if sum(x*v-u*z for (x,z),(u,v) in zip(points, points[1:]+points[:1])) < 0:
            points = list(reversed(points))
        verts = [(x,d,z) for d in (y-depth/2, y+depth/2) for x,z in points]
        sides = [(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)]
        obj = mesh(name, verts, [tuple(range(n)), tuple(reversed(range(n,2*n)))] + sides, finish)
        mod = obj.modifiers.new("Soft edge", "BEVEL")
        mod.width, mod.segments = bevel, 3
        obj.modifiers.new("Face normals", "WEIGHTED_NORMAL")
        return obj

    def circle(name, x,y,z, r,depth,finish, bevel=.015, n=64):
        return panel(name, [(x+r*cos(tau*i/n),z+r*sin(tau*i/n)) for i in range(n)],
                     y, depth, finish, bevel)

    def blade(base, end, width, color, spine=GOLD):
        # Folded leaf with a tapered, raised centre vein.
        a,b = Vector(base), Vector(end)
        cross = (b-a).cross(Vector((0,-1,0))).normalized()
        pts, faces = [], []
        for i in range(15):
            t = i/14
            p = a.lerp(b,t)
            amp = width*(.01+sin(pi*t)**.8)
            for j in range(8):
                pts.append(p+cross*amp*cos(j*pi/4)+Vector((0,-.38*amp*(1+sin(j*pi/4)),0)))
                k, h = 8*i+j, 8*i+(j+1)%8
                if i: faces.append((k-8,k,h,h-8))
        faces.extend([tuple(range(8)),tuple(range(119,111,-1))])
        mesh("Tea leaf",pts,faces,color,True)
        if spine:
            wire(pts[2::8][:-2],.012,spine)

    def arc(x,y,z,r,a,b,m,t=.02):
        wire([(x+r*cos(a+(b-a)*i/24),y,z+r*sin(a+(b-a)*i/24)) for i in range(25)], t, m)

    def round_neck(finish, profile, lip=.52):
        body([(0,.635),(.022,.677),(.11,.695)] + profile +
             [(3.27,lip-.025),(3.36,lip),(3.4,lip-.003),(3.433,lip-.028),(3.44,lip-.054)],finish)

    # 龍々水煙館. A pearl held underneath the jaws and curling whiskers.
    start(31,'bond_master_hookah_a','紅の金龍')
    round_neck(ruby,[(.23,.71),(.52,.63),(1.24,.656),(1.85,.662),(2.17,.589),
                    (2.28,.525),(2.49,.51),(2.66,.551),(2.77,.517),(2.93,.475)])
    band(.096,.131,.73,GOLD)
    tor(.21,.7,.035,GOLD)
    for z,r in ((2.49,.508),(2.62,.545),(2.75,.524)):
        tor(z,r,.025,GOLD)
    ball((0,-.635,1.73),(.67,.26,.54),jade)
    for s in [-1,1]:
        panel("Branched antler",[(s*x,z) for x,z in
              [(.22,2.03),(.39,2.51),(.59,2.89),(.578,2.55),(.84,2.73),(.76,2.42),
               (.63,2.19),(.91,2.27),(.65,2.09),(.55,1.94)]],-.455,.2,GOLD,.028)
        for j in range(3):
            blade((s*.39,-.514,1.85-.25*j),(s*(1.07-.028*j),-.408,2.23-.48*j),
                  .165,jade if j==1 else GOLD,None)
        ball((s*.34,-.829,1.78),(.212,.103,.174),pearl)
        ball((s*.30,-.92,1.755),(.081,.037,.105),jet)
        ball((s*.28,-.947,1.8),.026,pearl)
        ball((s*.34,-.86,1.997),(.378,.092,.113),GOLD).rotation_euler.y=-s*.33
        wire([(s*(.29+.66*t),-.91+.36*t,1.43+.15*sin(1.92*pi*t)-.24*t)
              for t in [i/34 for i in range(35)]],.039,GOLD)
        ball((s*.95,-.55,1.152),.047,GOLD)
        blade((s*.24,-.698,1.25),(s*.5,-.51,.51),.117,pearl,None)
    ball((0,-.84,1.414),(.462,.25,.235),GOLD)
    for s in [-1,1]:
        ball((s*.19,-1.07,1.47),(.075,.033,.046),jet)
    arc(0,-.76,.783,.308,0,tau,GOLD,.034)
    ball((0,-.773,.783),.295,pearl)
    ball((0,-.827,2.16),(.1,.064,.134),ruby,8)

    # 茶を一杯。蓋をした茶壺を、紅茶と一緒に旅先へ運ぶ。
    start(32,'bond_master_hookah_b','旅の茶壺')
    clay = mat("Red stoneware","98462d",.03,.429,.08)
    round_neck(clay,[(.17,.677),(.31,.56),(.62,.515),(.76,.58),(.89,.725),
               (1.06,.836),(1.29,.865),(1.48,.798),(1.65,.661),(1.79,.581),
               (1.81,.58),(1.84,.715),(1.913,.69),(2.01,.619),(2.06,.489),
               (2.17,.459),(2.22,.505),(2.28,.518),(2.38,.488),(2.44,.45),(2.93,.455)],.51)
    band(.105,.139,.719,jade)
    for z,r,t in [(.19,.665,.028),(.625,.514,.035),(.729,.57,.025),
                  (1.787,.589,.024),(1.848,.701,.025),(2.105,.48,.016),(2.4,.474,.028)]:
        tor(z,r,t,GOLD)
    # Handle and curled, tapered spout.
    wire([(.682+.468*cos(a),0,1.348+.449*sin(a)) for a in [-1.47+i*3.29/42 for i in range(43)]],.086,clay)
    rings=[(.55,1.164,.224),(.747,1.231,.214),(.892,1.312,.18),(.992,1.453,.132),
           (1.015,1.591,.104),(1.065,1.718,.1),(1.119,1.767,.123),(1.16,1.8,.121)]
    vv,ff=[],[]
    for i,(x,z,r) in enumerate(rings):
        p,q=rings[max(0,i-1)],rings[min(len(rings)-1,i+1)]
        alpha=atan2(q[1]-p[1],q[0]-p[0])
        for j in range(24):
            a=tau*j/24
            vv.append((-x+r*cos(a)*sin(alpha),r*sin(a),z+r*cos(a)*cos(alpha)))
            u,v=i*24+j,i*24+(j+1)%24
            if i: ff.append((u-24,v-24,v,u))
    mesh("Spout",vv,ff,clay,True)
    wire(vv[-24:],.017,GOLD,True)
    mesh("Pouring lip",vv[-24:],[tuple(range(24))],DARK)
    blade((-.08,-.817,1.025),(.418,-.655,1.599),.17,jade)
    blade((.032,-.824,1.16),(-.395,-.746,1.45),.136,jade)
    band(2.277,.121,.541,jade)

    # FESTA. The silhouette alternates long and short rays.
    start(33,'bond_da_silva_a','晴天フェスタ')
    orange = mat("Tangerine","ff5812",.22,.232)
    round_neck(aqua,[(.2,.719),(.49,.51),(.71,.534),(2.18,.573),(2.44,.496),
                      (2.52,.56),(2.64,.566),(2.74,.478),(2.87,.469)])
    band(.117,.17,.737,orange)
    tor(.21,.71,.026,GOLD)
    band(2.582,.116,.584,amber)
    star=[]
    for i in range(28):
        a=i*tau/28
        r=.735 if i%2 else (1.08 if i%4 else 1.16)
        star.append((r*sin(a),1.49+r*cos(a)))
    panel("Sunburst",star,-.445,.174,orange,.038)
    circle("Soleil",0,-.585,1.49,.783,.268,GOLD,.052)
    ball((0,-.663,1.49),(.729,.241,.73),amber)
    for s in [-1,1]:
        ball((s*.328,-.91,1.61),(.293,.063,.232),midnight).rotation_euler.y=-.138*s
        wire([(s*.07,-.917,1.713),(s*.624,-.917,1.795)],.045,jet)
        for i in [0,.113]:
            wire([(s*(.332+i),-.975,1.728),(s*(.218+i),-.973,1.559)],.022,aqua)
    wire([(-.18,-.927,1.65),(0,-.934,1.69),(.18,-.927,1.65)],.042,jet)
    arc(0,-.897,1.45,.295,pi*1.138,pi*1.86,jet,.047)
    ball((.36,-.852,1.312),(.093,.038,.048),coral)

    # Last drink after the party. A passion fruit half on a long iced glass.
    start(34,'bond_da_silva_b','祭りのあと')
    juice=mat("Passion fruit juice","ff8926",.086,.197,.44)
    skin=mat("Purple passion fruit","762046",.166,.246,.55)
    round_neck(juice,[(.25,.61),(.344,.545),(.445,.524),(1.81,.758),
                    (2.183,.8),(2.22,.806),(2.25,.491),(2.72,.46)],.497)
    band(.126,.19,.724,aqua)
    band(.377,.161,.585,GOLD)
    band(2.2,.106,.828,aqua)
    for j in range(22):
        a=tau*j/22
        wire([xyz(a,.451,.522),xyz(a,1.781,.751),xyz(a,2.172,.796)],.017,amber)
    for z in [2.395,2.571,2.747]:
        band(z,.09,.492,coral)
    for x,y in [(-.54,-.364),(.571,-.221),(-.23,.555)]:
        obj=panel("Frosted ice",[(x-.173,2.313),(x,2.485),(x+.215,2.291),(x,2.157)],
                  y,.266,pearl,.055)
    # Fruit at a slight skew, with a ring of irregular dark seeds.
    x,z=.462,1.307
    circle("Rind",x,-.601,z,.586,.144,skin,.034)
    circle("Pith",x,-.686,z,.502,.061,pearl)
    circle("Pulp",x,-.728,z,.439,.044,amber)
    for i in range(19):
        a=i*2.4
        r=.353*sqrt(i/18)
        sx,sz=x+r*sin(a),z+r*cos(a)
        ball((sx,-.755,sz),(.077,.047,.079),juice)
        ball((sx,-.792,sz),(.034,.022,.052),jet).rotation_euler.y=a
    blade((-.112,-.69,1.338),(-.905,-.65,2.026),.211,leaf)
    blade((-.146,-.705,1.372),(-.898,-.725,1.38),.164,jade)
    wire([(-.633,.1,2.028),(-.772,.092,2.6),(-1.176,.084,2.782)],.062,coral)

    # 王者の表の顔。白い衣と金の縁を、立体の尖頭アーチに移す。
    start(35,'bond_sheikh_a','白金の宮')
    round_neck(pearl,[(.183,.711),(.33,.809),(.443,.831),(.517,.637),
                    (.667,.535),(1.609,.536),(1.748,.65),(1.893,.874),
                    (2.057,.873),(2.19,.809),(2.325,.692),(2.428,.54),
                    (2.55,.467),(2.628,.504),(2.704,.467),(2.88,.46)],.507)
    band(.13,.138,.735,GOLD)
    band(.419,.15,.868,GOLD)
    band(.465,.048,.871,midnight)
    band(1.147,1.32,.629,midnight)
    band(1.85,.127,.896,GOLD)
    band(1.972,.095,.893,jade)
    tor(2.033,.873,.025,GOLD)
    for j in range(8):
        a=j*tau/8
        b=a+pi/8
        # Arches stand out from the dark recessed chamber.
        for s in [-1,1]:
            wire([xyz(a+s*pi/8*(1-t*t),1.355+.394*t-.067*t*t,.822)
                  for t in [i/24 for i in range(25)]],.045,GOLD)
        for z,r in [(.588,.111),(1.294,.098),(1.362,.084)]:
            ball(xyz(b,z,.819),(r,r,r*.81),GOLD)
        wire([xyz(b,.546,.819),xyz(b,1.337,.819)],.071,pearl)
        for z in [.711,1.205]:
            ball(xyz(b,z,.819),(.083,.083,.036),GOLD)
        ball(xyz(a,1.10,.678),(.133,.133,.291),aqua,8)
        wire([xyz(b,z,r) for z,r in [(2.04,.88),(2.194,.813),(2.31,.721),
                      (2.393,.612),(2.448,.522),(2.519,.476)]],.022,GOLD)
    for s in [-1,1]:
        wire([(s*.734,.033,.396),(s*1.008,.033,.617),(s*1.008,.033,1.953)],.099,pearl)
        for z in [.666,1.695,1.84]:
            ball((s*1.008,.033,z),(.159,.159,.061),GOLD)
        ball((s*1.008,.033,2.016),(.151,.151,.218),GOLD,12)
        ball((s*1.008,.033,2.265),.063,jade)
    band(2.628,.093,.528,GOLD)
    tor(2.742,.458,.02,GOLD)

    # A little bunch of grapes in place of the long signature on the letter.
    start(36,'bond_sheikh_b','葡萄の署名')
    grape=[mat("Amethyst",'7631ab',.32,.193,.45),mat("Muscat noir",'501965',.213,.212,.67),
           mat("Mulberry",'aa4898',.318,.201,.54)]
    round_neck(midnight,[(.21,.635),(.31,.523),(.64,.477),(2.01,.512),
                         (2.24,.643),(2.394,.573),(2.471,.481),(2.721,.456)],.494)
    band(.102,.14,.728,GOLD)
    for j,(n,z,r,size) in enumerate([(5,.565,.578,.221),(7,.968,.63,.257),
                                    (8,1.404,.691,.286),(9,1.87,.789,.287)]):
        for k in range(n):
            a=(k+.5*(j%2))*tau/n
            ball(xyz(a,z+.056*sin(3*a+.3),r),size,grape[(k+2*j)%3])
    for j in range(9):
        a=j*tau/9
        p=xyz(a,2.337,.575)
        tip=xyz(a+.111,2.07+.18*sin(5*a+1),1.205)
        u=xyz(a+pi/2,0,1)
        # Creased leaves in a rosette, each rooted in the neck.
        verts=[p, tip, p.lerp(tip,.486)+.309*u,p.lerp(tip,.486)-.309*u,
               p.lerp(tip,.486)+Vector((0,0,-.172)),p.lerp(tip,.486)+Vector((0,0,.093))]
        obj=mesh("Vine",verts,[(0,2,5),(2,1,5),(1,3,5),(3,0,5),
                           (2,0,4),(1,2,4),(3,1,4),(0,3,4)],jade if j%3 else leaf)
        bevel=obj.modifiers.new("Rounded leaf", "BEVEL")
        bevel.width, bevel.segments=.035,3
        wire([p,verts[5],tip],.018,GOLD)
    band(2.377,.111,.638,GOLD)
    wire([xyz(2.44+5.38*t,2.371+.474*t,.552-.095*t)
          for t in [i/30 for i in range(31)]],.034,GOLD)

    # 桃の色が、レースの白から頬のピンクに染まる。
    start(37,'bond_hiyori_a','桃のまどろみ')
    peach=mat("White peach","ffb8b2",.039,.309,.36)
    nt=peach.node_tree
    sep=nt.nodes.new("ShaderNodeSeparateXYZ")
    sep.location=(-613,74)
    co=nt.nodes.new("ShaderNodeTexCoord")
    co.location=(-838,74)
    nt.links.new(co.outputs["Generated"],sep.inputs[0])
    ramp=nt.nodes.new("ShaderNodeValToRGB")
    ramp.location=(-402,74)
    grad=ramp.color_ramp
    grad.elements[0].color=rgb("ff4974")
    grad.elements.new(.452).color=rgb("ff8b8d")
    grad.elements.new(.674).color=rgb("ffd1ac")
    grad.elements[1].color=rgb("ffebea")
    nt.links.new(sep.outputs["Z"],ramp.inputs[0])
    nt.links.new(ramp.outputs[0],nt.nodes["Principled BSDF"].inputs["Base Color"])
    def lobes(a,z,r):
        return r*(1-.098*exp(-21*sin(a)**2)*sin(pi*(z-.295)/2.049)**2) if .295<z<2.344 else r
    body([(0,.626),(.034,.685),(.212,.706),(.345,.602),(.492,.651),(.661,.796),
          (.905,.933),(1.183,1.009),(1.448,1.028),(1.676,.984),(1.87,.868),
          (2.061,.681),(2.186,.579),(2.331,.53),(2.484,.465),
          (2.705,.461),(3.322,.485),(3.401,.502),(3.434,.475),(3.44,.434)],peach,128,mod=lobes)
    band(.128,.143,.716,ROSE)
    for i in range(18):
        ball(xyz(i*tau/18,.302,.645),(.103,.103,.082),pearl)
    for s in [-1,1]:
        # Eyelids and cheeks wrap around the fruit rather than a flat decal.
        wire([xyz(s*(.158+.403*t),1.413-.113*sin(pi*t)+.027*t,1.034-.063*(1-t)**4)
              for t in [i/24 for i in range(25)]],.033,jet)
        ball(xyz(s*.6,1.158,1.005),(.153,.041,.079),coral).rotation_euler.z=s*.6
    arc(0,-.932,1.287,.081,1.1*pi,1.9*pi,jet,.024)
    blade((-.073,-.522,2.262),(-1.168,-.271,2.588),.232,leaf,pearl)
    blade((.089,-.517,2.22),(.762,-.465,2.626),.15,jade,pearl)
    for x,y,z,r in [(.881,-.248,1.989,.224),(1.026,-.275,2.288,.141),(.894,-.27,2.45,.084)]:
        ball((x,y,z),r,blush)
        ball((x-.3*r,y-.81*r,z+.485*r),r*.19,pearl)
    band(2.589,.054,.479,ROSE)

    # Her axe-throwing hobby. Inset bullseye, silver blade and tiny leaves.
    start(38,'bond_hiyori_b','本日、休演')
    timber=mat("Ash haft","ad5e38",.128,.3,.15)
    graphite=mat("Black lacquer","252432",.385,.285)
    round_neck(graphite,[(.176,.707),(.264,.607),(.48,.498),(.706,.527),
                          (1.537,.592),(1.964,.582),(2.176,.518),(2.294,.645),
                          (2.434,.652),(2.53,.543),(2.747,.507),(2.847,.459)],.488)
    band(.126,.127,.731,ROSE)
    band(2.369,.111,.666,blush)
    for z in [2.245,2.484]:
        tor(z,.605,.027,ROSE)
    for i,(r,m) in enumerate([(.883,ROSE),(.809,graphite),(.689,pearl),(.543,coral),(.377,pearl),(.194,coral)]):
        circle("Scoring ring",-.153,-.454-.031*i,1.392,r,.153,m,.017)
    blade((.252,-.391,1.091),(1.088,-.334,1.157),.197,jade)
    blade((.226,-.387,1.086),(.88,-.57,.557),.198,leaf)
    wire([(-.671,-.726,.498),(.551,-.747,2.279)],.078,timber)
    for i in range(7):
        x=-.669+.044*i
        ball((x,-.735,.5+.064*i),(.104,.106,.049),ROSE if i in [0,6] else blush).rotation_euler.y=.596
    panel("Axe",[(.76,1.832),(.538,1.678),(.279,1.775),(-.026,1.686),(-.31,1.62),
                 (-.472,1.872),(-.555,2.149),(-.552,2.421),(-.429,2.608),(.121,2.212),
                 (.417,2.077),(.643,2.162)],-.781,.195,SILVER,.03)
    panel("Bit",[(.744,1.842),(.536,1.704),(.32,1.824),(.097,1.824),(-.219,1.828),
                (-.34,2.046),(-.374,2.395),(.069,2.107),(.428,2.014),(.623,2.133)],-.887,.037,graphite,.012)
    ball((.38,-.932,1.932),(.071,.047,.071),ROSE)
    ball((.38,-.964,1.932),.039,blush,8)

bond_dubai()
