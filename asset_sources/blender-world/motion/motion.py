"""Blender 4.3.  blender -b -t 2 -P motion.py -- <output> [shot ...]"""

import bpy as b, sys, random
from mathutils import Vector
from math import pi, sin, cos
from pathlib import Path

args = sys.argv[sys.argv.index("--") + 1 :]
root = Path(args[0]).resolve()
root.mkdir(parents=True, exist_ok=True)


def mat(name, hex, metal=0, rough=0.44, lit=0, glass=0, grain=False):
    m = b.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    shader = tree.nodes.get("Principled BSDF")
    rgb = [(c / 255) ** 2.2 for c in bytes.fromhex(hex)] + [1]
    m.diffuse_color = rgb
    for k, v in [
        ("Base Color", rgb),
        ("Metallic", metal),
        ("Roughness", rough),
        ("Emission Color", rgb),
        ("Emission Strength", lit),
        ("Transmission Weight", glass),
        ("IOR", 1.36),
    ]:
        shader.inputs[k].default_value = v
    if grain:
        n = tree.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = 7
        n.inputs["Detail"].default_value = 4
        tc = tree.nodes.new("ShaderNodeTexCoord")
        scale = tree.nodes.new("ShaderNodeVectorMath")
        scale.operation = "MULTIPLY"
        scale.inputs[1].default_value = (1, 8, 7)
        ramp = tree.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = [c * 0.3 for c in rgb[:3]] + [1]
        ramp.color_ramp.elements[1].color = rgb
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.17
        bump.inputs["Distance"].default_value = 0.018
        for out, inp in [
            (tc.outputs["Generated"], scale.inputs[0]),
            (scale.outputs[0], n.inputs["Vector"]),
            (n.outputs[0], ramp.inputs[0]),
            (ramp.outputs[0], shader.inputs[0]),
            (n.outputs[0], bump.inputs["Height"]),
            (bump.outputs[0], shader.inputs["Normal"]),
        ]:
            tree.links.new(out, inp)
    return m


def finish(m, r=0, parent=None):
    o = b.context.object
    o.data.materials.append(m)
    o.name = m.name
    if r:
        bv = o.modifiers.new("Chamfer", "BEVEL")
        bv.width = r
        bv.segments = 4
        o.modifiers.new("Normals", "WEIGHTED_NORMAL")
    if parent:
        o.parent = parent
    return o


def box(x, y, z, w, d, h, m, r=0.02, p=None):
    b.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = b.context.object
    o.dimensions = (w, d, h)
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(m, r, p)


def disk(x, y, z, r, h, m, p=None, bevel=0.01):
    b.ops.mesh.primitive_cylinder_add(vertices=80, radius=r, depth=h, location=(x, y, z))
    return finish(m, bevel, p)


def ring(x, y, z, r, t, m, p=None):
    b.ops.mesh.primitive_torus_add(
        major_radius=r, minor_radius=t, major_segments=72, minor_segments=10, location=(x, y, z)
    )
    b.ops.object.shade_smooth()
    return finish(m, 0, p)


def label(text, x, y, z, s, m, p=None, rx=0):
    b.ops.object.text_add(location=(x, y, z), rotation=(rx, 0, 0))
    f = b.context.object.data
    f.body = text
    f.align_x = "CENTER"
    f.align_y = "CENTER"
    f.size = s
    f.extrude = 0.004
    f.bevel_depth = 0.001
    f.space_character = 1.13
    if font:
        f.font = font
    return finish(m, 0, p)


def pivot(x, y, z):
    b.ops.object.empty_add(location=(x, y, z))
    return b.context.object


def k(o, f, loc=None, rot=None):
    if loc is not None:
        o.location = loc
        o.keyframe_insert(data_path="location", frame=f)
    if rot is not None:
        o.rotation_euler = rot
        o.keyframe_insert(data_path="rotation_euler", frame=f)


def aim(o, at):
    o.rotation_euler = (Vector(at) - o.location).to_track_quat("-Z", "Y").to_euler()


def light(loc, power, size, col):
    b.ops.object.light_add(type="AREA", location=loc)
    ob = b.context.object
    ob.data.energy = power
    ob.data.shape = "DISK"
    ob.data.size = size
    ob.data.color = col
    aim(ob, (0, 0, 0.6))
    return ob


