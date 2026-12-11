"""Blender 4.3. A hand-turned optical spindle, prize pearls and two-sided foil. Run with -- <output directory>."""

import json
import math
import os
import sys
from math import cos, pi, sin
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

OUT = Path(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else Path.cwd()
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = 96
s.cycles.use_denoising = False
s.cycles.max_bounces = 6
s.cycles.transparent_max_bounces = 5
s.render.threads_mode = "FIXED"
s.render.threads = 4
s.render.resolution_percentage = 100
s.render.image_settings.file_format = "PNG"
s.render.image_settings.color_mode = "RGBA"
s.view_settings.view_transform = "AgX"
s.world = bpy.data.worlds.new("Midnight photographic studio")
s.world.use_nodes = True
world = s.world.node_tree.nodes.get("Background")
world.inputs[0].default_value = (0.11, 0.14, 0.21, 1)
world.inputs[1].default_value = 0.27


def group(name):
    col = bpy.data.collections.new(name)
    s.collection.children.link(col)
    return col


studio = group("Studio | reflection cards")
body = group("Walnut drum | macro")
optics = group("Turned brass | optical collar")
gems = group("Inlay | spectral glass")
pearls = group("Prizes | gold and black pearl")
foil = group("Foil | different bends")
current = body


def put(o, name, material=None):
    o.name = name
    for col in list(o.users_collection):
        col.objects.unlink(o)
    current.objects.link(o)
    if material:
        o.data.materials.append(material)
    return o


def mat(name, color, metal=0, rough=0.3, coat=0, em=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*color, 1)
    p = m.node_tree.nodes.get("Principled BSDF")
    for k, v in [
        ("Base Color", (*color, 1)),
        ("Metallic", metal),
        ("Roughness", rough),
        ("Coat Weight", coat),
        ("Coat Roughness", 0.16),
        ("Emission Color", (*color, 1)),
        ("Emission Strength", em),
    ]:
        p.inputs[k].default_value = v
    return m


def bump(m, scale, dist, strength):
    nt = m.node_tree
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 2
    bm = nt.nodes.new("ShaderNodeBump")
    bm.inputs["Distance"].default_value = dist
    bm.inputs["Strength"].default_value = strength
    nt.links.new(nt.nodes.new("ShaderNodeTexCoord").outputs["Object"], n.inputs["Vector"])
    nt.links.new(n.outputs["Fac"], bm.inputs["Height"])
    nt.links.new(bm.outputs[0], nt.nodes.get("Principled BSDF").inputs["Normal"])


def bevel(o, width):
    if width <= 0:
        return o
    m = o.modifiers.new("Rounded cut edge", "BEVEL")
    m.width = width
    m.segments = 3
    o.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return o


def cylinder(name, r, d, z, m, x=0, y=0, sides=144, rad=0.005):
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=r, depth=d, location=(x, y, z))
    o = put(bpy.context.object, name, m)
    for p in o.data.polygons:
        p.use_smooth = len(p.vertices) == 4 and sides > 10
    return bevel(o, rad)


