"""Kiln glaze, bamboo, lacquer, gold repair, shell tessellation."""
def craft():
    def turns(n):return [i*tau/n for i in range(n)]
    def stroke(a,z,r,points,t,m,closed=False):
        return wire([xyz(a+x/r,z+y,r) for x,y in points],t,m,closed)
    def inlay(a,z,r,p,m,depth=.008):
        v=[xyz(a+x/r,z+y,r+d) for d in [-.035,depth] for x,y in p]
        n=len(p)
        mid=xyz(a+sum(x for x,y in p)/(n*r),z+sum(y for x,y in p)/n,r+depth+.002)
        v += [mid]
        f=[tuple(range(n-1,-1,-1))]
        for i in range(n):
            j=(i+1)%n
            f.extend([(i,j,j+n,i+n),(i+n,j+n,2*n)])
        return mesh('Mosaic',v,f,m)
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
    # Pair of dark leaves on a thin branch.
    for a in turns(3):
        stroke(a,1.58,.484,[(-.48,-.384),(-.32,-.12),(.1,.16),(.28,.443)],.017,moss)
        for x,y,angle,w in [(-.23,-.069,-.5,.29),(.02,.105,.24,.29),(-.216,.169,2.16,.251),(.113,.339,1.29,.2)]:
            p=[(x+w*cos(t)*cos(angle)-.068*sin(t)*sin(angle),y+w*cos(t)*sin(angle)+.068*sin(t)*cos(angle)) for t in turns(18)]
            inlay(a,1.58,.484,p,moss)
    start(13,'maple','紅葉狩り')
    cinnabar=pigment('Urushi',['2b080d','940413','ef3214','ab0c0d','48080a','180d18'],.18,.19,coat=.75)
    soot=mat('Ink lacquer','190e14',.17,.2,.7)
    vermilion=mat('Red gold','ff7511',.59,.23)
    # Chochin lantern, wrapped ribs outside a broad lacquer panel.
    lantern=smooth_profile([(0,.68),(.042,.72),(.21,.72),(.306,.632),(.42,.633),
        (.53,.818),(.686,.929),(.817,.987),(.984,.998),(2.09,.998),
        (2.286,.962),(2.459,.811),(2.601,.593),(2.727,.589),(2.836,.511),
        (3.344,.498),(3.41,.489),(3.44,.446)],9)
    body(lantern,cinnabar)
    for z,r in [(.221,.751),(2.684,.674)]:
        band(z,.278,r,soot)
        for offset in [-.077,.077]: tor(z+offset,r,.017,GOLD)
    for z in [.514,.616,.718,.82,.922,1.024,2.127,2.229,2.331,2.433,2.535]:
        tor(z,at(lantern,z),.026,soot if z in [.514,2.535] else vermilion)
    for j,a in enumerate(turns(8)):
        size=.402 if j%2==0 else .313
        rot=.3 if j%2==0 else -.4
        z=1.695 if j%2==0 else 1.39
        coords=[(-.06,-.38),(-.82,-.505),(-.57,-.18),(-1,.095),(-.425,.135),(-.646,.704),(-.2,.382),(0,1),(.2,.382),(.646,.704),(.425,.135),(1,.095),(.57,-.18),(.82,-.505),(.06,-.38)]
        p=[(size*(x*cos(rot)-y*sin(rot)),size*(x*sin(rot)+y*cos(rot))) for x,y in coords[::-1]]
        inlay(a,z,1.,p,GOLD if j%2==0 else vermilion,.018)
        stroke(a,z,1.021,[(0,0),(.85*size*sin(rot),-.85*size*cos(rot))],.012,GOLD)
        for k in [3,5,7,9,11]:
            stroke(a,z,1.02,[(0,0),(.78*p[k][0],.78*p[k][1])],.007,cinnabar)
        for _ in range(9):
            ball(xyz(a+random.uniform(.21,.48),random.uniform(1.17,2.055),.997),random.uniform(.008,.025),GOLD)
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
    # Three receding eaves, each with an independent rosette frieze.
    body(smooth_profile([(0,.68),(.06,.731),(.76,.731),(.98,.644),
        (1.44,.644),(1.65,.568),(2.117,.568),(2.36,.466),(2.88,.469),
        (3.131,.542),(3.314,.536),(3.408,.502),(3.44,.458)]),shell)
    band(.135,.157,.752,GOLD)
    for j,(r,e,n) in enumerate([(.731,1.052,9),(.644,.94,8),(.568,.825,7)]):
        z=.476+.676*j
        roof=z+.269
        # The upward turn of each eave is echoed by a fine gold lip.
        lathe('Eaves',[(roof,r-.088),(roof+.012,e-.078),(roof+.046,e-.006),
            (roof+.094,e),(roof+.111,e-.025),(roof+.121,e-.123),
            (roof+.234,r-.045),(roof+.23,r-.112)],shell)
        tor(roof+.065,e-.003,.022,GOLD)
        tor(roof+.127,e-.134,.014,ROSE)
        tor(z-.246,r,.019,ROSE)
        for i,a in enumerate(turns(n)):
            for k,t in enumerate(turns(6)):
                p=[(x*cos(t)-y*sin(t),x*sin(t)+y*cos(t)) for x,y in [(.027,0),(.134,-.071),(.244,0),(.134,.071)]]
                inlay(a,z,r+.003,p,tiles[(3*i+2*j+k)%5])
            ball(xyz(a,z,r),.04,GOLD)
    tor(2.572,.473,.026,GOLD)
    tor(2.682,.467,.015,ROSE)
craft()