def view(loc, at, scale):
    b.ops.object.camera_add(location=loc)
    c = b.context.object
    c.data.type = "ORTHO"
    c.data.ortho_scale = scale
    aim(c, at)
    sc.camera = c


def desk():
    for j in range(-5, 6):
        box(0, j * 1.25, -0.105, 16, 1.248, 0.21, wood, 0.009)


def studs(w, d, z, p=None):
    for i in [-1, 1]:
        for j in [-1, 1]:
            disk(w * i, d * j, z, 0.035, 0.015, gold, p)
            box(w * i, d * j, z + 0.009, 0.04, 0.007, 0.003, ink, 0, p).rotation_euler.z = i * 0.45


def sign():
    view((1, -9, 3.55), (0, 0, 2), 5.25)
    for i in range(-3, 4):
        box(i, 1.3, 2, 0.996, 0.12, 9, teal, 0.015)
    for x in (-1.8, 1.8):
        box(x, 1.1, 2, 0.2, 0.22, 10, wood)
    for i in [-1, 1]:
        for j in range(18):
            ring(i * 1.14, 0, 2.62 + j * 0.126, 0.078, 0.016, gold).rotation_euler = (
                pi / 2,
                0,
                pi / 2 * (j % 2),
            )
    a = pivot(0, 0, 2.6)
    # Twin trunnions, face A and face B rotate about a horizontal axis.
    for i in (-1, 1):
        box(i * 1.14, 0, -0.31, 0.078, 0.09, 0.65, gold, 0.02, a)
    box(0, 0, -0.62, 3.2, 0.18, 1.38, wood, 0.082, a)
    for i, title in [(-1, "OPEN"), (1, "CLOSED")]:
        z = -0.62
        box(0, i * 0.096, z, 3.05, 0.032, 1.22, gold, 0.015, a)
        box(0, i * 0.118, z, 2.995, 0.022, 1.165, teal if i == -1 else wine, 0.009, a)
        label(title, 0, i * 0.145, z - 0.09, 0.55 if i < 0 else 0.456, ivory, a, -i * pi / 2)
        label("t o n a r i", 0, i * 0.145, z + 0.31, 0.155, gold, a, -i * pi / 2)
        for h in (-1, 1):
            disk(h * 1.34, i * 0.14, z, 0.043, 0.025, gold, a).rotation_euler.x = pi / 2
    # rotate about center of the board, not the suspension chains
    for o in a.children:
        o.location.z += 0.62
    a.location.z -= 0.62
    for f, t in [(1, 0), (3, -0.13), (11, 3.32), (15, 3.09), (19, pi)]:
        k(a, f, rot=(t, 0, 0))


def phone():
    view((2.7, -4, 8), (0, 0, 0.12), 5.1)
    desk()
    box(-1.88, 1.32, 0.12, 1.36, 2.9, 0.24, wine, 0.12).rotation_euler.z = -0.25
    disk(1.55, 1.85, 0.05, 0.67, 0.09, teal)
    ring(1.55, 1.85, 0.1, 0.59, 0.015, gold)
    a = pivot(0, 0, 0.13)
    for z, w, d, h, m in [
        (0, 1.68, 3.34, 0.21, gold),
        (0.028, 1.65, 3.32, 0.21, ink),
        (0.14, 1.5, 3.12, 0.024, teal),
    ]:
        box(0, 0, z, w, d, h, m, 0.105, a)
    for j in range(6):
        ring(0, -0.9, 0.158, 0.13 + j * 0.11, 0.008, gold, a)
    box(0, 1.4, 0.17, 0.42, 0.105, 0.028, ink, 0.018, a)
    label("21:08", 0, 0.87, 0.18, 0.38, ivory, a)
    note = pivot(0, 0, 0)
    note.parent = a
    box(0, 0, 0.18, 1.36, 0.54, 0.04, ivory, 0.018, note)
    box(-0.45, 0, 0.207, 0.32, 0.32, 0.025, green, 0.012, note)
    label("L", -0.45, 0, 0.23, 0.24, ivory, note)
    label("LIME", 0.14, 0.073, 0.22, 0.16, ink, note)
    box(0.15, -0.075, 0.22, 0.65, 0.021, 0.01, teal, 0, note)
    for f, sz in [(1, 0.001), (4, 0.001), (6, 1.05), (8, 1)]:
        note.scale = (sz, sz, sz)
        note.keyframe_insert(data_path="scale", frame=f)
    for f in range(1, 20):
        a0 = 0.044 * (-1) ** f if 5 <= f <= 9 or 12 <= f <= 16 else 0
        k(a, f, (a0, a0 * 0.38, 0.13), (0, 0, 0.26 + a0 * 0.54))


