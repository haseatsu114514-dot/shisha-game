"""Kiln glaze, bamboo, lacquer, gold repair, shell tessellation."""
def craft():
    def turns(n):return [i*tau/n for i in range(n)]
    def stroke(a,z,r,points,t,m,closed=False):
        return wire([xyz(a+x/r,z+y,r) for x,y in points],t,m,closed)
    start(11,'seigaiha','波千鳥')
    porcelain=mat('White glaze','fff9e6',.08,.23,.65)
    ink=mat('Indigo','133381',.32,.25,.5)
    blue=mat('Aizome','225ec3',.23,.24,.5)
    # A round tokkuri, with a very thin neck and rolled, flared lip.
    def at(rings, z):
        for (u,r),(v,s) in zip(rings,rings[1:]):
            if u <= z <= v: return r+(s-r)*(z-u)/(v-u)
        raise ValueError(z)
    flask=smooth_profile([(0,.68),(.055,.724),(.22,.716),(.30,.678),
        (.55,.875),(.95,1.009),(1.24,1.026),(1.59,.975),(1.86,.835),
        (2.33,.456),(2.48,.443),(2.95,.447),(3.12,.482),(3.33,.699),
        (3.391,.68),(3.44,.531)],10)
    body(flask,porcelain)
    band(.148,.214,.744,ink)
    tor(.227,.738,.016,GOLD)
    for z,t,m in [(.49,.024,ink),(1.656,.022,ink),(1.716,.016,GOLD),
                  (2.508,.024,blue),(2.612,.013,blue),(3.305,.022,ink)]:
        tor(z,at(flask,z),t,m)
    # The fan rows are clipped at the arc of the preceding wave.
    step=tau*.969/9
    for j in range(4):
        for a in turns(9):
            for f in [.3,.62,.96]:
                radius=f*step/2
                arc=pi/2 if j==0 else acos(max(0,min(1,(1+f*f+.49-1)/(2*f*sqrt(1.49))))) # intersection offset
                if j: arc=pi-atan(1/.7)-arc
                points=[(radius*sin(t),radius*cos(t)) for t in [arc*(1-i/14) for i in range(29)]]
                wire([xyz(a+j*pi/9+x/.969,z,at(flask,z)+.002)
                      for x,y in points for z in [.547+.234*j+y]],.021,blue if f==.62 else ink)
    for a in turns(6):
        for s in [-1,1]:
            wire([xyz(a+s*.34*t,z,at(flask,z)) for t in [i/14 for i in range(15)]
                  for z in [1.962+.084*sin(t*3.55)]],.025,ink)
    start(12,'bamboo','若竹')
    wood=pigment('Moso bamboo',['26390b','4d7713','90ac27','aacd46','dace63'],.1,.34,4,0,.16,.19)
    for node in wood.node_tree.nodes:
        if node.type=='TEX_NOISE': noise=node
        if node.type=='TEX_COORD': tex=node
    v=wood.node_tree.nodes.new('ShaderNodeVectorMath')
    v.operation='MULTIPLY'
    v.inputs[1].default_value=(4,4,.35)
    v.location=(-1270,-80)
    wood.node_tree.links.new(tex.outputs['Generated'],v.inputs[0])
    wood.node_tree.links.new(v.outputs[0],noise.inputs[0])
    flax=mat('Twine','e3bb73',.04,.54,0)
    russet=mat('Cane','85451a',.06,.49,.08)
    moss=mat('Node','425521',.12,.34)
    # Thin, straight cane with three strongly modelled natural nodes.
    shaft=[(0,.68),(.06,.728),(.75,.725),(.832,.61),(.919,.494)]
    for z in [1.03,2.234,2.805]:
        shaft.extend([(z-.078,.501),(z-.041,.587),(z,.616),
                      (z+.043,.598),(z+.105,.49),(z+.215,.482)])
    shaft.extend([(3.244,.482),(3.392,.487),(3.44,.451)])
    body(smooth_profile(shaft),wood)
    for z in [1.03,2.234,2.805]:
        tor(z,.608,.035,moss)
        tor(z+.046,.582,.024,flax)
        tor(z-.051,.562,.018,russet)
    for a in turns(14):
        for s in [-1,1]:
            wire([xyz(a+s*.599*i/40,.145+.61*i/40,.73+s*.024*sin(2.67*tau*i/40)) for i in range(41)],.036,flax if s==1 else russet)
    tor(.124,.722,.049,russet)
    tor(.769,.726,.048,flax)
    # A glazed miniature riding the cane. The head leans over the nearer arm.
    from mathutils import Euler
    fur=mat('Panda • ivory','fff5de',.02,.35,.12)
    black=mat('Panda • charcoal','171325',.01,.43,.09)
    pupil=mat('Panda • jet','090815',.02,.25,.31)
    rouge=mat('Panda • cheeks','ff9985',.03,.33,.15)
    glint=mat('Panda • eye light','fffefe',.03,.19,.22,.65)
    lime=mat('Fresh leaf','a6d42a',.17,.29,.16)
    green=mat('Bamboo sprout','4e9b23',.15,.34,.23)
    # Belly, haunch, tail and paws wrap around either side of the stem.
    ball((.814,-.313,1.072),(.373,.35,.48),fur)
    ball((1.09,-.058,.888),.142,fur)
    ball((.797,-.292,.741),(.341,.332,.219),black)
    ball((.511,.264,1.33),(.245,.213,.156),black)
    ball((.511,-.674,1.217),(.458,.157,.146),black).rotation_euler.y=.19
    ball((.577,-.588,.711),(.298,.164,.153),black).rotation_euler.z=.513
    ball((.308,-.706,.718),(.27,.173,.172),black).rotation_euler.y=-.23
    ball((.294,-.851,.72),(.103,.037,.089),rouge)
    for i in [-1,0,1]:
        ball((.294+.102*i,-.817,.83-.026*abs(i)),.031,fur)

    origin=Vector((.652,-.635,1.87))
    tilt=Euler((-.214,.174,-.06)).to_matrix()
    def face(pt):
        return origin+tilt@Vector(pt)
    def ornament(pt,size,finish,angle=0):
        item=ball(face(pt),size,finish)
        item.rotation_euler=(tilt@Euler((0,angle,0)).to_matrix()).to_euler()
    ornament((0,0,0),(.559,.432,.461),fur)
    for sign in [-1,1]:
        ornament((.407*sign,.009,.316),(.186,.129,.176),black)
        ornament((.224*sign,-.377,-.002),(.126,.066,.167),black,-.5*sign)
        ornament((.2*sign,-.428,.018),(.068,.036,.071),pupil)
        ornament((.2*sign-.018,-.46,.042),.024,glint)
        ornament((.346*sign,-.302,-.137),(.086,.048,.046),rouge)
    ornament((0,-.399,-.095),(.155,.067,.101),fur)
    ornament((0,-.468,-.053),(.058,.027,.037),black)
    wire([face((u*.086,-.466+.019*u*u,-.144+.041*u*u))
          for u in [i/12 for i in range(-12,13)]],.012,black)
    # The rear paw peeks around the other side of the stalk.
    ball((.246,-.526,1.223),(.161,.128,.15),black)
    # Folded leaf blades turn outward from a fine bamboo branch.
    wire([(-.456,-.217,2.224),(-.755,-.16,2.333),(-.969,-.127,2.4)],.031,moss)
    def leaf(a,b,breadth,finish):
        axis=Vector(b)-Vector(a)
        normal=Vector((-axis.z,0,axis.x)).normalized()
        vs=[]
        fs=[]
        for j in range(19):
            t=j/18
            w=(.008+sin(t*pi)**.9)*breadth
            mid=Vector(a)+axis*t+Vector((0,-w*.32,w*.53))
            vs.extend([mid-normal*w,mid-Vector((0,w*.55,0)),mid+normal*w])
            for k in range(2):
                q=3*j+k
                if j: fs.append((q-3,q,q+1,q-2))
        blade=mesh('Folded leaf',vs,fs,finish,True)
        blade.modifiers.new('Leaf thickness','SOLIDIFY').thickness=.022
        wire(vs[1:-1:3],.012,flax)
    leaf((-.705,-.17,2.323),(-1.292,-.426,1.724),.151,lime)
    leaf((-.735,-.156,2.327),(-1.271,-.108,2.677),.14,green)
    leaf((-.617,-.199,2.29),(-.723,-.428,1.481),.133,green)
    start(13,'maple','紅葉狩り')
    cinnabar=pigment('Urushi',['2b080d','940413','ef3214','ab0c0d','48080a','180d18'],.18,.19,coat=.75)
    soot=mat('Ink lacquer','190e14',.17,.2,.7)
    vermilion=mat('Red gold','ff7511',.59,.23)
    # Lacquer lamp with convex pleats and two high, open arched handles.
    lantern=smooth_profile([(0,.68),(.042,.721),(.21,.718),(.334,.591),
        (.47,.583),(.737,.751),(1.002,.783),(2.059,.783),(2.357,.737),
        (2.625,.559),(2.727,.559),(2.836,.492),(3.344,.498),
        (3.41,.489),(3.44,.446)],9)
    body(lantern,cinnabar)
    for z,r in [(.212,.759),(2.688,.64)]:
        band(z,.302,r,soot)
        for offset in [-.105,.105]: tor(z+offset,r,.021,GOLD)
        tor(z,r,.025,vermilion)
    for z in [.514,.616,.718,.82,.922,1.024,2.127,2.229,2.331,2.433,2.535]:
        tor(z,at(lantern,z),.028,soot if z in [.514,2.535] else vermilion)
    for side in [-1,1]:
        # The open handles are attached to the two black caps.
        arc=smooth_profile([(.232,.704),(.322,.946),(.682,1.139),
                            (1.435,1.224),(2.131,1.19),(2.491,1.057),
                            (2.65,.869),(2.702,.598)],12)
        wire([(side*r,0,z) for z,r in arc],.079,soot)
        wire([(side*r,-.069,z) for z,r in arc],.03,GOLD)
        wire([(side*(r-.063),-.022,z) for z,r in arc],.025,vermilion)
        for z,r in [(.224,.751),(2.697,.652)]:
            ball((side*r,0,z),(.141,.172,.141),GOLD)
            ball((side*r,-.142,z),(.089,.056,.09),cinnabar)
    # The enamel follows the curved lantern even at the tips of the leaves.
    def maple(a,z,points,finish):
        verts=[xyz(a,z,.812)]
        faces=[]
        width=len(points)
        for j in range(1,9):
            verts.extend(xyz(a+x*j/(8*.785),z+y*j/8,.812) for x,y in points)
            for i in range(width):
                left=1+(j-1)*width+i
                right=1+(j-1)*width+(i+1)%width
                if j==1:
                    faces.append((0,left,right))
                else:
                    faces.append((left-width,left,right,right-width))
        leaf=mesh('Maple leaf',verts,faces,finish,True)
        leaf.modifiers.new('Gilding','SOLIDIFY').thickness=.041
        stroke(a,z,.811,points,.009,vermilion,True)
    for j,a in enumerate(turns(6)):
        size=.451 if j%3==0 else .268
        rot=.23 if j%2==0 else -.4
        z=1.662 if j%3==0 else 1.39
        coords=[(-.06,-.38),(-.82,-.505),(-.57,-.18),(-1,.095),(-.425,.135),(-.646,.704),(-.2,.382),(0,1),(.2,.382),(.646,.704),(.425,.135),(1,.095),(.57,-.18),(.82,-.505),(.06,-.38)]
        p=[(size*(x*cos(rot)-y*sin(rot)),size*(x*sin(rot)+y*cos(rot))) for x,y in coords[::-1]]
        maple(a,z,p,GOLD if j%3==0 else vermilion)
        stroke(a,z,.814,[(0,0),(.85*size*sin(rot),-.85*size*cos(rot))],.014,GOLD)
        for k in [3,5,7,9,11]:
            stroke(a,z,.815,[(p[k][0]*i/20,p[k][1]*i/20)
                             for i in range(17)],.009,soot)
        for _ in range(9):
            ball(xyz(a+random.uniform(.29,.66),random.uniform(1.17,2.055),.784),random.uniform(.008,.025),GOLD)
    start(14,'kintsugi','翡翠の金継ぎ')
    jade=pigment('Celadon',['113a36','18504b','207665','46ac8c','7bd2ac','b7edd2','3cbe97'],.17,.21,3.1,.1,1.6)
    tea=mat('Dark jade','083f39',.47,.21)
    # An inverted, eight-sided celadon vessel with a narrow foot.
    rings=[(0,.68),(.036,.723),(.238,.725),(.314,.67),(.446,.497),
           (.483,.478),(.562,.478),(.616,.497),(1.934,1.015),
           (2.017,1.024),(2.094,1.015),(2.392,.526),(2.45,.493),
           (2.527,.49),(3.256,.585),(3.38,.572),(3.44,.473)]
    def facets(a,z,r):
        weight=max(0,min(1,(z-.56)/.36,(2.44-z)/.357))
        return r*(1-weight+weight*cos(pi/8)/cos((a+pi/8)%(pi/4)-pi/8))
    body(rings,jade,n=128,mod=facets)
    def surface(a,z):return xyz(a,z,facets(a,z,at(rings,z))+.004)
    band(.171,.189,.752,tea)
    tor(.272,.704,.025,GOLD)
    tor(.472,.483,.027,GOLD)
    tor(2.47,.501,.031,GOLD)
    tor(2.54,.497,.016,tea)
    def crack(knots,thick):
        pts=[]
        for (a,z),(b,w) in zip(knots,knots[1:]):
            for i in range(15):
                f=i/15
                t=z+f*(w-z)
                pts.append(surface(a+(b-a)*f,t))
        wire(pts+[surface(*knots[-1])],thick,GOLD)
    for a in turns(3):
        crack([(a-.44,.45),(a-.25,.81),(a-.32,1.04),(a+.09,1.42),(a+.035,1.685),(a+.51,2.06),(a+.54,2.18),(a+.94,2.46)],.036)
        crack([(a+.09,1.42),(a+.47,1.45),(a+.67,1.281),(a+1.12,1.355),(a+tau/3-.32,1.04)],.025)
        crack([(a+.51,2.06),(a+1.06,1.86),(a+1.04,1.72),(a+1.12,1.355)],.016)
        crack([(a+.67,1.281),(a+.63,.98),(a+.71,.909)],.011)
    start(15,'raden','螺鈿万華鏡')
    shell=mat('Violet lacquer','210e36',.45,.15,.65)
    tiles=[mat('Abalone '+str(i),h,.47,.16,.6,.1) for i,h in enumerate(['4c90ee','1aedc7','b490ff','ff95d8','e8ffd5'])]
    # An open folding fan hugs the lacquer stem. Its mother-of-pearl panels
    # sit on individual folds, with a flared golden guard on the outer edges.
    body(smooth_profile([(0,.68),(.06,.731),(.229,.731),(.418,.613),
        (.718,.587),(.882,.542),(1.877,.542),(2.172,.618),(2.32,.662),
        (2.461,.579),(2.655,.463),(2.98,.464),(3.324,.512),
        (3.398,.489),(3.44,.458)]),shell)
    band(.135,.157,.752,GOLD)
    for z,r,t,m in [(.284,.715,.027,ROSE),(.87,.546,.025,ROSE),
                    (2.328,.662,.032,GOLD),(2.421,.618,.019,ROSE),
                    (2.576,.486,.019,GOLD),(2.688,.469,.021,tiles[1])]:
        tor(z,r,t,m)
    lacquer=pigment('Urushi violet',['120e31','53198c','291248','744294','140d2b'],.46,.191,coat=.68)
    indigo=mat('Iris','321962',.43,.17,.71)
    for t,m in enumerate(tiles):
        shader=m.node_tree.nodes['Principled BSDF']
        shader.inputs['Thin Film Thickness'].default_value=375+28*t
        shader.inputs['Thin Film IOR'].default_value=1.56
    pleats=10
    def point(u,r,raise_by=0):
        a=.841*(u/pleats-1)
        x=r*sin(a)
        z=.459+r*cos(a)
        y=-.69+.235*x*x-.113*abs((u%2)-1)*(r/1.68)-raise_by
        return Vector((x,y,z))
    # Inlay coordinates interpolate the true crease, not an ideal circle.
    def panel(k,t,r,d=0):
        return (1-t)*point(k,r,d)+t*point(k+1,r,d)
    for k in range(pleats*2):
        corners=[point(k+u,r) for u,r in [(0,.766),(1,.766),(1,1.68),(0,1.68)]]
        piece=mesh('Fan • pleat',corners,[(0,1,2,3)],lacquer if k%2 else indigo)
        piece.modifiers.new('Fold','SOLIDIFY').thickness=.043
        # A double jewel in each fold, with a violet gap between the lozenges.
        for j,(low,high) in enumerate([(.868,1.193),(1.222,1.591)]):
            corners=[panel(k,t,r,.016) for t,r in [(.5,low),(.93,(low+high)*.5),
                                                   (.5,high),(.07,(low+high)*.5)]]
            corners.append(panel(k,.5,(low+high)*.5,.047))
            piece=mesh('Abalone lozenge',corners,
                       [(q,(q+1)%4,4) for q in range(4)],tiles[(k//2+2*j)%5])
            piece.data.materials.append(tiles[(k//2+2*j+1)%5])
            piece.data.polygons[k%2].material_index=1
            piece.modifiers.new('Nacre','SOLIDIFY').thickness=.016
    for k in range(0,pleats*2+1,2):
        wire([point(k,.081+i*.053,.018) for i in range(31)],
             .043 if k in [0,pleats*2] else .019,GOLD)
        ball(point(k,1.686,.019),.038,ROSE)
    for r,t,m in [(.768,.032,GOLD),(.845,.014,ROSE),(1.199,.014,ROSE),
                  (1.619,.017,GOLD),(1.684,.024,GOLD)]:
        wire([point(k,r,.011) for k in range(2*pleats+1)],t,m)
    # The hinge and hidden upper stay attach the metal frame to the stem.
    ball((0,-.592,1.797),(.19,.15,.087),shell)
    ball((0,-.639,.459),(.23,.135,.23),GOLD)
    ball((0,-.743,.459),(.172,.086,.172),shell)
    ball((0,-.799,.459),(.113,.082,.113),tiles[1],10)
craft()
