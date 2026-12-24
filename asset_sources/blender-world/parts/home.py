"""EN:CODE | Home still life, aligned against the original 1920x1080 home backgrounds.

Use official bpy 4.3 with Cycles and OpenImageDenoise.
python home.py
Place either transparent image in the same box at (760,664), at 460 by 220.
The included editable file has separate Day and Night scenes.
"""

import os
from math import cos, pi, radians, sin
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector

P = Path(os.environ.get("ART_OUT", Path(__file__).parent)).resolve()
P.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
S = bpy.context.scene
S.name = "Day"
U = Random(975)
UNIT = 0.025
tilt = radians(15.4)
sa, ca = sin(tilt), cos(tilt)


def rgb(c):
    def linear(v):
        x = int(v, 16) / 255
        return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4

    return tuple(linear(c[i : i + 2]) for i in (0, 2, 4))


def mat(name, color, rough=0.49, metal=0, grain=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*rgb(color), 1)
    nodes = m.node_tree.nodes
    L = m.node_tree.links.new
    bs = nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = m.diffuse_color
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    if grain:
        tex = nodes.new("ShaderNodeTexNoise")
        tex.location = (-1000, 130)
        tex.inputs["Scale"].default_value = grain
        tex.inputs["Detail"].default_value = 3
        ramp = nodes.new("ShaderNodeValToRGB")
        ramp.location = (-690, 145)
        a, b = ramp.color_ramp.elements
        a.position = 0.253
        b.position = 0.71
        a.color = tuple(i * 0.804 for i in rgb(color)) + (1,)
        b.color = tuple(i * 1.163 for i in rgb(color)) + (1,)
        L(tex.outputs["Fac"], ramp.inputs[0])
        L(ramp.outputs[0], bs.inputs["Base Color"])
        bump = nodes.new("ShaderNodeBump")
        bump.location = (-397, -146)
        bump.inputs["Strength"].default_value = 0.051
        bump.inputs["Distance"].default_value = 0.014
        L(tex.outputs["Fac"], bump.inputs["Height"])
        L(bump.outputs[0], bs.inputs["Normal"])
    if name in ["Charcoal grain", "Leather welt"]:
        bs.inputs["Specular IOR Level"].default_value = 0.085
    if name.startswith("Sage"):
        bs.inputs["Subsurface Weight"].default_value = 0
        bs.inputs["Transmission Weight"].default_value = 0.045
        bs.inputs["Sheen Weight"].default_value = 0.22
        bs.inputs["Sheen Tint"].default_value = (*rgb("ceba6b"), 1)
    return m


def xy(x, y, z=0):
    return ((x - 230) * UNIT, (110 - y) * UNIT / sa, z * UNIT)


def obj(name, data, pos, p=None, m=None):
    o = bpy.data.objects.new(name, data)
    S.collection.objects.link(o)
    o.parent = p
    o.location = pos
    if m:
        o.data.materials.append(m)
    return o


def group(name, x, y):
    p = obj(name, None, xy(x, y))
    p.empty_display_size = 0.3
    p.scale = (UNIT,) * 3
    return p