def receipt():
    view((-2.4, -4, 7), (0, 0, 0.35), 5.55)
    desk()
    box(0, 2.1, 0.4, 2.58, 3.7, 0.8, ink, 0.14)
    box(0, 2.08, 0.78, 2.41, 3.38, 0.12, teal, 0.055)
    box(0, 0.47, 0.846, 2.13, 0.06, 0.02, gold, 0.006)
    box(0, 0.35, 0.84, 2.03, 0.14, 0.05, ink)
    label("t o n a r i", 0, 1.22, 0.85, 0.26, gold)
    disk(0.93, 0.77, 0.856, 0.065, 0.027, green)
    # Paper slides under front bezel.
    paper = pivot(0, 0.31, 0.741)
    box(0, 1.32, 0, 1.8, 2.64, 0.012, ivory, 0.002, paper)
    label("tonari", 0, 2.26, 0.009, 0.263, ink, paper)
    for i in range(7):
        y = 1.93 - i * 0.177
        for x, w in [(-0.43, 0.4 + random.random() * 0.32), (0.55, 0.21 + random.random() * 0.12)]:
            box(x, y, 0.011, w, 0.022, 0.009, ink, 0, paper)
    label("THANK YOU", 0, 0.55, 0.01, 0.137, ink, paper)
    for j in range(40):
        box(-0.65 + j * 0.033, 0.285, 0.009, 0.006 + 0.019 * random.random(), 0.14, 0.004, ink, 0, paper)
    for f, t in [(1, 0), (5, 0.82), (6, 0.82), (11, 1.75), (12, 1.75), (17, 2.54)]:
        k(paper, f, (0, 0.31 - t, 0.741))
    box(0, 2.05, 0.68, 2.28, 3.51, 0.1, ink)
    for i in range(3):
        disk(1.32, -0.65 + i * 0.45, 0.045, 0.2, 0.06, gold)


def vote():
    view((2.5, -6, 4.1), (0, 0, 1.52), 4.8)
    desk()
    box(0, 0, 0.73, 2.5, 1.85, 1.46, wine, 0.1)
    for i in [-1, 1]:
        box(i * 1.13, -0.935, 0.73, 0.08, 0.035, 1.39, gold, 0.014)
        box(0, i * 0.535, 1.49, 2.53, 0.89, 0.12, wood, 0.03)
        box(i * 0.935, 0, 1.49, 0.65, 0.22, 0.118, wood)
        box(0, i * 0.116, 1.565, 1.4, 0.055, 0.032, gold, 0.01)
    box(0, 0, 1.46, 1.24, 0.17, 0.015, ink)
    studs(1.1, 0.79, 1.56)
    box(0, -0.935, 0.78, 1.91, 0.026, 0.8, gold, 0.012)
    box(0, -0.96, 0.78, 1.85, 0.03, 0.74, ink, 0.012)
    label("SMOKE", 0, -0.981, 0.92, 0.22, ivory, None, pi / 2)
    label("CROWN CUP", 0, -0.981, 0.64, 0.155, gold, None, pi / 2)
    a = pivot(0, 0, 3)
    disk(0, 0, 0, 0.487, 0.095, gold, a)
    disk(0, 0, 0.05, 0.427, 0.01, teal, a)
    ring(0, 0, 0.053, 0.395, 0.015, gold, a)
    label("1", 0, 0, 0.057, 0.54, gold, a)
    for f in range(1, 20):
        t = max(0, (f - 5) / 11)
        k(a, f, (0, 0, 2.91 - 2.16 * min(1, t) * min(1, t)), (pi / 2, 0, 0.48 * max(0, 1 - (f - 1) / 9)))