def box(name, loc, dim, m, r=0.006, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = put(bpy.context.object, name, m)
    o.dimensions = dim
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.rotation_euler.z = angle
    return bevel(o, r)


def sphere(name, loc, scale, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=56, location=loc)
    o = put(bpy.context.object, name, m)
    o.scale = scale
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def tor(name, r, t, z, m):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=160, minor_segments=12, major_radius=r, minor_radius=t, location=(0, 0, z)
    )
    o = put(bpy.context.object, name, m)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def mesh(name, verts, faces, mats, indices=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    o = put(bpy.data.objects.new(name, data), name)
    for m in mats:
        data.materials.append(m)
    if indices:
        for f, i in zip(data.polygons, indices):
            f.material_index = i
    return o


def curve(name, coords, m, depth):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = depth
    cu.bevel_resolution = 2
    spline = cu.splines.new("POLY")
    spline.points.add(len(coords) - 1)
    for p, co in zip(spline.points, coords):
        p.co = (*co, 1)
    return put(bpy.data.objects.new(name, cu), name, m)


def aim(o, pos):
    o.rotation_euler = (Vector(pos) - o.location).to_track_quat("-Z", "Y").to_euler()


def lamp(name, where, look, power, color, size, width=None):
    bpy.ops.object.light_add(type="AREA", location=where)
    o = put(bpy.context.object, name)
    o.data.energy = power
    o.data.color = color
    o.data.shape = "RECTANGLE"
    o.data.size = size
    o.data.size_y = width or size
    aim(o, look)
    return o


gold = mat("Polished honey brass", (0.66, 0.34, 0.09), 0.94, 0.235, 0.27)
lightgold = mat("Champagne bevel", (0.83, 0.59, 0.28), 0.92, 0.16, 0.32)
darkgold = mat("Aged bronze recess", (0.13, 0.07, 0.028), 0.88, 0.34)
black = mat("Blued steel", (0.025, 0.037, 0.045), 0.83, 0.245, 0.13)
ebony = mat("Turned blackwood", (0.037, 0.014, 0.013), 0.22, 0.19, 0.5)
guilloche = mat("Gunmetal engraving", (0.105, 0.132, 0.122), 0.78, 0.29)
wood = mat("Smoked oiled walnut", (0.14, 0.035, 0.014), 0.14, 0.30, 0.45)
nt = wood.node_tree
vector = nt.nodes.new("ShaderNodeVectorMath")
vector.operation = "MULTIPLY"
vector.inputs[1].default_value = (1.8, 19.0, 5.0)
nt.links.new(nt.nodes.new("ShaderNodeTexCoord").outputs["Object"], vector.inputs[0])
grain = nt.nodes.new("ShaderNodeTexNoise")
grain.inputs["Scale"].default_value = 3
grain.inputs["Detail"].default_value = 3
grain.inputs["Distortion"].default_value = 0.85
nt.links.new(vector.outputs[0], grain.inputs[0])
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.24
ramp.color_ramp.elements[0].color = (0.032, 0.009, 0.008, 1)
ramp.color_ramp.elements[1].position = 0.76
ramp.color_ramp.elements[1].color = (0.24, 0.074, 0.025, 1)
nt.links.new(grain.outputs["Fac"], ramp.inputs[0])
nt.links.new(ramp.outputs[0], nt.nodes.get("Principled BSDF").inputs["Base Color"])
bump(gold, 215, 0.0013, 0.10)
bump(wood, 150, 0.003, 0.13)
# Physical backing and handle place the optical spindle on the drum.
box("Backdrop | charcoal velvet", (0, 0, -0.79), (20, 20, 0.10), mat("Velvet", (0.008, 0.014, 0.017), 0, 0.96))
for z, r, d, m in [
    (-0.50, 2.14, 0.35, wood),
    (-0.29, 2.18, 0.075, darkgold),
    (-0.238, 2.14, 0.028, lightgold),
    (-0.18, 2.07, 0.104, wood),
]:
    cylinder("Octagonal drum face", r, d, z, m, sides=8, rad=0.019)
for radius in [1.62, 1.632, 1.78]:
    tor("Inlaid drum wire", radius, 0.004, -0.12, gold)
for i in range(8):
    a = (i + 0.5) * pi / 4
    x, y = 1.91 * cos(a), 1.91 * sin(a)
    cylinder("Flush peened rivet", 0.044, 0.022, -0.117, gold, x, y, sides=48)
# A solid cast crank, visibly leaving the hub in the macro photograph.
a, b = Vector((0.04, -0.05, 0.005)), Vector((0.85, -1.49, 0.005))
arm = box("Cast crank", (a + b) * 0.5, ((a - b).length, 0.21, 0.105), gold, 0.045, math.atan2(b.y - a.y, b.x - a.x))
cylinder("Crank pivot", 0.145, 0.15, 0.04, lightgold, b.x, b.y)
sphere("Ebony crank knob", (b.x, b.y, 0.24), (0.137, 0.137, 0.28), ebony)
for z in [0.13, 0.19, 0.33]:
    cylinder("Grip trim", 0.135, 0.012, z, darkgold, b.x, b.y)
current = optics
for z, r, d, m in [
    (-0.006, 1.07, 0.105, black),
    (0.038, 1.045, 0.062, gold),
    (0.075, 1.008, 0.048, darkgold),
    (0.102, 0.984, 0.046, lightgold),
    (0.127, 0.933, 0.023, black),
    (0.151, 0.649, 0.038, gold),
    (0.18, 0.593, 0.022, guilloche),
    (0.206, 0.334, 0.072, lightgold),
    (0.241, 0.295, 0.024, black),
]:
    cylinder("Lathe | concentric seating", r, d, z, m)
for r, t, z, m in [
    (1.022, 0.012, 0.095, gold),
    (0.972, 0.014, 0.13, lightgold),
    (0.927, 0.012, 0.143, gold),
    (0.684, 0.014, 0.151, lightgold),
    (0.642, 0.009, 0.184, gold),
    (0.592, 0.006, 0.197, lightgold),
    (0.35, 0.012, 0.224, gold),
    (0.315, 0.011, 0.247, lightgold),
]:
    tor("Polished turned rim", r, t, z, m)
# Subtle radial engine turning, broken up by three real slotted screws.
for i in range(52):
    a = 2 * pi * i / 52
    coords = []
    for j in range(21):
        u = j / 20
        t = a + 0.25 * sin(pi * u) + 0.13 * u
        r = 0.35 + 0.229 * u
        coords.append((r * cos(t), r * sin(t), 0.195))
    curve("Guilloche incision", coords, darkgold, 0.0029)
for i in range(3):
    a = pi / 2 + i * 2 * pi / 3
    x, y = 0.492 * cos(a), 0.492 * sin(a)
    cylinder("Screw counterbore", 0.046, 0.009, 0.199, black, x, y, sides=40)
    cylinder("Machined screw head", 0.035, 0.015, 0.208, lightgold, x, y, sides=40)
    box("Screw slot", (x, y, 0.216), (0.054, 0.008, 0.003), darkgold, 0.001, angle=a + 0.45)
for i in range(96):
    a = i * 2 * pi / 96
    box("Fine-cut knurl", (1.043 * cos(a), 1.043 * sin(a), 0.048), (0.020, 0.013, 0.037), lightgold, 0.003, a)
# Each annular piece is cut on the crown, girdle and pavilion.
current = gems
dormant = mat("Unlit smoked glass", (0.026, 0.051, 0.066), 0.58, 0.14, 0.75)
spectrum_colors = [
    (0.98, 0.095, 0.09),
    (1, 0.32, 0.038),
    (1, 0.73, 0.075),
    (0.42, 0.95, 0.25),
    (0.07, 0.90, 0.57),
    (0.025, 0.61, 1),
    (0.11, 0.24, 1),
    (0.49, 0.12, 0.97),
    (0.94, 0.15, 0.69),
]


def wedge(i):
    n = 30
    a0 = i * 2 * pi / n + 0.011
    a1 = (i + 1) * 2 * pi / n - 0.011
    half = (a0 + a1) / 2

    def p(r, a, z):
        return (r * cos(a), r * sin(a), z)

    ang = [a0, half, a1]
    vs = [p(r, a, z) for r, z in [(0.708, 0.14), (0.757, 0.177), (0.846, 0.193), (0.912, 0.144)] for a in ang]
    faces = []
    for k in range(3):
        for j in range(2):
            v = k * 3 + j
            faces.extend([(v, v + 3, v + 4), (v, v + 4, v + 1)])
    return mesh("Faceted inlay %02d" % i, vs, faces, [dormant])


windows = [wedge(i) for i in range(30)]


def brilliant():
    N = 12
    vs = []
    for rad, z, shift in [(0.273, 0.247, 0), (0.265, 0.280, 0), (0.204, 0.332, 0.5), (0.127, 0.356, 0)]:
        for i in range(N):
            a = (i + shift) * 2 * pi / N
            vs.append((rad * cos(a), rad * sin(a), z))
    fs = []
    for ring in range(3):
        for i in range(N):
            a = ring * N + i
            b = ring * N + (i + 1) % N
            fs.extend([(a, b, b + N), (a, b + N, a + N)])
    fs.append(tuple(range(3 * N, 4 * N)))
    return mesh("Axle | faceted spinel", vs, fs, [dormant])


center = brilliant()
for i in range(6):
    a = (i + 0.5) * pi / 3
    sphere("Protective gold claw", (0.275 * cos(a), 0.275 * sin(a), 0.268), (0.018, 0.018, 0.025), lightgold)
current = studio
lamp("Ivory stripbox", (-2.6, -1.4, 4.75), (0, 0, 0), 205, (1, 0.81, 0.61), 3.7, 0.61)
lamp("Blue card", (2.3, 2, 2.55), (0, 0, 0), 140, (0.46, 0.75, 1), 3, 0.42)
lamp("Copper back rim", (-0.7, 3.2, 1.6), (0, 0, 0), 160, (1, 0.52, 0.21), 2.9, 0.43)
lamp("White vertical strip", (3.4, -4.1, 3.1), (0, 0, 0.15), 110, (1, 0.95, 0.86), 0.52, 3.6)
bpy.ops.object.camera_add(location=(1.05, -2.5, 6.2))
cam = put(bpy.context.object, "Macro lens | spindle")
s.camera = cam
aim(cam, (0.02, -0.075, 0.04))
cam.data.type = "ORTHO"
cam.data.ortho_scale = 4.13
s.render.resolution_x = 576
s.render.resolution_y = 1080
# A short focus fall-off behind the control keeps the backing recognisable.
cam.data.dof.use_dof = True
cam.data.dof.focus_distance = (cam.location - Vector((0, 0, 0.16))).length
cam.data.dof.aperture_fstop = 4.8


def project(x, y, z):
    v = world_to_camera_view(s, cam, Vector((x, y, z)))
    return [round(v.x, 6), round(1 - v.y, 6)]


bpy.context.view_layer.update()
(OUT / "projection.json").write_text(
    json.dumps([project(0, 0, 0.17), project(0.81, 0, 0.17), project(0, 0.81, 0.17)])
)


def plate(name):
    selected = os.environ.get("KUJI_ONLY", "").split(",")
    if selected != [""] and name not in selected:
        return
    s.render.use_border = name in ("lens-ember", "lens-spectrum", "lens-eclipse")
    s.render.use_crop_to_border = False
    s.render.border_min_x = 0.045
    s.render.border_max_x = 0.965
    s.render.border_min_y = 0.29
    s.render.border_max_y = 0.765
    s.render.filepath = str(OUT / (name + ".png"))
    bpy.ops.render.render(write_still=True)


# The crown facets reflect a pale card and the pavilion retains the saturated body colour.
glass_cache = {}


def crystal(key, c):
    if key not in glass_cache:
        variants = []
        for j, (value, rough, em) in enumerate(
            [(0.075, 0.20, 0.015), (0.27, 0.14, 0.07), (0.72, 0.115, 0.14), (1.1, 0.09, 0.22)]
        ):
            hue = tuple(min(1, x * value) for x in c)
            g = mat(key + " | facet " + str(j), hue, 0.65, rough, 0.67, em)
            variants.append(g)
        glass_cache[key] = variants
    return glass_cache[key]


def mode(which):
    for i, o in enumerate(windows):
        o.data.materials.clear()
        if which == "base" or (which == "ember" and 9 <= i <= 22):
            o.data.materials.append(dormant)
            for face in o.data.polygons:
                face.material_index = 0
            continue
        if which == "spectrum":
            u = i * len(spectrum_colors) / len(windows)
            k = int(u)
            f = u - k
            c = tuple(
                a * (1 - f) + b * f
                for a, b in zip(spectrum_colors[k], spectrum_colors[(k + 1) % len(spectrum_colors)])
            )
        elif which == "ember":
            c = [(1, 0.075, 0.025), (0.99, 0.20, 0.020), (1, 0.38, 0.045), (1, 0.63, 0.09)][(i // 2) % 4]
        else:
            c = (
                [(0.52, 0.24, 0.88), (0.43, 0.8, 1), (0.31, 0.23, 0.73), (0.18, 0.74, 0.86)][(i // 2) % 4]
                if i % 6
                else spectrum_colors[int(i * len(spectrum_colors) / 30)]
            )
        for material in crystal(which + str(i), c):
            o.data.materials.append(material)
        arrangement = [0, 1, 1, 0, 2, 3, 2, 1, 1, 2, 0, 1] if i % 2 else [1, 0, 2, 1, 1, 2, 3, 2, 2, 1, 1, 0]
        for j, face in enumerate(o.data.polygons):
            face.material_index = arrangement[j]
    center.data.materials.clear()
    if which == "base":
        center.data.materials.append(dormant)
        for f in center.data.polygons:
            f.material_index = 0
    else:
        c = {"ember": (0.95, 0.24, 0.037), "spectrum": (0.16, 0.63, 0.78), "eclipse": (0.57, 0.60, 0.95)}[which]
        for material in crystal(which + " center", c):
            center.data.materials.append(material)
        for f in center.data.polygons:
            f.material_index = [0, 2, 1, 3, 1, 0, 2, 1][f.index % 8]
        center.data.polygons[-1].material_index = 1


for look in ["base", "ember", "spectrum", "eclipse"]:
    mode(look)
    plate("lens-" + look)
macro = cam


def next_camera(name):
    o = cam.copy()
    o.data = cam.data.copy()
    studio.objects.link(o)
    o.name = name
    s.camera = o
    return o


mode("spectrum")
# A clean, front-on view of the same physical insert fits the real spindle at game scale.
cam = next_camera("Product lens | axle")
body.hide_render = True
s.render.film_transparent = True
s.render.resolution_x = s.render.resolution_y = 192
cam.location = (0, 0, 5)
aim(cam, (0, 0, 0.12))
cam.data.ortho_scale = 2.16
cam.data.dof.use_dof = False
plate("axle")
# The same studio gives the prize ball a reflection of the gold rim and the spectrum.
for col in (body, optics, gems):
    col.hide_render = True
s.render.film_transparent = True
cam = next_camera("Product lens | prize pearls")
s.render.resolution_x = s.render.resolution_y = 448
cam.data.ortho_scale = 2.20
cam.location = (0.3, -1.6, 5.8)
aim(cam, (0, 0, 0.02))
cam.data.dof.use_dof = False
current = pearls
finish_lights = group("Reflectors | foil and pearl")
current = finish_lights
lamp("Gold silk | broad reflector", (-2.4, -0.8, 3.2), (0, 0, 0), 230, (1, 0.89, 0.68), 4.3, 1.85)
lamp("Cool rim | broad reflector", (2.15, 1.65, 0.95), (0, 0, 0), 75, (0.67, 0.83, 1), 2.2, 2.6)
world.inputs[1].default_value = 0.43
current = pearls
pearl_gold = mat("Prize | polished yellow gold", (0.86, 0.49, 0.12), 0.91, 0.20, 0.36, 0.055)
pearl_black = mat("Prize | black violet lacquer", (0.021, 0.027, 0.052), 0.66, 0.17, 0.85)
silver = mat("Rhodium wire", (0.66, 0.77, 0.83), 0.95, 0.13, 0.34)
orb = sphere("Prize pearl", (0, 0, 0), (0.89, 0.89, 0.89), pearl_gold)


def hoop(name, lat, minor, material):
    o = tor(name, 0.893 * cos(lat), minor, 0.893 * sin(lat), material)
    # Tilt the paired latitudes together as on a turned sphere.
    axis = Vector((0.82, 0.17, 0.42)).normalized()
    q = Vector((0, 0, 1)).rotation_difference(axis)
    o.location = q @ o.location
    o.rotation_euler = q.to_euler()
    return o


bands = [hoop("Double engraved latitude", a, m, lightgold) for a, m in [(0.10, 0.009), (0.15, 0.014), (-0.17, 0.005)]]
for i, c in enumerate(spectrum_colors[::2]):
    a = (-0.08 + i * 0.21) * pi
    lamp("Prismatic light card %02d" % i, (2.4 * cos(a), 2.5 * sin(a), 1.7), (0, 0, 0), 16, c, 0.16, 1.4)
for name, paint, wire in [("gold", pearl_gold, lightgold), ("noir", pearl_black, silver)]:
    orb.data.materials[0] = paint
    for o in bands:
        o.data.materials[0] = wire
    plate("pearl-" + name)
# Five shaped silhouettes at six physical pitches with two-tone reflective stock.
pearls.hide_render = True
current = foil
cam = next_camera("Contact sheet | 30 foil poses")
cam.location = (0, 0, 10)
aim(cam, (0, 0, 0))
cam.data.ortho_scale = 6
s.render.resolution_x = 576
s.render.resolution_y = 480
s.cycles.samples = 64
foil_stock = [
    (
        lightgold,
        mat("Foil | copper fold", (0.75, 0.34, 0.085), 0.83, 0.23),
        mat("Foil | copper reverse", (0.52, 0.19, 0.072), 0.80, 0.30),
    ),
    (
        silver,
        mat("Foil | violet fold", (0.47, 0.38, 0.67), 0.78, 0.24),
        mat("Foil | midnight violet reverse", (0.28, 0.19, 0.48), 0.72, 0.27),
    ),
    (
        mat("Foil | peacock", (0.12, 0.57, 0.63), 0.80, 0.21),
        silver,
        mat("Foil | ocean reverse", (0.06, 0.26, 0.32), 0.85, 0.26),
    ),
]
for row in range(5):
    for col in range(6):
        w = [0.36, 0.18, 0.40, 0.23, 0.31][row]
        length = [0.68, 0.83, 0.58, 0.74, 0.69][row]
        vv = []
        ff = []
        indices = []
        for j in range(13):
            u = j / 12
            for side in [-1, 0, 1]:
                width = w * (0.8 + 0.2 * sin(pi * u)) * (max(0.09, sin(pi * u)) if row == 2 else 1)
                bend = sin(u * pi * [0.85, 1.6, 0.7, 2.1, 1.15][row] + row * 0.32)
                x = side * width / 2 + 0.10 * bend
                y = (u - 0.5) * length + 0.045 * side * sin(u * pi + row)
                z = 0.11 * bend + side * 0.085 * sin(2 * pi * u + row) + (0.04 if side == 0 else 0) * sin(pi * u)
                vv.append((x, y, z))
        for j in range(12):
            for k in range(2):
                idx = j * 3 + k
                ff.append((idx, idx + 1, idx + 4, idx + 3))
                indices.append(k)
        front, fold, reverse = foil_stock[row // 2]
        foil_mats = [front, fold, reverse, front]
        o = mesh("Foil | bent leaf %d pose %d" % (row, col), vv, ff, foil_mats, indices)
        o.location = (col - 2.5, 2 - row, 0)
        o.rotation_euler = (0.17 * sin(row), 0.12 + col * pi / 6, 0.07 * (row - 2))
        m = o.modifiers.new("Folded edge", "SOLIDIFY")
        m.thickness = 0.012
        m.material_offset = 2
        m.material_offset_rim = 1
plate("foil-studio")

if os.environ.get("KUJI_BLEND"):
    body.hide_render = False
    optics.hide_render = False
    gems.hide_render = False
    foil.hide_render = True
    pearls.hide_render = True
    finish_lights.hide_render = True
    world.inputs[1].default_value = 0.27
    finish_lights.hide_viewport = True
    foil.hide_viewport = True
    pearls.hide_viewport = True
    s.camera = macro
    s.render.resolution_x = 576
    s.render.resolution_y = 1080
    s.render.use_border = False
    s.render.film_transparent = False
    s.cycles.samples = 96
    s.render.filepath = "//lens-spectrum.png"
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            area.spaces.active.region_3d.view_perspective = "CAMERA"
            area.spaces.active.overlay.show_overlays = False
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.environ["KUJI_BLEND"], compress=True)
