"""水煙前線 -EN:CODE- • tonari / Hajime's study.
Rebuild: blender -b -t 2 --python interiors.py -- [list of filenames without extension]
Official Blender 4.3 with OIDN, or Python 3.11 + bpy==4.3.0, numpy==1.26.4.
Environment: SIZE=720 SPP=6 PROOF=0. MODEL_ONLY=1 skips rendering.
DejaVu font folder can be configured via DEJAVU_DIR.
The blend files preserve all geometry, materials and embedded fonts.

To reproduce the in-game variants with the official bpy wheel, run:
    python interiors.py -- tonari-dusk
    SIZE=576 SPP=3 python interiors.py -- tonari-night tonari-closed tonari-lit1 tonari-lit2 tonari-day tonari-rain tonari-lamp tonari-counter
    SIZE=576 SPP=4 python interiors.py -- desk-1 desk-2 desk-3
Order opening frames from closed to lit1, lit2 and night.
For the desk, add the first pass after the local contest and the Dubai souvenir after Dubai.
The web/ files and two editable scenes are written next to this script.
"""

import bpy, math, os, sys, random
from math import sin, cos, pi
from mathutils import Vector, Euler
from pathlib import Path

# Keep the Bitstream Vera license in every scene with embedded DejaVu fonts.
FONT_LICENSE = """DejaVu Fonts
https://dejavu-fonts.github.io/
Copyright: Copyright (c) 2003 by Bitstream, Inc. All Rights Reserved.
 Bitstream Vera is a trademark of Bitstream, Inc.
 DejaVu changes are in public domain.
License: bitstream-vera
 Permission is hereby granted, free of charge, to any person obtaining a copy
 of the fonts accompanying this license ("Fonts") and associated
 documentation files (the "Font Software"), to reproduce and distribute the
 Font Software, including without limitation the rights to use, copy, merge,
 publish, distribute, and/or sell copies of the Font Software, and to permit
 persons to whom the Font Software is furnished to do so, subject to the
 following conditions:

 The above copyright and trademark notices and this permission notice shall
 be included in all copies of one or more of the Font Software typefaces.

 The Font Software may be modified, altered, or added to, and in particular
 the designs of glyphs or characters in the Fonts may be modified and
 additional glyphs or characters may be added to the Fonts, only if the fonts
 are renamed to names not containing either the words "Bitstream" or the word
 "Vera".

 This License becomes null and void to the extent applicable to Fonts or Font
 Software that has been modified and is distributed under the "Bitstream
 Vera" names.

 The Font Software may be sold as part of a larger software package but no
 copy of one or more of the Font Software typefaces may be sold by itself.

 THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
 OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY,
 FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT,
 TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL BITSTREAM OR THE GNOME
 FOUNDATION BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING
 ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES,
 WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF
 THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE
 FONT SOFTWARE.

 Except as contained in this notice, the names of Gnome, the Gnome
 Foundation, and Bitstream Inc., shall not be used in advertising or
 otherwise to promote the sale, use or other dealings in this Font Software
 without prior written authorization from the Gnome Foundation or Bitstream
 Inc., respectively. For further information, contact: fonts at gnome dot
 org.
"""
base = Path(__file__).resolve().parent
web = base / "web"
web.mkdir(exist_ok=True)
proof = int(os.getenv("PROOF", 0))
allnames = [
    "tonari-dusk",
    "tonari-counter",
    "tonari-day",
    "tonari-night",
    "tonari-closed",
    "tonari-lit1",
    "tonari-lit2",
    "tonari-rain",
    "tonari-lamp",
    "desk-1",
    "desk-2",
    "desk-3",
]
names = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
if not names:
    names = allnames
if set(names) - set(allnames):
    raise ValueError("Invalid output name: " + str(set(names) - set(allnames)))
rng = random.Random(206)
rr = rng.uniform
choice = rng.choice
tau = pi * 2
X = pi / 2
flat = (0, 0, 0)


