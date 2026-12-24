"""水煙前線 -EN:CODE- • tonari / Hajime's study.
Rebuild: blender -b -t 2 --python interiors.py -- [list of filenames without extension]
Official Blender 4.3 with OIDN, or Python 3.11 + bpy==4.3.0, numpy==1.26.4.
Environment: SIZE=720 SPP=6 PROOF=0. MODEL_ONLY=1 skips rendering.
DejaVu font folder can be configured via DEJAVU_DIR.
The blend files preserve all geometry, materials and embedded fonts.

To reproduce the in-game variants with the official bpy wheel, run:
    SIZE=720 SPP=8 python interiors.py -- tonari-lamp
    SIZE=630 SPP=4 python interiors.py -- tonari-dusk tonari-night tonari-day tonari-rain tonari-counter
    SIZE=504 SPP=3 python interiors.py -- tonari-closed tonari-lit1 tonari-lit2
    SIZE=720 SPP=5 python interiors.py -- desk-1 desk-2 desk-3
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
    sc.render.threads = int(os.getenv("RENDER_THREADS", "2"))
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 3
    sc.render.use_persistent_data = True
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 2
    sc.cycles.transparent_max_bounces = 3
    sc.cycles.sample_clamp_indirect = 5
    sc.render.resolution_x = int(os.getenv("SIZE", "720"))
    sc.render.resolution_y = round(sc.render.resolution_x * 16 / 9)
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.quality = 94 if proof else 92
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
    glow.threshold = 0.89
    glow.mix = -0.17
    out = n.new("CompositorNodeComposite")
    out.location = (240, 0)
    sc.node_tree.links.new(src.outputs["Image"], glow.inputs["Image"])
    # Optical falloff toward the edges, and the faint indigo tint of an unlit room.
    # An optical glow over the highlights keeps lights in the illustrated scene.
    grade = n.new("CompositorNodeColorBalance")
    grade.lift = (0.993, 0.996, 1.011)
    grade.gamma = (1.003, 0.996, 0.999)
    grade.gain = (1.012, 1.014, 1.0)
    sc.node_tree.links.new(glow.outputs[0], grade.inputs["Image"])
    aperture = n.new("CompositorNodeEllipseMask")
    aperture.width = 0.98
    aperture.height = 1.35
    feather = n.new("CompositorNodeBlur")
    feather.filter_type = "FAST_GAUSS"
    feather.size_x = round(sc.render.resolution_x * 0.31)
    feather.size_y = round(sc.render.resolution_y * 0.195)
    sc.node_tree.links.new(aperture.outputs[0], feather.inputs[0])
    tone = n.new("CompositorNodeMixRGB")
    tone.blend_type = "MULTIPLY"
    tone.inputs[0].default_value = 0.27
    sc.node_tree.links.new(grade.outputs[0], tone.inputs[1])
    sc.node_tree.links.new(feather.outputs[0], tone.inputs[2])
    sc.node_tree.links.new(tone.outputs[0], out.inputs[0])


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
    # Grain, brushed grain and soft varied sheen resolve at several zoom levels.
    hardwood = name in ("Walnut", "Quarter sawn oak", "Rosewood", "Beech")
    cloth = any(tag in name for tag in ("linen", "velvet", "Kilim"))
    if (
        hardwood
        or cloth
        or metal
        or name in ("Warm plaster", "Cork", "Stationery", "Ecru", "White porcelain", "Graphite")
    ):
        detail = t.nodes.new("ShaderNodeTexNoise")
        detail.location = (-790, -336)
        detail.inputs["Scale"].default_value = 8 if hardwood else 64 if metal else 92
        detail.inputs["Detail"].default_value = 4
        detail.inputs["Distortion"].default_value = 0.43
        if hardwood:
            noise.inputs["Scale"].default_value = 1.52
            noise.inputs["Distortion"].default_value = 1.37
            ramp.color_ramp.elements[0].position = 0.34
            ramp.color_ramp.elements[1].position = 0.69
            grain = t.nodes.new("ShaderNodeTexNoise")
            grain.inputs["Scale"].default_value = 6.41
            grain.inputs["Distortion"].default_value = 0.83
            t.links.new(mult.outputs[0], detail.inputs["Vector"])
            t.links.new(mult.outputs[0], grain.inputs["Vector"])
            # Each wooden object uses a slightly different cut.
            offset = t.nodes.new("ShaderNodeObjectInfo")
            detail.noise_dimensions = "4D"
            noise.noise_dimensions = "4D"
            t.links.new(offset.outputs["Random"], detail.inputs["W"])
            t.links.new(offset.outputs["Random"], noise.inputs["W"])
            knot = t.nodes.new("ShaderNodeMixRGB")
            knot.blend_type = "OVERLAY"
            knot.inputs[0].default_value = 0.73
            t.links.new(ramp.outputs[0], knot.inputs[1])
            t.links.new(grain.outputs["Fac"], knot.inputs[2])
            t.links.new(knot.outputs[0], shader.inputs["Base Color"])
            shader.inputs["Coat Weight"].default_value = 0.18
            shader.inputs["Coat Roughness"].default_value = 0.245
        if cloth:
            shader.inputs["Sheen Weight"].default_value = 0.33
            shader.inputs["Sheen Roughness"].default_value = 0.52
        if metal:
            shader.inputs["Coat Weight"].default_value = 0.08
            mottled = t.nodes.new("ShaderNodeTexNoise")
            mottled.inputs["Scale"].default_value = 5.2
            mottled.inputs["Detail"].default_value = 6
            scale = t.nodes.new("ShaderNodeMapRange")
            scale.inputs["To Min"].default_value = max(0.06, rough - 0.21)
            scale.inputs["To Max"].default_value = rough + 0.27
            t.links.new(mottled.outputs["Fac"], scale.inputs["Value"])
            t.links.new(scale.outputs[0], shader.inputs["Roughness"])
            ox = t.nodes.new("ShaderNodeValToRGB")
            ox.color_ramp.elements[0].position = 0.26
            ox.color_ramp.elements[1].position = 0.57
            ox.color_ramp.elements[0].color = (*[min(1, x * 0.28) for x in rgb(c)], 1)
            ox.color_ramp.elements[1].color = m.diffuse_color
            t.links.new(mottled.outputs["Fac"], ox.inputs[0])
            t.links.new(ox.outputs[0], shader.inputs["Base Color"])
        if name == "White porcelain":
            shader.inputs["Coat Weight"].default_value = 0.6
            shader.inputs["Coat Roughness"].default_value = 0.09
        bump = t.nodes.new("ShaderNodeBump")
        bump.location = (-341, -346)
        bump.inputs["Strength"].default_value = 0.22 if cloth else 0.13 if hardwood else 0.1
        bump.inputs["Distance"].default_value = (
            0.003 if hardwood or cloth or name == "Warm plaster" else 0.00048
        )
        t.links.new(detail.outputs["Fac"], bump.inputs["Height"])
        t.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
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
    walnut = mat("Walnut", "35211c", 0.42, 0, ("b77652", (1, 25, 6)))
    oak = mat("Quarter sawn oak", "542a1e", 0.46, 0, ("cc8956", (2, 13, 6)))
    darkwood = mat("Rosewood", "331c19", 0.46, 0, ("713b2a", (1, 13, 8)))
    lightwood = mat("Beech", "ab6c41", 0.5, 0, ("e8b880", (2, 20, 6)))
    plaster = mat("Warm plaster", "d3b094", 0.95, 0, ("f1dcc0", (3, 4, 3)))
    paper = mat("Stationery", "f1dbb1")
    cream = mat("Ecru", "fff0d2")
    dark = mat("Ebony", "30212a")
    metal = mat("Patinated bronze", "805334", 0.43, 0.76)
    brass = mat("Burnished brass", "deb476", 0.32, 0.79)
    black = mat("Black iron", "272026", 0.35, 0.54)
    ceramic = mat("White porcelain", "e8e6d9", 0.21)
    terra = mat("Fired clay", "ae5132", 0.75, 0, ("db8b55", (3, 3, 8)))
    bottle = mat("Green ceramic", "286360", 0.19)
    leaves = [mat("Sage", "87a544"), mat("Fern", "426839"), mat("Moss", "688c3f"), mat("Emerald", "23604a")]
    blue = mat("French blue", "375773")
    red = mat("Garnet", "9a382f")
    teal = mat("Deep teal", "1d4549")
    mustard = mat("Saffron", "e09836")
    glass = mat("Glazed aqua", "72a8ab", 0.21, 0.19)
    ink = mat("Graphite", "38333a", 0.81)
    mat("Crema", "a6754b", 0.5)
    mat("Roasted beans", "2d1610", 0.095)
    mat("Sterling", "d5cec4", 0.19, 0.88)
    mat("Clay glaze", "9e5441", 0.2)
    mat("Chestnut binding", "6e4034", 0.58, 0, ("9e6755", (10, 12, 12)))
    mat("Warm candle", "ffb463", 0.35, emit=3.7)
    mat("Cotton linen", "d6b997", 0.79, 0, ("e8ddcd", (19, 27, 27)))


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
        compact = seed == 11
        spread = 0.14 if compact else 0.176
        for i in range(3 if compact else 5):
            dx = h * R.uniform(-spread, spread)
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
                length = h * (R.uniform(0.129, 0.203) if compact else R.uniform(0.128, 0.219))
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
                if not compact:
                    line([v[k * 3 + 1] for k in range(8)], 0.00098 * h, leaves[0])


def cup(p, m, r=0.049):
    with Assembly("Coffee", p):
        # Saucer, rolled lip, a ring of crema and the spoon left at an angle.
        lathe(
            flat,
            [
                (r * 0.71, 0),
                (r * 0.94, 0.003),
                (r * 1.53, 0.009),
                (r * 1.65, 0.014),
                (r * 1.64, 0.017),
                (r * 1.49, 0.015),
                (r, 0.011),
                (r * 0.6, 0.009),
            ],
            ceramic,
            48,
        )
        loop((0, 0, 0.017), r * 1.63, r * 1.63, brass, 0.0008)
        lathe(
            (0, 0, 0.009),
            [
                (r * 0.49, 0),
                (r * 0.57, 0.0005),
                (r * 0.57, 0.004),
                (r * 0.7, 0.008),
                (r * 0.89, r * 0.404),
                (r * 0.964, r * 0.727),
                (r * 0.99, r * 1.25),
                (r * 1.015, r * 1.29),
                (r * 0.973, r * 1.292),
                (r * 0.927, r * 0.48),
            ],
            m,
            48,
        )
        z = 0.009 + 1.115 * r
        cyl((0, 0, z), r * 0.949, 0.0017, materials["Roasted beans"], b=0.0005, n=48)
        line(
            [
                (
                    0.912 * r * cos(tau * i / 68),
                    0.912 * r * sin(tau * i / 68),
                    z + 0.0007 + 0.00039 * sin(1.9 * i),
                )
                for i in range(68)
            ],
            0.00127,
            materials["Crema"],
            True,
        )
        for j in range(26):
            a = 0.86 + j * 0.071
            oval(
                (r * 0.82 * cos(a), r * 0.82 * sin(a), z + 0.0009),
                (0.00092 + 0.00041 * sin(j), 0.00078, 0.00044),
                materials["Crema"],
                n=8,
            )
        loop((0, 0, 0.009 + 1.291 * r), r * 0.99, r * 0.99, brass, 0.00103)
        loop((0, 0, 0.009 + 1.167 * r), r * 0.988, r * 0.988, bottle, 0.00075)
        loop((r, 0.0, r * 0.86), r * 0.48, r * 0.455, m, r * 0.081, (X, 0, 0))
        with Assembly("Spoon", (0, -1.18 * r, 0.015), (0, 0, -0.167)):
            oval((-0.69 * r, 0, 0), (0.015, 0.009, 0.002), materials["Sterling"])
            block(
                (0.51 * r, 0, 0.002), (0.095, 0.005, 0.003), materials["Sterling"], 0.0016, (0, -0.081, 0)
            )
            oval((1.55 * r, 0, 0.005), (0.0098, 0.0044, 0.0018), materials["Sterling"])


# The diffuser, coloured glass and pierced caps are separate geometry.
# All measurements below are in multiples of the radius of the globe.
def patina(name, dark, bright, scale, rough, metalness, depth):
    m = mat(name, dark, rough, metalness, (bright, (scale, scale, scale)))
    n = m.node_tree.nodes
    link = m.node_tree.links.new
    bs = n["Principled BSDF"]
    fine = n.new("ShaderNodeTexNoise")
    fine.location = (-790, -335)
    fine.inputs["Scale"].default_value = 110
    fine.inputs["Detail"].default_value = 3.6
    fine.inputs["Distortion"].default_value = 0.39
    bump = n.new("ShaderNodeBump")
    bump.location = (-330, -280)
    bump.inputs["Strength"].default_value = 0.32
    bump.inputs["Distance"].default_value = depth
    link(fine.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs[0], bs.inputs["Normal"])
    return m


def shade(name):
    # Keep the hand-cut face colour independent from the two darker bevels.
    m = mat(name, "592d1c", 0.145, 0.05, emit=1)
    n = m.node_tree.nodes
    link = m.node_tree.links.new
    bs = n["Principled BSDF"]

    def node(kind, x, y):
        a = n.new("ShaderNode" + kind)
        a.location = (x, y)
        return a

    bs.inputs["IOR"].default_value = 1.52
    bs.inputs["Transmission Weight"].default_value = 0.27
    bs.inputs["Coat Weight"].default_value = 0.34
    bs.inputs["Coat Roughness"].default_value = 0.093
    col = node("Attribute", -1230, 200)
    col.attribute_name = "Pigment"
    tex = node("TexCoord", -1510, -165)
    variation = node("TexNoise", -1200, -130)
    variation.inputs["Scale"].default_value = 15.5
    variation.inputs["Detail"].default_value = 5.7
    variation.inputs["Distortion"].default_value = 2.25
    link(tex.outputs["Object"], variation.inputs["Vector"])
    ramp = node("ValToRGB", -965, -97)
    ramp.color_ramp.elements[0].position = 0.255
    ramp.color_ramp.elements[0].color = (0.065, 0.04, 0.035, 1)
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = (1.52, 1.17, 1.08, 1)
    link(variation.outputs["Fac"], ramp.inputs[0])
    mix = node("MixRGB", -640, 207)
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1
    link(col.outputs["Color"], mix.inputs[1])
    link(ramp.outputs[0], mix.inputs[2])
    link(mix.outputs[0], bs.inputs["Emission Color"])
    link(mix.outputs[0], bs.inputs["Base Color"])
    bump = node("Bump", -411, -245)
    bump.inputs["Distance"].default_value = 0.0016
    bump.inputs["Strength"].default_value = 0.29
    link(variation.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs[0], bs.inputs["Normal"])
    return m


def leaded_globe(pattern, glass):
    # A belt of eight-pointed flowers around the lamp. Glass marquetry in
    # the flowers, irregular seed beads between petals and around the rim.
    key = ("tesserae", pattern)
    if key in cache:
        ob = obj("Set glass • repeated motif", cache[key])
        ob.material_slots[0].link = "OBJECT"
        ob.material_slots[0].material = glass
        return ob
    source = random.Random(581 + pattern)
    jitter = source.uniform
    V = []
    F = []
    pig = []
    colours = [
        ["c50900", "ff8f0e", "56110b", "00809c", "154f6a"],
        ["0c29b6", "0ecae7", "001e98", "ffbf29", "e96512"],
        ["00754d", "38dca4", "003a4c", "ffcd3d", "b33217"],
        ["f6600a", "ffac1d", "ab1024", "0093af", "17428d"],
        ["06baca", "59eff7", "08447c", "fc5b1e", "c51e15"],
    ][pattern] + ["ffd572", "ff8709", "ffe7ae", "3c1511", "ad6215"]
    dyes = [rgb(c) for c in colours]

    def piece(a, x, y, outline, colour, bead=False):
        # The tesserae bulge independently so each facet catches the key light.
        height = jitter(0.009, 0.026) if bead else jitter(0.015, 0.023)
        hue = dyes[colour]
        light = jitter(0.35, 1.5) * (1.35 - 0.88 * abs(y) ** 1.3)
        light *= 0.37 + 0.75 * max(0, -sin(a + x)) ** 0.82
        if colour in (5, 7):
            light *= 1.06
        if colour == 0:
            light *= 0.92
        if colour in (4, 2, 8):
            light *= 0.44
        x += jitter(-0.003, 0.003)
        y += jitter(-0.003, 0.003)
        lean = jitter(-0.16, 0.16)
        skew = jitter(-0.16, 0.16)

        def point(u, v, h):
            az = a + x + u
            elev = (y + v) / 0.852
            radius = 1 + h + lean * u + skew * v
            return cos(az) * cos(elev) * radius, sin(az) * cos(elev) * radius, 0.814 * sin(elev) * radius

        start = len(V)
        count = len(outline)
        for u, v in outline:
            V.append(point(u, v, -0.003))
        for u, v in outline:
            V.append(point(u * 0.76, v * 0.76, height * 0.72))
        V.append(point(jitter(-0.004, 0.004), 0, height * (1.6 if bead else 1.27)))
        for i in range(count):
            lo = start + i
            hi = start + (i + 1) % count
            F.append((lo, hi, hi + count, lo + count))
            edge = light * jitter(0.04, 0.34)
            pig.extend((hue[0] * edge, hue[1] * edge, hue[2] * edge, 1))
            F.append((lo + count, hi + count, start + count * 2))
            value = light * jitter(0.63, 1.42)
            pig.extend((hue[0] * value, hue[1] * value, hue[2] * value, 1))

    def bead(a, x, y, rad, c):
        x += jitter(-0.005, 0.005)
        y += jitter(-0.004, 0.004)
        step = jitter(0, pi)
        b = max(0.46, cos(y / 0.852))
        pts = [(cos(i * tau / 6 + step) * rad / b, sin(i * tau / 6 + step) * rad) for i in range(6)]
        piece(a, x, y, pts, c, True)

    def gem(a, t, r, r1, r2, width, c):
        # Both pointed ends of each lozenge follow the design rays.
        def coord(u, v):
            return u * cos(t) - v * sin(t), u * sin(t) + v * cos(t)

        x, y = coord(r, 0)
        piece(a, x, y, [coord(u, v) for u, v in ((-r1, 0), (0, -width), (r2, 0), (0, width))], c)

    for section in range(5):
        a = -1.472 + section * tau / 5
        # Nested rubies, gold flame border and turquoise counterpoints.
        twist = pi / 8 if pattern in (1, 4) else 0
        bead(a, 0, 0, 0.064, 7)
        for i in range(8):
            t = i * pi / 4 + twist
            gem(a, t, 0.143, 0.076, 0.077, 0.056, 3 if i % 2 else 4)
            gem(a, t + pi / 8, 0.227, 0.069, 0.080, 0.066, 6 if i % 2 else 5)
            gem(a, t, 0.342, 0.116, 0.174, 0.108, 0)
            gem(a, t + pi / 8, 0.358, 0.052, 0.086, 0.048, 1)
            for j in [-1, 1]:
                for step in range(5):
                    u = 0.358 + 0.036 * step
                    v = j * (0.119 - 0.022 * step)
                    bead(a, u * cos(t) - v * sin(t), u * sin(t) + v * cos(t), 0.014, 6)
                for u, v in (
                    (0.126, 0.065),
                    (0.223, 0.045),
                    (0.277, 0.072),
                    (0.294, 0.102),
                    (0.426, 0.117),
                    (0.468, 0.086),
                    (0.511, 0.051),
                ):
                    bead(
                        a,
                        u * cos(t) - j * v * sin(t),
                        u * sin(t) + j * v * cos(t),
                        0.017,
                        9 if u < 0.19 else 6,
                    )
                for z in range(3):
                    u = 0.298 - 0.045 * z
                    v = j * (0.094 - 0.012 * z)
                    bead(a, u * cos(t) - v * sin(t), u * sin(t) + v * cos(t), 0.016, 2)
                for step in range(5):
                    u = 0.366 + 0.044 * step
                    v = j * (0.146 - 0.023 * step)
                    bead(a, u * cos(t) - v * sin(t), u * sin(t) + v * cos(t), 0.022, 2)
        # Fill the negative space between stars with champagne tiny glass.
        for row in range(-12, 13):
            yy = 0.050 * row
            n = round(24 * cos(yy / 0.852))
            for col in range(n):
                xx = ((col + 0.27 + 0.47 * (row % 2)) / n - 0.5) * tau / 5
                polar = math.atan2(yy, xx) - twist
                delta = abs((polar + pi / 8) % (pi / 4) - pi / 8)
                radius = (xx**2 + yy**2) ** 0.5
                if radius < 0.585 - 0.128 * (delta / (pi / 8)):
                    continue
                colour = source.choice([5, 5, 5, 6, 7, 7, 7])
                if abs(row) == 12:
                    colour = 0
                if abs(xx) > 0.54 and abs(row) < 3:
                    colour = 3
                if abs(xx) > 0.428 and 8 < abs(row) < 12:
                    colour = 1 if abs(row) % 2 else 0
                bead(a, xx, yy, jitter(0.021, 0.028), colour)
        for j in (-1, 1):
            for i in range(14):
                angle = a + tau / 5 * ((i + 0.5) / 14 - 0.5)
                for k in range(3):
                    x = angle + (0.043 if k % 2 else 0)
                    piece(
                        x,
                        0,
                        j * (0.648 + 0.059 * k),
                        [(-0.073, 0), (0, -0.046), (0.073, 0), (0, 0.046)],
                        [2, 6, 4][k],
                    )
    ob = mesh("Mosaic • glass and seed beads", V, F, flat, glass, key=key)
    field = ob.data.attributes.new("Pigment", "FLOAT_COLOR", "FACE")
    field.data.foreach_set("color", pig)
    return ob


def lamp_cap(fine):
    # Pierced cage with an exposed inner lining and raised copper leaf ribs.
    lathe(
        flat,
        [
            (0.564, 0.665),
            (0.57, 0.684),
            (0.578, 0.696),
            (0.575, 0.717),
            (0.55, 0.746),
            (0.534, 0.758),
            (0.475, 0.828),
            (0.415, 0.906),
            (0.328, 0.994),
            (0.28, 1.025),
            (0.25, 1.081),
            (0.178, 1.099),
            (0.165, 1.175),
            (0.112, 1.21),
        ],
        bronze,
        n=60,
    )
    for z, r, t in [
        (0.681, 0.569, 0.016),
        (0.719, 0.566, 0.013),
        (0.751, 0.543, 0.015),
        (0.795, 0.503, 0.008),
        (0.978, 0.351, 0.01),
        (1.015, 0.303, 0.018),
        (1.054, 0.264, 0.012),
        (1.094, 0.213, 0.021),
        (1.16, 0.166, 0.017),
        (1.194, 0.15, 0.017),
    ]:
        loop((0, 0, z), r, r, gild, t, n=48)
    for i in range(16):
        a = i * tau / 16

        def pos(u, r, z):
            return cos(a + u) * r, sin(a + u) * r, z

        oval(pos(0, 0.438, 0.876), (0.011, 0.068, 0.124), burnt, (0, -0.675, a), n=10)
        oval(pos(0, 0.45, 0.874), (0.009, 0.032, 0.066), gild, (0, -0.675, a), n=8)
        if fine:
            oval(pos(0, 0.571, 0.720), (0.018, 0.026, 0.022), burnt, n=8)
            for s in (-1, 1):
                line(
                    [
                        pos(0, 0.528, 0.781),
                        pos(0.091 * s, 0.504, 0.823),
                        pos(0.154 * s, 0.45, 0.875),
                        pos(0.121 * s, 0.405, 0.927),
                        pos(0, 0.365, 0.974),
                    ],
                    0.0105,
                    gild,
                )
                line(
                    [
                        pos(0, 0.512, 0.799),
                        pos(s * 0.059, 0.481, 0.839),
                        pos(s * 0.066, 0.44, 0.879),
                        pos(0, 0.40, 0.933),
                    ],
                    0.009,
                    bronze,
                )
        oval(pos(pi / 16, 0.575, 0.7), (0.016, 0.02, 0.017), gild, n=8)
        if fine:
            # Scallops at the brass-to-glass seam.
            line(
                [
                    pos(
                        (k - 5) * pi / 80,
                        0.586 + 0.065 * cos((k - 5) * pi / 10),
                        0.677 - 0.049 * cos((k - 5) * pi / 10),
                    )
                    for k in range(11)
                ],
                0.0105,
                bronze,
            )
            oval(pos(0, 0.648, 0.63), (0.019, 0.019, 0.024), gild, n=8)
    oval((0, 0, 1.225), (0.116, 0.116, 0.105), bronze, n=16)


def lantern(p, R, pattern):
    glass = glass_master.copy()
    wickmat = wick.copy()
    lampsets.append([glass, wickmat])
    hero = p[1] < -2.3
    with Assembly("Suspended Turkish lamp", p) as g:
        g.scale = (R, R, R)
        ob = leaded_globe(pattern, glass)
        ob.visible_diffuse = False
        diffuser = oval(flat, (0.998, 0.998, 0.812), wickmat, n=72)
        for sign in (-1, 1):
            with Assembly("Henna brass crown", flat, (pi if sign < 0 else 0, 0, 0)):
                lamp_cap(hero)
        if hero:
            for j in range(12):
                a = tau * (j + 0.25) / 12
                r = 0.54
                u = r * cos(a)
                v = r * sin(a)
                loop((u, v, -0.79), 0.023, 0.047, bronze, 0.008, (X, 0, a + X), n=12)
                oval((u, v, -0.872), (0.031, 0.031, 0.044), gild, n=10)
                oval((u, v, -0.939), (0.018, 0.018, 0.025), bronze, n=8)
        lathe(
            flat,
            [
                (0.029, -1.64),
                (0.041, -1.56),
                (0.086, -1.492),
                (0.105, -1.47),
                (0.114, -1.444),
                (0.089, -1.397),
                (0.055, -1.278),
            ],
            bronze,
            n=24,
        )
        loop((0, 0, -1.46), 0.108, 0.108, gild, 0.013)
        oval((0, 0, -1.65), (0.036, 0.036, 0.049), gild, n=12)
        loop((0, 0, 1.357), 0.082, 0.113, bronze, 0.022, (X, 0.02, 0.39), n=24)
        for i in range(30):
            z = 1.51 + i * 0.177
            if z * R + p[2] > 4.65:
                break
            loop((0, 0, z), 0.068, 0.117, bronze, 0.022, (X, 0, (i % 2) * X + 0.48 + 0.015 * i), n=18)
    bulb = light((p[0], p[1], p[2] - R * 1.84), 6.8 * R / 0.15, "ffac54", R * 0.85)
    bulbs.append((bulb, bulb.energy))


def lamps():
    global bulbs, lampsets, glass_master, bronze, gild, burnt, wick
    bulbs = []
    lampsets = []
    bronze = patina("Hammered bronze", "1a100a", "85532b", 6.4, 0.33, 0.83, 0.002)
    gild = patina("Worn gilding", "694022", "ffd57f", 11.8, 0.264, 0.76, 0.0013)
    burnt = mat("Blackened recess", "180e0a", 0.73, 0.56)
    wick = mat("Amber milk glass", "663413", 0.69, emit=0.25)
    glass_master = shade("Cobalt and ruby vitreous enamel")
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
    d.angle = 0.052
    sun = obj("Sunlight", d)
    sun.rotation_euler = Vector((1, 0.54, -0.508)).to_track_quat("-Z", "Y").to_euler()
    lights["Sunlight"] = d
    light((-3.43, -0.55, 2.8), 150, "fbcfa6", 3.4, (0, 1, 0.78), "West Window")
    light((2.07, 2.85, 2.23), 180, "fff0d2", 1.91, (-0.8, -1.2, 0.48), "North Window")
    light((-0.37, -3.11, 3.03), 150, "fffafa", 3.4, (0, 0.56, 0.86), "Bounce")
    light((0.18, 1.05, 2.96), 55, "ffac76", 1.44, (0.05, 2.4, 1.77), "Cove")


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
    wet = mat("Wet pane", "b6d4f4", 0.24, 0.1, emit=0.86)
    for i in range(173):
        x = rr(1.49, 2.63)
        z = rr(0.75, 3.325)
        length = 0.14 * (rr(0, 1) ** 3)
        drizzle.append(line([(x, 2.472, z), (x - 0.008, 2.472, z - length)], rr(0.0012, 0.0042), wet))
        if i % 4 == 1:
            drizzle.append(oval((x - 0.008, 2.47, z - length), (0.008, 0.003, 0.012), wet, n=8))


def filled_cushion(p, m, angle, embroider=False):
    size = 28

    def point(u, v, side):
        # Sewn panels pull in at mid-seam and crease toward the corners.
        puff = max(0.0, (1 - u * u) * (1 - v * v)) ** 0.549
        folds = math.exp(-6 * (1 - abs(u))) * sin(v * 31 + u * 6) + math.exp(-7 * (1 - abs(v))) * sin(
            27 * u + 8 * v
        )
        warp = 0.008 * sin(1.28 * u + 3 * v) + 0.0037 * (sin(4.73 * u + v) + cos(6 * v + 2 * u))
        x = 0.214 * u * (1 + 0.078 * v * v) + 0.0025 * sin(7 * v)
        z = 0.194 * v * (1 + 0.094 * u * u) + 0.007 * cos(7 * u) * v**4
        y = warp + side * (0.005 + 0.111 * puff + 0.025 * puff * folds)
        return (x, y, z)

    with Assembly("Feather cushion", p, angle):
        for side in (-1, 1):
            verts = []
            faces = []
            for i in range(size + 1):
                for j in range(size + 1):
                    k = len(verts)
                    verts.append(point(2 * i / size - 1, 2 * j / size - 1, side))
                    if i * j:
                        face = (k - size - 2, k - 1, k, k - size - 1)
                        faces.append(face if side == -1 else face[::-1])
            mesh("linen", verts, faces, flat, m, smooth=True)
        edge = []
        for j in range(36):
            a = j * tau / 36
            edge.append(
                point(
                    math.copysign(abs(cos(a)) ** 0.31, cos(a)),
                    math.copysign(abs(sin(a)) ** 0.31, sin(a)),
                    0,
                )
            )
        line(edge, 0.0046, materials["Cotton linen"], True)
        if embroider:
            for scale in [0.39, 0.64, 0.71]:
                points = []
                for j in range(72):
                    a = j * tau / 72
                    r = scale * (0.96 + 0.15 * cos(8 * a))
                    x, y, z = point(r * cos(a), r * sin(a), -1)
                    points.append((x, y - 0.0014, z))
                line(points, 0.0027, materials["Cotton linen"], True)
            oval((0, -0.119, 0.002), (0.011, 0.003, 0.011), mustard)


def throw():
    with Assembly("Faded throw", (0.947, -0.258, 0.52)):

        def drape(u, v):
            t = max(0, v - 0.315)
            return (
                u * 0.38 - 0.18 + 0.011 * sin(4 * v + 8 * u),
                -0.89 * min(0.285, v) - 0.038 * math.tanh(t * 12) - 0.021 * sin(24 * u + 0.3 * v),
                0.212 * max(0.0, (u - 0.79) * 4.6)
                - 0.66 * t
                + 0.016 * cos(u * 24 + 4 * v)
                + 0.002 * sin(55 * u),
            )

        v = []
        f = []
        for i in range(37):
            for j in range(49):
                u = i / 36
                w = j / 48
                k = len(v)
                v.append(drape(u, w))
                if i * j:
                    f.append((k - 50, k - 49, k, k - 1))
        mesh("Folded shawl", v, f, flat, materials["Cotton linen"], smooth=True)
        for q in (0.821, 0.853, 0.89):
            line([drape(i / 36, q) for i in range(37)], 0.0037, terra)
        for i in range(36):
            x, y, z = drape(i / 36, 1.0)
            line([(x, y, z), (x + 0.006 * sin(i), y - 0.003, z - 0.031 - 0.008 * cos(i))], 0.0039, paper)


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
        for x in [-1.173, 1.173]:
            block((x, 0.0, 0.652), (0.213, 1.075, 0.084), walnut, 0.017)
            block((x, -0.517, 0.441), (0.186, 0.06, 0.458), walnut, 0.012)
            block((x, -0.552, 0.42), (0.139, 0.016, 0.35), darkwood, 0.01)
        if rot == 0:
            throw()
            filled_cushion((-0.807, -0.024, 0.704), cushion, (-0.264, -0.228, -0.214))
            filled_cushion((-0.578, -0.148, 0.693), terracotta, (-0.302, 0.147, -0.159), True)
            filled_cushion((0.766, -0.023, 0.704), materials["Cotton linen"], (-0.359, 0.263, 0.173))
        else:
            filled_cushion((0.767, -0.04, 0.698), terracotta, (-0.278, 0.235, 0.175), True)
            filled_cushion((-0.761, -0.01, 0.694), materials["Cotton linen"], (-0.373, -0.231, -0.261))
        for i in range(3):
            x0 = (i - 1) * 0.718
            line(
                [(x0 - 0.299 + 0.598 * j / 30, 0.179, 0.979 - 0.002 * cos(j * 0.53)) for j in range(31)],
                0.0037,
                olive,
            )


def details():
    # Aged brass trim, timeworn paneling and the actual double-hung window.
    for z in (2.542, 1.237):
        block((-1.025, 2.361, z), (0.905, 0.079, 0.031), walnut, 0.005)
    for x in (-1.451, -0.599):
        block((x, 2.34, 1.89), (0.016, 0.014, 1.261), brass, 0.003)
    for x in (-1.381, -0.672):
        for z in (1.318, 2.459):
            cyl((x, 2.306, z), 0.007, 0.012, brass, (X, 0, 0))
    for z in (0.702, 2.693, 3.291):
        block((2.068, 2.29, z), (1.39, 0.037, 0.016), oak, 0.003)
    for x in (1.526, 2.57):
        block((x, 2.287, 2), (0.029, 0.031, 2.635), oak, 0.005)
    for x in (1.491, 2.077):
        block((x, 2.385, 1.812), (0.035, 0.109, 1.777), darkwood, 0.007)
        block((x, 2.281, 1.263), (0.061, 0.022, 0.138), metal, 0.005)
        block((x, 2.243, 1.273), (0.021, 0.051, 0.034), brass, 0.004)
        block((x + 0.046, 2.199, 1.275), (0.121, 0.028, 0.027), brass, 0.005)
    for z in (0.985, 1.18, 1.304):
        block((2.075, 2.78, z), (1.5, 0.048, 0.036), black, 0.005)
    for i in range(7):
        cyl((1.441 + 0.2 * i, 2.78, 0.96), 0.011, 0.666, black)
    for x, h, dm, m in [
        (-0.11, 0.261, 0.044, bottle),
        (0.298, 0.203, 0.05, terra),
        (0.394, 0.162, 0.039, teal),
    ]:
        profile = [
            (dm * 0.73, 0),
            (dm, 0.016),
            (dm, h * 0.47),
            (0.65 * dm, h * 0.56),
            (0.38 * dm, h * 0.78),
            (0.36 * dm, h * 0.92),
            (0.52 * dm, h * 0.94),
            (0.5 * dm, h),
        ]
        lathe((x, 2.204, 2.175), profile, m)
        loop((x, 2.204, 2.175 + h * 0.93), dm * 0.49, dm * 0.49, brass, 0.003)
    for i in range(3):
        x = 1.205 + i * 0.059
        with Assembly("Botanical print", (x, 2.308, 1.749 + 0.018 * i)) as g:
            g.scale = (0.118, 0.096, 0.141)
            # Narrow decorative tiles
            block(flat, (0.456, 0.092, 3.21), walnut, 0.011)
            block((0, -0.058, 0), (0.34, 0.021, 3.028), paper)
            line(
                [(0.121 * sin(0.082 * j + i), -0.1, -1.36 + 0.073 * j) for j in range(38)], 0.018, leaves[1]
            )
            for j in range(7):
                oval(
                    ((-1) ** j * 0.08, -0.11, -1.167 + 0.343 * j),
                    (0.05, 0.023, 0.15),
                    leaves[(i + j) % 4],
                    (0, 0.47 * (-1) ** j, 0),
                    n=9,
                )
    # A few more stems on the shelf so that the vines break up the wall light.
    floral = random.Random(122)
    for i in range(8):
        x0 = -0.292 + 0.137 * i
        pts = []
        for j in range(floral.randint(5, 12)):
            x = x0 + 0.05 * sin(j * 0.694 + i * 0.77)
            z = 2.224 - 0.042 * j + 0.021 * sin(j)
            pts.append((x, 2.074, z))
            d = (-1) ** j
            oval(
                (x + 0.019 * d, 2.066, z - 0.038),
                (0.033, 0.009, 0.056),
                floral.choice(leaves),
                (0.236, -0.45 * d, -0.16 * d),
                n=12,
            )
        line(pts, 0.0038, leaves[1])
    # The night city has several planes of rooftops, distant antennae and lit rooms.
    for i in range(7):
        x = 1.95 + 0.401 * i
        z = 2.14 + 0.45 * sin(i * 2.84)
        block((x, 8.447, z - 0.751), (0.397, 0.546, z + 0.844), outcity[i])
        for j in range(6):
            block((x, 8.16, z * 0.69 + j * 0.275), (0.408, 0.07, 0.019), outcity[(i + 1) % len(outcity)])
            for k in [-1, 1]:
                block(
                    (x + 0.079 * k, 8.165, z * 0.69 + j * 0.275 + 0.073),
                    (0.061, 0.028, 0.092),
                    lit if (i + j * k) % 4 == 1 else blue,
                )
        cyl((x, 8.362, z * 1.5 - 0.117), 0.009, 0.623, black)
    light((-0.95, 0.686, 2.42), 25, "ffb169", 0.76, (-1.107, 1.643, 0.616), "Sofa glow")
    light((-0.244, -1.64, 2.421), 21, "ffc795", 0.46, (-1.457, -2.253, 1.414), "Cabinet light")
    light((-0.013, -3.937, 2.227), 15, "ffe4bd", 0.54, (-0.275, -3.5, 0.91), "Counter light")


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
        rust = mat("Kilim madder", "5d3636", 0.98, 0, ("c78a6b", (30, 32, 6)))
        kilim = mat("Kilim indigo", "3c3c49", 1, 0, ("696c67", (32, 32, 8)))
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


def votive(p):
    # Frosted ribs around the little table candles in the background reference.
    with Assembly("Votive", p):
        cyl((0, 0, 0.006), 0.053, 0.012, walnut, b=0.003)
        cyl((0, 0, 0.049), 0.038, 0.082, materials["Warm candle"], b=0.002)
        for j in range(23):
            a = tau * j / 23
            cyl((0.042 * cos(a), 0.042 * sin(a), 0.054), 0.0024, 0.088, brass, n=6)
        for z in (0.014, 0.024, 0.091, 0.098):
            loop((0, 0, z), 0.043, 0.043, brass, 0.0027)
        oval((0, 0, 0.094), (0.009, 0.009, 0.023), materials["Warm candle"])
        table_lights.append(light((0, 0, 0.12), 0.89, "ffad54", 0.086, name="Tea light"))


def table(p, size=(1.38, 0.738), a=0):
    with Assembly("Low tables", p, (0, 0, a)):
        w, d = size
        for x in [-w * 0.427, w * 0.427]:
            for y in [-d * 0.38, d * 0.38]:
                block((x, y, 0.214), (0.093, 0.093, 0.4), darkwood, 0.012)
        block((0, 0, 0.216), (w - 0.17, d - 0.16, 0.036), walnut, 0.01)
        block((0, 0, 0.396), (w - 0.11, d - 0.09, 0.084), darkwood, 0.014)
        block((0, 0, 0.46), (w, d, 0.067), oak, 0.012)
        plant((-0.063, 0.126, 0.4935), 0.287, 0.067, terra, 9 if a else 7)
        votive((0.127, 0.062, 0.494))
        cup((0.326, -0.071, 0.4935), bottle)
        block((-0.285, -0.124, 0.501), (0.214, 0.142, 0.015), mustard, 0.004, (0, 0, 0.09))
        block((-0.285, -0.124, 0.515), (0.202, 0.136, 0.013), cream, 0.003, (0, 0, 0.09))
        block(
            (-0.285, -0.124, 0.523),
            (0.212, 0.142, 0.004),
            materials["Chestnut binding"],
            0.002,
            (0, 0, 0.09),
        )
        text("tonari", (-0.285, -0.124, 0.5256), 0.048, paper, (0, 0, 0.09))
        for j in range(3):
            block(
                (-0.213, 0.0, 0.249 + 0.026 * j),
                (0.256, 0.173, 0.022),
                [teal, terracotta, blue][j],
                0.003,
                (0, 0, 0.076 * j),
            )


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
                label = ["MINT", "LIME", "BERRY", "TEA", "APPLE", "PEACH"][k]
                text(label, (x, -0.094, z + 0.094), 0.021, m, (X, 0, 0), 1)
                text("%02d" % (j * 6 + k + 1), (x, -0.094, z + 0.074), 0.015, ink, (X, 0, 0), 2)
                for dz in [0.056, 0.122, 0.17]:
                    loop((x, -0.028, z + dz), 0.065, 0.065, metal, 0.0013)
        block((0, -0.073, 0.398), (0.911, 0.164, 0.777), darkwood, 0.009)


def register():
    with Assembly("Counter", (-0.055, -3.827, 0)):
        block((0, 0, 0.402), (2.5, 0.715, 0.804), darkwood, 0.014)
        block((0, 0, 0.827), (2.716, 0.848, 0.101), walnut, 0.018)
        block((0, 0, 0.792), (2.721, 0.85, 0.015), brass, 0.005)
        block((0, -0.4, 0.873), (2.703, 0.036, 0.034), oak, 0.004)
        for x in [-1, 1]:
            block((x * 0.51, -0.359, 0.368), (0.975, 0.043, 0.6), walnut, 0.014)
            block((x * 0.51, -0.388, 0.368), (0.864, 0.02, 0.494), darkwood, 0.01)
        # Hand towel and the morning glasses, a detail from the original ending.
        with Assembly("Counter cloth", (0.527, 0.256, 0.882), (0, 0, 0.107)):
            block(flat, (0.454, 0.278, 0.009), materials["Cotton linen"], 0.004)
            for x in (-0.206, -0.197, 0.197, 0.206):
                block((x, 0, 0.005), (0.004, 0.278, 0.001), terra)
            for x in (-0.127, -0.014):
                for z, r in [(0.006, 0.042), (0.018, 0.041), (0.131, 0.032), (0.14, 0.034)]:
                    loop((x, 0.017, z), r, r, ceramic, 0.0012)
                for off in [-1, 1]:
                    line(
                        [(x + off * 0.042, 0.017, 0.006), (x + off * 0.032, 0.017, 0.132)], 0.0015, ceramic
                    )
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
        with Assembly("Receipt printer", (-0.735, 0.013, 0.878), (0, 0, -0.13)):
            block((0, 0, 0.092), (0.529, 0.405, 0.179), ink, 0.024)
            block((0, -0.199, 0.082), (0.488, 0.024, 0.117), black, 0.011)
            block((0, -0.213, 0.095), (0.365, 0.01, 0.02), metal, 0.003)
            block((0, 0.118, 0.24), (0.27, 0.134, 0.135), dark, 0.013)
            block((0, 0.126, 0.346), (0.467, 0.052, 0.265), black, 0.015, (-0.136, 0, 0))
            block((0, 0.1, 0.346), (0.423, 0.018, 0.226), teal, 0.008, (-0.136, 0, 0))
            text("C A F É", (0, 0.084, 0.301), 0.021, paper, (X - 0.136, 0, 0), 1)
            for k in range(5):
                block((0.219, 0.083, 0.307 + k * 0.019), (0.008, 0.012, 0.013), metal, 0.002)
            for k in range(7):
                for j in range(3):
                    text(
                        str(k + j * 7 + 1),
                        (k * 0.051 - 0.143, -0.145 + 0.051 * j, 0.1946),
                        0.014,
                        dark,
                        flat,
                        1,
                    )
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
    with Assembly("Inlaid counter mark", (0, -4.232, 0.4)):
        text("tonari", (0, -0.004, 0), 0.292, brass, (X, 0, 0))
        text("C A F É    &    S H I S H A", (0, -0.006, -0.121), 0.029, brass, (X, 0, 0), 1)


def lounge():
    global terracotta, greenjar, velvet, cushion, olive
    reset()
    palette()
    terracotta = mat("Apricot linen", "9c4e36", 0.96, 0, ("db8d7a", (35, 2, 30)))
    greenjar = mat("Green apothecary glass", "284437", 0.19)
    velvet = mat("Forest velvet", "26331f", 0.83, 0, ("516240", (16, 10, 9)))
    cushion = mat("Golden linen", "8d593b", 0.95, 0, ("daa272", (30, 5, 28)))
    olive = mat("Piping", "84a46c")
    walls()
    outside()
    lamps()
    light((-1.6, -3.38, 3.9), 12, "ffeac7", 0.55, (-0.31, -2.87, 2.46), "Catchlight")
    light((1.8, -2.45, 2.59), 6, "c3cbff", 0.29, (-0.31, -2.87, 2.46), "Rim")
    art()
    details()
    sofa((-0.116, 1.743, 0))
    sofa((-2.195, 0.448, 0), X)
    sofa((2.542, 0.148, 0), -X)
    plant((-1.792, 1.971, 0), 2.19, 0.242, terra)
    plant((-1.64, 1.944, 0), 1.257, 0.169, bottle, 71)
    plant((1.316, 2.059, 0), 0.846, 0.219, bottle)
    global table_lights
    table_lights = []
    carpet()
    table((-0.12, 0.502, 0.0))
    table((-0.921, -0.793, 0), (1.335, 0.739), X)
    table((1.449, -0.035, 0.0), (0.96, 0.58), X)
    street_sign((0.983, -0.852, 0.025))
    bottles((-1.51, -2.088, 0))
    register()
    votive((-0.353, -3.604, 0.88))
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
            camera((-0.17, -4.287, 2.383), (-0.31, -2.87, 2.415), 59, 4.8)
        # Sun power, ambient, left/right/fill watts, lamp multiplier, view exposure.
        preset = {
            "day": (3.8, "fff4dc", "dfebff", 0.23, 255, 186, 158, 18, 0.43, -0.16, "abd8ff", 1.7),
            "dusk": (5.1, "ffb267", "ffca9c", 0.12, 131, 114, 82, 27, 0.77, -0.19, "ffb768", 1.95),
            "night": (0, "000000", "5387bc", 0.075, 73, 48, 59, 34, 1.05, -0.21, "153275", 0.62),
            "closed": (0, "000000", "648bcc", 0.075, 37, 60, 18, 0, 0, 0.29, "173973", 0.45),
            "rain": (0, "000000", "86bce4", 0.276, 131, 212, 44, 27, 0.81, 0.1, "94c7e8", 1.14),
            "lamp": (0, "000000", "365684", 0.12, 32, 52, 43, 21, 1.34, -0.14, "102344", 0.63),
        }
        sw, st, ambient, ambi, l, r, a, k, strength, ex, skycol, skyval = preset[mode]
        lights["Catchlight"].energy = 24 if close else (1.1 if mode == "closed" else 11)
        lights["Rim"].energy = 12 if close else 3
        lights["Sunlight"].color = rgb(st)
        lights["Sunlight"].energy = sw
        wbg.inputs[0].default_value = (*rgb(ambient), 1)
        wbg.inputs[1].default_value = ambi
        for nm, pw in zip(["West Window", "North Window", "Bounce", "Cove"], [l, r, a, k]):
            lights[nm].energy = pw
        for nm, watts in [("Sofa glow", 27), ("Cabinet light", 19), ("Counter light", 14)]:
            lights[nm].energy = watts * strength * phase / 3
        for lgt in table_lights:
            lgt.energy = 0.82 * strength if phase > 1 else 0
        materials["Warm candle"].node_tree.nodes["Principled BSDF"].inputs[
            "Emission Strength"
        ].default_value = 4.6 * strength if phase > 1 else 0
        darktime = mode in ("night", "closed", "rain", "lamp")
        lights["West Window"].color = rgb("89a8fc" if darktime else "ffe0c9")
        lights["North Window"].color = rgb("8db1ff" if darktime else "fff2db")
        lights["Bounce"].color = rgb(
            "6d94d2" if mode == "closed" else "ffcead" if mode != "day" else "fff3ed"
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
                bs.inputs["Emission Strength"].default_value = (
                    (2.89 if close else 3.92) if j == 0 else 0.22
                ) * c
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
            halo = mat("Light bulb", "ffdb8e", emit=10.2)
            cyl((0, 0, -0.101), 0.089, 0.003, halo)
            light((0, 0, -0.116), 4.87, "ffbe77", 0.122, (0.004, 0.002, -0.5), "Task")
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
                line(pts, 0.0005, blue)
        with Assembly("Citrus study", (-0.077, -0.057, 0.0163)):
            loop(flat, 0.027, 0.027, mustard, 0.00083)
            cyl((0, 0, -0.00023), 0.022, 0.00019, paper)
            loop(flat, 0.022, 0.022, mustard, 0.00081)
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
    with Assembly("Note card", p, (X, rot, 0)):
        block(flat, (0.146, 0.091, 0.0017), face, 0.0005)
        block((0, 0.044, 0.0015), (0.055, 0.018, 0.001), color, 0, (0, 0, 0.045))
        text(title, (0, 0.019, 0.0014), 0.016, ink, flat, 1)
        words = {"MIX     01": ["LEMON", "LIME", "MINT"], "MIX     02": ["APPLE", "MINT", "LEMON"]}.get(
            title, ["BLEND", "WATER", "TIME"]
        )
        for j, word in enumerate(words):
            y = 0.001 - 0.015 * j
            cyl((-0.054, y, 0.0015), 0.004, 0.0009, [mustard, teal, terra][j])
            text(word, (-0.029, y, 0.0017), 0.0112, ink, flat, 2)
            block((0.019, y, 0.00156), (0.052, 0.00066, 0.00043), glass)
            block(
                (0.003 + 0.003 * j, y, 0.00186),
                (0.009 + 0.009 * j, 0.0028, 0.00052),
                [mustard, teal, terra][j],
            )
            line([(0.049, y, 0.002), (0.053, y - 0.003, 0.002), (0.059, y + 0.005, 0.002)], 0.00089, ink)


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


def study_details():
    with Assembly("Winding alarm", (-0.137, 0.241, 0), (0.0, 0, 0.179)):
        for x in [-0.035, 0.035]:
            oval((x, 0, 0.007), (0.006, 0.007, 0.009), brass)
        with Assembly("Enamel clock", (0, 0, 0.067), (X - 0.17, 0, 0)):
            cyl(flat, 0.064, 0.047, teal, n=48, b=0.0024)
            cyl((0, 0, 0.024), 0.058, 0.002, paper, n=48, b=0.0005)
            loop((0, 0, 0.025), 0.06, 0.06, brass, 0.0023)
            loop((0, 0, 0.027), 0.049, 0.049, metal, 0.00045)
            for i in range(60):
                a = tau * i / 60
                block(
                    (sin(a) * 0.053, cos(a) * 0.053, 0.026),
                    (0.0016 if i % 5 == 0 else 0.00071, 0.006 if i % 5 == 0 else 0.0027, 0.0004),
                    ink,
                    0,
                    (0, 0, -a),
                )
            for i in (3, 6, 9, 12):
                a = tau * i / 12
                text(str(i), (0.04 * sin(a), 0.04 * cos(a), 0.026), 0.012, ink, flat, 1)
            for a, h, z in [(-1.237, 0.034, 0.027), (0.614, 0.043, 0.028)]:
                block((h * 0.5 * sin(a), h * 0.5 * cos(a), z), (0.003, h, 0.0009), ink, 0.0004, (0, 0, -a))
            cyl((0, 0, 0.0286), 0.004, 0.002, metal)
            cyl((0, 0.063, 0), 0.006, 0.009, brass, (X, 0, 0))
    # Brass binder clips and the folded edge of a utility envelope.
    for x, y, a in [(-0.207, -0.195, 0.36), (-0.170, -0.21, -0.45), (-0.229, -0.214, 0.824)]:
        with Assembly("Paper clip", (x, y, 0.001), (0, 0, a)):
            line(
                [
                    (0.003, 0.009, 0.0),
                    (0.003, -0.009, 0),
                    (0.001, -0.012, 0),
                    (-0.002, -0.012, 0),
                    (-0.004, -0.01, 0),
                    (-0.004, 0.012, 0),
                    (-0.001, 0.015, 0),
                    (0.004, 0.015, 0),
                    (0.006, 0.012, 0),
                    (0.006, -0.009, 0),
                ],
                0.00068,
                brass,
            )
    for x, y, sz, m in [
        (0.282, 0.309, 0.104, teal),
        (0.26, 0.313, 0.145, blue),
        (0.245, 0.32, 0.158, materials["Chestnut binding"]),
        (0.22, 0.32, 0.127, bottle),
        (0.207, 0.317, 0.13, materials["Cotton linen"]),
        (0.19, 0.318, 0.12, ink),
    ]:
        block((x, y - 0.034, sz * 0.5), (0.016, 0.088, sz), m, 0.0019)
        block((x, y - 0.035, sz - 0.001), (0.012, 0.078, 0.003), paper, 0.00067)
        for j in (0.035, 0.05):
            block((x, y - 0.078, sz - j), (0.012, 0.0009, 0.0015), paper)
    with Assembly("Pressed flower", (-0.249, 0.331, 0.297), (X, 0, -0.05)):
        line(
            [(-0.019 + 0.002 * i + 0.001 * sin(i), -0.119 + 0.009 * i, 0) for i in range(20)],
            0.0012,
            leaves[1],
        )
        for j in range(6):
            x = -0.013 + 0.004 * j
            oval(
                (x + 0.012 * (-1) ** j, -0.032 + 0.014 * j, 0.002),
                (0.006, 0.017, 0.002),
                leaves[j % 3],
                (0, 0, -0.71 * (-1) ** j),
            )
        for i in range(12):
            a = tau * i / 12
            oval(
                (0.018 + 0.012 * sin(a), 0.053 + 0.012 * cos(a), 0.002),
                (0.006, 0.015, 0.002),
                paper,
                (0, 0, -a),
            )
        oval((0.018, 0.053, 0.005), (0.008, 0.008, 0.003), mustard)
        block((-0.01, -0.068, 0.002), (0.062, 0.017, 0.0012), paper, 0.0004, (0, 0, -0.17))
    # Grease pencil grain along the front edges of a used desk.
    fine = mat("Scratches", "8e5a37")
    for j in range(30):
        x = 0.22 * sin(j * 0.813)
        y = -0.257 - 0.117 * (j % 13) / 13
        line(
            [
                (x + 0.004 * i, y + 0.00025 * sin(i + j) + 0.00037 * i * sin(j), 0.0002)
                for i in range(2 + j % 9)
            ],
            0.00017,
            fine,
        )
    block((0, 0.334, 0.068), (0.9, 0.016, 0.03), darkwood, 0.002)
    block((0, 0.333, 0.549), (0.9, 0.018, 0.026), darkwood, 0.002)
    # The loose pages catch a line of light along the fore edge.
    for i in range(4):
        block(
            (-0.025, -0.064, 0.002 + i * 0.002),
            (0.284, 0.217, 0.001),
            paper,
            0.00034,
            (0, 0, -0.147 + 0.0015 * i),
        )
    # A short pencil and a pocket sharpener by the clips.
    with Assembly("Sharpener", (-0.128, -0.223, 0.007), (0, 0, -0.456)):
        block(flat, (0.033, 0.021, 0.014), brass, 0.0017)
        block((0, 0, 0.007), (0.026, 0.007, 0.001), materials["Sterling"], 0.0003, (0.03, 0, 0))
        cyl((0, 0, 0.008), 0.0027, 0.001, black)
        cyl((0.0167, 0, 0), 0.005, 0.0007, ink, (0, X, 0))
        for i in range(9):
            block((i * 0.0029 - 0.012, -0.0105, 0), (0.00096, 0.001, 0.009), metal, 0.00017)
    with Assembly("Pencil stub", (-0.169, -0.251, 0.005), (0, 0, 0.141)):
        cyl(flat, 0.0047, 0.083, mustard, (0, X, 0), n=6)
        lathe((0.0415, 0, 0), [(0.0047, 0), (0.001, 0.012)], lightwood, n=6, rot=(0, X, 0))
        lathe((0.0534, 0, 0), [(0.0011, 0), (0, 0.0031)], ink, n=6, rot=(0, X, 0))
        cyl((-0.038, 0, 0), 0.0048, 0.01, metal, (0, X, 0))
        cyl((-0.046, 0, 0), 0.0048, 0.006, terra, (0, X, 0))


def desk():
    reset()
    palette()
    rng.seed(904)
    camera((0.044, -0.817, 0.691), (-0.004, 0.034, 0.109), 34, 3.6)
    study_details()
    sc.view_settings.exposure = -0.51
    wbg.inputs[0].default_value = (*rgb("a1c6f3"), 1)
    wbg.inputs[1].default_value = 0.138
    light((-0.74, 0.031, 0.59), 8.7, "b4c6ff", 0.88, (0, 0.1, 0.24), "Room")
    light((0.57, -0.26, 0.53), 6.4, "849bff", 0.89, (0, 0.05, 0.21), "Blue edge")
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
        plant((-0.367, 0.242, 0.0), 0.476, 0.059, ceramic)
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