def page():
    view((0.55, -3, 8), (0, 0.1, 0.28), 5.8)
    desk()
    box(0, 0, 0.075, 3.99, 3.0, 0.15, wine, 0.066)
    for sign in (-1, 1):
        box(sign * 0.958, 0, 0.21, 1.86, 2.81, 0.21, ivory, 0.052)
        for j in range(10):
            box(sign * 0.96, 1.02 - j * 0.215, 0.319, 1.49, 0.008, 0.004, sepia, 0)
        label("BLEND" if sign < 0 else "TASTING", sign * 0.95, 1.22, 0.32, 0.112, teal)
    box(-0.35, -1.46, 0.135, 0.125, 0.56, 0.015, green)
    # Arc length along the spine stays constant as the sheet curls.
    mesh = b.data.meshes.new("Rag paper")
    n = 24
    vertices = [(0.02 + 1.84 * i / n, y, 0.332) for i in range(n + 1) for y in (-1.39, 1.39)]
    mesh.from_pydata(vertices, [], [(i, i + 2, i + 3, i + 1) for i in range(0, 2 * n, 2)])
    sheet = b.data.objects.new("Turning page", mesh)
    sc.collection.objects.link(sheet)
    mesh.materials.append(ivory)
    sheet.shape_key_add(name="Rest")
    for f in range(2, 20):
        key = sheet.shape_key_add(name=str(f), from_mix=False)
        x, z = 0.02, 0.338
        t = (f - 1) / 18
        for i in range(n + 1):
            for j, y in enumerate((-1.39, 1.39)):
                key.data[2 * i + j].co = (x - 0.04 * t, y, z + 0.14 * sin(pi * t) * j * i / n)
            angle = pi * t + 1.02 * sin(pi * t) * (0.66 - i / n)
            x += 1.84 * cos(angle) / n
            z += 1.84 * sin(angle) / n
        for ff, v in [(f - 1, 0), (f, 1), (f + 1, 0)]:
            key.value = v
            key.keyframe_insert(data_path="value", frame=ff)
    sheet.modifiers.new("Edge", "SOLIDIFY").thickness = 0.009


def ice():
    view((2.4, -6, 3.7), (0, 0, 1.33), 4.33)
    desk()
    disk(0, 0, 0.047, 1.02, 0.085, wine)
    ring(0, 0, 0.09, 0.96, 0.014, gold)
    clear = mat("Glass", "d9f6fa", rough=0.065, glass=0.96)
    cold = mat("Ice", "9ed5e4", rough=0.16, glass=0.69)
    tea = mat("Iced tea", "da7737", rough=0.09, glass=0.83)
    disk(0, 0, 0.187, 0.77, 0.185, clear)
    glass = disk(0, 0, 1.19, 0.78, 2.17, clear, bevel=0)
    b.context.view_layer.objects.active = glass
    b.ops.object.mode_set(mode="EDIT")
    b.ops.mesh.select_all(action="DESELECT")
    b.ops.object.mode_set(mode="OBJECT")
    for face in glass.data.polygons:
        face.select = face.normal.z > 0.9
    b.ops.object.mode_set(mode="EDIT")
    b.ops.mesh.delete(type="ONLY_FACE")
    b.ops.object.mode_set(mode="OBJECT")
    glass.modifiers.new("Thickness", "SOLIDIFY").thickness = 0.032
    ring(0, 0, 2.275, 0.764, 0.02, clear)
    disk(0, 0, 0.75, 0.735, 0.936, tea)
    for i, (x, y, z) in enumerate(
        [
            (-0.28, 0.18, 1.12),
            (0.27, 0.16, 1.21),
            (-0.08, -0.32, 1.28),
            (-0.26, 0.23, 1.74),
            (0.25, -0.09, 1.73),
        ]
    ):
        cube = box(0, 0, 0, 0.54, 0.54, 0.54, cold, 0.092)
        for f in range(1, 20):
            u = max(0, min(1, (f - 2 - i * 1.4) / 8))
            a = 1 - u * u if u <= 0.87 else (1 - u) * 1.83
            k(
                cube,
                f,
                (x, y, z + 0.21 * a + 0.026 * sin(u * pi * 3)),
                (0.1 + 0.31 * a, 0.19 * (-1) ** i, 0.55 * i + 0.32 * a),
            )
    for j in range(58):
        ang = random.uniform(-2.6, -0.05)
        r = random.uniform(0.007, 0.031)
        b.ops.mesh.primitive_ico_sphere_add(
            subdivisions=2,
            radius=r,
            location=(0.788 * cos(ang), 0.788 * sin(ang), random.uniform(0.26, 2.15)),
        )
        finish(clear)