def rgb(c):
    if isinstance(c, str):
        return tuple((int(c[i : i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))
    return tuple(c)


def reset():
    global sc, cam, wbg, fonts, group, cache, lights, materials
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = int(os.getenv("SPP", "6"))
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 2
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 3
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 2
    sc.cycles.transparent_max_bounces = 3
    sc.cycles.sample_clamp_indirect = 5
    sc.render.resolution_x = int(os.getenv("SIZE", "720"))
    sc.render.resolution_y = round(sc.render.resolution_x * 16 / 9)
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.quality = 94 if proof else 88
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.world = bpy.data.worlds.new("Sky")
    sc.world.use_nodes = True
    wbg = sc.world.node_tree.nodes["Background"]
    group = None
    cache = {}
    materials = {}
    lights = {}
    cam = obj("Camera", bpy.data.cameras.new("View"))
    sc.camera = cam
    fonts = []
    for f in ["DejaVuSerif", "DejaVuSans-Bold", "DejaVuSansMono"]:
        font = bpy.data.fonts.load(
            str(Path(os.getenv("DEJAVU_DIR", "/usr/share/fonts/truetype/dejavu")) / (f + ".ttf"))
        )
        font.pack()
        fonts.append(font)
    sc.use_nodes = True
    n = sc.node_tree.nodes
    n.clear()
    src = n.new("CompositorNodeRLayers")
    src.location = (-240, 0)
    glow = n.new("CompositorNodeGlare")
    glow.glare_type = "FOG_GLOW"
    glow.quality = "HIGH"
    glow.size = 7
    glow.threshold = 1.15
    glow.mix = -0.54
    out = n.new("CompositorNodeComposite")
    out.location = (240, 0)
    sc.node_tree.links.new(src.outputs["Image"], glow.inputs["Image"])
    sc.node_tree.links.new(glow.outputs[0], out.inputs[0])


def save(name):
    if proof:
        return
    note = bpy.data.texts.new("DejaVu-LICENSE.txt")
    note.write(FONT_LICENSE)
    for a in bpy.context.screen.areas:
        if a.type == "VIEW_3D":
            a.spaces.active.region_3d.view_perspective = "CAMERA"
    bpy.ops.wm.save_as_mainfile(filepath=str(base / (name + ".blend")), compress=True)


def render(name):
    if os.getenv("MODEL_ONLY"):
        return
    sc.render.filepath = str(web / (name + ".webp"))
    print("rendering", name, flush=True)
    bpy.ops.render.render(write_still=True)


def obj(name, d=None, p=flat, rot=flat):
    ob = bpy.data.objects.new(name, d)
    sc.collection.objects.link(ob)
    ob.location = p
    ob.rotation_euler = rot
    if group:
        ob.parent = group
    return ob


class Assembly:
    def __init__(self, name, p, rot=flat):
        self.root = obj(name, None, p, rot)

    def __enter__(self):
        global group
        self.was = group
        group = self.root
        return self.root

    def __exit__(self, *a):
        global group
        group = self.was


def mat(name, c, rough=0.64, metal=0, wood=None, emit=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*rgb(c), 1)
    t = m.node_tree
    shader = t.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = m.diffuse_color
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    if emit:
        shader.inputs["Emission Color"].default_value = m.diffuse_color
        shader.inputs["Emission Strength"].default_value = emit
        m.cycles.emission_sampling = "NONE"
    if wood:
        pale, scale = wood
        tex = t.nodes.new("ShaderNodeTexCoord")
        tex.location = (-1100, 40)
        mult = t.nodes.new("ShaderNodeVectorMath")
        mult.operation = "MULTIPLY"
        mult.location = (-900, 40)
        mult.inputs[1].default_value = scale
        t.links.new(tex.outputs["Generated"], mult.inputs[0])
        noise = t.nodes.new("ShaderNodeTexNoise")
        noise.location = (-680, 40)
        noise.inputs["Scale"].default_value = 3.0
        noise.inputs["Detail"].default_value = 4
        noise.inputs["Roughness"].default_value = 0.62
        noise.inputs["Distortion"].default_value = 0.7
        t.links.new(mult.outputs[0], noise.inputs[0])
        ramp = t.nodes.new("ShaderNodeValToRGB")
        ramp.location = (-430, 100)
        ramp.color_ramp.elements[0].position = 0.22
        ramp.color_ramp.elements[0].color = m.diffuse_color
        ramp.color_ramp.elements[1].position = 0.78
        ramp.color_ramp.elements[1].color = (*rgb(pale), 1)
        t.links.new(noise.outputs["Fac"], ramp.inputs[0])
        t.links.new(ramp.outputs[0], shader.inputs["Base Color"])
    materials[name] = m
    return m


def mesh(name, v, f, p, m, rot=flat, smooth=False, key=None):
    if key and key in cache:
        d = cache[key]
    else:
        d = bpy.data.meshes.new(name)
        d.from_pydata(v, [], f)
        d.update()
        if isinstance(m, list):
            for ma in m:
                d.materials.append(ma)
        else:
            d.materials.append(m)
        if smooth:
            d.polygons.foreach_set("use_smooth", [True] * len(d.polygons))
        if key:
            cache[key] = d
    return obj(name, d, p, rot)


def block(p, s, m, b=0.0, rot=flat, name=None, n=3):
    x, y, z = [i / 2 for i in s]
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    ob = mesh(name or m.name, v, f, p, m, rot, key=("B", tuple(s), m))
    if b:
        mod = ob.modifiers.new("Worn edges", "BEVEL")
        mod.width = b
        mod.segments = n
        mod.harden_normals = True
    return ob


def lathe(p, profile, m, n=32, rot=flat, name=None, smooth=True):
    v = []
    f = []
    for r, z in profile:
        for j in range(n):
            v.append((r * cos(j * tau / n), r * sin(j * tau / n), z))
    for i in range(len(profile) - 1):
        for j in range(n):
            a = i * n + j
            b = i * n + (j + 1) % n
            f.append((a, b, b + n, a + n))
    if profile[0][0] > 0:
        f.append(tuple(reversed(range(n))))
    if profile[-1][0] > 0:
        f.append(tuple(range(len(v) - n, len(v))))
    return mesh(name or m.name, v, f, p, m, rot, smooth, key=("L", tuple(profile), n, m, smooth))


def cyl(p, r, h, m, rot=flat, n=28, b=0, name=None):
    prof = [(r, -h / 2), (r, h / 2)]
    if b:
        prof = [(r - b, -h / 2), (r, -h / 2 + b), (r, h / 2 - b), (r - b, h / 2)]
    return lathe(p, prof, m, n, rot, name, bool(b))


def oval(p, s, m, rot=flat, n=20):
    ob = lathe(p, [(cos(j * pi / 12), sin(j * pi / 12)) for j in range(-6, 7)], m, n, rot)
    ob.scale = s
    return ob


def line(pts, r, m, cyc=False, name=None):
    d = bpy.data.curves.new(name or m.name, "CURVE")
    d.dimensions = "3D"
    d.bevel_depth = r
    d.bevel_resolution = 1
    d.materials.append(m)
    sp = d.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1)
    sp.use_cyclic_u = cyc
    return obj(name or m.name, d)


def loop(p, a, b, m, th=0.004, rot=flat, n=32):
    rotM = Euler(rot).to_matrix()
    return line(
        [rotM @ Vector((cos(j * tau / n) * a, sin(j * tau / n) * b, 0)) + Vector(p) for j in range(n)],
        th,
        m,
        True,
    )


def text(s, p, h, m, rot=flat, face=0):
    d = bpy.data.curves.new(s, "FONT")
    d.body = s
    d.font = fonts[face]
    d.align_x = "CENTER"
    d.align_y = "CENTER"
    d.size = h
    d.materials.append(m)
    return obj(s, d, p, rot)


def camera(p, target, lens, dof=0):
    cam.location = p
    cam.rotation_euler = (Vector(target) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    cam.data.dof.use_dof = dof > 0
    if dof:
        cam.data.dof.aperture_fstop = dof
        cam.data.dof.focus_distance = (Vector(target) - Vector(p)).length


def light(p, watts, color, size, target=None, name="Glow"):
    d = bpy.data.lights.new(name, "AREA" if target else "POINT")
    d.energy = watts
    d.color = rgb(color)
    ob = obj(name, d, p)
    if target:
        d.size = size
        ob.rotation_euler = (Vector(target) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    else:
        d.shadow_soft_size = size
    lights[name] = d
    return d


def palette():
    global \
        walnut, \
        oak, \
        darkwood, \
        lightwood, \
        plaster, \
        paper, \
        cream, \
        dark, \
        metal, \
        brass, \
        black, \
        ceramic, \
        terra, \
        bottle, \
        leaves, \
        terracotta, \
        blue, \
        red, \
        teal, \
        mustard, \
        glass, \
        ink
    walnut = mat("Walnut", "532719", 0.43, 0, ("a86942", (1, 16, 8)))
    oak = mat("Quarter sawn oak", "794226", 0.52, 0, ("dba065", (2, 23, 8)))
    darkwood = mat("Rosewood", "331c19", 0.46, 0, ("713b2a", (1, 13, 8)))
    lightwood = mat("Beech", "ab6c41", 0.5, 0, ("e8b880", (2, 20, 6)))
    plaster = mat("Warm plaster", "d3b094", 0.95, 0, ("f1dcc0", (3, 4, 3)))
    paper = mat("Stationery", "f1dbb1")
    cream = mat("Ecru", "fff0d2")
    dark = mat("Ebony", "30212a")
    metal = mat("Patinated bronze", "805334", 0.43, 0.76)
    brass = mat("Burnished brass", "d59c50", 0.27, 0.78)
    black = mat("Black iron", "272026", 0.35, 0.54)
    ceramic = mat("White porcelain", "eff2dd", 0.22)
    terra = mat("Fired clay", "ae5132", 0.75, 0, ("db8b55", (3, 3, 8)))
    bottle = mat("Green ceramic", "286360", 0.19)
    leaves = [mat("Sage", "87a544"), mat("Fern", "426839"), mat("Moss", "688c3f"), mat("Emerald", "23604a")]
    blue = mat("French blue", "375773")
    red = mat("Garnet", "9a382f")
    teal = mat("Deep teal", "1d4549")
    mustard = mat("Saffron", "e09836")
    glass = mat("Glazed aqua", "72a8ab", 0.21, 0.19)
    ink = mat("Graphite", "38333a", 0.81)


def plant(p, h, rad, pot, seed=5):
    R = random.Random(seed)
    with Assembly("Rubber plant", p):
        lathe(
            flat,
            [
                (rad * 0.76, 0),
                (rad, h * 0.22),
                (rad * 1.05, h * 0.225),
                (rad * 1.05, h * 0.26),
                (rad * 0.9, h * 0.26),
                (rad * 0.88, h * 0.217),
            ],
            pot,
        )
        cyl((0, 0, h * 0.22), rad * 0.94, 0.015, darkwood)
        loop((0, 0, h * 0.24), rad * 1.05, rad * 1.05, brass, rad * 0.025)
        for i in range(3):
            dx = h * R.uniform(-0.14, 0.14)
            dy = h * R.uniform(-0.13, 0.13)
            H = h * R.uniform(0.66, 1)
            line(
                [(dx * 0.1, dy * 0.1, h * 0.22), (dx * 0.45, dy * 0.45, H * 0.6), (dx, dy, H)],
                0.006 * h,
                leaves[1],
            )
            for j in range(9):
                a = i * 0.98 + j * 2.4
                t = (j + 1) / 9
                stem = Vector((dx * t, dy * t, h * 0.30 + (H - h * 0.30) * t))
                length = h * R.uniform(0.129, 0.203)
                dx1 = Vector((cos(a), sin(a), 0)) * length
                dy1 = Vector((-sin(a), cos(a), 0)) * length * 0.32
                v = []
                f = []
                for k in range(8):
                    b = k / 7
                    w = sin(pi * b) ** 0.78
                    for l in [-1, 0, 1]:
                        v.append(
                            stem
                            + dx1 * b
                            + dy1 * l * w
                            + Vector((0, 0, length * (0.44 * sin(b * 2.8) + 0.17 * b - 0.115 * w * abs(l))))
                        )
                    if k:
                        for l in (0, 1):
                            u = (k - 1) * 3 + l
                            f.append((u, u + 3, u + 4, u + 1))
                mesh("Leaf", v, f, flat, R.choice(leaves), smooth=True)


def cup(p, m, r=0.049):
    with Assembly("Coffee", p):
        cyl((0, 0, 0.006), r * 1.65, 0.012, ceramic, b=0.004)
        lathe(
            (0, 0, 0.012),
            [
                (r * 0.52, 0),
                (r * 0.65, 0.005),
                (r * 0.85, r * 0.39),
                (r, r * 1.55),
                (0.92 * r, 1.55 * r),
                (0.88 * r, 0.45 * r),
            ],
            m,
        )
        cyl((0, 0, r * 1.42), r * 0.916, r * 0.04, darkwood)
        loop((0, 0, 0.012 + 1.55 * r), r * 0.98, r * 0.98, brass, 0.0013)
        loop((r, 0.0, r * 0.97), r * 0.49, r * 0.51, m, r * 0.089, (X, 0, 0))


def lantern(p, R, pattern):
    # Small clipped rhombi are actual glass faces. A second layer of oxidised
    # bronze forms the grout and stays visible when the lamps go out.
    red, blue, green, turquoise, orange, rose, white, amber, ivory, navy = tiles
    F = [
        [red, orange, amber],
        [blue, turquoise, navy],
        [green, turquoise, amber],
        [orange, rose, red],
        [turquoise, green, blue],
    ][pattern]
    ms = [m.copy() for m in [F[0], F[1], F[2], white, amber, ivory]] + [metal]
    lampsets.append(ms[:-1])
    with Assembly("Ottoman pendant", p) as g:
        g.scale = (R, R, R)

        def vertex(i, j, factor=1.0):
            a = tau * (i + 1) / 64
            b = j * pi / 24.0
            return (cos(a) * cos(b) * factor, sin(a) * cos(b) * factor, 0.84 * sin(b) * factor)

        v = []
        f = []
        ids = []
        for j in range(-9, 10):
            for i in range(j % 2, 64, 2):
                xx = abs((i + 8) % 16 - 8)
                yy = abs(j)
                if yy > 7:
                    c = 2 if xx % 4 < 2 else 4
                elif yy == 7:
                    c = 0
                elif yy == 6:
                    c = 5
                elif xx + yy == 0:
                    c = 3
                elif xx + yy <= 2:
                    c = 1
                elif xx + yy <= 4:
                    c = 0 if xx * yy == 0 else 1
                elif xx * yy == 0:
                    c = 0
                elif xx + yy == 6:
                    c = 2 if xx == yy else 0
                elif xx == 8 and yy < 4:
                    c = 1
                elif xx == 7 and yy == 3:
                    c = 0
                elif yy == 5:
                    c = 4
                else:
                    c = 3 if (i + j) % 4 == 0 else 5
                k = len(v)
                v.extend(
                    [vertex(i + u * 0.93, j + w * 0.93) for u, w in ((-1, 0), (0, -1), (1, 0), (0, 1))]
                )
                v.append(vertex(i, j, 1.018))
                for t in range(4):
                    f.append((k + t, k + (t + 1) % 4, k + 4))
                    ids.append(c)
        tess = mesh("Hand-set lozenges", v, f, flat, ms)
        tess.data.polygons.foreach_set("material_index", ids)
        tess.visible_diffuse = False
        tess.visible_glossy = False
        oval(flat, (0.982, 0.982, 0.826), metal, n=48)
        for sign in (-1, 1):
            with Assembly("Filigree", flat, (pi if sign < 0 else 0, 0, 0)):
                lathe(
                    flat,
                    [
                        (0.5, 0.715),
                        (0.53, 0.755),
                        (0.54, 0.79),
                        (0.49, 0.83),
                        (0.455, 0.84),
                        (0.4, 0.96),
                        (0.28, 1.035),
                        (0.25, 1.09),
                        (0.15, 1.12),
                        (0.12, 1.2),
                    ],
                    metal,
                )
                for z, r, t in [
                    (0.746, 0.52, 0.027),
                    (0.824, 0.5, 0.015),
                    (0.865, 0.439, 0.021),
                    (1.035, 0.28, 0.022),
                    (1.08, 0.252, 0.015),
                    (1.18, 0.125, 0.022),
                ]:
                    loop((0, 0, z), r, r, brass, t)
                for i in range(18):
                    a = i * tau / 18
                    oval(
                        (cos(a) * 0.407, sin(a) * 0.407, 0.925),
                        (0.025, 0.05, 0.052),
                        black,
                        (0, -0.45, a),
                        n=8,
                    )
                oval((0, 0, 1.24), (0.135, 0.135, 0.154), brass, n=12)
        lathe(
            flat,
            [(0.023, -1.77), (0.088, -1.6), (0.12, -1.52), (0.08, -1.465), (0.046, -1.36)],
            metal,
            n=12,
        )
        loop((0, 0, -1.52), 0.122, 0.122, brass, 0.017)
        for i in range(24):
            z = 1.41 + i * 0.195
            if z * R + p[2] > 4.64:
                break
            loop((0, 0, z), 0.073, 0.136, metal, 0.021, (X, 0, (i % 2) * X + 0.3), n=12)
    # Point proxies avoid noise from hundreds of tiny mesh lights.
    bulb = light((p[0], p[1], p[2] - R * 1.85), 7 * R / 0.15, "ffbc72", R * 0.7)
    bulbs.append((bulb, bulb.energy))


def lamps():
    global tiles, bulbs, lampsets
    tiles = []
    bulbs = []
    lampsets = []
    for color in [
        "d81510",
        "0243d0",
        "528e0e",
        "00968a",
        "ff7511",
        "d82c4a",
        "ffe5a2",
        "ffb339",
        "ffdc7b",
        "292271",
    ]:
        m = mat("Glass • " + color, color, 0.18, 0.08, emit=2)
        tiles.append(m)
    for args in [
        ((-0.31, -2.87, 2.47), 0.18, 0),
        ((0.085, -2.60, 2.79), 0.176, 1),
        ((0.51, -2.37, 2.54), 0.139, 2),
        ((-0.985, -1.80, 2.58), 0.14, 1),
        ((-0.795, -2.39, 2.96), 0.148, 4),
        ((0.92, -2.02, 2.98), 0.185, 3),
        ((-0.39, -0.17, 2.96), 0.155, 3),
        ((-0.22, 0.74, 3.53), 0.188, 2),
        ((0.756, -0.58, 2.71), 0.126, 0),
        ((1.47, -0.03, 2.84), 0.158, 3),
        ((-1.245, 0.59, 3.105), 0.156, 4),
        ((-1.406, 0.435, 2.69), 0.115, 1),
        ((0.23, -0.70, 2.60), 0.114, 4),
        ((1.6, 1.15, 3.52), 0.152, 1),
        ((-1.89, 0.25, 3.42), 0.18, 3),
    ]:
        lantern(*args)


def walls():
    # Back feature wall and recessed city window.
    block((-0.78, 2.51, 2.185), (4.48, 0.16, 4.37), plaster)
    block((2.84, 2.51, 2.185), (0.36, 0.16, 4.37), plaster)
    block((2.06, 2.51, 0.31), (1.2, 0.16, 0.62), plaster)
    block((2.06, 2.51, 3.86), (1.2, 0.16, 1.02), plaster)
    block((3.09, -1, 2.18), (0.14, 7.1, 4.36), plaster)
    block((0, -1, 4.4), (6.2, 7.3, 0.1), darkwood)
    block((-3.1, -1, 0.52), (0.14, 7.1, 1.04), darkwood)
    block((-3.1, -1, 3.91), (0.14, 7.1, 0.94), plaster)
    for y in (-3.9, -2.9, -1.9, -0.9, 0.1, 1.1, 2.1):
        block((-3.08, y, 2.3), (0.14, 0.08, 2.5), darkwood)
    block((-3.1, -1, 2.54), (0.14, 7.1, 0.074), darkwood)
    for z in (0.61, 0.86, 2.74, 3.36):
        block((2.06, 2.387, z), (1.42, 0.154, 0.084), darkwood, 0.008)
    block((2.06, 2.292, 0.636), (1.52, 0.3, 0.064), oak, 0.01)
    for x in (1.45, 2.67):
        block((x, 2.394, 1.98), (0.109, 0.17, 2.78), darkwood, 0.007)
    block((2.08, 2.411, 3.04), (0.044, 0.09, 0.59), walnut)
    for z in (0.17, 0.81):
        block((-0.76, 2.366, z), (4.53, 0.1, 0.052), darkwood, 0.006)
    block((-0.772, 2.399, 0.43), (4.476, 0.06, 0.86), walnut, 0.004)
    for i in range(20):
        block((1.408 - 0.23 * i, 2.36, 0.415), (0.026, 0.044, 0.817), darkwood, 0.005)
    for i in range(30):
        block((0, 2.36 - 0.252 * i, -0.048), (6.2, 0.249, 0.093), choice([oak, walnut, walnut]), 0.002)
    # Projected sunlight entering the side panes.
    d = bpy.data.lights.new("Sunlight", "SUN")
    d.angle = 0.029
    sun = obj("Sunlight", d)
    sun.rotation_euler = Vector((1, 0.54, -0.508)).to_track_quat("-Z", "Y").to_euler()
    lights["Sunlight"] = d
    light((-3.43, -0.55, 2.8), 150, "fbcfa6", 3.4, (0, 1, 0.78), "West Window")
    light((2.07, 2.85, 2.23), 180, "fff0d2", 1.91, (-0.8, -1.2, 0.48), "North Window")
    light((-0.37, -3.11, 3.03), 150, "fffafa", 3.4, (0, 0.56, 0.86), "Bounce")
    light((0.18, 1.05, 2.96), 55, "ffa153", 1.8, (0.05, 2.4, 1.77), "Cove")


def outside():
    global sky, lit, drizzle, outcity
    sky = mat("City sky", "aecfed", emit=0.85)
    lit = mat("Apartment lights", "ffce90", emit=0.8)
    block((0, 9, 3.6), (16, 0.1, 8.5), sky)
    block((-7.0, -1, 3), (0.1, 16, 12), sky).visible_shadow = False
    outcity = []
    for i in range(9):
        m = mat(
            "Distant roof " + str(i),
            choice(["6b819b", "c29585", "b69786", "95a7bd", "a7968e", "787681", "999ba6"]),
            emit=0.51,
        )
        outcity.append(m)
        x = 1.18 + 0.67 * i
        H = rr(1.42, 3.02)
        y = rr(5.65, 7.84)
        block((x, y, H * 0.5), (0.72, 0.9, H), m, 0.01)
        block((x + 0.08, y, H + 0.14), (0.34, 0.48, 0.28), m)
        for j in range(6):
            for k in (-1, 0, 1):
                block(
                    (x + 0.19 * k, y - 0.458, H - 0.23 - j * 0.253),
                    (0.118, 0.023, 0.123),
                    lit if rr(0, 1) > 0.45 else blue,
                )
        if i % 2 == 0:
            cyl((x, y, H + 0.44), 0.016, 0.5, black)
            block((x, y, H + 0.616), (0.308, 0.02, 0.018), black)
    drizzle = []
    wet = mat("Wet pane", "b6d4f4", 0.24, 0.1, emit=0.56)
    for i in range(173):
        x = rr(1.49, 2.63)
        z = rr(0.75, 3.325)
        length = 0.14 * (rr(0, 1) ** 3)
        drizzle.append(line([(x, 2.472, z), (x - 0.008, 2.472, z - length)], rr(0.0007, 0.0031), wet))
        if i % 4 == 1:
            drizzle.append(oval((x - 0.008, 2.47, z - length), (0.008, 0.003, 0.012), wet, n=8))


def sofa(p, rot=0):
    with Assembly("Olive velvet", p, (0, 0, rot)):
        for x in (-1.177, 1.177):
            for y in (-0.41, 0.41):
                block((x, y, 0.123), (0.105, 0.106, 0.232), darkwood, 0.015)
            block((x, 0, 0.43), (0.18, 1.03, 0.504), velvet, 0.064, n=5)
            block((x, 0, 0.298), (0.186, 1.038, 0.042), darkwood, 0.01)
        block((0, 0, 0.236), (2.45, 1.02, 0.167), darkwood, 0.035)
        block((0, 0.383, 0.612), (2.46, 0.252, 0.694), velvet, 0.047, (-0.082, 0, 0))
        for x in (-0.718, 0, 0.718):
            block((x, -0.061, 0.387), (0.711, 0.911, 0.228), velvet, 0.063, n=5)
            block((x, 0.286, 0.705), (0.72, 0.247, 0.593), velvet, 0.077, (-0.168, 0, 0), n=5)
            line([(x - 0.305, -0.512, 0.379), (x + 0.305, -0.512, 0.379)], 0.004, olive)
            for d in (-0.174, 0.174):
                oval((x + d, 0.155, 0.737), (0.02, 0.027, 0.021), olive)
        for i, (x, m) in enumerate([(-0.80, cushion), (0.74, cushion), (-0.549, terracotta)]):
            z = 0.691
            with Assembly(
                "Handstitched",
                (x, (-0.145 if i == 2 else -0.029), z),
                (-0.225, (-1 if i else 1) * 0.244, 0.17 if i else -0.22),
            ):
                block(flat, (0.446, 0.193, 0.426), m, 0.087, n=6)
                band = []
                for j in range(36):
                    a = tau * j / 36
                    band.append(
                        (
                            0.218 * math.copysign(abs(cos(a)) ** 0.36, cos(a)),
                            0,
                            0.208 * math.copysign(abs(sin(a)) ** 0.36, sin(a)),
                        )
                    )
                line(band, 0.005, paper, True)
                if i == 2:
                    for x1 in (-0.138, 0, 0.138):
                        line(
                            [
                                (x1 - 0.052, -0.097, 0.104),
                                (x1 + 0.052, -0.097, 0.104),
                                (x1 + 0.052, -0.097, -0.104),
                                (x1 - 0.052, -0.097, -0.104),
                            ],
                            0.003,
                            paper,
                            True,
                        )


def art():
    with Assembly("Orange above the hills", (-1.025, 2.362, 1.887)):
        block(flat, (0.847, 0.065, 1.26), darkwood, 0.015)
        block((0, -0.037, 0), (0.788, 0.014, 1.198), cream)
        block((0, -0.046, 0), (0.645, 0.009, 0.987), paper)
        cyl((-0.058, -0.054, 0.213), 0.157, 0.009, terra, (X, 0, 0), 48)
        for i, (x, z, m) in enumerate(
            [
                (0.091, -0.045, mustard),
                (-0.16, -0.17, bottle),
                (0.176, -0.212, teal),
                (-0.145, -0.304, blue),
                (0, -0.43, darkwood),
            ]
        ):
            y = -0.061 - 0.005 * i
            v = [(-0.32, y, -0.492), (0.32, y, -0.492)]
            for j in range(31):
                u = 0.32 - j * 0.64 / 30
                v.append((u, y, z + 0.093 * cos((u - x) * 6.7)))
            mesh("Hill", v, [tuple(range(len(v)))], flat, m)
        text("T O U S U", (0, -0.046, -0.546), 0.041, ink, (X, 0, 0), 1)
    block((0.211, 2.271, 2.15), (1.342, 0.243, 0.048), walnut, 0.009)
    for x in (-0.246, 0.697):
        block((x, 2.337, 2.054), (0.05, 0.145, 0.156), darkwood, 0.006)
    for i, x in enumerate((-0.317, 0.091, 0.62)):
        plant((x, 2.258, 2.17), [0.446, 0.31, 0.476][i], 0.108, [terra, ceramic, bottle][i], i + 4)
        for k in range(2):
            v = []
            for j in range(11):
                z = 2.21 - j * 0.042 * (i * 0.29 + 0.78)
                u = x - 0.078 + 0.16 * k + 0.039 * sin(j * 0.72 + k)
                y = 2.11 + 0.01 * cos(j * 0.25)
                v.append((u, y, z))
                side = 1 if j % 2 == 0 else -1
                oval(
                    (u + 0.022 * side, y - 0.03, z),
                    (0.023, 0.009, 0.038),
                    choice(leaves),
                    (0, -0.58 * side, 0),
                    n=10,
                )
            line(v, 0.0043, leaves[1])


def carpet():
    with Assembly("Kilim", (0, 0.135, 0.006)):
        rust = mat("Kilim madder", "632530", 0.98, 0, ("a65140", (30, 32, 6)))
        kilim = mat("Kilim indigo", "202738", 1, 0, ("41444f", (32, 32, 8)))
        kilim2 = mat("Kilim flax", "b37947", 1)
        block(flat, (3.469, 2.413, 0.018), rust, 0.008)
        for i, t in enumerate([0.024, 0.045, 0.14, 0.165, 0.19]):
            x = 1.731 - t
            y = 1.20 - t
            line(
                [(-x, y, 0.011), (x, y, 0.011), (x, -y, 0.011), (-x, -y, 0.011)],
                0.005 if i != 1 else 0.009,
                kilim2 if i % 2 == 0 else kilim,
                True,
            )
        for side in [-1, 1]:
            for i in range(22):
                x = -1.57 + 0.149 * i
                block(
                    (x, 1.107 * side, 0.011),
                    (0.065, 0.065, 0.008),
                    kilim if i % 2 else kilim2,
                    0,
                    (0, 0, 0.785),
                )
            for i in range(14):
                block(
                    (1.642 * side, 0.965 - 0.149 * i, 0.011),
                    (0.065, 0.065, 0.008),
                    kilim if i % 2 else kilim2,
                    0,
                    (0, 0, 0.785),
                )
            for i in range(68):
                line(
                    [(1.733 * side, i * 0.034 - 1.16, 0), (rr(1.77, 1.815) * side, i * 0.034 - 1.16, 0.0)],
                    0.009,
                    paper,
                )
        for i in range(7):
            for j in range(4):
                x = -1.284 + i * 0.427
                y = -0.685 + j * 0.457
                for r, m in [(0.19, kilim), (0.138, rust), (0.089, kilim2), (0.048, kilim)]:
                    line(
                        [(x - r, y, 0.013), (x, y + r, 0.013), (x + r, y, 0.013), (x, y - r, 0.013)],
                        0.008,
                        m,
                        True,
                    )


def table(p, size=(1.38, 0.738), a=0):
    with Assembly("Low tables", p, (0, 0, a)):
        w, d = size
        for x in [-w * 0.427, w * 0.427]:
            for y in [-d * 0.38, d * 0.38]:
                block((x, y, 0.214), (0.093, 0.093, 0.4), darkwood, 0.012)
        block((0, 0, 0.216), (w - 0.17, d - 0.16, 0.036), walnut, 0.01)
        block((0, 0, 0.396), (w - 0.11, d - 0.09, 0.084), darkwood, 0.014)
        block((0, 0, 0.46), (w, d, 0.067), oak, 0.012)
        plant((-0.063, 0.126, 0.4935), 0.258, 0.067, ceramic)
        cup((0.25, -0.005, 0.4935), bottle)
        block((-0.285, -0.124, 0.501), (0.214, 0.142, 0.015), mustard, 0.004, (0, 0, 0.09))
        block((-0.285, -0.124, 0.515), (0.202, 0.136, 0.013), cream, 0.003, (0, 0, 0.09))
        block((-0.285, -0.124, 0.523), (0.212, 0.142, 0.004), red, 0.002, (0, 0, 0.09))


def street_sign(p):
    with Assembly("A-board • tonari", p, (0, 0, -0.29)):
        for s in [-1, 1]:
            for flip in (-1, 1):
                block(
                    (s * 0.267, 0.164 * flip, 0.508),
                    (0.044, 0.044, 1.051),
                    oak,
                    0.006,
                    (flip * 0.266, 0, 0),
                )
            cyl((s * 0.27, 0, 0.992), 0.025, 0.048, brass, (0, X, 0))
        for z in [0.18, 0.936]:
            block((0, -0.298 + 0.26 * z, z), (0.54, 0.045, 0.049), oak, 0.006, (-0.253, 0, 0))
        with Assembly("Blackboard", (0, -0.157, 0.557), (-0.254, 0, 0)):
            block(flat, (0.515, 0.036, 0.72), teal, 0.004)
            for s in [-1, 1]:
                block((0.224 * s, -0.02, 0), (0.005, 0.004, 0.642), paper)
                block((0, -0.02, 0.32 * s), (0.45, 0.004, 0.005), paper)
            text("tonari", (0, -0.023, 0.135), 0.192, cream, (X, 0, 0))
            text("C A F É", (0, -0.023, 0.036), 0.061, paper, (X, 0, 0), 1)
            loop((0, -0.024, -0.142), 0.1, 0.1, mustard, 0.005, (X, 0, 0))
            for x in [-0.042, 0, 0.042]:
                line(
                    [(x + 0.015 * sin(i * 0.43), -0.024, -0.19 + i * 0.0066) for i in range(17)],
                    0.004,
                    paper,
                )


def bottles(p):
    with Assembly("Flavour library", p, (0, 0, 0.26)):
        block((0, 0.136, 1.26), (0.924, 0.045, 2.52), darkwood, 0.003)
        for i in [-1, 1]:
            block((i * 0.469, 0, 1.25), (0.06, 0.324, 2.5), walnut, 0.01)
        for j in range(8):
            z = 0.82 + 0.237 * j
            block((0, 0, z), (0.93, 0.313, 0.044), walnut, 0.003)
            if j == 7:
                break
            for k in range(6):
                x = -0.359 + 0.143 * k
                m = choice([darkwood, teal, red, blue, greenjar])
                cyl((x, -0.028, z + 0.094), 0.063, 0.14, m, b=0.006)
                cyl((x, -0.028, z + 0.166), 0.067, 0.022, brass, b=0.003)
                cyl((x, -0.028, z + 0.089), 0.064, 0.074, paper)
                cyl((x, -0.092, z + 0.089), 0.023, 0.004, m, (X, 0, 0))
        block((0, -0.073, 0.398), (0.911, 0.164, 0.777), darkwood, 0.009)


def register():
    with Assembly("Counter", (-0.055, -3.652, 0)):
        block((0, 0, 0.402), (2.5, 0.715, 0.804), darkwood, 0.014)
        block((0, 0, 0.827), (2.716, 0.848, 0.101), walnut, 0.018)
        block((0, 0, 0.792), (2.721, 0.85, 0.015), brass, 0.005)
        block((0, -0.4, 0.873), (2.703, 0.036, 0.034), oak, 0.004)
        for x in [-1, 1]:
            block((x * 0.51, -0.359, 0.368), (0.975, 0.043, 0.6), walnut, 0.014)
            block((x * 0.51, -0.388, 0.368), (0.864, 0.02, 0.494), darkwood, 0.01)
        # Ledger tray and handwritten receipts.
        with Assembly("Bill holder", (0.298, -0.068, 0.885), (0, 0, -0.295)):
            block(flat, (0.302, 0.351, 0.018), darkwood, 0.009)
            for s in [-1, 1]:
                block((0.141 * s, 0, 0.027), (0.016, 0.352, 0.041), oak, 0.004)
                block((0, 0.17 * s, 0.027), (0.286, 0.014, 0.041), oak, 0.004)
            for i in range(3):
                with Assembly(
                    "Slip", (rr(-0.022, 0.022), 0.016, 0.011 + i * 0.0025), (0, 0, rr(-0.12, 0.129))
                ):
                    block(flat, (0.14, 0.236, 0.002), cream)
                    text("tonari", (0, 0.079, 0.0015), 0.035, ink)
                    text("ORDER", (0, 0.048, 0.0015), 0.01, ink, flat, 1)
                    for j in range(8):
                        block((-0.008, 0.033 - 0.014 * j, 0.0015), (0.084, 0.001, 0.0005), ink)
            cyl((0.109, 0.009, 0.02), 0.007, 0.142, teal, (X, 0, 0.039))
        with Assembly("Receipt printer", (-0.463, 0.024, 0.878), (0, 0, -0.13)):
            block((0, 0, 0.092), (0.529, 0.405, 0.179), ink, 0.024)
            block((0, -0.199, 0.082), (0.488, 0.024, 0.117), black, 0.011)
            block((0, -0.213, 0.095), (0.365, 0.01, 0.02), metal, 0.003)
            block((0, 0.118, 0.24), (0.27, 0.134, 0.135), dark, 0.013)
            block((0, 0.126, 0.346), (0.467, 0.052, 0.265), black, 0.015, (-0.136, 0, 0))
            block((0, 0.1, 0.346), (0.423, 0.018, 0.226), teal, 0.008, (-0.136, 0, 0))
            text("tonari", (0, 0.089, 0.346), 0.12, paper, (X - 0.136, 0, 0))
            for i in range(7):
                for j in range(3):
                    block(
                        (i * 0.051 - 0.143, -0.145 + 0.051 * j, 0.187),
                        (0.044, 0.041, 0.014),
                        mustard if i == 6 else ceramic,
                        0.003,
                    )
        with Assembly("Call bell", (-0.127, -0.109, 0.878)):
            cyl((0, 0, 0.016), 0.104, 0.032, black, b=0.007)
            lathe(
                flat,
                [
                    (0.09, 0.025),
                    (0.09, 0.046),
                    (0.082, 0.079),
                    (0.064, 0.094),
                    (0.042, 0.106),
                    (0.014, 0.111),
                ],
                brass,
            )
            cyl((0, 0, 0.123), 0.009, 0.036, metal)
            oval((0, 0, 0.14), (0.024, 0.024, 0.009), brass)
            loop((0, 0, 0.043), 0.09, 0.09, metal, 0.0034)
        plant((0.658, 0.131, 0.88), 0.533, 0.139, terra, 13)
        block((-0.012, 0.19, 0.886), (0.198, 0.198, 0.016), darkwood, 0.008, (0, 0, -0.24))
        cup((-0.012, 0.19, 0.894), ceramic, 0.058)
    with Assembly("Inlaid counter mark", (0, -4.057, 0.4)):
        text("tonari", (0, -0.004, 0), 0.292, brass, (X, 0, 0))
        text("C A F É    &    S H I S H A", (0, -0.006, -0.121), 0.029, brass, (X, 0, 0), 1)


def lounge():
    global terracotta, greenjar, velvet, cushion, olive
    reset()
    palette()
    terracotta = mat("Apricot linen", "c35e36", 0.96, 0, ("dc8154", (35, 2, 30)))
    greenjar = mat("Green apothecary glass", "284437", 0.19)
    velvet = mat("Forest velvet", "244039", 0.83, 0, ("557257", (16, 10, 9)))
    cushion = mat("Golden linen", "be7646", 0.95, 0, ("e6ac5a", (30, 5, 28)))
    olive = mat("Piping", "84a46c")
    walls()
    outside()
    lamps()
    art()
    sofa((-0.116, 1.743, 0))
    sofa((-2.195, 0.448, 0), X)
    sofa((2.542, 0.148, 0), -X)
    plant((-1.782, 1.976, 0), 2.117, 0.239, terra)
    plant((1.316, 2.059, 0), 0.846, 0.219, bottle)
    carpet()
    table((-0.12, 0.502, 0.0))
    table((-0.921, -0.793, 0), (1.335, 0.739), X)
    table((1.449, -0.035, 0.0), (0.96, 0.58), X)
    street_sign((0.983, -0.852, 0.025))
    bottles((-1.51, -2.088, 0))
    register()
    for name in names:
        if not name.startswith("tonari-"):
            continue
        mode = name[7:]
        phase = 1 if mode == "lit1" else 2 if mode == "lit2" else 3
        if phase < 3:
            mode = "night"
        counter = mode == "counter"
        if counter:
            mode = "night"
        close = mode == "lamp"
        camera((0.055, -5.04, 1.795), (0.024, 0.832, 1.144), 29, 3.6)
        if counter:
            camera((0.67, -5.21, 1.66), (-0.303, -3.51, 1.18), 35, 2.2)
        if close:
            camera((-0.17, -4.287, 2.383), (-0.31, -2.87, 2.461), 55, 3.1)
        # Sun power, ambient, left/right/fill watts, lamp multiplier, view exposure.
        preset = {
            "day": (3.8, "fff4dc", "dfebff", 0.23, 255, 186, 158, 18, 0.43, -0.16, "abd8ff", 1.7),
            "dusk": (5.1, "ffb267", "ffca9c", 0.12, 131, 114, 82, 27, 0.68, -0.18, "ffcba7", 1.95),
            "night": (0, "000000", "5387bc", 0.075, 73, 48, 59, 34, 1.05, -0.21, "153275", 0.62),
            "closed": (0, "000000", "648bcc", 0.075, 37, 60, 18, 0, 0, 0.29, "173973", 0.45),
            "rain": (0, "000000", "86bce4", 0.276, 131, 212, 44, 27, 0.81, 0.1, "94c7e8", 1.14),
            "lamp": (0, "000000", "365684", 0.12, 32, 52, 43, 21, 1.34, -0.14, "102344", 0.63),
        }
        sw, st, ambient, ambi, l, r, a, k, strength, ex, skycol, skyval = preset[mode]
        lights["Sunlight"].color = rgb(st)
        lights["Sunlight"].energy = sw
        wbg.inputs[0].default_value = (*rgb(ambient), 1)
        wbg.inputs[1].default_value = ambi
        for nm, pw in zip(["West Window", "North Window", "Bounce", "Cove"], [l, r, a, k]):
            lights[nm].energy = pw
        darktime = mode in ("night", "closed", "rain", "lamp")
        lights["West Window"].color = rgb("7da6eb" if darktime else "ffdcaf")
        lights["North Window"].color = rgb("80b7ff" if darktime else "ffdfc1")
        lights["Bounce"].color = rgb(
            "6d94d2" if mode == "closed" else "ffcf99" if mode != "day" else "fff1da"
        )
        for ob in drizzle:
            ob.hide_render = mode != "rain"
        if phase < 3:
            lights["Bounce"].energy = 25 + (phase - 1) * 16
            lights["Cove"].energy = 12 * phase
        for index, ((lgt, original), groupmats) in enumerate(zip(bulbs, lampsets)):
            c = 0 if index < [0, 10, 5, 0][phase] else strength
            lgt.energy = original * c
            for j, m in enumerate(groupmats):
                bs = m.node_tree.nodes["Principled BSDF"]
                bs.inputs["Emission Strength"].default_value = (1.7 if j >= 3 else 0.37) * c
        for m in [sky, lit, *outcity]:
            bs = m.node_tree.nodes["Principled BSDF"]
            if m == sky:
                bs.inputs["Emission Color"].default_value = (*rgb(skycol), 1)
                bs.inputs["Emission Strength"].default_value = skyval
            elif m == lit:
                bs.inputs["Emission Strength"].default_value = 1.18 if darktime else 0.5
            else:
                bs.inputs["Emission Strength"].default_value = (0.051 if darktime else 0.68) * skyval
        sc.view_settings.exposure = ex
        if mode == "dusk":
            save("tonari")
        render(name)


# ---- The night desk. Keep the same stationery in each still. ----
def angled_arm(start, end, r, m):
    a = Vector(start)
    b = Vector(end)
    return cyl((a + b) * 0.5, r, (b - a).length, m, (b - a).to_track_quat("Z", "Y").to_euler(), b=0.0008)


def task_lamp(p):
    with Assembly("Desk light", p):
        lathe(
            flat,
            [(0.083, 0), (0.083, 0.013), (0.073, 0.019), (0.052, 0.023), (0.031, 0.024), (0.027, 0.027)],
            black,
        )
        loop((0, 0, 0.009), 0.083, 0.083, brass, 0.0012)
        cyl((0.032, -0.045, 0.023), 0.008, 0.006, brass, b=0.001)
        a = (0, 0, 0.024)
        b = (-0.066, 0.019, 0.234)
        c = (0.077, 0.022, 0.43)
        d = (0.101, -0.011, 0.414)
        for start, end in [(a, b), (b, c), (c, d)]:
            angled_arm(start, end, 0.008, black)
        for i in [a, b, c]:
            cyl(i, 0.014, 0.028, metal, (X, 0, 0), b=0.002)
            cyl((i[0], i[1] - 0.016, i[2]), 0.008, 0.006, brass, (X, 0, 0), b=0.002)
        line(
            [
                (-0.025, 0.012, 0.018),
                (-0.052, 0.0, 0.073),
                (-0.066, 0.0, 0.17),
                (-0.079, 0.01, 0.249),
                (-0.055, 0.021, 0.294),
                (0.045, 0.012, 0.433),
                (0.081, 0.019, 0.458),
                (0.105, 0.011, 0.453),
                (0.11, -0.003, 0.418),
            ],
            0.0025,
            ink,
        )
        with Assembly("Shade", d, (-0.477, -0.487, -0.031)):
            lathe(
                flat,
                [
                    (0.092, -0.1),
                    (0.091, -0.087),
                    (0.075, -0.048),
                    (0.056, -0.017),
                    (0.038, 0),
                    (0.033, 0.001),
                    (0.031, 0.035),
                    (0.03, 0.039),
                    (0.017, 0.044),
                ],
                black,
                48,
            )
            for z in [0.007, 0.014, 0.021, 0.028]:
                loop((0, 0, z), 0.031, 0.031, metal, 0.0015)
            loop((0, 0, -0.099), 0.091, 0.091, brass, 0.002)
            halo = mat("Light bulb", "ffe2a5", emit=5.7)
            cyl((0, 0, -0.101), 0.089, 0.003, halo)
            light((0, 0, -0.116), 3.9, "ffbe77", 0.137, (0.004, 0.002, -0.5), "Task")
            light((0, 0, -0.125), 0.61, "ffb655", 0.052, name="Spill")


def stationery():
    # Brass-rimmed pencil pot, individual coloured pencils.
    with Assembly("Pencil cup", (0.263, 0.151, 0.0)):
        lathe(
            flat,
            [(0.042, 0), (0.044, 0.003), (0.045, 0.106), (0.043, 0.109), (0.04, 0.104), (0.039, 0.014)],
            black,
        )
        loop((0, 0, 0.106), 0.044, 0.044, metal, 0.0017)
        for i, ma in enumerate([mustard, dark, blue, red, ink, paper, bottle]):
            a = tau * i / 7
            with Assembly(
                "Pencil", (0.017 * cos(a), 0.017 * sin(a), 0.011), (-sin(a) * 0.196, cos(a) * 0.202, a)
            ):
                h = 0.146 + i * 0.006
                cyl((0, 0, h / 2), 0.0048, h, ma, n=6)
                lathe((0, 0, h), [(0.0048, 0), (0.0012, 0.014)], lightwood, n=6)
                lathe((0, 0, h), [(0.0012, 0.014), (0, 0.018)], ink, n=6)
    with Assembly("Pocket pen", (0.16, -0.124, 0.006), (-0.002, 0, -0.183)):
        cyl(flat, 0.0057, 0.118, teal, (X, 0, 0))
        cyl((0, 0.039, 0), 0.0062, 0.043, brass, (X, 0, 0))
        lathe((0, -0.059, 0), [(0.0057, 0), (0.001, 0.011)], brass, n=12, rot=(X, 0, 0))
        block((0, 0.045, 0.007), (0.004, 0.034, 0.0017), brass, 0.0006)


def study_notes():
    with Assembly("Practice notebook", (-0.026, -0.066, 0.001), (0, 0, -0.147)):
        block((0, 0, 0.002), (0.29, 0.22, 0.004), teal, 0.002)
        for side in [-1, 1]:
            x = side * 0.0695
            block((x, 0, 0.009), (0.135, 0.211, 0.012), paper, 0.002)
            block((x, 0, 0.015), (0.135, 0.211, 0.001), cream)
            for i in range(19):
                block((x, 0.077 - 0.009 * i, 0.0156), (0.12, 0.00035, 0.00014), glass)
            block((x - side * 0.05, 0.0, 0.0157), (0.00045, 0.18, 0.00022), terra)
        for j in range(17):
            loop((0, -0.096 + j * 0.012, 0.014), 0.007, 0.009, brass, 0.00072, (X, 0, 0), n=12)
        text("tonari", (-0.076, 0.089, 0.0162), 0.029, bottle)
        text("BLEND     01", (0.062, 0.09, 0.0162), 0.0123, bottle, flat, 2)
        for j, (flavor, col, qty) in enumerate(
            [("LEMON", mustard, "6 g"), ("MINT", leaves[2], "2 g"), ("LIME", leaves[3], "4 g")]
        ):
            y = 0.064 - 0.016 * j
            cyl((-0.113, y, 0.016), 0.0047, 0.00041, col)
            text(flavor, (-0.083, y, 0.0163), 0.011, ink, flat, 1)
            text(qty, (-0.027, y, 0.0163), 0.012, ink, flat, 2)
        for x, y, n in [(-0.068, 0.009, 3), (0.07, 0.059, 3), (0.077, -0.029, 4)]:
            for j in range(n):
                pts = []
                for i in range(rng.randint(37, 59)):
                    pts.append(
                        (
                            x - 0.043 + 0.00165 * i,
                            y - 0.009 * j + rr(-0.001, 0.002) + 0.00072 * sin(i * 0.82),
                            0.0163,
                        )
                    )
                line(pts, 0.00045, blue)
        with Assembly("Citrus study", (-0.077, -0.057, 0.0163)):
            loop(flat, 0.027, 0.027, mustard, 0.00083)
            loop(flat, 0.022, 0.022, mustard, 0.00066)
            for i in range(8):
                a = i * tau / 8
                line([(0, 0, 0.0004), (0.021 * cos(a), 0.021 * sin(a), 0.0004)], 0.00058, mustard)
            oval((0.025, 0.023, 0.0002), (0.018, 0.007, 0.00063), leaves[1], (0, 0, 0.47))
        for i, col in enumerate([mustard, red, teal, glass]):
            h = 0.012 + 0.047 * sin(i * 0.92)
            block((0.032 + i * 0.02, 0.006, 0.0161), (0.008, h, 0.0004), col)
        for j, col in enumerate([mustard, teal, red]):
            block((0.14, 0.06 - 0.032 * j, 0.008), (0.033, 0.022, 0.001), col, 0.0004)
        block((0.067, -0.118, 0.003), (0.009, 0.058, 0.001), red)


def clip(p, color):
    with Assembly("Pin", p):
        cyl((0, 0, 0.004), 0.005, 0.006, brass, b=0.001)
        oval((0, 0, 0.009), (0.007, 0.007, 0.006), color)


def taped_card(p, rot, face, color, title):
    with Assembly("Note card", p, (X, 0, rot)):
        block(flat, (0.146, 0.091, 0.0017), face, 0.0005)
        block((0, 0.044, 0.0015), (0.055, 0.018, 0.001), color, 0, (0, 0, 0.045))
        text(title, (0, 0.019, 0.0014), 0.016, ink, flat, 1)
        for j in range(4):
            line(
                [
                    (-0.055 + i * 0.002, -0.001 - 0.009 * j + rr(-0.001, 0.002), 0.002)
                    for i in range(rng.randint(30, 54))
                ],
                0.00048,
                blue,
            )


def passcard(p, title, mark, m, rot):
    with Assembly("Participant pass", p, (X, 0, 0)):
        with Assembly("Ribbons", flat, (0, 0, rot)):
            for side in (-1, 1):
                block((side * 0.023, 0.128, 0.003), (0.013, 0.144, 0.003), m, 0.0009, (0, 0, side * -0.317))
                block(
                    (side * 0.023, 0.128, 0.005),
                    (0.003, 0.144, 0.0006),
                    paper,
                    0.0001,
                    (0, 0, side * -0.317),
                )
                line(
                    [(side * 0.044, 0.193, 0.004), (side * 0.027, 0.207, 0.006), (0, 0.212, 0.006)],
                    0.006,
                    m,
                )
            clip((0, 0.211, 0.004), red)
            loop((0, 0.06, 0.004), 0.011, 0.013, brass, 0.0021)
            block(flat, (0.09, 0.115, 0.004), m, 0.002)
            block((0, 0.001, 0.0026), (0.079, 0.102, 0.001), cream, 0.00045)
            block((0, 0.033, 0.0034), (0.079, 0.039, 0.0009), m)
            text(title, (0, 0.034, 0.0045), 0.0082, cream, flat, 1)
            text("PASS", (0, -0.002, 0.0045), 0.021, ink, flat, 1)
            text(mark, (0, -0.018, 0.0045), 0.012, bottle, flat, 2)
            for i in range(24):
                block((-0.031 + 0.0026 * i, -0.034, 0.0041), (rr(0.00045, 0.002), 0.012, 0.0005), black)


def gift():
    with Assembly("Leaf-eared cat", (0.193, 0.338, 0.218), (X, 0.069, 0)):
        block(flat, (0.135, 0.147, 0.002), cream)
        block((0, 0.006, 0.0014), (0.117, 0.115, 0.0008), mat("Celadon", "bdd0b8"))
        clip((0, 0.065, 0.002), mustard)
        oval((-0.002, -0.017, 0.002), (0.023, 0.026, 0.0007), ink)
        oval((-0.008, 0.009, 0.003), (0.029, 0.025, 0.0007), dark)
        for side in [-1, 1]:
            oval(
                (-0.008 + side * 0.019, 0.033, 0.0027),
                (0.009, 0.015, 0.0007),
                leaves[1],
                (0, 0, -0.45 * side),
            )
            oval((-0.008 + side * 0.011, 0.011, 0.0038), (0.0035, 0.0043, 0.0008), mustard)
        line(
            [
                (
                    0.012 + 0.023 * sin(i * 0.35) * math.exp(-i * 0.032) + 0.001 * i,
                    -0.029 + 0.0026 * i,
                    0.0036,
                )
                for i in range(28)
            ],
            0.0028,
            ink,
        )
        text("tonari", (0, -0.059, 0.0017), 0.017, teal)
    with Assembly("Red apple charm", (0.209, -0.146, 0.014), (0, 0, 0.47)):
        loop((0, 0, 0.0), 0.015, 0.015, brass, 0.0018)
        for j in range(3):
            loop((0, -0.017 - 0.006 * j, 0), 0.0026, 0.0045, brass, 0.00094, (0, 0.77 * (j % 2), 0))
        for side in [-1, 1]:
            oval((side * 0.006, -0.05, 0.0), (0.011, 0.015, 0.0125), red, (0, 0, -0.29 * side))
        oval((0.009, -0.035, 0), (0.007, 0.003, 0.002), leaves[1], (0, 0, 0.45))
        line([(0, -0.044, 0.004), (0.001, -0.035, 0.004), (-0.003, -0.029, 0.004)], 0.0017, darkwood)


def desk():
    reset()
    palette()
    rng.seed(904)
    camera((0.044, -0.817, 0.691), (-0.004, 0.034, 0.109), 34, 4.5)
    sc.view_settings.exposure = -0.024
    wbg.inputs[0].default_value = (*rgb("a1c6f3"), 1)
    wbg.inputs[1].default_value = 0.138
    light((-0.74, 0.031, 0.59), 6.5, "96c6ff", 0.88, (0, 0.1, 0.24), "Room")
    light((0.57, -0.26, 0.53), 3.85, "a9c7ff", 0.89, (0, 0.05, 0.21), "Blue edge")
    for i in range(6):
        block((0, 0.328 - 0.13 * i, -0.023), (1.38, 0.1298, 0.046), oak, 0.0011)
    block((0, 0.425, 0.19), (2, 0.048, 2), plaster)
    block((0, -0.345, -0.083), (1.34, 0.068, 0.104), darkwood, 0.004)
    block((0, -0.153, -0.732), (2.4, 2.7, 0.031), walnut)
    block((0, 0.37, 0.315), (0.925, 0.036, 0.533), walnut, 0.008)
    cork = mat("Cork", "89553b", 0.96, 0, ("c9905c", (30, 8, 19)))
    block((0, 0.349, 0.315), (0.88, 0.011, 0.49), cork, 0.005)
    for x in [-0.405, 0.405]:
        for z in [0.095, 0.534]:
            cyl((x, 0.341, z), 0.008, 0.009, metal, (X, 0, 0))
    with Assembly("Work space", flat):
        task_lamp((-0.243, 0.185, 0.0))
        stationery()
        study_notes()
        cup((0.188, 0.032, 0.0), ceramic, 0.042)
        plant((-0.402, 0.224, 0.0), 0.347, 0.087, ceramic)
        taped_card((-0.12, 0.34, 0.431), 0.04, cream, mustard, "MIX     01")
        taped_card((0.05, 0.34, 0.446), -0.063, paper, teal, "tonari")
        for j, m in enumerate([blue, red, teal]):
            with Assembly("Study guide", (0.039, 0.227, 0.004 + 0.023 * j), (0, 0, -0.027 + 0.082 * j)):
                block((0, 0, 0.009), (0.184, 0.13, 0.019), m, 0.003)
                block((0, -0.001, 0.01), (0.176, 0.132, 0.014), paper, 0.002)
                block((-0.087, 0, 0.01), (0.012, 0.132, 0.019), m, 0.004)
        text("NOTES", (0.033, 0.227, 0.07), 0.028, paper, (0, 0, 0.126))
    start = set(sc.objects)
    passcard((0.051, 0.331, 0.158), "SMOKE CROWN CUP", "TONARI", teal, -0.061)
    taped_card((0.218, 0.337, 0.399), -0.037, cream, terra, "MIX     02")
    with Assembly("Practice cards", (-0.224, -0.061, 0.001), (0, 0, 0.122)):
        for j, m in enumerate([paper, cream, paper]):
            block((0, 0.018 * j, 0.0016 * j), (0.09, 0.134, 0.001), m, 0.0003, (0, 0, -0.074 * j))
        for j, m in enumerate([bottle, terra, blue]):
            block((-0.03, 0.066 - 0.033 * j, 0.004), (0.007, 0.016, 0.00031), m)
            for i in range(3):
                line(
                    [
                        (-0.019 + k * 0.0014, 0.071 - 0.033 * j - 0.007 * i + rr(-0.001, 0.001), 0.0042)
                        for k in range(rng.randint(23, 37))
                    ],
                    0.00054,
                    ink,
                )
    second = set(sc.objects) - start
    start = set(sc.objects)
    passcard((-0.068, 0.331, 0.157), "HAZE", "TOKYO", blue, 0.086)
    gift()
    with Assembly("Souvenir ticket", (0.104, -0.248, 0.002), (0, 0, 0.119)):
        block(flat, (0.159, 0.069, 0.0018), cream, 0.0009)
        block((-0.061, 0, 0.0013), (0.031, 0.069, 0.0007), red)
        text("DUBAI", (0.002, 0.006, 0.0016), 0.023, ink, flat, 1)
        text("GRAND SMOKE", (0.003, -0.014, 0.0016), 0.009, ink, flat, 2)
        for j in range(14):
            block((0.048 + 0.00175 * j, 0, 0.0018), (0.00075, 0.041, 0.0003), dark)
    third = set(sc.objects) - start
    save("desk")
    for n in names:
        if not n.startswith("desk-"):
            continue
        for ob in second:
            ob.hide_render = n == "desk-1"
        for ob in third:
            ob.hide_render = n != "desk-3"
        render(n)


if __name__ == "__main__":
    if any(n.startswith("tonari-") for n in names):
        lounge()
    if any(n.startswith("desk-") for n in names):
        desk()