def mesh(name, p, v, f, m, bevel=0, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(v, [], f)
    data.update()
    o = obj(name, data, (0, 0, 0), p, m)
    if smooth:
        for q in data.polygons:
            q.use_smooth = True
    if bevel:
        b = o.modifiers.new("Worn edges", "BEVEL")
        b.width = bevel
        b.segments = 3
        b.harden_normals = True
    return o


def lathe(name, p, profile, m, n=80):
    verts = [(r * cos(i * 2 * pi / n), r * sin(i * 2 * pi / n), z) for r, z in profile for i in range(n)]
    f = []
    for k in range(len(profile) - 1):
        for i in range(n):
            a = k * n + i
            b = k * n + (i + 1) % n
            f.append((a, b, b + n, a + n))
    return mesh(name, p, verts, f, m, smooth=True)


def wire(name, p, pts, m, r, bez=True):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = r
    c.bevel_resolution = 4
    c.use_fill_caps = True
    sp = c.splines.new("BEZIER" if bez else "POLY")
    if bez:
        sp.bezier_points.add(len(pts) - 1)
        for bp, pt in zip(sp.bezier_points, pts):
            bp.co = pt
            bp.handle_left_type = "AUTO"
            bp.handle_right_type = "AUTO"
    else:
        sp.points.add(len(pts) - 1)
        for bp, pt in zip(sp.points, pts):
            bp.co = (*pt, 1)
    return obj(name, c, (0, 0, 0), p, m)


def leaf(p, i, a, r, h, sw, curve, base, m, edge, underside):
    # Thick individual rosette leaves with a valley above and a convex underside.
    ca, sa = cos(a), sin(a)
    twist = U.uniform(-0.28, 0.28)
    curl = U.uniform(-0.12, 0.12)

    def point(t, u, v):
        wave = sin(pi * t) ** 0.63
        taper = wave * (1.3 - 0.88 * t) + 0.012
        x = (1 - t) * 1.1 + t * r
        y = curl * r * wave + u * sw * taper + 1.62 * t * t * sin(2.14 * i)
        z = (
            base
            + h * t
            + curve * sin(pi * t * 0.96)
            + 3.77 * t * t * cos(1.371 * i)
            + (v + twist * u) * sw * taper
        )
        return (ca * x - sa * y, sa * x + ca * y, z)

    profile = [
        (-1, 0),
        (-0.74, -0.5),
        (0, -0.81),
        (0.74, -0.5),
        (1, 0),
        (0.8, 0.19),
        (0.36, 0.25),
        (0, 0.166),
        (-0.36, 0.25),
        (-0.8, 0.19),
    ]
    n = len(profile)
    v = [point(k / 12, u, w) for k in range(13) for u, w in profile]
    f = []
    for k in range(12):
        for q in range(n):
            x = k * n + q
            y = k * n + (q + 1) % n
            f.append((x, y, y + n, x + n))
    o = mesh(f"Rosette • {i:02d}", p, v, f, m, smooth=True)
    o.data.materials.append(underside)
    for j, q in enumerate(o.data.polygons):
        if j % n < 4:
            q.material_index = 1
    if i % 4:
        pts = [point(t / 12, 0, 0.15) for t in range(3, 13)]
        wire("Leaf midrib", p, pts, edge, 0.107)
    if i % 2 == 0:
        wire("Gold edge", p, [point(t / 12, 1, 0.018) for t in range(6, 13)], edge, 0.193)
    if i % 3:
        wire("Leaf tip", p, [point(t / 12, -0.5, 0.235) for t in (10.5, 11, 11.7, 12)], edge, 0.31)


def plant():
    p = group("Echeveria • speckled stoneware", 177.5, 135.7)
    clay = mat("Unglazed foot", "837a77", 0.74, grain=31)
    porcelain = mat("Speckled cream", "c7c4bd", 0.405, grain=31)
    dark = mat("Potting soil", "352827", 0.86, grain=22)
    lathe("Sanded foot", p, [(0, 0.15), (21, 0.15), (21.8, 0.4), (22, 3.5), (21.5, 4.5), (17, 5)], clay)
    lathe(
        "Cream planter",
        p,
        [
            (0, 4),
            (21, 3.6),
            (23.5, 5.7),
            (25.9, 42.3),
            (26, 44.1),
            (25.6, 45),
            (24.4, 45.4),
            (23.5, 44),
            (22, 25),
            (0, 21),
        ],
        porcelain,
    )
    lathe("Fine line at foot", p, [(23.09, 4.86), (23.72, 5.75), (23.48, 6.38)], clay)
    lathe("Dark earth", p, [(0, 35), (23.3, 38), (23.5, 42.4), (21, 42.7), (0, 45)], dark)
    for j in range(47):
        a = U.uniform(-pi, pi)
        z = U.uniform(7, 42)
        r = 23.5 + 0.066 * (z - 5.7)
        wire(
            "Iron fleck",
            p,
            [(r * cos(a), r * sin(a), z), (r * cos(a), r * sin(a), z + U.random() * 0.49)],
            clay,
            U.uniform(0.134, 0.393),
            False,
        )
    green = [
        mat("Sage " + str(i), c, 0.41, grain=6.5)
        for i, c in enumerate(["73884a", "79834a", "465d33", "86833a", "43532d", "a6a861"])
    ]
    edge = mat("Sunlit tips", "dbc886", 0.442)
    back = mat("Glaucous underside", "69723e", 0.54, grain=8)
    i = 0
    for layer, (count, r, h, sw, bend) in enumerate(
        [
            (12, 34, 4, 6.1, 10.2),
            (10, 31, 17, 6.9, 6.8),
            (9, 26, 25, 6.2, 4.4),
            (7, 18, 34, 5.7, 1.6),
            (6, 10, 38, 4.7, -0.6),
            (3, 4, 40, 3.3, -1),
        ]
    ):
        for k in range(count):
            angle = 2 * pi * k / count + layer * 1.17 + U.uniform(-0.11, 0.11)
            leaf(
                p,
                i,
                angle,
                r * U.uniform(0.91, 1.184),
                h + U.uniform(-4.4, 6.2),
                sw * U.uniform(0.97, 1.21),
                bend * U.uniform(0.42, 1.15),
                44 + layer * 0.91,
                U.choice(green),
                edge,
                back,
            )
            i += 1


def mug():
    p = group("Midnight blue mug", 240, 144)
    glaze = mat("Indigo glaze", "3a5062", 0.329, grain=10)
    lip = mat("Slipped edge", "52657c", 0.267)
    coffee = mat("Black coffee", "261b1b", 0.178)
    lathe(
        "Thrown mug",
        p,
        [
            (0, 0.12),
            (16.8, 0.12),
            (18.7, 0.78),
            (19.6, 2.8),
            (20.7, 42.6),
            (20.6, 44.25),
            (20, 45.3),
            (19.1, 45.3),
            (18.41, 44.7),
            (18.2, 42.4),
            (17.5, 6.1),
            (15.6, 4),
            (0, 4),
        ],
        glaze,
    )
    lathe("Glazed edge", p, [(20.66, 43.8), (20.56, 44.9), (20, 45.42), (19.1, 45.43), (18.34, 44.8)], lip)
    lathe("Coffee", p, [(0, 31), (18, 32), (18.22, 38.71), (17.56, 38.22), (0, 38.21)], coffee)
    wire(
        "Handle",
        p,
        [
            (19, 0, 35.3),
            (25, 0, 37),
            (30.3, 0, 36.4),
            (31.2, 0, 29.8),
            (30.5, 0, 22.8),
            (26.9, 0, 16),
            (19, 0, 12.4),
        ],
        glaze,
        2.57,
    )


def notebook():
    p = group("Bound sketchbook", 322.5, 132.1)
    p.rotation_euler.z = radians(-16.7)
    cover = mat("Charcoal grain", "313445", 0.74, grain=44)
    paper = mat("Pages", "b4adb0", 0.766, grain=31)
    blind = mat("Leather welt", "1a202e", 0.51)

    def slab(name, x, y, z, l, w, h, b, m):
        v = [
            (x + u * l / 2, y + v * w / 2, z + d * h / 2)
            for d in [-1, 1]
            for u, v in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        ]
        return mesh(
            name,
            p,
            v,
            [(3, 2, 1, 0), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, i + 4) for i in range(4)],
            m,
            b,
        )

    for z in [1.29, 10.37]:
        slab("Cover", 0, 0, z, 74.8, 113, 2.51, 1.19, cover)
    slab("Text block", 1.17, 0, 5.92, 69.8, 109.7, 7.32, 0.79, paper)
    slab("Spine", -35.67, 0, 5.78, 3.6, 112.7, 11.11, 1.61, blind)
    slab("Fold", -31.64, 0, 11.61, 0.63, 110, 0.187, 0.08, blind)
    nib = mat("Nickel cap", "dacdb4", 0.325, 0.576)
    pen = mat("Lacquered pen", "202635", 0.215, 0.33)
    a = obj("Fountain pen", None, (-0.5, -3, 13.28), p)
    a.rotation_euler = (pi / 2, 0, radians(35))
    a.scale = (0.86, 0.86, 1.23)
    lathe("Barrel", a, [(0, -30), (1.1, -28.8), (1.72, -23), (1.86, 28), (1.43, 30), (0, 30)], pen)
    lathe("Cap band", a, [(1.86, 6), (2.1, 6.2), (2.1, 7.9), (1.81, 8.2)], nib)
    wire("Clip", a, [(0, 1.76, -28), (0, 2.31, -26), (0, 2.42, -8)], nib, 0.532)