def train():
    view((0.18, -6, 1.85), (0, 0, 1.85), 5.5)
    sky = mat("Twilight", "f4a18b", lit=0.52)
    city = [mat("Blocks", c, lit=0.12) for c in ("555375", "393650", "23293f", "695374")]
    box(0, 7, 2, 32, 0.2, 12, sky)
    disk(1.2, 6.7, 3.02, 0.43, 0.07, amber).rotation_euler.x = pi / 2
    for level in range(3):
        group = pivot(0, 0, 0)
        y = 6 - level * 1.8
        for i in range(13):
            x = i * 0.89 - 4
            top = random.uniform(1.2, 3.53) - level * 0.57
            box(x, y, top - 2, 0.89, 0.85, 4, city[(i + level) % 4], 0.014, group)
            box(x + 0.21, y, top, 0.255, 0.35, 0.29, city[1], 0.01, group)
            for j in range(3):
                for l in range(3):
                    if random.random() < 0.42:
                        box(
                            x - 0.263 + 0.26 * j,
                            y - 0.44,
                            top - 0.31 - l * 0.36,
                            0.14,
                            0.034,
                            0.18,
                            amber,
                            0.01,
                            group,
                        )
        for f in [1, 19]:
            k(group, f, (-((f - 1) / 18) * [0.69, 2.2, 4.7][level], 0, 0))
    group = pivot(0, 0, 0)
    for x in (2.63, 7.86):
        box(x, 1.1, 2, 0.15, 0.19, 6, ink, 0.02, group)
        box(x, 1.1, 3.44, 1.28, 0.13, 0.103, ink, 0.02, group)
    for f in range(1, 20):
        k(group, f, (-8 * (f - 1) / 18, 0, 0))
    for z in (3.32, 3.76, 3.84, 1.05):
        box(0, 1.3, z, 14, 0.02, 0.023, ink)
    for sign in (-1, 1):
        box(0, 0, 1.88 + sign * 2.46, 7, 0.54, 1.93, teal)
        box(0, -0.05, 1.88 + sign * 1.5, 7, 0.55, 0.13, ink)
        box(sign * 2.18, 0, 2, 0.56, 0.6, 6, teal, 0.12)
        box(sign * 1.925, 0, 2, 0.112, 0.5, 5, ink, 0.04)
    box(0, -0.31, 0.223, 5, 0.6, 0.11, wood, 0.03)
    label("02     /     LOCAL", 0, -0.286, -0.124, 0.124, ivory, None, pi / 2)


for name in args[1:] or ["sign", "ice", "vote", "page", "phone", "receipt", "train"]:
    b.ops.wm.read_factory_settings(use_empty=True)
    sc = b.context.scene
    random.seed(31)
    sc.world = b.data.worlds.new("Dusk")
    sc.world.color = (0.17, 0.19, 0.28)
    sc.render.engine = "CYCLES"
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 2
    sc.cycles.samples = 3 if name != "ice" else 6
    sc.cycles.max_bounces = 7
    sc.cycles.use_denoising = False
    sc.cycles.sample_clamp_indirect = 2.0
    sc.cycles.use_adaptive_sampling = True
    sc.render.use_persistent_data = True
    sc.render.resolution_x = 352
    sc.render.resolution_y = 440
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.fps = 15
    sc.frame_end = 19
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    path = Path("/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf")
    font = b.data.fonts.load(str(path)) if path.exists() else None
    if font:
        font.pack()
    wood = mat("Walnut", "a56a46", rough=0.48, grain=True)
    teal = mat("Jade enamel", "195251", rough=0.32)
    gold = mat("Brass", "f8be68", 0.69, 0.31)
    ivory = mat("Linen", "ffe8bd")
    wine = mat("Leather", "872e3e", rough=0.52, grain=True)
    ink = mat("Iron", "232137", 0.36)
    amber = mat("Lantern", "ffbb65", lit=2)
    green = mat("Jade", "50b493", lit=0.39)
    sepia = mat("Lines", "af916f")
    light((-3, -3, 6), 490, 4, (1, 0.73, 0.48))
    light((2, 3, 4), 430, 3, (0.58, 0.76, 1))
    light((4, -2, 2), 130, 2, (1, 0.49, 0.23))
    globals()[name]()
    sc.frame_set(1)
    sc.render.filepath = "//frames/" + name + "/"
    sc.frame_step = 1 if name in ("train", "vote", "sign", "phone") else 2
    b.ops.wm.save_as_mainfile(filepath=str(root / (name + ".blend")), compress=True)
    sc.render.filepath = str(root / "frames" / name) + "/"
    b.ops.render.render(animation=True)
