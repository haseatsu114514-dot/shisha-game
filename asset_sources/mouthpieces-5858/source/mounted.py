"""Run after the mouthpieces have been built, using blender -b -t 4 -P mounted.py.

One unit is 1 cm. Native meshes are shared between local, independently
hideable handle collections. The trailing hose is a short, hollow section.
"""
import os
from pathlib import Path
from math import atan, cos, sin, tau
import bpy
from mathutils import Vector

folder = Path(__file__).resolve().parents[1]
source = Path(os.getenv("MOUNT_INPUT", folder / "Mouthpieces.blend")).resolve()
output = Path(os.getenv("MOUNT_OUT", folder)).resolve()
output.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.open_mainfile(filepath=str(source))
overview = next(s for s in bpy.data.scenes if s.name.startswith("00"))
bpy.context.window.scene = overview
models = sorted((o for o in overview.objects if o.instance_collection),
                key=lambda o: o.instance_collection.name)
rows = 4 if len(models) == 38 else 2
assert len(models) in (20, 38), "Expected a collection instance per mouthpiece"


def finish(name, hexcolor, rough, metal):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    c = tuple(((i / 255 + .055) / 1.055) ** 2.4 for i in bytes.fromhex(hexcolor)) + (1,)
    m.diffuse_color = c
    m.roughness = rough
    m.metallic = metal
    bs = m.node_tree.nodes['Principled BSDF']
    for key, value in [('Base Color', c), ('Metallic', metal), ('Roughness', rough),
                       ('Coat Weight', .018), ('Specular IOR Level', .5 if metal else .32)]:
        bs.inputs[key].default_value = value
    return m


silver = finish("Silver • satin", "d8d4d5", .255, .90)
graphite = finish("Grip • black anodized", "26252c", .32, .38)
rubber = finish("Hose • silicone", "1b181d", .54, 0)
parts = []


def tube(name, rings, material):
    width = len(rings[0])
    faces = []
    for j in range(len(rings)):
        k = (j + 1) % len(rings)
        for a in range(width):
            b = (a + 1) % width
            faces.append((j*width+a, j*width+b, k*width+b, k*width+a))
    data = bpy.data.meshes.new(name)
    data.from_pydata([v for ring in rings for v in ring], [], faces)
    data.materials.append(material)
    data.polygons.foreach_set("use_smooth", [True] * len(faces))
    data.update()
    parts.append(data)


def turn(name, material, profile):
    tube(name, [[(r*cos(i*tau/96), r*sin(i*tau/96), z) for i in range(96)]
                for z, r in profile], material)


# Connections, tapered dark grip and exposed silver shaft. The last 2.76 cm
# of the shaft fit inside the sleeve without blocking its central airway.
turn("Silver shaft", silver, [
    (-4.740,.695),(-4.705,.77),(-4.640,.819),(-4.580,.833),
    (-3.410,.763),(-3.310,.752),(-3.200,.745),(-.495,.740),
    (-.462,.727),(-.44,.690),(-.44,.403),(-.454,.368),
    (-.477,.347),(-.51,.34),(-4.700,.34),(-4.740,.363)
])
turn("Grip", graphite, [
    (-15.680,.835),(-15.600,.962),(-15.520,.993),(-15.420,1),
    (-15.140,1),(-5.350,.882),(-4.830,.865),(-4.720,.844),
    (-4.640,.778),(-4.640,.376),(-4.700,.34),(-15.620,.34),(-15.680,.386)
])
turn("Hose adapter", silver, [
    (-17.300,.821),(-17.300,.896),(-17.278,.936),(-17.214,.956),
    (-17.142,.96),(-15.780,.96),(-15.660,.937),(-15.590,.891),
    (-15.590,.483),(-15.674,.426),(-16.958,.426),
    (-17.013,.492),(-17.013,.782),(-17.255,.799)
])


def hose_ring(t, radius):
    # A straight insertion goes gently into a circular arc of radius 7.1.
    R = 7.1
    u = max(t-.9, 0) / R
    center = Vector((R*(cos(u)-1), 0, -17.05-min(t,.9)-R*sin(u)))
    right = Vector((cos(u), 0, -sin(u)))
    return [center + radius*(cos(i*tau/64)*right + Vector((0,sin(i*tau/64),0)))
            for i in range(64)]


