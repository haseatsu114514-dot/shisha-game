"""Blender 4.3 (bpy 4.3.0). Units are centimetres, except light power.
TARGET=kiln or mint. Write into an empty working directory.
"""

from math import sin, cos, tau
from pathlib import Path
import subprocess, os
import bpy
from mathutils import Vector

out = Path.cwd()
(out / "web").mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
s = bpy.context.scene
s.unit_settings.system = "METRIC"
s.unit_settings.scale_length = 0.01
s.render.engine = "CYCLES"
s.render.film_transparent = True
s.render.threads_mode = "FIXED"
s.render.threads = 2
s.cycles.samples = int(os.getenv("SPP", 24))
s.cycles.use_denoising = True
s.cycles.max_bounces = 5
s.cycles.transparent_max_bounces = 14
s.render.image_settings.file_format = "PNG"
s.render.image_settings.color_mode = "RGBA"
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"
s.world = bpy.data.worlds.new("Soft reflected light")
s.world.color = (0.5, 0.4, 0.33)


def rgb(h):
    return tuple((int(h[i : i + 2], 16) / 255) ** 2.2 for i in [0, 2, 4]) + (1,)


def mat(name, h, rough=0.39, metal=0, second=None, scale=5, bump=0, grain=(1, 1, 1), alpha=1, coat=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    n = t.nodes.new
    link = t.links.new
    b = t.nodes.get("Principled BSDF")
    p = b.inputs
    p["Base Color"].default_value = rgb(h)
    m.diffuse_color = rgb(h)
    p["Metallic"].default_value = metal
    p["Roughness"].default_value = rough
    p["Coat Weight"].default_value = coat
    p["Alpha"].default_value = alpha
    if second or bump:
        noise = n("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = 4
        noise.inputs["Roughness"].default_value = 0.68
        mul = n("ShaderNodeVectorMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = grain
        link(n("ShaderNodeTexCoord").outputs["Generated"], mul.inputs[0])
        link(mul.outputs[0], noise.inputs[0])
        if second:
            ramp = n("ShaderNodeValToRGB")
            for e, val, colour in zip(ramp.color_ramp.elements, [0.32, 0.68], [h, second]):
                e.position = val
                e.color = rgb(colour)
            link(noise.outputs[0], ramp.inputs[0])
            link(ramp.outputs[0], p["Base Color"])
        if bump:
            relief = n("ShaderNodeBump")
            relief.inputs["Distance"].default_value = bump
            relief.inputs["Strength"].default_value = 0.3
            link(noise.outputs[0], relief.inputs["Height"])
            link(relief.outputs[0], p["Normal"])
    return m


def attach(o, name, m):
    o.name = name
    o.data.materials.append(m)
    return o


def mesh(name, pts, faces, m):
    data = bpy.data.meshes.new(name)
    data.from_pydata(pts, [], faces)
    o = bpy.data.objects.new(name, data)
    s.collection.objects.link(o)
    for f in data.polygons:
        f.use_smooth = True
    return attach(o, name, m)


def lathe(name, profile, m, n=80):
    pts = []
    faces = []
    for i, (r, z) in enumerate(profile):
        for j in range(n):
            a = tau * j / n
            pts.append((r * cos(a), r * sin(a), z))
            if i:
                k = (i - 1) * n + j
                u = (i - 1) * n + (j + 1) % n
                faces.append((k, u, u + n, k + n))
    return mesh(name, pts, faces, m)


def box(name, xyz, dims, m, bev=0.05):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz)
    o = attach(bpy.context.object, name, m)
    for v in o.data.vertices:
        for i in range(3):
            v.co[i] *= dims[i]
    if bev:
        b = o.modifiers.new("Hand softened edges", "BEVEL")
        b.width = bev
        b.segments = 3
        o.modifiers.new("Corner normals", "WEIGHTED_NORMAL")
    return o


def ball(name, xyz, scale, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1, location=xyz)
    o = attach(bpy.context.object, name, m)
    o.scale = scale
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def wire(name, pts, r, m):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = r
    data.bevel_resolution = 4
    data.resolution_u = 16
    sp = data.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for p, loc in zip(sp.bezier_points, pts):
        p.co = loc
        p.handle_left_type = p.handle_right_type = "AUTO"
    return attach(object_in_scene(name, data), name, m)


def object_in_scene(name, data):
    o = bpy.data.objects.new(name, data)
    s.collection.objects.link(o)
    return o


def aim(o, xyz, at):
    o.location = xyz
    o.rotation_euler = (Vector(at) - Vector(xyz)).to_track_quat("-Z", "Y").to_euler()


def camera(at, span, tilt, w, h):
    d = bpy.data.cameras.new("Orthographic plate")
    d.type = "ORTHO"
    d.ortho_scale = span
    d.clip_end = 1000
    s.camera = object_in_scene(d.name, d)
    aim(s.camera, Vector(at) + Vector((0, -200, 200 * tilt)), at)
    s.render.resolution_x = w
    s.render.resolution_y = h


def softbox(name, xyz, at, energy, size, h):
    light = bpy.data.lights.new(name, "AREA")
    light.energy = energy
    light.color = rgb(h)[:3]
    light.shape = "RECTANGLE"
    light.size = size[0]
    light.size_y = size[1]
    o = object_in_scene(name, light)
    aim(o, xyz, at)
    return o


def save(name):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.wm.save_as_mainfile(filepath=str(out / (name + ".blend")), compress=True)


def render(name, web=True):
    s.render.filepath = str(out / (name + ".png"))
    bpy.ops.render.render(write_still=True)
    if web:
        subprocess.run(
            ["magick", s.render.filepath, "-quality", "94", str(out / "web" / (name + ".webp"))], check=True
        )


def kiln():
    # A small kiri box on the first shelf. The tag is a glaze test tile, not the pot.
    camera((0, 0, 3.65), 17, 0.12, 256, 192)
    softbox("Window", (15, -9, 17), (0, 0, 5), 4200, (7, 16), "ffefdf")
    softbox("Workshop bulb", (-13, 1, 20), (0, 0, 5), 4100, (5, 5), "ffbb76")
    softbox("Sky", (-4, -18, 10), (0, 0, 5), 820, (9, 9), "ffe1c4")
    wood = mat("Japanese cedar", "754828", 0.53, 0, "dba676", 3, 0.08, (0.7, 7, 9))
    lacquer = mat("Joint", "4e241b")
    silk = mat("Vermilion cotton tape", "982718", 0.55, 0, "cb4c24", 12, 0.02)
    tag = mat("Washi", "d3b88a", 0.86, 0, "fbeacc", 8, 0.02)
    brass = mat("Eyelet", "c48846", 0.3, 0.65)
    blue = mat("Blue glaze sample", "143049", 0.23, 0, "2f88a3", 4, 0.04, coat=0.55)
    slip = mat("Fresh clay", "7a3926", 0.3, 0, "995a32", 6, 0.03)
    clay = mat("Dry sample", "bf7855", 0.74, 0, "efc991", 6, 0.04)
    for i in range(7):
        sm = mat("Brown penumbra", "2b1710", alpha=0.11)
        ball("Shelf shade", (-0.22, 0, -0.02), (6 + i * 0.34, 4 + i * 0.68, 0.05), sm)
    for key, w, h in [("tsutsu", 11.2, 8.1), ("wan", 11.8, 7.1), ("hira", 12.6, 6.38)]:
        existing = set(s.objects)
        box("Box", (0, 0, (h - 1.2) * 0.5), (w, 8, h - 1.2), wood, 0.12)
        box("Lid seam", (0, 0, h - 1.19), (w + 0.04, 8, 0.18), lacquer)
        box("Lid", (0, 0, h - 0.57), (w + 0.32, 8.35, 1.16), wood, 0.12)
        box("Tape", (0, -4.1, h * 0.5), (0.6, 0.18, h), silk, 0.07)
        box("Tape over lid", (0, -4.21, h - 0.6), (0.6, 0.11, 1.2), silk)
        box("Tie", (0, 0, h + 0.05), (0.62, 8.48, 0.13), silk)
        box("Cross tie", (0, 0, h + 0.04), (w + 0.38, 0.62, 0.14), silk)
        for a in [-1, 1]:
            wire(
                "Loop knot",
                [
                    (0, -1, h + 0.17),
                    (a * 1.08, -1.22, h + 0.8),
                    (a * 1.91, -0.7, h + 0.54),
                    (a * 1.35, -0.38, h + 0.19),
                    (0, -1, h + 0.31),
                ],
                0.17,
                silk,
            )
            wire(
                "Tail",
                [(0, -1, h + 0.39), (a * 0.9, -2, h + 0.21), (a * 1.6, -3.49, h + 0.12)],
                0.165,
                silk,
            )
        wire(
            "Linen twine",
            [(0, -0.92, h + 0.47), (1.24, -3.25, h + 0.11), (2, -4.27, h), (2.26, -4.46, h - 1.12)],
            0.065,
            tag,
        )
        label = box("Hanging paper", (2.41, -4.32, h - 2.82), (2.25, 0.16, 4.5), tag, 0.06)
        label.rotation_euler.y = -0.11
        ball("Eyelet", (2.19, -4.46, h - 1.16), (0.21, 0.08, 0.21), brass)
        tile = ball("Glaze test", (2.5, -4.5, h - 3.41), (0.8, 0.17, 0.9), blue)
        tile.rotation_euler.y = 0.14
        for status, m in [("wet", slip), ("dry", clay), ("ready", blue)]:
            tile.data.materials[0] = m
            render("parcel-" + key + "-" + status)
        group = bpy.data.collections.new(key)
        s.collection.children.link(group)
        for o in set(s.objects) - existing:
            s.collection.objects.unlink(o)
            group.objects.link(o)
        group.hide_render = group.hide_viewport = True
    s.collection.children["wan"].hide_render = s.collection.children["wan"].hide_viewport = False
    save("kumogama")


def flowers():
    camera((0, 0, 7.6), 25, 0.135, 320, 320)
    softbox("Shopfront", (17, -17, 18), (0, 0, 5), 4300, (8, 15), "ffebd8")
    softbox("Pendant", (-7, -3, 26), (0, 0, 8), 4300, (6, 6), "ffcf98")
    softbox("Pastry case", (-17, 9, 15), (0, 0, 8), 3600, (3, 12), "ffe2bc")
    softbox("Backlight", (18, 5, 16), (0, 0, 8), 3100, (3, 13), "e8fffa")
    green = mat("Sage", "255345", 0.6, 0, "5c964f", 4, 0.045)
    gold = mat("Thin gilt lip", "ce9145", 0.24, 0.8)
    mint = mat("Mint glaze", "488f83", 0.19, 0, "c4ded3", 4, 0.058, (3, 3, 0.55), coat=0.4)
    cream = mat("Porcelain", "f8dfc5", 0.36, coat=0.34)
    peach = mat("Peach", "eb775e", 0.47, 0, "ffe4c7", 3, 0.071)
    raspberry = mat("Pink", "b0294c", 0.48, 0, "ff97a6", 3, 0.061)
    vanilla = mat("Vanilla", "efba82", 0.5, 0, "fff6e7", 3, 0.032)
    yellow = mat("Nectar", "d98021", 0.6)
    dark = mat("Sepal", "5c6128", 0.62)
    for i in range(8):
        sm = mat("Stone bounce", "683829", alpha=0.084)
        ball("On marble", (-0.2 - 0.22 * i, 0.3, 0.01), (5.4 + i * 0.77, 5.4 + i * 0.36, 0.046), sm)
    lathe(
        "Saucer",
        [
            (0.01, 0.08),
            (4, 0.08),
            (4.53, 0.19),
            (5.67, 0.62),
            (5.67, 0.79),
            (5.48, 0.84),
            (4, 0.38),
            (0.01, 0.39),
        ],
        cream,
    )
    lathe("Saucer gilt", [(5.62, 0.58), (5.73, 0.61), (5.73, 0.76), (5.62, 0.8)], gold)
    # Turned bud vase with gently fluted sides.
    body = lathe(
        "Fluted stoneware",
        [
            (0.01, 0.39),
            (2.7, 0.39),
            (2.85, 0.48),
            (2.85, 0.84),
            (3.47, 1.31),
            (4.24, 2.45),
            (4.54, 3.51),
            (4.46, 4.45),
            (3.98, 5.45),
            (2.41, 6.79),
            (2.05, 7.76),
            (2.1, 8.91),
            (2.32, 9.33),
            (2.33, 9.45),
            (2.05, 9.48),
            (1.79, 9.18),
            (1.71, 7.4),
            (0.01, 6.4),
        ],
        mint,
        n=144,
    )
    for v in body.data.vertices:
        a = v.index * tau / 144
        offset = 0.098 * cos(a * 24) * min(1, max(0, 1 - abs(v.co.z - 3.7) / 3.1))
        v.co.x += offset * cos(a)
        v.co.y += offset * sin(a)
    lathe("Hand dipped rim", [(2.26, 9.29), (2.36, 9.34), (2.38, 9.46), (2.23, 9.51), (2.06, 9.46)], gold)
    lathe("Foot", [(2.8, 0.62), (2.87, 0.68), (2.87, 0.87), (2.77, 0.9)], gold)

    def leaf(p, end, width):
        a = Vector(p)
        v = Vector(end) - a
        x = v.cross(Vector((0, -1, 0))).normalized() * width
        pts = []
        faces = []
        for i in range(9):
            t = i / 8
            for j in [-1, 0, 1]:
                loc = a + v * t + sin(t * 3.14159) * (x * j + Vector((0, abs(j) * 0.35, 0.57)))
                pts.append(tuple(loc))
                k = len(pts) - 1
                if i and j > -1:
                    faces.append((k - 4, k - 3, k, k - 1))
        mesh("Mint sprig", pts, faces, green)

    for i, (x, y, z) in enumerate(
        [
            (-8, -0.6, 11.7),
            (7, 1, 13.3),
            (4.9, -3, 9.8),
            (-4, 2, 16.9),
            (2, 1, 17.95),
            (-5, -2, 10),
            (8.8, -1.5, 13.1),
        ]
    ):
        start = (x * 0.09, y * 0.22, 8.1)
        mid = (x * 0.49, y * 0.6, z * 0.57 + 4.6)
        wire("Stem", [start, mid], 0.094, green)
        leaf(mid, (x, y, z), 0.88 if i % 2 else 1.12)
    for i, ((x, y, z), r, m, num) in enumerate(
        [
            ((-3.65, -0.3, 13.62), 2.7, peach, 9),
            ((3.1, 0.04, 14.8), 2.05, vanilla, 12),
            ((0.46, 1.04, 17.62), 1.64, raspberry, 7),
            ((-0.59, -3.45, 12.23), 2.25, raspberry, 7),
            ((4.7, -2, 11.8), 1.48, peach, 7),
            ((-5.4, -2, 12.02), 1.3, vanilla, 10),
        ]
    ):
        wire(
            "Stem",
            [
                (x * 0.08, 0, 6.9),
                (x * 0.17, y * 0.22, 9.27),
                (x * 0.56, y * 0.66, z * 0.6 + 4.1),
                (x, y, z),
            ],
            0.11,
            green,
        )
        head = object_in_scene("Garden bloom", None)
        head.location = (x, y, z)
        head.rotation_euler = (0.78 + i % 3 * 0.16, x * 0.083, x * 0.115)
        ball("Sepal", (0, 0, -0.18), (r * 0.32, r * 0.32, 0.36), dark).parent = head
        for j in range(num):
            a = j * tau / num + i
            petal = ball(
                "Petal",
                (r * 0.54 * cos(a), r * 0.54 * sin(a), 0.04),
                (r * (0.46 + 0.04 * sin(4 * a)), r * 1.76 / num, r * 0.095),
                m,
            )
            petal.parent = head
            petal.rotation_euler = (0.21 * cos(j), -0.28 + 0.19 * sin(a * 4), a)
        ball("Pollen", (0, 0, 0.22), (r * 0.28, r * 0.28, r * 0.2), yellow).parent = head
        for j in range(7):
            a = j * tau / 7
            ball(
                "Anther", (0.25 * r * cos(a), 0.25 * r * sin(a), 0.28), (0.087, 0.09, 0.11), vanilla
            ).parent = head
    for x, y, r in [(6.42, -1.83, 0.6), (7.84, -0.64, -0.25)]:
        ball(
            "Shadow", (x - 0.13, y, 0.015), (1.14, 0.55, 0.052), mat("Petal shadow", "703122", alpha=0.42)
        ).rotation_euler.z = r
        ball("Fallen petal", (x, y, 0.2), (1.03, 0.48, 0.18), raspberry).rotation_euler.z = r
    save("peppermint-flowers")
    render("flowers")


if os.getenv("TARGET") == "kiln":
    kiln()
if os.getenv("TARGET") == "mint":
    flowers()