def light(name, pos, energy, color, size):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = energy
    d.color = rgb(color)
    d.shape = "DISK"
    d.size = size
    o = obj(name, d, pos)
    o.rotation_euler = (Vector((0, 0, 0.66)) - o.location).to_track_quat("-Z", "Y").to_euler()


def setup():
    S.render.engine = "CYCLES"
    S.cycles.samples = int(os.environ.get("ART_SAMPLES", "18"))
    S.cycles.use_denoising = True
    S.cycles.denoiser = "OPENIMAGEDENOISE"
    S.cycles.max_bounces = 4
    S.cycles.diffuse_bounces = 1
    S.cycles.glossy_bounces = 2
    S.render.threads_mode = "FIXED"
    S.render.threads = 2
    S.render.film_transparent = True
    S.render.dither_intensity = 0.0
    S.render.image_settings.file_format = "WEBP"
    S.render.image_settings.color_mode = "RGBA"
    S.render.image_settings.quality = 95
    S.render.resolution_x = 920
    S.render.resolution_y = 440
    S.render.resolution_percentage = int(os.environ.get("ART_SCALE", "100"))
    S.view_settings.view_transform = "AgX"
    S.view_settings.look = "AgX - Medium High Contrast"
    d = bpy.data.cameras.new("Table • 460 × 220")
    d.type = "ORTHO"
    d.ortho_scale = 460 * UNIT
    S.camera = obj("Table camera", d, (0, -30 * ca, 30 * sa))
    S.camera.rotation_euler.x = pi / 2 - tilt
    o = mesh(
        "Oak table • shadow only",
        None,
        [xy(x, y) for x, y in [(9, 171), (355, 198), (455, 97), (175, 82)]],
        [(0, 1, 2, 3)],
        mat("Honey oak", "905435", 0.78),
    )
    o.is_shadow_catcher = True


