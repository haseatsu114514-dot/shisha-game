"""Reconstruct the portrait room in Blender and bake a separate painted map per prop."""
from collections import defaultdict
from hashlib import sha256
from math import pi, sin, cos
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from room import room
from lanterns import lanterns
from plants import plants

W, H, F, CY = 720, 940, 850, 350
SOURCE = HERE.parents[2] / "remake/img/backgrounds/bg_tonari_inside_day.webp"
PIN = "ffe15405633678a46810d23df6ef952c143bfe5ce9303d6a61ff51ef8503d721"
RENDER = HERE/"render"
PROOF = HERE/"evidence"


def world(p):
    x, y, d = p
    return Vector(((x-W/2)*d/F, d, (CY-y)*d/F))


def screen(p):
    x, d, z = p
    return (W/2+x*F/d, CY-z*F/d, d)


def camera(s):
    data = bpy.data.cameras.new("Portrait 720 x 940")
    data.sensor_fit = 'VERTICAL'
    data.sensor_height = 36
    data.lens = F * data.sensor_height / H
    data.shift_y = (CY-H/2)/H
    data.passepartout_alpha = 1
    cam = bpy.data.objects.new("tonari | fixed portrait", data)
    s.collection.objects.link(cam)
    cam.rotation_euler.x = pi/2
    cam.lock_location = cam.lock_rotation = (True,)*3
    s.camera = cam
    bpy.context.view_layer.update()
    for x,y,d in [(0,0,10),(360,350,4),(W,H,7)]:
        q = world_to_camera_view(s, cam, world((x,y,d)))
        assert abs(W*q.x-x) < .001 and abs(H*(1-q.y)-y) < .001, q


