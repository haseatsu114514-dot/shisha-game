"""Instruments for 鉄の煙. Blender 4.3 / Cycles, or python with bpy 4.3.0.
Run python gauges.py or append -- and selected plates (e.g. -- dials-day pointer).
Coordinates are pixels on a 1920 x 1080 reference. Orthographic, facing +Z.
"""

from math import pi, sin, cos, radians, exp
import os, sys
from pathlib import Path
import bpy as b
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parent
out = root / "web"
out.mkdir(exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
s = b.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = int(os.getenv("SPP", 8))
s.cycles.use_denoising = True
s.cycles.sample_clamp_indirect = 2
s.cycles.max_bounces = 5
s.render.threads_mode = "FIXED"
s.render.threads = 2
s.render.film_transparent = True
s.render.resolution_percentage = 100
s.render.image_settings.file_format = "WEBP"
s.render.image_settings.color_mode = "RGBA"
s.render.image_settings.quality = 96
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"
s.world = b.data.worlds.new("Window and ceiling")
s.world.color = (0.25, 0.3, 0.41)


def group(name):
    c = b.data.collections.new(name)
    s.collection.children.link(c)
    return c


def move(ob):
    for c in list(ob.users_collection):
        c.objects.unlink(ob)
    current.objects.link(ob)
    return ob


def col(h):
    return tuple(pow(i / 255, 2.2) for i in bytes.fromhex(h))


def mat(name, h, metal=0, r=0.4, grain=0):
    m = b.data.materials.new(name)
    m.use_nodes = True
    ns = m.node_tree.nodes
    L = m.node_tree.links
    bs = ns["Principled BSDF"]
    bs.inputs["Base Color"].default_value = (*col(h), 1)
    m.diffuse_color = (*col(h), 1)
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Roughness"].default_value = r
    if grain:
        tex = ns.new("ShaderNodeTexNoise")
        tex.location = (-690, 70)
        tex.inputs["Scale"].default_value = grain
        tex.inputs["Detail"].default_value = 4
        bump = ns.new("ShaderNodeBump")
        bump.location = (-385, 85)
        bump.inputs["Strength"].default_value = 0.21
        bump.inputs["Distance"].default_value = 0.32
        L.new(tex.outputs["Fac"], bump.inputs["Height"])
        L.new(bump.outputs[0], bs.inputs["Normal"])
    return m


iron = mat("Blued iron", "343343", 0.71, 0.32, 53)
black = mat("Steel backing", "171624", 0.35, 0.43)
gold = mat("Machined brass", "cf8b47", 0.77, 0.24, 95)
nickel = mat("Satin nickel", "948578", 0.78, 0.23, 83)
face = mat("Bone enamel", "efd5ad", 0.03, 0.39, 112)
blue = mat("Exterior gauge, midnight blue", "075776", 0.09, 0.31, 92)
ink = mat("Black oxide", "261a20", 0.14, 0.4)
red = mat("Vermilion", "c73419", 0.24, 0.35)
teal = mat("Petrol blue", "125062", 0.12)
white = mat("Radium markings", "fff3c3", 0.06)
highlight = mat("Bevel highlight", "ffe1b1", 0.4, 0.16)
glass = mat("Quartz, thin reflection", "d3ebf6", 0.18, 0.14)
glass.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.037
font = b.data.fonts.load("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
font.pack()


def finish(ob, m, bevel=0):
    move(ob)
    ob.data.materials.append(m)
    if bevel:
        f = ob.modifiers.new("Eased edges", "BEVEL")
        f.width = bevel
        f.segments = 3
        ob.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    return ob


def box(x, y, z, w, h, d, m, bv=0, angle=0):
    b.ops.mesh.primitive_cube_add(size=1, location=(x, -y, z))
    ob = b.context.object
    ob.data.transform(Matrix.Diagonal((w, h, d, 1)))
    ob.rotation_euler[2] = -angle
    return finish(ob, m, bv)


def disk(x, y, z, r, d, m, bv=0):
    b.ops.mesh.primitive_cylinder_add(vertices=80 if r > 9 else 20, radius=r, depth=d, location=(x, -y, z))
    return finish(b.context.object, m, bv)


def ring(x, y, z, r, d, m):
    b.ops.mesh.primitive_torus_add(
        major_radius=r, major_segments=92, minor_radius=d, minor_segments=10, location=(x, -y, z)
    )
    ob = finish(b.context.object, m)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def label(x, y, z, t, size, m):
    cr = b.data.curves.new(t, "FONT")
    cr.body = t
    cr.font = font
    cr.size = size
    cr.align_x = "CENTER"
    cr.align_y = "CENTER"
    ob = b.data.objects.new(t, cr)
    ob.location = (x, -y, z)
    current.objects.link(ob)
    cr.materials.append(m)


def path(points, width, m):
    cr = b.data.curves.new(m.name, "CURVE")
    cr.dimensions = "3D"
    cr.bevel_depth = width
    cr.bevel_resolution = 2
    line = cr.splines.new("POLY")
    line.points.add(len(points) - 1)
    for p, (x, y, z) in zip(line.points, points):
        p.co = (x, -y, z, 1)
    obj = b.data.objects.new(m.name, cr)
    current.objects.link(obj)
    cr.materials.append(m)


def screw(x, y, z, a):
    disk(x, y, z, 1.94, 1.05, nickel, 0.42)
    box(x, y, z + 0.55, 0.65, 2.95, 0.4, black, angle=a)


def needle(x, y, z, angle, color):
    a = radians(angle)
    co = lambda u, v: (x + u * cos(a) + v * sin(a), -(y + u * sin(a) - v * cos(a)), z)
    mesh = b.data.meshes.new("Counterweighted needle")
    mesh.from_pydata(
        [co(u, v) for u, v in [(-1, 42), (1, 42), (2.2, -6), (3.35, -13), (-3.35, -13), (-2.2, -6)]],
        [],
        [(5, 4, 3, 2, 1, 0)],
    )
    ob = b.data.objects.new("Pointer", mesh)
    current.objects.link(ob)
    mesh.materials.append(color)
    ob.modifiers.new("Sheet metal", "SOLIDIFY").thickness = 0.48
    disk(x, y, z + 0.6, 4.8, 1.1, black, 0.45)
    disk(x, y, z + 1.45, 3.24, 1, gold, 0.4)
    disk(x, y, z + 2.1, 1.04, 0.4, highlight)


def gauge(i, x):
    y = 151
    outside = i == 2
    paper, paint = (blue, white) if outside else (face, ink)
    accent = white if outside else teal if i % 2 else red
    bezel = gold if outside else nickel
    disk(x, y + 3, 3, 59.1, 6, black, 1)
    disk(x, y, 6, 58, 8, iron, 1.9)
    ring(x, y, 10, 55.3, 1, bezel)
    ring(x, y, 11, 52, 2.4, black)
    disk(x, y, 10, 50, 2.4, paper)
    ring(x, y, 12, 49.7, 1.15, bezel)
    ring(x, y, 11.4, 37, 0.45, accent)
    for j in range(51):
        a = radians(-132 + 264 * j / 50)
        h = 7 if j % 5 == 0 else 3 if j % 2 else 4.8
        radius = 46 - h / 2
        box(
            x + sin(a) * radius,
            y - cos(a) * radius,
            11.7,
            1.7 if j % 5 == 0 else 0.85,
            h,
            0.24,
            accent if j > 44 else paint,
            angle=a,
        )
        if j % 5 == 0:
            t = j * 2 if i % 2 else j - 10 if outside else j
            label(x + sin(a) * 30.8, y - cos(a) * 30.8, 11.9, str(t), 8.1, paint)
    label(x, y + 17.3, 12, ("°C", "% RH")[i % 2], 11, accent)
    label(x, y + 28, 12, "OUT" if outside else f"Nº 0{i + 1}", 6.2, paint)
    for sign in (-1, 1):
        screw(x + sign * 18, y + 37, 12, i + 0.65)
    if i != 3:
        needle(x, y, 13, [-24, -17, 5, 0, 0, 22][i], white if outside else ink)
    disk(x, y, 16.5, 47.8, 0.75, glass, 0.28)
    for st, en, rad, sz in [(-1.42, -0.39, 47, 0.68), (0.67, 1.08, 45, 0.36), (1.32, 2.05, 53, 0.57)]:
        path(
            [
                (x + sin(st + (en - st) * j / 24) * rad, y - cos(st + (en - st) * j / 24) * rad, 17.5)
                for j in range(25)
            ],
            sz,
            highlight,
        )


def thermometer(i, x):
    y = 298
    box(x, y + 2, 1, 37, 146, 4, black, 1.8)
    box(x, y, 4, 34, 142, 5, iron, 2)
    box(x, y, 6, 28, 126, 4, nickel, 1.2)
    box(x, y, 8, 25, 121, 3, face, 1.3)
    for j in range(23):
        for sign in (-1, 1):
            box(x + sign * 8, 249 + j * 4.4, 10, 7 if j % 5 == 0 else 3, 0.9, 0.4, ink)
    box(x, 295, 11, 8, 112, 3, teal, 1.4)
    length = [54, 62, 46, 56, 63, 59][i]
    box(x, 345 - length / 2, 13, 4.8, length, 3, red, 1.4)
    disk(x, 347, 13, 6, 3, red, 1.3)
    box(x - 2, 294, 15, 0.96, 103, 0.4, highlight)
    disk(x - 1.7, 345.5, 15, 1.49, 1, highlight)
    for sign in (-1, 1):
        box(x, y + sign * 57, 16, 32, 6, 3, gold, 1.5)
        screw(x, y + sign * 66, 9, i)


current = dials = group("Gauges • 6")
for i, x in enumerate([660, 785, 913, 1038, 1166, 1304]):
    gauge(i, x)
current = tubes = group("Capillary thermometers • 6")
for i, x in enumerate([635, 709, 788, 867, 945, 1022]):
    thermometer(i, x)
current = pointer = group("Humidity / RH")
needle(1038, 151, 18, 0, red)
current = fabric = group("The hour without readings")
wool = mat("Indigo linen", "3b445c", 0, 0.84, 460)
wool.node_tree.nodes["Principled BSDF"].inputs["Sheen Weight"].default_value = 0.35


def fold(u, v):
    a = u * 5 * pi
    wave = sin(a) ** 2
    # Raised points at each brass stud. Folds spread and slacken at the hem.
    phase = 2 * pi * (u * 14 + 0.21 * sin(u * 30 + 2 * v) + 0.25 * v * cos(a))
    top = 72 + 9 * wave
    bottom = 559 + 12 * sin(7 * u) + 6 * sin(24 * u) + 3 * cos(phase)
    x = 575 + 830 * u + v * (20 * u - 10) + 2 * sin(14 * v + u * 6 * pi)
    y = top + (bottom - top) * v
    z = 33 + 16 * wave * exp(-3 * v) + (6 + 10 * v) * (sin(phase) + 0.28 * sin(2 * phase + v * 9))
    z += 5 * sin(43 * v + 3 * wave) * exp(-v * 7) + 7 * sin(14 * u + 4 * v)
    return x, y, z


verts = []
faces = []
nx, ny = 240, 64
for j in range(ny + 1):
    for i in range(nx + 1):
        x, y, z = fold(i / nx, j / ny)
        verts.append((x, -y, z))
        if i and j:
            n = len(verts) - 1
            faces.append((n - 1, n, n - nx - 1, n - nx - 2))
mesh = b.data.meshes.new("Drape")
mesh.from_pydata(verts, [], faces)
for p in mesh.polygons:
    p.use_smooth = True
ob = b.data.objects.new("Curtain", mesh)
current.objects.link(ob)
mesh.materials.append(wool)
ob.modifiers.new("Stitched hem", "SOLIDIFY").thickness = 2.0
seam = mat("Herringbone", "9c8260", 0, 0.85)
for v in (0.028, 0.934, 0.949):
    pts = [fold(i / nx, v) for i in range(nx + 1)]
    path([(x, y, z + 1.3) for x, y, z in pts], 1.65 if v == 0.934 else 1, seam)
for i in range(6):
    x, y, z = fold(0.01 + 0.98 * i / 5, 0.018)
    disk(x, y, z + 1, 6, 3, black, 1)
    ring(x, y, z + 3, 5, 1.9, gold)
    screw(x, y, z + 4, 0.45 + i)
current = lights = group("Lighting")


def soft(name, loc, target, size, power, h):
    data = b.data.lights.new(name, "AREA")
    data.energy = power
    data.color = col(h)
    data.shape = "DISK"
    data.size = size
    ob = b.data.objects.new(name, data)
    current.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()
    return data


sconces = [
    soft("Overhead " + str(i), (x, -47, 84), (x, -160, 0), 88, 530000, "ffcb91")
    for i, x in enumerate([758, 977, 1230])
]
sky = soft("Window", (343, 56, 660), (948, -182, 0), 706, 6840000, "dbe6ff")
bounce = soft("Warm bounce", (1270, -446, 780), (976, -208, 0), 758, 4940000, "ffd8ae")
b.ops.object.camera_add(location=(984, -230, 1800))
cam = move(b.context.object)
s.camera = cam
cam.data.type = "ORTHO"
cam.data.clip_end = 3000


def setup(part, day):
    x, y, w, h, scale = {
        "dials": (552, 64, 864, 332, 1.5),
        "pointer": (990, 103, 96, 96, 2),
        "cloth": (528, 52, 912, 536, 1),
    }[part]
    cam.location = (x + w / 2, -y - h / 2, 1800)
    cam.data.ortho_scale = w
    s.render.resolution_x = int(w * scale)
    s.render.resolution_y = int(h * scale)
    dials.hide_render = tubes.hide_render = part != "dials"
    fabric.hide_render = part != "cloth"
    pointer.hide_render = part != "pointer"
    for lamp in sconces:
        lamp.energy = 16000 if day else 525000
    sky.energy = 5560000 if day else 1410000
    bounce.energy = 3350000 if day else 1240000
    s.world.color = (0.25, 0.28, 0.33) if day else (0.098, 0.11, 0.17)
    s.view_settings.exposure = (-0.11 if day else 0.43) if part != "cloth" else (0.07 if day else 0.55)
    s.render.filepath = "//web/" + part + ".webp"


setup("dials", False)
pointer.hide_render = False
fabric.hide_viewport = True
for screen in b.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.clip_end = 5000
            view.region_3d.view_perspective = "CAMERA"
            view.shading.color_type = "MATERIAL"
            view.overlay.show_overlays = False
b.ops.wm.save_as_mainfile(filepath=str(root / "gauges.blend"), compress=True)
fabric.hide_viewport = False
for name in (
    sys.argv[sys.argv.index("--") + 1 :]
    if "--" in sys.argv
    else ["dials-night", "dials-day", "pointer", "cloth-night", "cloth-day"]
):
    setup(name.split("-")[0], name.endswith("day") or name == "pointer")
    s.render.filepath = str(out / (name + ".webp"))
    b.ops.render.render(write_still=True)