def illuminate(night):
    # Keep fully clear pixels outside the filled silhouette and contact shadow.
    # The denoised catcher can otherwise leave a few faint alpha specks.
    S.use_nodes = True
    t = S.node_tree
    t.nodes.clear()
    src = t.nodes.new("CompositorNodeRLayers")
    src.scene = S
    src.location = (-510, 50)
    gain = t.nodes.new("CompositorNodeMath")
    gain.operation = "SUBTRACT"
    gain.location = (-271, -125)
    gain.inputs[1].default_value = 0.035
    scale = t.nodes.new("CompositorNodeMath")
    scale.operation = "MULTIPLY"
    scale.use_clamp = True
    scale.inputs[1].default_value = 18
    scale.location = (-78, -125)
    multiply = t.nodes.new("CompositorNodeSetAlpha")
    multiply.mode = "APPLY"
    multiply.location = (135, 50)
    out = t.nodes.new("CompositorNodeComposite")
    out.location = (355, 50)
    t.links.new(src.outputs["Image"], multiply.inputs[0])
    t.links.new(src.outputs["Alpha"], gain.inputs[0])
    t.links.new(gain.outputs[0], scale.inputs[0])
    t.links.new(scale.outputs[0], multiply.inputs[1])
    t.links.new(multiply.outputs[0], out.inputs[0])
    S.world = bpy.data.worlds.new("Window light")
    S.world.color = (0.084, 0.106, 0.167) if night else (0.279, 0.25, 0.234)
    S.render.filepath = "//home-" + ("night" if night else "day") + ".webp"
    if night:
        light("Night window", (4, 8, 7), 418, "95beff", 6)
        light("Rim", (3, 7, 4), 174, "ffc684", 1.12)
        light("Study lamp", (6, -0.96, 2), 318, "ffddae", 1.64)
        light("Bedside lamp", (-8, 3, 4), 162, "ffad5f", 2)
        light("Sky fill", (-2, -6, 4), 123, "bfcdff", 6.5)
    else:
        light("Sun", (7, 4, 9), 1120, "ffeac4", 2.973)
        light("Window highlight", (5, 6, 4), 221, "fff3d4", 0.88)
        light("Kitchen bounce", (7, -2, 3.5), 517, "fff1d2", 2.77)
        light("Sky fill", (-2, -5, 7), 261, "b0ceff", 7.41)


setup()
plant()
mug()
notebook()
day = S
bpy.ops.scene.new(type="FULL_COPY")
night = bpy.context.scene
night.name = "Night"
S = night
illuminate(True)
bpy.context.window.scene = day
S = day
illuminate(False)

# Open in camera framing. Objects and lamps remain editable in the Outliner.
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.region_3d.view_perspective = "CAMERA"
        view.region_3d.view_camera_zoom = 14
        view.overlay.show_overlays = False
        view.shading.color_type = "MATERIAL"

bpy.ops.wm.save_as_mainfile(filepath=str(P / "home.blend"), compress=True, relative_remap=False)
for scene in (day, night):
    bpy.ops.render.render(write_still=True, scene=scene.name)