class Geometry:
    def __init__(self):
        self.parts = defaultdict(list)

    def mesh(self, key, part, points, faces):
        self.parts[key].append((part,points,faces))

    def lathe(self, key, part, cx, d, profile):
        n = 40
        pts = []
        for y,r in profile:
            for j in range(n):
                angle = 2*pi*j/n
                v = r*sin(angle)/F
                pts.append((cx+r*cos(angle), CY+(y-CY)/(1+v), d*(1+v)))
        self.rings(key, part, pts, n)

    def tube(self, key, part, points, radius):
        n = 8
        path = [world(p) for p in points]
        pts = []
        axis = None
        for i,p in enumerate(path):
            dz = (path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
            if axis is None or abs(dz.dot(axis))>.995:
                axis = dz.orthogonal().normalized()
            b = dz.cross(axis).normalized()
            axis = b.cross(dz)
            for j in range(n):
                a = 2*pi*j/n
                pts.append(screen(p+(radius*p.y/F)*(cos(a)*axis+sin(a)*b)))
        self.rings(key, part, pts, n)

    def rings(self, key, part, points, n):
        faces = []
        for i in range(0,len(points)-n,n):
            for j in range(n):
                a,b = i+j,i+(j+1)%n
                faces.append((a,b,b+n,a+n))
        faces += [tuple(reversed(range(n))), tuple(range(len(points)-n,len(points)))]
        self.mesh(key, part, points, faces)

    def models(self, s, material):
        groups = {}
        objects = []
        for index,(key,parts) in enumerate(self.parts.items(),1):
            first = key.split()[0]
            section = ("04 | Pendants" if first in ("Lamp","Tracks") else
                       "05 | Plants" if first=="Tree" or key.endswith(("garden","sprig")) else
                       "03 | Tables" if first in ("Votive","Coffee","Foreground") or "table" in key else
                       "02 | Sofas" if first in ("Left","Right","Centre","Pillow") else "01 | Architecture")
            if section not in groups:
                c = bpy.data.collections.new(section)
                s.collection.children.link(c)
                groups[section] = c
            names,pts,faces = [],[],[]
            for part,points,polys in parts:
                offset = len(pts)
                pts += points
                names.append((part, list(range(offset,len(pts)))))
                faces.extend(tuple(i+offset for i in face) for face in polys)
            centre = sum((world(p) for p in pts),Vector())/len(pts)
            mesh = bpy.data.meshes.new(key)
            mesh.from_pydata([world(p)-centre for p in pts], [], faces)
            if first in ("Lamp","Votive","Pillow") or " seat " in key or " back " in key:
                for face in mesh.polygons:
                    face.use_smooth = len(face.vertices) == 4
            mesh.update()
            obj = bpy.data.objects.new(key, mesh)
            obj.location = centre
            groups[section].objects.link(obj)
            for name,indices in names:
                obj.vertex_groups.new(name=name).add(indices, 1, 'REPLACE')
            obj.pass_index = index
            obj.color = (index/255,)*3+(1,)
            mesh.materials.append(material)
            objects.append((obj, np.array(pts,dtype=np.float32)))
        return objects


def emission(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    tree.nodes.clear()
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    out.location = (720,0)
    surf = tree.nodes.new("ShaderNodeEmission")
    surf.location = (510,0)
    tree.links.new(surf.outputs[0],out.inputs[0])
    return m, tree, surf.inputs[0]


def draw(s, path):
    s.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def visibility(s, geom, temp):
    mat,t,colour = emission("Visibility")
    info = t.nodes.new("ShaderNodeObjectInfo")
    t.links.new(info.outputs["Color"],colour)
    objects = geom.models(s,mat)
    path = temp/"visibility.png"
    draw(s,path)
    ids = np.array(Image.open(path))[:,:,0]
    missing = (ids==0).sum()
    print("Open pixels:",missing, "Models:", len(objects),
          "Vertices:",sum(len(v) for o,v in objects), "Faces:",sum(len(o.data.polygons) for o,v in objects))
    if missing:
        print(np.argwhere(ids==0)[::max(missing//10,1)])
    assert missing == 0 and ids.max() <= len(objects)
    return objects, ids


def clay(s, objects, samples=8, ao_samples=12, denoise=True):
    # Shape proof. A single untextured shader lights every mesh, including glass.
    mat,t,colour = emission("Clay")
    normal = t.nodes.new("ShaderNodeNewGeometry").outputs["Normal"]
    dot = t.nodes.new("ShaderNodeVectorMath")
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = Vector((-.65,-.45,.9)).normalized()
    t.links.new(normal,dot.inputs[0])
    warmth = t.nodes.new("ShaderNodeMixRGB")
    warmth.inputs[1].default_value = (.50,.47,.46,1)
    warmth.inputs[2].default_value = (.97,.90,.81,1)
    t.links.new(dot.outputs["Value"],warmth.inputs[0])
    ao = t.nodes.new("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = .74
    ao.samples = ao_samples
    t.links.new(warmth.outputs[0],ao.inputs["Color"])
    t.links.new(ao.outputs["Color"],colour)
    for obj,_ in objects:
        obj.data.materials[0] = mat
    s.cycles.samples = samples
    s.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'
    s.cycles.filter_width = 1.25
    s.cycles.use_denoising = denoise
    draw(s,PROOF/"geometry.png")
    s.cycles.use_denoising = False
    s.cycles.samples = 1
    s.cycles.pixel_filter_type = 'BOX'


def paint(obj, points, mask, pigment, temp):
    mat,t,colour = emission("Ink | "+obj.name)
    obj.data.materials[0] = mat
    yy,xx = np.nonzero(mask)
    if not len(xx):
        print("Hidden:", obj.name)
        colour.default_value = (.28,.17,.10,1)
        return
    # Only visible texels belong to this part. Bleed a single pixel for ink
    # edges, then extend nearest pigment into hidden faces, never the scene.
    l,r = max(0,xx.min()-1), min(W,xx.max()+2)
    a,b = max(0,yy.min()-1), min(H,yy.max()+2)
    patch = pigment[a:b,l:r].copy()
    dist, (iy,ix) = distance_transform_edt(~mask[a:b,l:r], return_indices=True)
    outer = dist > 1.45
    patch[outer] = patch[iy[outer],ix[outer]]
    path = temp/(obj.name+".png")
    Image.fromarray(patch).save(path)
    im = bpy.data.images.load(str(path))
    im.colorspace_settings.name = 'Non-Color'
    im.pack()
    im.filepath_raw = "//paint/"+path.name
    # Homogeneous coordinates interpolate in 3D. Division after interpolation
    # holds the brushwork on sloping boards and curved shades at pixel scale.
    uv = np.stack([(points[:,0]-l)/(r-l),(b-points[:,1])/(b-a)],axis=1)
    uvq = np.column_stack((uv*points[:,2,None],points[:,2])).astype(np.float32)
    mesh = obj.data
    mesh.attributes.new("InkUVQ",'FLOAT_VECTOR','POINT').data.foreach_set("vector",uvq.ravel())
    loops = np.empty(len(mesh.loops),dtype=np.int32)
    mesh.loops.foreach_get("vertex_index",loops)
    mesh.uv_layers.new(name="Paint guide").data.foreach_set("uv",uv[loops].ravel())
    attr = t.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "InkUVQ"
    attr.location = (-720,0)
    split = t.nodes.new("ShaderNodeSeparateXYZ")
    split.location = (-510,-170)
    divide = t.nodes.new("ShaderNodeVectorMath")
    divide.operation = "DIVIDE"
    divide.location = (-295,0)
    tex = t.nodes.new("ShaderNodeTexImage")
    tex.location = (-60,0)
    tex.image = im
    tex.extension = 'EXTEND'
    tex.interpolation = 'Closest'
    t.links.new(attr.outputs["Vector"], split.inputs[0])
    t.links.new(attr.outputs["Vector"], divide.inputs[0])
    t.links.new(split.outputs["Z"], divide.inputs[1])
    t.links.new(divide.outputs[0],tex.inputs[0])
    t.links.new(tex.outputs[0],colour)
    t.nodes.active = tex


def build():
    assert sha256(SOURCE.read_bytes()).hexdigest()==PIN, "Wrong tonari artwork"
    pigment = np.array(Image.open(SOURCE).convert("RGB"))[:,476:1196]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.name = "tonari | day"
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = 1
    s.cycles.use_denoising = False
    s.cycles.pixel_filter_type = 'BOX'
    s.cycles.max_bounces = 0
    s.render.resolution_x, s.render.resolution_y = W,H
    s.render.resolution_percentage = 100
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGB'
    s.render.dither_intensity = 0
    s.view_settings.view_transform = 'Raw'
    s.view_settings.look = 'None'
    camera(s)
    g = Geometry()
    room(g)
    lanterns(g)
    plants(g)
    PROOF.mkdir(exist_ok=True)
    RENDER.mkdir(exist_ok=True)
    with TemporaryDirectory() as tmp:
        temp = Path(tmp)
        objects, ids = visibility(s,g,temp)
        clay(s,objects)
        for obj, points in objects:
            paint(obj, points, ids==obj.pass_index, pigment,temp)
            obj.color = (.72,.62,.53,1)
    s.render.image_settings.file_format = 'WEBP'
    s.render.image_settings.quality = 94
    s.render.filepath = "//tonari-day.webp"
    bpy.context.preferences.filepaths.save_version = 0
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.region_3d.view_perspective = 'CAMERA'
            space.overlay.show_overlays = False
            space.shading.show_cavity = True
    bpy.ops.wm.save_as_mainfile(filepath=str(RENDER/"tonari-day.blend"),compress=True)
    bpy.ops.render.render(write_still=True)


if __name__=="__main__":
    build()
