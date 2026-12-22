"""Blender 4.3+, run with blender -b -t 4 -P build.py. One local unit is 1 cm."""
import bpy, os, sys, random, json
from pathlib import Path
from math import *
from mathutils import Vector
src=Path(__file__).resolve().parent
out=src.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=.01
scene.unit_settings.length_unit='MILLIMETERS'
scene.render.engine='CYCLES'
scene.cycles.use_denoising=False
scene.cycles.samples=int(os.getenv('SAMPLES','24'))
scene.cycles.max_bounces=6
scene.cycles.diffuse_bounces=2
scene.cycles.glossy_bounces=4
scene.cycles.sample_clamp_indirect=3
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.035
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.render.resolution_percentage=int(os.getenv('PERCENT','100'))
scene.render.resolution_x=480
scene.render.resolution_y=1280
scene.render.use_file_extension=True
scene.world=bpy.data.worlds.new('Atelier')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.36,.4,.52,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.46
def collection(name):
    col=bpy.data.collections.new(name)
    scene.collection.children.link(col)
    return col
col=collection('Studio')
def link(obj):
    col.objects.link(obj)
    return obj
def rgb(h):
    return tuple((v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for v in (int(h[i:i+2],16)/255 for i in (0,2,4)))+(1,)
def mat(name,hex,metal=.0,rough=.25,coat=.25,glow=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    m.diffuse_color=rgb(hex)
    m.metallic=metal
    m.roughness=rough
    bs=m.node_tree.nodes.get('Principled BSDF')
    for k,v in [('Base Color',rgb(hex)),('Metallic',metal),('Roughness',rough),('Coat Weight',coat),('Coat Roughness',.15),('Emission Color',rgb(hex)),('Emission Strength',glow)]:
        bs.inputs[k].default_value=v
    return m
GOLD=mat('K18','ffc265',.91,.21,.18)
SILVER=mat('Platinum','e2ecfa',.95,.19)
ROSE=mat('Rose gold','ffb18d',.89,.22)
BLACK=mat('Basalt','20212b',.22,.34,.05)
DARK=mat('Inner lining','171424',.03,.51,0)
def mesh(name,verts,faces,m,smooth=False):
    d=bpy.data.meshes.new(name)
    d.from_pydata(verts,[],faces)
    d.materials.append(m)
    if smooth: d.polygons.foreach_set('use_smooth',[True]*len(faces))
    d.update()
    return link(bpy.data.objects.new(name,d))
def xyz(a,z,r):
    return Vector((r*sin(a),-r*cos(a),z))
def lathe(name,profile,m,n=96,flat=False,mod=None):
    verts=[xyz(i*tau/n,z,mod(i*tau/n,z,r) if mod else r) for z,r in profile for i in range(n)]
    faces=[]
    for j in range(len(profile)):
        k=(j+1)%len(profile)
        for i in range(n):
            h=(i+1)%n
            faces.append((j*n+i,j*n+h,k*n+h,k*n+i))
    return mesh(name,verts,faces,m,not flat)
def body(profile,m,n=96,flat=False,mod=None):
    inner=[(3.44,.402),(3.435,.384),(3.42,.36),(3.399,.346),(3.36,.34),(3.27,.34),(.09,.34),(.03,.35),(0,.38),(0,.43)]
    def outer(a,z,r):
        return mod(a,z,r) if r>.43 else r
    obj=lathe('Shell',list(profile)+inner,m,n,flat,outer if mod else None)
    obj.data.materials.append(DARK)
    for p in list(obj.data.polygons)[(len(profile)+5)*n:(len(profile)+7)*n]: p.material_index=1
    return obj
def band(z,h,r,m,bevel=.018,n=96):
    a,b=z-h/2,z+h/2
    d=min(bevel,.47*h,.048)
    return lathe('Cuff',[(a,r-.10),(a,r-d),(a+d*.293,r-d*.293),(a+d,r),(b-d,r),(b-d*.293,r-d*.293),(b,r-d),(b,r-.1)],m,n)
def tor(z,r,t,m):
    return lathe('Beading',[(z+t*sin(i*tau/12),r+t*cos(i*tau/12)) for i in range(12)],m)
def wire(points,t,m,closed=False):
    d=bpy.data.curves.new('Filament','CURVE')
    d.dimensions='3D'
    d.resolution_u=1
    d.bevel_depth=t
    d.bevel_resolution=2
    d.use_fill_caps=True
    s=d.splines.new('POLY')
    s.points.add(len(points)-1)
    for p,v in zip(s.points,points):p.co=(*v,1)
    s.use_cyclic_u=closed
    d.materials.append(m)
    return link(bpy.data.objects.new('Filament',d))
def ball(pos,scale,m,facets=0):
    n=facets or 20
    k=max(4,n//2)
    verts=[(0,0,-1)]+[xyz(i*tau/n,-cos(j*pi/k),sin(j*pi/k)) for j in range(1,k) for i in range(n)]+[(0,0,1)]
    faces=[]
    for i in range(n):
        h=(i+1)%n
        faces.extend([(0,1+h,1+i),(len(verts)-1,1+n*(k-2)+i,1+n*(k-2)+h)])
        for j in range(k-2):
            a=1+n*j
            faces.append((a+i,a+h,a+h+n,a+i+n))
    o=mesh('Cabochon',verts,faces,m,not facets)
    o.location=pos
    o.scale=scale if hasattr(scale,'__len__') else (scale,)*3
    return o
def aim(o,target):
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,pos,power,w,h,color):
    d=bpy.data.lights.new(name,'AREA')
    d.shape='RECTANGLE'
    d.size=w
    d.size_y=h
    d.energy=power
    d.color=color
    o=link(bpy.data.objects.new(name,d))
    o.location=pos
    aim(o,(0,0,1.7))
    return o
def camera():
    d=bpy.data.cameras.new('Portrait')
    d.type='ORTHO'
    d.ortho_scale=7.6
    cam=link(bpy.data.objects.new('Portrait',d))
    scene.camera=cam
    return cam
models={}
def start(i,slug,jp):
    global col
    col=collection(f'{i:02d}  {jp}  /  {slug}')
    models[i]=(col,slug,jp)
    random.seed(i)
# Use a separate set of scenes for the two gifts from each character.
bond = os.getenv("COLLECTION") == "bond"
libraries = ('bond_tonari','bond_yuzu','bond_tokyo','bond_dubai') if bond else ('resin','machined','craft','jewels')
for lib in libraries:
    file=src/(lib+'.py')
    if file.exists() and lib in os.getenv('LIBS',' '.join(libraries)).split():
        # Original B-prize designs share profile helpers across files.
        exec(compile(file.read_text(),str(file),'exec'), globals().copy() if bond else globals())
exec((src/"socket.py").read_text())
exec((src/'render.py').read_text())
