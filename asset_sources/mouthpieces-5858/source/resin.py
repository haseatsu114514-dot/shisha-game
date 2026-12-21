def pigment(name,colors,metal=.18,rough=.21,noise=0,trans=0,swirl=0,coat=.55):
    m=mat(name,colors[len(colors)//2],metal,rough,coat)
    nt=m.node_tree
    bs=nt.nodes['Principled BSDF']
    bs.inputs['Transmission Weight'].default_value=trans
    bs.inputs['IOR'].default_value=1.45
    def node(kind,x,y):
        o=nt.nodes.new('ShaderNode'+kind)
        o.location=(x,y)
        return o
    def connect(a,b):nt.links.new(a,b)
    co=node('TexCoord',-1280,320)
    vec=co.outputs['Generated']
    sep=node('SeparateXYZ',-1070,540)
    connect(vec,sep.inputs[0])
    ramp=node('ValToRGB',-520,290)
    val=sep.outputs[2]
    if noise:
        tex=node('TexNoise',-1020,210)
        tex.inputs['Scale'].default_value=noise
        tex.inputs['Distortion'].default_value=swirl
        tex.inputs['Detail'].default_value=4
        connect(vec,tex.inputs[0])
        val=tex.outputs[0]
    connect(val,ramp.inputs[0])
    cr=ramp.color_ramp
    cr.elements.remove(cr.elements[1])
    for i,c in enumerate(colors):
        p=i/(len(colors)-1)
        if noise:p=.26+.48*p
        stop=cr.elements.new(p) if i else cr.elements[0]
        stop.position=p
        stop.color=rgb(c)
    cr.interpolation='EASE'
    connect(ramp.outputs[0],bs.inputs['Base Color'])
    return m
def smooth_profile(controls,steps=6):
    # Monotone cubic segments with zero slope at local extrema.
    slopes=[(b[1]-a[1])/(b[0]-a[0]) for a,b in zip(controls,controls[1:])]
    tangents=[slopes[0]]+[2*u*v/(u+v) if u*v>0 else 0 for u,v in zip(slopes,slopes[1:])]+[slopes[-1]]
    out=[]
    for i,((z,r),(zz,rr)) in enumerate(zip(controls,controls[1:])):
        for j in range(steps):
            t=j/steps
            out.append((z+(zz-z)*t,r+(rr-r)*t*t*(3-2*t)+(zz-z)*t*(1-t)*((1-t)*tangents[i]-t*tangents[i+1])))
    return out+[controls[-1]]
def waved(a,z,r):
    t=max(0,min(1,(z-.45)/2.46))
    return r+.068*sin(t*pi)**1.5*cos(6*a-8*t)
def resin():
    start(1,'lagoon','潮のリボン')
    sea=pigment('Tidal glass',['083055','1254b6','008eff','00d5ba','a4ffe3','1abebd'],.16,.16,trans=.31)
    pale=mat('Foam','c9fff8',.38,.16,.45,.12)
    body(smooth_profile([(0,.685),(.07,.739),(.39,.74),(.52,.704),(.81,.69),(1.1,.617),(2.25,.476),(2.63,.51),(3.03,.593),(3.33,.696),(3.41,.648),(3.44,.522)]),sea,144,mod=waved)
    band(.38,.104,.757,pale)
    tor(.25,.742,.017,pale)
    for j in range(3):
        ps=[]
        for z,r in smooth_profile([(.39,.74),(.52,.704),(.81,.69),(1.1,.617),(2.25,.476),(2.63,.51),(3.03,.593),(3.33,.696)],22):
            a=(8*(z-.45)/2.46+tau*2*j)/6
            if .42<=z<=2.85: ps.append(xyz(a,z,waved(a,z,r)-.001))
        wire(ps,.019,pale)
resin()

def pop():
    # Peach float. A scoop with pointed ears peeks out of a tapered soda glass.
    start(2,'soda','桃色ソーダ')
    pink=pigment('Fizz',['c01d59','ff3375','ff74a8','ffd0cb','ff9cbd'],.1,.16,trans=.17)
    glaze=mat('Milk pearl','fff4e4',.05,.26,.25)
    blush=mat('Peach sorbet','ff7598',.06,.18)
    cherry=mat('Candied cherry','f20645',.07,.18,.52)
    cocoa=mat('Cacao','38172b',.09,.23)
    body(smooth_profile([(0,.663),(.05,.722),(.14,.723),(1.22,.923),(1.31,.913),
                         (1.42,.872),(1.71,.929),(1.94,.872),(2.34,.541),(2.47,.463),
                         (2.91,.45),(3.37,.46),(3.425,.447),(3.44,.426)]),pink)
    tor(.085,.715,.055,ROSE)
    tor(1.28,.91,.087,blush)
    tor(1.22,.93,.022,ROSE)
    # The scoop is hollow. Its ears are modelled in relief, separate from the lip.
    lathe('Scoop',smooth_profile([(1.29,.86),(1.36,.92),(1.67,1.018),(1.94,.995),
        (2.21,.847),(2.44,.456)])+[(2.44,.42),(1.29,.73)],glaze)
    for sign in [-1,1]:
        ear=ball((sign*.796,-.12,2.24),(.34,.33,.54),glaze)
        ear.rotation_euler.y=sign*.41
        for v in ear.data.vertices:
            v.co.x*=1-.59*v.co.z
            v.co.y*=1-.5*v.co.z
        inner=ball((sign*.851,-.359,2.35),(.181,.073,.309),blush)
        inner.rotation_euler.y=sign*.41
        for v in inner.data.vertices:v.co.x*=1-.49*v.co.z
        x=sign*.377
        ball((x,-.935,1.91),(.09,.059,.113),cocoa)
        ball((x-.022,-.989,1.946),.024,glaze)
        ball((sign*.592,-.827,1.75),(.122,.047,.059),blush).rotation_euler.z=sign*.64
        ball((sign*.6,-.719,1.35),(.176,.151,.159),glaze)
        wire([(sign*.211*t,-1.028+.024*t,1.815-.071*sin(t*pi)) for t in [j/12 for j in range(13)]],.023,cocoa)
    ball((0,-1.027,1.826),(.053,.039,.039),cherry)
    for i in range(3):
        tor(2.62+i*.245,.451,.027,glaze)
    for i in range(15):
        a=i*tau/15
        for j in range(2):
            z=.27+.237*j+.072*sin(3*a)
            ball(xyz(a+.225*j,z,.697+.183*z),.108-.029*j,[glaze,cherry,blush][(i+j)%3])
    for i in range(12):
        z=.708+.353*(.5+.5*cos(i*1.55))
        ball(xyz(i*2.2,z,.699+.185*z),.04+.023*(i%3),glaze)

    def leaf(name,origin,end,width,normal,m,vein):
        # Slightly cupped leaf with a raised midrib.
        start=Vector(origin)
        axis=Vector(end)-start
        side=Vector(normal).cross(axis).normalized()
        front=axis.cross(side).normalized()
        def point(t,j):
            return start+axis*t+sin(pi*t)*(width*j*side+(.135-.078*abs(j))*front)
        vs=[point(.001+i*.998/16,j/3) for i in range(17) for j in range(-3,4)]
        fs=[(a,a+7,a+8,a+1) for a in range(len(vs)-7) if a%7!=6]
        ob=mesh(name,vs,fs,m,True)
        ob.modifiers.new('Thickness','SOLIDIFY').thickness=.045
        wire([point(i/16,0) for i in range(16)],.018,vein)

    # Face-on segment cut with a thick sculpted peel and two outstretched leaves.
    start(3,'citron','柚子しぼり')
    citrus=pigment('Citrus',['fa8300','ffd427','fff260','ffb408','ffe84a'],.15,.22,trans=.12)
    rind=mat('Peel','ff9f00',.13,.25)
    pith=mat('Citrus white','fff8c5',.06,.24)
    leaf_green=mat('Lime leaf','3ba023',.12,.27)
    lime=mat('Lime peel','b5e728',.13,.21)
    flesh=mat('Yuzu pulp','ffbe00',.05,.21,.5,.06)
    body(smooth_profile([(0,.668),(.06,.726),(.255,.72),(.45,.576),(2.23,.482),
                         (2.55,.43),(3.17,.454),(3.39,.511),(3.44,.448)]),citrus)
    band(.176,.195,.742,leaf_green)
    tor(.25,.727,.035,lime)
    def wheel(profile,material):
        ob=lathe('Yuzu wheel',profile,material)
        ob.rotation_euler.x=1.36
        ob.location=(0,-.81,1.42)
    wheel([(-.228,.01),(-.228,.972),(-.201,1.055),(-.139,1.11),(.107,1.11),
           (.187,1.055),(.208,.976),(.208,.01)],rind)
    wheel([(.187,.01),(.187,.944),(.222,.962),(.247,.93),(.247,.01)],pith)
    def section(a,r,d):
        return (r*cos(a),-.81+r*sin(a)*cos(1.36)-d*sin(1.36),1.42+r*sin(a)*sin(1.36)+d*cos(1.36))
    for i in range(8):
        a=i*pi/4+.12
        profile=[(a+.39,.104),(a+.69,.198)]+[(a+.746-.709*j/9,.843+.034*sin(j*pi/9)) for j in range(10)]+[(a+.093,.198)]
        vs=[section(angle,r,.253) for angle,r in profile]
        vs+=[section(a+.393,.57,.304)]
        ob=mesh('Juice vesicles',vs,[(len(profile), (j+1)%len(profile),j) for j in range(len(profile))],flesh if i%2 else citrus,True)
        ob.modifiers.new('Enamel','SOLIDIFY').thickness=.047
        bevel=ob.modifiers.new('Edge','BEVEL')
        bevel.width=.015
        bevel.segments=2
        ball(section(a+.36,.68,.295),(.027,.02,.068),pith).rotation_euler.y=1.57-a-.36
    leaf('Leaves',(.26,-.342,2.18),(1.291,-.23,2.86),.298,(0,-1,.35),leaf_green,lime)
    leaf('Leaves',(-.17,-.336,2.23),(-1.133,-.406,2.59),.223,(0,-1,.2),lime,pith)
    tor(3.055,.449,.028,lime)

    # A whole geode growing out of the base, with staggered cuts and tips.
    start(4,'mirage','夢の鉱脈')
    prism=pigment('Fluorite',['1e125a','6b26d3','f599f9','435fea','00dff9','776ee7'],.4,.17,trans=.16)
    base=mat('Iolite','312251',.65,.19)
    blue=pigment('Blue tourmaline',['220757','7a48fe','00ccff','d0ffff'],.25,.16,trans=.20)
    violet=pigment('Amethyst',['1d0845','8043d5','ca63fc','ffc1ff'],.32,.17,trans=.2)
    body(smooth_profile([(0,.685),(.09,.717),(.48,.733),(.74,.523),(2.2,.46),(2.91,.474),
                         (3.31,.492),(3.412,.492),(3.44,.461)]),prism)
    band(.265,.444,.739,base,.047)
    for z in [.12,.374]:tor(z,.728,.026,SILVER)
    def shard(a,size,slant,r,m):
        rings=[(0,.62),(.17,1),(.775,1),(.827,.949),(1,.035)]
        vs=[]
        for z,h in rings:
            for j in range(6):
                x,y=r*h*sin(j*tau/6+.14),r*h*cos(j*tau/6+.14)
                d=.588+z*slant+y
                vs.append((d*sin(a)+x*cos(a),-d*cos(a)+x*sin(a),.429+size*z))
        fs=[(j*6+k,j*6+(k+1)%6,(j+1)*6+(k+1)%6,(j+1)*6+k) for k in range(6) for j in range(4)]
        fs+=[tuple(range(5,-1,-1)),tuple(range(24,30))]
        ob=mesh('Druzy',vs,fs,m)
        bevel=ob.modifiers.new('Fine cut','BEVEL')
        bevel.width=.012
        bevel.segments=2
    for i in range(10):
        shard(i*tau/10+.06,[1.38,1.94,1.58,2.21,1.21,1.97,1.42,1.61,2.26,1.24][i],
              [.79,.59,.627,.365,.62][i%5],.253,[violet,blue,prism][i%3])
    for i in range(8):
        shard(i*tau/8+.42,.64+.27*sin(i)**2,.526,.231,blue if i%2 else violet)
    tor(2.883,.475,.026,SILVER)

    # A strawberry with a low pointed base, raised seeds and a striped cream spout.
    start(5,'taffy','苺ミルク')
    red=pigment('Berry',['9e032e','ee0043','ff2f49','c30127','ff6087'],.06,.22,trans=.06)
    milk=mat('Vanilla','fff5df',.03,.24,.26)
    seed=mat('Seed','ffdc7e',.28,.2)
    profile=smooth_profile([(0,.667),(.12,.727),(.28,.562),(.592,.454),(.89,.563),(1.67,.72),
                            (2.05,.651),(2.35,.479),(2.78,.443),(3.34,.527),(3.421,.51),(3.44,.471)])
    body(profile,milk)
    tor(.122,.711,.048,ROSE)
    strawberry=smooth_profile([(.383,.431),(.59,.637),(1.14,.994),(1.575,1.147),(1.82,1.154),
                               (2.044,1.056),(2.176,.916),(2.253,.71),(2.287,.462)],12)
    lathe('Heart berry',strawberry+[(2.23,.424),(.39,.428)],red,144)
    for j,(z,count) in enumerate([(.699,10),(.969,13),(1.26,15),(1.562,16),(1.863,15),(2.099,12)]):
        k=min(range(len(strawberry)),key=lambda k:abs(strawberry[k][0]-z))
        r=strawberry[k][1]
        for i in range(count):
            a=tau*(i+.5*(j%2))/count
            b=ball(xyz(a,z,r),(.048,.044,.082),seed)
            b.rotation_euler.z=a
    for i in range(7):
        a=tau*(i+.19)/7
        leaf('Calyx',xyz(a,2.332,.421),xyz(a,2.012+.193*cos(2*a),1.249),
             .282,xyz(a,1,.3),leaf_green,lime)
    for j in range(4):
        wire([xyz(tau*j/4+(z-2.36)*2.56,z,r-.012) for z,r in profile if 2.36<=z<=3.35],.043,red)
    tor(3.338,.502,.042,milk)
pop()
