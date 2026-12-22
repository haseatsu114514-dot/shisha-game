"""ハガルの口に張ったアルミ。平らな面と、縁の不ぞろいな折りじわ。穴は描かない（ゲームが重ねる）。
出力は foil_raw.png（1254×1254・透過）。このあと post.py で仕上げる。
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from common import *  # noqa: E402,F403
import numpy as np
W=1254; s=reset(W,W,int(sys.argv[1]) if len(sys.argv)>1 else 32,True); world((.10,.095,.13),.8); s.view_settings.view_transform='Standard'; s.view_settings.look='None'
random.seed(5); rng=np.random.default_rng(5)
m=bpy.data.materials.new('foil'); m.use_nodes=True; nt=m.node_tree; p=nt.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(.80,.81,.84,1); p.inputs['Metallic'].default_value=1; p.inputs['Roughness'].default_value=.33
# 圧延の細い筋と、指で押さえた程度のごく浅いゆがみ
tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(3,140,1); mp.inputs['Rotation'].default_value=(0,0,.12); n1=nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=3; n1.inputs['Detail'].default_value=3
n2=nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=2.2; n2.inputs['Detail'].default_value=2; b1=nt.nodes.new('ShaderNodeBump'); b1.inputs['Strength'].default_value=.05; b1.inputs['Distance'].default_value=.01; b2=nt.nodes.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=.22; b2.inputs['Distance'].default_value=.05
L=nt.links.new; L(tc.outputs['Object'],mp.inputs[0]); L(mp.outputs[0],n1.inputs['Vector']); L(tc.outputs['Object'],n2.inputs['Vector']); L(n1.outputs[0],b1.inputs['Height']); L(n2.outputs[0],b2.inputs['Height']); L(b2.outputs[0],b1.inputs['Normal']); L(b1.outputs[0],p.inputs['Normal'])
# 縁の折りじわ: 面から側面へ折り込んだ細いひだ。太さも深さも不ぞろい
N=2880; th=np.linspace(0,2*np.pi,N,endpoint=False)
def folds(K,jit):
    cuts=np.sort((np.arange(K)+rng.uniform(-jit,jit,K))/K*2*np.pi); dep=rng.uniform(.25,1,K); skew=rng.uniform(.3,.7,K); ext=np.r_[cuts,cuts[0]+2*np.pi]; o=np.zeros(N)
    for i,t in enumerate(th):
        tt=t if t>=cuts[0] else t+2*np.pi; k=min(np.searchsorted(ext,tt,side='right')-1,K-1); u=(tt-ext[k])/(ext[k+1]-ext[k]); q=u/skew[k] if u<skew[k] else (1-u)/(1-skew[k]); o[i]=dep[k]*(q*q*(3-2*q))
    return o
fold=folds(58,.40)*.72+folds(121,.42)*.28; fold2=folds(76,.42)
lo=sum(np.cos(th*f+rng.uniform(0,6))*a for f,a in((3,.4),(5,.35),(8,.25)))
prof=[(.0005,0,0),(.2,0,0),(.4,0,0),(.6,0,0),(.75,0,0),(.86,0,.01),(.92,0,.04),(.955,.000,.12),(.978,-.002,.26),(.994,-.009,.5),(1.005,-.024,.8),(1.012,-.05,1),(1.017,-.09,1.05),(1.021,-.135,1.1),(1.025,-.18,1.15),(1.029,-.225,1.2)]
sub=[]
for (r0,z0,a0),(r1,z1,a1) in zip(prof,prof[1:]):
    for j in range(5): t=j/5; sub.append((r0+(r1-r0)*t,z0+(z1-z0)*t,a0+(a1-a0)*t))
sub.append(prof[-1]); v=[]
for r,z,a in sub:
    d=min(1,max(0,(-z-.05)/.12)); fo=fold*(1-d*.55)+fold2*d*.55; g=1 if z<-.004 else .3
    R=r+a*(fo-.35)*.021*g; Z=z+a*(fo-.35)*(.007 if z>-.02 else .002)+(lo*.010 if z<-.2 else 0)
    v+=[(R[i]*math.cos(th[i]),R[i]*math.sin(th[i]),Z[i] if r>.01 else 0) for i in range(N)]
k=len(sub); f=[(j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i) for j in range(k-1) for i in range(N)]
mesh('foil',v,f,m)
w=bpy.context.scene.world.node_tree; bg=w.nodes['Background']; g=w.nodes.new('ShaderNodeTexCoord'); sx=w.nodes.new('ShaderNodeSeparateXYZ'); w.links.new(g.outputs['Generated'],sx.inputs[0])
rz=w.nodes.new('ShaderNodeValToRGB'); e=rz.color_ramp.elements; e[0].position=0; e[0].color=(.10,.095,.13,1); e[1].position=1; e[1].color=(.36,.37,.42,1); q=e.new(.36); q.color=(.19,.185,.23,1); q=e.new(.55); q.color=(.19,.185,.23,1); q=e.new(.80); q.color=(.17,.17,.21,1)
rx=w.nodes.new('ShaderNodeMapRange'); rx.inputs['From Min'].default_value=-.55; rx.inputs['From Max'].default_value=.6; rx.inputs['To Min'].default_value=.62; rx.inputs['To Max'].default_value=1.55
mm=w.nodes.new('ShaderNodeMixRGB'); mm.blend_type='MULTIPLY'; mm.inputs[0].default_value=1; tint=w.nodes.new('ShaderNodeValToRGB'); tint.color_ramp.elements[0].color=(.60,.62,.72,1); tint.color_ramp.elements[1].color=(1.0,.93,.84,1)
w.links.new(sx.outputs['Z'],rz.inputs[0]); w.links.new(sx.outputs['X'],rx.inputs[0]); w.links.new(rz.outputs[0],mm.inputs[1]); w.links.new(rx.outputs[0],tint.inputs[0]); w.links.new(tint.outputs[0],mm.inputs[2]); w.links.new(mm.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=1.25
area((2.6,-2.4,1.0),(0,0,0),.5,20,(1,.90,.76),2.2); area((-2.8,-1.8,.9),(0,0,0),.4,10,(.80,.82,1),2.0); area((.3,-3.6,.5),(0,0,-.1),2.6,16,(.9,.92,1),.35); area((3,1.8,1.1),(0,0,0),.5,12,(1,.88,.72),2)
D=9; camera(69,D,1254*.4515*1.035*D,W); s.camera.data.shift_y=((566-627)/W); s.camera.data.shift_x=-((631-627)/W)
render(str(HERE / 'foil_raw.png'))
