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
    start(2,'soda','桃色ソーダ')
    pink=pigment('Fizz',['be174d','fb276d','ff5b97','ffb2ad','fff0d7'],.16,.16,trans=.24)
    glaze=mat('Milk pearl','fff2db',.23,.15,.42)
    body(smooth_profile([(0,.67),(.07,.729),(.45,.732),(.59,.7),(.68,.71),(.94,.947),(1.23,1.013),(1.5,.94),(1.83,.557),(1.98,.536),(2.13,.62),(2.38,.737),(2.61,.639),(2.84,.468),(3.05,.465),(3.33,.536),(3.42,.549),(3.44,.506)]),pink)
    band(.21,.13,.746,ROSE)
    band(.56,.06,.736,glaze)
    for z,r,s in [(1.88,.539,.039),(1.984,.54,.034)]:tor(z,r,s,ROSE)
    for i in range(16):
        a=i*tau/16
        for z,r,size in [(1.23,1.004,.067),(1.45,.955,.049),(1.02,.975,.038)]:
            ball(xyz(a+z*.8,z+.047*sin(4*a),r+.015*sin(4*a)*(1.2-z)*4.0),size,glaze if i%3 else ROSE)
    start(3,'citron','柚子しぼり')
    citrus=pigment('Citrus',['608907','bdd80a','ffbf00','ff7400','ffcb16','fff881'],.24,.21,trans=.13)
    rind=mat('Peel','94d337',.24,.24)
    pith=mat('Citrus white','fff1b5',.09,.23)
    body(smooth_profile([(0,.67),(.055,.736),(.54,.737),(.61,.688),(.72,.828),(.925,1.016),(1.16,1.019),(1.41,.949),(1.72,.582),(1.93,.462),(3.31,.458),(3.405,.456),(3.44,.437)]),citrus,144,mod=lambda a,z,r:r-.133*(.5+.5*cos(10*a))**2*max(0,sin(pi*max(0,min(1,(z-.68)/1.15))))**.75)
    band(.285,.485,.75,rind,.042)
    band(.555,.083,.743,pith)
    tor(.631,.712,.036,pith)
    tor(1.947,.464,.029,pith)
    tor(2.038,.459,.018,rind)
    for i in range(12):
        ball(xyz(tau*i/12,.29,.75),(.053,.053,.088),pith)
    start(4,'mirage','夢の鉱脈')
    prism=pigment('Fluorite',['151337','6734df','ea80df','4f36d6','00dff9','6a69e7'],.53,.15,trans=.16)
    base=mat('Iolite','312251',.65,.19)
    body(smooth_profile([(0,.689),(.07,.735),(.55,.731),(.74,.578),(2.26,.49),(2.38,.498),(2.94,.464),(3.31,.485),(3.412,.48),(3.44,.481)]),prism)
    band(.31,.54,.75,base,.045)
    for z in [.144,.475]:tor(z,.748,.02,SILVER)
    rings=[(.55,.68,0),(.87,.747,.5),(1.91,1.041,0),(2.11,1.041,.0),(2.36,.552,.5)]
    vs=[xyz((i+t)*tau/12,z,r) for z,r,t in rings for i in range(12)]
    fs=[]
    for j in range(4):
        for i in range(12):
            a=j*12+i
            b=j*12+(i+1)%12
            fs.extend([(a,b,a+12),(b,b+12,a+12)] if j%2==0 else [(a,b,b+12),(a,b+12,a+12)])
    fs += [(i,48+i,48+(i+1)%12,(i+1)%12) for i in range(12)]
    crystal=mesh('Twinned facets',vs,fs,prism)
    bevel=crystal.modifiers.new('Polished edges','BEVEL')
    bevel.width=.008
    bevel.segments=2
    band(2.398,.083,.552,SILVER)
    start(5,'taffy','苺ミルク')
    red=mat('Strawberry','de1043',.2,.18,.5)
    milk=mat('Vanilla','fff3de',.04,.22,.4)
    mint=mat('Mint','15dfc1',.18,.2,.5)
    profile=smooth_profile([(0,.672),(.05,.734),(.32,.728),(.44,.688),(.64,.804),(1.25,.831),(1.85,.814),(2.44,.627),(2.63,.526),(2.83,.597),(3.32,.568),(3.4,.54),(3.44,.478)],10)
    def twist(a,z,r):
        t=max(0,min(1,(z-.44)/2.17))
        return r+.177*sin(pi*t)**.75*cos(2*(a-2.57*z-.305))
    body(profile,red,144,mod=twist)
    band(.21,.195,.751,milk)
    tor(.31,.735,.029,mint)
    for i in range(4):
        for left,w,m in [(0,.61,milk),(.775,.115,mint)]:
            rows=[(z,r) for z,r in profile if .43<z<2.64]
            vs=[xyz(a,z,twist(a,z,r)+.009) for z,r in rows for j in range(10) for a in [i*pi/2+left+w*j/9+z*2.57]]
            fs=[(a,a+1,a+11,a+10) for a in range(len(vs)-10) if a%10!=9]
            ob=mesh('Pull candy',vs,fs,m,True)
            ob.modifiers.new('Inlay','SOLIDIFY').thickness=.022
    tor(.44,.693,.048,milk)
    tor(2.61,.533,.047,milk)
    tor(2.7,.543,.024,mint)
pop()