sections = [(0,.784),(.25,.785),(.48,.812),(.75,.829)]
sections += [(.9+.15*i,.83) for i in range(34)]
sections += [(5.93,.827),(5.96,.81),(5.97,.784),(5.97,.568),
             (5.95,.54),(5.91,.53)]
sections += [(.9+.15*i,.53) for i in reversed(range(34))]
sections += [(.25,.53),(0,.53)]
tube("Flexible hose • cutaway", [hose_ring(t, r) for t, r in reversed(sections)], rubber)

tilt = atan(.285)
frame = 28.0 * rows
row_pitch = frame / (rows*cos(tilt))
column_pitch = 56.0 * .78 / 10
center_z = -9.65
for i, instance in enumerate(models):
    model = instance.instance_collection
    root = next(o for o in model.objects if 'skin_id' in o)
    base = bpy.data.collections.new(f'{i+1:02d}   Handle + hose')
    model.children.link(base)
    for part in parts:
        local = bpy.data.objects.new(f'{i+1:02d}   {part.name}', part)
        base.objects.link(local)
        local.parent = root
    instance.location = ((i%10-4.5)*column_pitch+.35, 0,
                         ((rows-1)/2-i//10)*row_pitch-center_z)
    if model.asset_data:
        model.asset_data.description = f'{model.name} • mounted • 1 BU = 1 cm'


def rig(camera, lights, target_z, size):
    target = Vector((0, 0, target_z))
    # Reuse the portrait rig at a larger scale relative to the shared subject.
    for lamp, reference in zip(lights, originals):
        location, power, w, h = reference
        lamp.location = target + location * size
        lamp.rotation_euler = (target - lamp.location).to_track_quat('-Z', 'Y').to_euler()
        lamp.data.energy = power * size**2
        lamp.data.size = w * size
        lamp.data.size_y = h * size
    camera.location = target + Vector((0, -100, 28.5))
    camera.rotation_euler = (target-camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.clip_end = 300


studio = bpy.data.collections['Studio']
portrait = next(o for o in studio.objects if o.type == 'CAMERA')
keylights = [o for o in studio.objects if o.type == 'LIGHT']
originals = [(o.location.copy()-Vector((0,0,.12)),
              o.data.energy, o.data.size, o.data.size_y) for o in keylights]
all_lights = [o for o in overview.objects if o.type == 'LIGHT']
assert len(all_lights) == len(keylights)
rig(overview.camera, all_lights, 0, 19.5 * rows / 2)
rig(portrait, keylights, center_z, 7.5)
portrait.data.ortho_scale = 28.0
overview.camera.data.ortho_scale = frame
overview.name = '00 • Mounted'
for i, scene in enumerate(sorted(bpy.data.scenes, key=lambda s: s.name)):
    scene.render.engine = 'CYCLES'
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.cycles.use_denoising = False
    scene.cycles.samples = int(os.getenv('MOUNT_SAMPLES', '7'))
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 1
    scene.cycles.glossy_bounces = 3
    scene.cycles.sample_clamp_indirect = 2.5
    scene.render.filepath = f'//mounted/{i:02d}.png'
overview.render.resolution_x = 1600
overview.render.resolution_y = 1000 * rows
overview.render.resolution_percentage = 100
overview.render.filepath = '//handles-raw.png'

for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        region = area.spaces.active.region_3d
        region.view_rotation = overview.camera.rotation_euler.to_quaternion()
        region.view_location = (0, 0, 0)
        region.view_distance = 39 * rows

guide = bpy.data.texts.get('README • 使い方') or bpy.data.texts.new('README • 使い方')
guide.clear()
guide.write(f"""マウスピース装着見本  /  #5858

00 は左上から各段10本ずつ、全{len(models)}本です。
各番号のシーンでハンドル、ホースとスキンを確認できます。
Handle + hose 内のメッシュは全案で共有しています。
ホースは接続部から短く切り出した見本です。
1 BU = 1 cm。銀の軸を Z −3.20 から −0.44 まで差し込んでいます。
テンキー 0 でカメラ表示、F12 で透過 PNG のレンダリングができます。
""")
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(output / 'Mounted.blend'), compress=True)
overview.render.resolution_percentage = int(os.getenv('MOUNT_PERCENT', '100'))
overview.render.filepath = str(output / 'handles-raw.png')
bpy.ops.render.render(write_still=True, scene=overview.name)
