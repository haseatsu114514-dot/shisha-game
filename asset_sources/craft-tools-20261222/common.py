"""制作の道具を Blender（bpy）で描くための共通部品。"""
import bpy, math, random, sys
from mathutils import Vector
def reset(w,h,samples=64,transparent=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples; s.cycles.use_denoising=True
    s.render.threads_mode='FIXED'; s.render.threads=2; s.render.resolution_x=w; s.render.resolution_y=h; s.render.film_transparent=transparent; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; return s
def world(c,st):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=st
def mat(name,col,metal=0,rough=.5,emit=None,es=0,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; p=m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(*col,1); p.inputs['Metallic'].default_value=metal; p.inputs['Roughness'].default_value=rough
    if emit: p.inputs['Emission Color'].default_value=(*emit,1); p.inputs['Emission Strength'].default_value=es
    p.inputs['Coat Weight'].default_value=coat; return m
def area(loc,target,size,power,col=(1,1,1),sy=None):
    d=bpy.data.lights.new('a','AREA'); d.energy=power; d.color=col; d.size=size
    if sy: d.shape='RECTANGLE'; d.size_y=sy
    o=bpy.data.objects.new('a',d); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o); return o
def camera(elev,D,fpx,w,target=(0,0,0),shift=(0,0)):
    c=bpy.data.cameras.new('c'); c.sensor_width=36; c.lens=36*fpx/w; c.shift_x,c.shift_y=shift; o=bpy.data.objects.new('c',c); e=math.radians(elev); t=Vector(target); o.location=t+Vector((0,-D*math.cos(e),D*math.sin(e))); o.rotation_euler=(t-o.location).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o); bpy.context.scene.camera=o
def mesh(name,v,f,m,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); me.materials.append(m)
    if smooth: me.shade_smooth()
    return o
def lathe(name,prof,m,n=192):
    v=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for r,z in prof for i in range(n)]; k=len(prof)
    f=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(k-1) for i in range(n)]; return mesh(name,v,f,m)
def bevel(o,w,seg=4): b=o.modifiers.new('b','BEVEL'); b.width=w; b.segments=seg; b.limit_method='ANGLE'; b.harden_normals=False; return o
def render(p): bpy.context.scene.render.filepath=p; bpy.ops.render.render(write_still=True)
