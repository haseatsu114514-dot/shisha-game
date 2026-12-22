"""寄りのコンロ。黒い鉄の天板・ステンレスの輪・1本の渦巻きの電熱線・6本の腕。光るのは電熱線だけ。
出力は stove_raw.png（1152×768・透過）。このあと post.py で仕上げる。
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from common import *  # noqa: E402,F403
W,H=1152,768; s=reset(W,H,int(sys.argv[1]) if len(sys.argv)>1 else 48,True); world((.05,.05,.075),.45); s.view_settings.view_transform='Standard'; s.view_settings.look='None'
iron=mat('iron',(.030,.029,.036),.2,.52); steel=mat('steel',(.55,.56,.60),1,.33); pan=mat('pan',(.055,.054,.06),.9,.42); arm=mat('arm',(.055,.054,.062),.75,.40)
hot=bpy.data.materials.new('hot'); hot.use_nodes=True; nt=hot.node_tree; nt.nodes.clear(); out=nt.nodes.new('ShaderNodeOutputMaterial'); em=nt.nodes.new('ShaderNodeEmission'); lw=nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.5; cr=nt.nodes.new('ShaderNodeValToRGB')
cr.color_ramp.elements[0].color=(1,.44,.10,1); cr.color_ramp.elements[0].position=.0; cr.color_ramp.elements[1].color=(.36,.006,.001,1); cr.color_ramp.elements[1].position=.85; e=cr.color_ramp.elements.new(.4); e.color=(1,.12,.010,1)
nt.links.new(lw.outputs['Facing'],cr.inputs[0]); nt.links.new(cr.outputs[0],em.inputs[0]); lp=nt.nodes.new('ShaderNodeLightPath'); mx=nt.nodes.new('ShaderNodeMapRange'); mx.inputs['To Min'].default_value=2.0; mx.inputs['To Max'].default_value=1.0
nt.links.new(lp.outputs['Is Camera Ray'],mx.inputs['Value']); nt.links.new(mx.outputs[0],em.inputs[1]); nt.links.new(em.outputs[0],out.inputs[0])
# 天板（角の丸い四角、縁が立ち上がる）
def rr(a,r,n=14): return [(sx*(a-r)+r*math.cos(t),sy*(a-r)+r*math.sin(t)) for q,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for t in [math.pi/2*q+math.pi/2*i/n for i in range(n+1)]]
def dense(p,k=16): return [(a[0]+(b[0]-a[0])*i/m,a[1]+(b[1]-a[1])*i/m) for a,b in zip(p,p[1:]+p[:1]) for m in [k if math.dist(a,b)>.6 else 1] for i in range(m)]
loops=[(1.50,.30,-.40),(1.50,.30,-.02),(1.485,.29,.018),(1.455,.27,.03),(1.425,.25,.018),(1.41,.24,-.012)]
v=[];N=60
for a,r,z in loops: v+=[(x,y-.13,z) for x,y in dense(rr(a,r))]
n=len(v)//len(loops); f=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(loops)-1) for i in range(n)]
k=(len(loops)-1)*n; m=len(v); C=n
v+=[(1.045*math.cos(math.atan2(v[k+i][1],v[k+i][0])),1.045*math.sin(math.atan2(v[k+i][1],v[k+i][0])),-.012) for i in range(n)]; f+=[(k+i,k+(i+1)%n,m+(i+1)%n,m+i) for i in range(n)]
top=mesh('top',v,f,iron);
for p in top.data.polygons: p.use_smooth=len(p.vertices)==4 and p.index<(len(loops)-1)*n
# ステンレスの輪と受け皿
lathe('ring',[(1.05,-.03),(1.05,.03),(1.035,.05),(1.01,.058),(.95,.052),(.925,.035),(.915,.0),(.905,-.05)],steel)
lathe('pan',[(.906,-.045),(.87,-.10),(.80,-.15),(.5,-.185),(.12,-.19),(.10,-.21),(.0005,-.21)],pan)
# 電熱線: 1本の渦巻き。両端は受け皿の下へ入る
c=bpy.data.curves.new('coil','CURVE'); c.dimensions='3D'; c.bevel_depth=.036; c.bevel_resolution=8; sp=c.splines.new('POLY'); T=3.0; Q=420; A0=-math.pi/2; pts=[(0,-.30,-.18),(0,-.30,-.06)]
for i in range(Q+1):
    t=i/Q; a=A0+2*math.pi*T*t; r=.30+(.785-.30)*t; pts.append((r*math.cos(a),r*math.sin(a),0))
for i in range(1,9):
    t=i/8; a=A0+math.radians(16)*t; r=.785+.15*t*t; pts.append((r*math.cos(a),r*math.sin(a),-.02*t))
sp.points.add(len(pts)-1)
for p,q in zip(sp.points,pts): p.co=(*q,1)
o=bpy.data.objects.new('coil',c); bpy.context.collection.objects.link(o); c.materials.append(hot)
# 五徳: 6本の腕
for a in (90,270,20,160,216,324):
    prof=[(1.03,.03),(1.03,.115),(1.0,.135),(.66,.085),(.64,.07),(.64,.05),(.90,.05),(.93,.03)]; w=.036
    v=[(r,y,z) for y in(-w,w) for r,z in prof]; n=len(prof); f=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    b=mesh('arm',v,f,arm,False); b.rotation_euler=(0,0,math.radians(a)); bevel(b,.012)
area((-1.6,1.2,3.2),(0,0,0),2.4,24,(.92,.95,1)); area((2.6,1.9,1.6),(0,.4,0),1.6,13,(1,.88,.76)); area((0,3.4,1.2),(0,0,0),3.6,13,(.80,.84,1),.8)
camera(42,3.5,1545,W); s.camera.data.shift_y=(372-H/2)/W; s.camera.data.shift_x=-(573-W/2)/W*-1*-1
render(str(HERE / 'stove_raw.png'))
