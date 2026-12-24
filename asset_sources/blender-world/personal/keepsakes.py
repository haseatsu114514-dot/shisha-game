"""Blender 4.3 • EN:CODE / things left at closing time.
Run with the official bpy module and OpenImageDenoise: python keepsakes.py -- [scene ids]
Uses DejaVu and URW Base35 fonts on Linux, or Blender's Bfont fallback.
Set ART_OUT to an output directory. WEBP files go in web/ and editable
Blender scenes in source/. Defaults ART_SIZE=720 ART_SAMPLES=7.
"""

import os
import sys
from math import cos, pi, radians, sin
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector

P = Path(os.environ.get("ART_OUT", Path(__file__).parent))
for d in ("web", "source"):
    (P / d).mkdir(parents=True, exist_ok=True)
U = Random(81)


def rgb(s):
    def lin(u):
        u = int(u, 16) / 255
        return u / 12.92 if u <= 0.04045 else ((u + 0.055) / 1.055) ** 2.4

    return tuple(lin(s[n : n + 2]) for n in range(0, 6, 2))


def mat(c, metal=0, rough=0.54, noise=0, bump=0, grain=(1, 1, 1), glow=0):
    if not isinstance(c, str):
        return c
    if not glow and metal > 0.42:
        # A satin layer with fine longitudinal tool marks, and tarnish below.
        if not noise:
            noise, bump, grain = 13, 0.047, (0.23, 4.2, 2.13)
        rough = max(0.22, rough - 0.031)
    key = (c, metal, rough, noise, bump, glow, grain)
    if key in mats:
        return mats[key]
    m = mats[key] = bpy.data.materials.new(c)
    m.diffuse_color = (*rgb(c), 1)
    m.use_nodes = True
    t = m.node_tree
    bs = t.nodes.get("Principled BSDF")
    i = bs.inputs
    i["Base Color"].default_value = m.diffuse_color
    i["Metallic"].default_value = metal
    i["Roughness"].default_value = rough
    if glow:
        i["Emission Color"].default_value = m.diffuse_color
        i["Emission Strength"].default_value = glow
    if noise:

        def n(typ, x, y):
            a = t.nodes.new("ShaderNode" + typ)
            a.location = x, y
            return a

        co = n("TexCoord", -1100, 0)
        mp = n("VectorMath", -920, 0)
        mp.operation = "MULTIPLY"
        mp.inputs[1].default_value = grain
        t.links.new(co.outputs["Object"], mp.inputs[0])
        no = n("TexNoise", -730, 0)
        no.inputs["Scale"].default_value = noise
        no.inputs["Detail"].default_value = 3
        t.links.new(mp.outputs[0], no.inputs["Vector"])
        ramp = n("ValToRGB", -510, 100)
        for el, k, pos in zip(ramp.color_ramp.elements, [0.71 if metal > 0.4 else 0.37, 1.18], [0.26, 0.72]):
            el.color = (*(u * k for u in rgb(c)), 1)
            el.position = pos
        t.links.new(no.outputs[0], ramp.inputs[0])
        if metal > 0.42 or noise > 12:
            wear = n("TexNoise", -765, 363)
            wear.inputs["Scale"].default_value = 2.21 if metal > 0.42 else 1.35
            wear.inputs["Detail"].default_value = 6.2
            wear.inputs["Roughness"].default_value = 0.73
            t.links.new(co.outputs["Object"], wear.inputs["Vector"])
            bdr = n("ValToRGB", -535, 373)
            for el, col, pos in zip(
                bdr.color_ramp.elements, [(0.32, 0.265, 0.203, 1), (1.22, 1.16, 1.08, 1)], [0.29, 0.627]
            ):
                el.color = col
                el.position = pos
            t.links.new(wear.outputs[0], bdr.inputs[0])
            blend = n("MixRGB", -196, 316)
            blend.blend_type = "MULTIPLY"
            blend.inputs[0].default_value = 0.19 if metal > 0.42 else 0.51
            t.links.new(ramp.outputs[0], blend.inputs[1])
            t.links.new(bdr.outputs[0], blend.inputs[2])
            t.links.new(blend.outputs[0], i["Base Color"])
            rg = n("MapRange", -151, 694)
            for slot, val in enumerate(
                (
                    0.33,
                    0.67,
                    max(0.097, rough - (0.067 if metal > 0.4 else 0.162)),
                    min(0.86, rough + (0.129 if metal > 0.4 else 0.233)),
                ),
                1,
            ):
                rg.inputs[slot].default_value = val
            t.links.new(wear.outputs[0], rg.inputs[0])
            t.links.new(rg.outputs[0], i["Roughness"])
            if metal > 0.42 and "Anisotropic IOR Level" in bs.inputs:
                bs.inputs["Anisotropic IOR Level"].default_value = 0.24
        else:
            t.links.new(ramp.outputs[0], i["Base Color"])
        if bump:
            b = n("Bump", -230, -170)
            b.inputs["Strength"].default_value = bump
            b.inputs["Distance"].default_value = 0.022
            t.links.new(no.outputs[0], b.inputs["Height"])
            t.links.new(b.outputs[0], i["Normal"])
    return m


def obj(name, data, x, y, z, m=None, p=None, a=0):
    o = bpy.data.objects.new(name, data)
    S.collection.objects.link(o)
    o.parent = p
    o.location = (x, y, z)
    o.rotation_euler.z = radians(a)
    if m:
        data.materials.append(mat(m))
    return o


def group(x=0, y=0, z=0, a=0, p=None, name="Assembly"):
    o = obj(name, None, x, y, z, None, p, a)
    o.empty_display_size = 0.28
    return o


def mesh(v, f, x, y, z, m, p=None, a=0, b=0, name="Part", smooth=False):
    d = bpy.data.meshes.new(name)
    d.from_pydata(v, [], f)
    if smooth:
        for poly in d.polygons:
            poly.use_smooth = True
    o = obj(name, d, x, y, z, m, p, a)
    if b > 0:
        mod = o.modifiers.new("Soft edges", "BEVEL")
        mod.width = b
        mod.segments = 3
        mod.harden_normals = True
        o.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return o


def box(x, y, z, w, h, d, m, p=None, b=0.045, a=0, name="Block"):
    v = [(i * w / 2, j * h / 2, k * d / 2) for k in (-1, 1) for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
    return mesh(
        v,
        [(3, 2, 1, 0), (4, 5, 6, 7)] + [(j, (j + 1) % 4, (j + 1) % 4 + 4, j + 4) for j in range(4)],
        x,
        y,
        z,
        m,
        p,
        a,
        min(b, min(w, h, d) * 0.48),
        name,
    )


def ring(x, y, z, r, t, m, p=None, n=72):
    return wire([(x + r * cos(i * 2 * pi / n), y + r * sin(i * 2 * pi / n), z) for i in range(n)], t, m, p, True)


def rev(x, y, z, seq, m, p=None, n=56, name="Turned"):
    v = [(r * cos(i * 2 * pi / n), r * sin(i * 2 * pi / n), a) for r, a in seq for i in range(n)]
    f = [
        (j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
        for j in range(len(seq) - 1)
        for i in range(n)
    ]
    return mesh(v, f, x, y, z, m, p, name=name, smooth=True)


def cyl(x, y, z, r, h, m, p=None, b=0.026, n=56):
    b = min(b, h * 0.48, r * 0.48)
    k = h / 2
    return rev(
        x,
        y,
        z,
        [
            (0, -k),
            (r - b, -k),
            (r - 0.25 * b, -k + 0.25 * b),
            (r, -k + b),
            (r, k - b),
            (r - 0.25 * b, k - 0.25 * b),
            (r - b, k),
            (0, k),
        ],
        m,
        p,
        n,
    )


def ball(x, y, z, w, h, d, m, p=None, a=0, n=32):
    o = rev(x, y, z, [(cos(t * pi / 20), sin(t * pi / 20)) for t in range(-10, 11)], m, p, n)
    o.scale = (w, h, d)
    o.rotation_euler.z = radians(a)
    return o


def wire(points, r, m, p=None, loop=False, bez=False):
    d = bpy.data.curves.new("Line", "CURVE")
    d.dimensions = "3D"
    d.bevel_depth = r
    d.bevel_resolution = 2
    d.resolution_u = 8
    d.use_fill_caps = True
    s = d.splines.new("BEZIER" if bez else "POLY")
    pts = s.bezier_points if bez else s.points
    pts.add(len(points) - 1)
    for pt, co in zip(pts, points):
        if bez:
            pt.co = co
            pt.handle_left_type = pt.handle_right_type = "AUTO"
        else:
            pt.co = (*co, 1)
    s.use_cyclic_u = loop
    return obj("Line", d, 0, 0, 0, m, p)


def path(points, z, r, m, p=None, loop=False, bez=False):
    return wire([(x, y, z) for x, y in points], r, m, p, loop, bez)


def stripe(x, y, z, w, h, m, p=None, a=0):
    return box(x, y, z, w, h, 0.009, m, p, 0, a)


def outline(x, y, z, w, h, r, m, p=None):
    return path([(x + i * w / 2, y + j * h / 2) for i, j in ((1, 1), (-1, 1), (-1, -1), (1, -1))], z, r, m, p, True)


def text(t, x, y, z, size, m, p=None, f=0, a=0):
    c = bpy.data.curves.new(t, "FONT")
    c.body = t
    if fonts[f] is not None:
        c.font = fonts[f]
    c.size = size
    c.align_x = "CENTER"
    c.align_y = "CENTER"
    c.extrude = 0.002
    c.resolution_u = 7
    return obj(t, c, x, y, z, m, p, a)


def light(x, y, z, power, size, c, tar=(0, 0, 0), width=None):
    d = bpy.data.lights.new("Softbox", type="AREA")
    d.shape = "RECTANGLE"
    d.size = size
    d.size_y = width or size
    d.color = rgb(c)
    d.energy = power
    o = obj("Softbox", d, x, y, z)
    o.rotation_euler = (Vector(tar) - o.location).to_track_quat("-Z", "Y").to_euler()


def start(id):
    global S, mats, fonts, black, gold, silver, ink, cream, steel, wood, leather, paper, copper, U, red
    U = Random(81)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene
    S.name = "EN CODE • " + id
    S.render.engine = "CYCLES"
    S.cycles.samples = int(os.environ.get("ART_SAMPLES", "7"))
    S.cycles.max_bounces = 3
    S.cycles.diffuse_bounces = 1
    S.cycles.glossy_bounces = 2
    S.cycles.sample_clamp_indirect = 2
    S.render.threads_mode = "FIXED"
    S.render.threads = 2
    S.cycles.use_denoising = True
    S.cycles.denoiser = "OPENIMAGEDENOISE"
    S.cycles.denoising_prefilter = "ACCURATE"
    S.cycles.use_adaptive_sampling = False
    S.render.image_settings.file_format = "WEBP"
    S.render.image_settings.quality = 86
    S.render.resolution_percentage = 100
    S.render.resolution_x = int(os.environ.get("ART_SIZE", "720"))
    S.render.resolution_y = S.render.resolution_x * 5 // 4
    S.world = bpy.data.worlds.new("Ambient")
    S.world.color = (0.051, 0.042, 0.094)
    S.view_settings.view_transform = "AgX"
    S.view_settings.look = "AgX - Medium High Contrast"
    # A near overhead portrait framing, or a rectified shot for insert trays
    cases = id in ["mouthpieces", "equipment"]
    d = bpy.data.cameras.new("Portrait")
    o = obj("Portrait", d, 0, 0, 20)
    S.camera = o
    d.type = "ORTHO"
    d.ortho_scale = 10
    if not cases:
        tilt = {"adam": 51, "trophies": 56, "samples": 47, "sumi": 37}.get(id, 22)
        dz = {"adam": 2.5, "trophies": 3, "samples": 1.86, "sumi": 0.9}.get(id, 0)
        o.rotation_euler.x = radians(tilt)
        o.location = (0, -20 * sin(radians(tilt)), dz + 20 * cos(radians(tilt)))
        d.type = "PERSP"
        d.lens = 68 if id in ("robot", "sumi", "steve", "trophies") else 72
        d.sensor_fit = "VERTICAL"
        d.sensor_height = 36
        d.dof.use_dof = True
        d.dof.focus_distance = 20 - (0.53 if tilt < 40 else 0.77)
        d.dof.aperture_fstop = 0.43 if tilt < 40 else 0.66
        d.dof.aperture_blades = 8
    cold = id in ["robot", "volk"]
    # Warm and cool sources stay separated. A window or the lights on
    # the shelves provide hard edges, with a larger fill on the sky side.
    if id in ("adam", "samples", "trophies"):
        light(-5, -4, 8, 1500, 2.23, "ffdbac", width=4.27)
        light(4, -3, 5, 467, 0.893, "bacdff", width=6)
        light(-2, 2.291, 6.229, 466, 1.192, "ffc26d", tar=(0, -0.5, 1.87), width=0.61)
        light(4, 2, 4.566, 698, 1.69, "ff9653", tar=(0, -1.128, 2.251), width=2.28)
    else:
        light(-6.5, 3.65, 8, 2370, 1.34, "bdddff" if cold else "ffda9e", width=1.767)
        light(6.47, 1.97, 3.72, 706, 1.92, "f89262" if cold else "ffc281", width=3.6)
        light(1, -5.56, 5.41, 390 if cases else 294, 4.22, "a3bcff", width=5.6)
        light(-4.67, -3.25, 1.738, 97, 1.696, "ff9152", width=2.23)
    S.view_settings.exposure = 0.235
    fonts = []
    for fn in [
        "truetype/dejavu/DejaVuSans-Bold.ttf",
        "truetype/dejavu/DejaVuSerif.ttf",
        "opentype/urw-base35/Z003-MediumItalic.otf",
        "truetype/dejavu/DejaVuSansMono.ttf",
    ]:
        fpath = "/usr/share/fonts/" + fn
        fonts.append(bpy.data.fonts.load(fpath) if os.path.exists(fpath) else None)
    mats = {}
    black = mat("19172a", 0.18, 0.32, 24, 0.091)
    gold = mat("dfac58", 0.695, 0.27)
    silver = mat("bcc7d2", 0.8, 0.29)
    ink = "322338"
    cream = "ede1c9"
    red = "b52838"
    steel = mat("415160", 0.65, 0.34)
    wood = mat("744025", 0, 0.46, 3, 0.15, (0.32, 4, 1))
    leather = mat("934829", 0.07, 0.412, 18, 0.57)
    paper = mat("fff3df", 0, 0.73, 32, 0.26)
    copper = mat("cb6841", 0.68, 0.3)
    back = {
        "minto": "42948c",
        "ageha": "d6759c",
        "robot": "2e4258",
        "volk": "36565d",
        "tsumugi": "623426",
        "pass": "311c48",
        "cards": "47232e",
        "steve": "a63e3b",
        "adam": "492329",
        "trophies": "421d32",
        "mouthpieces": "372738",
        "equipment": "342332",
        "samples": "503427",
        "sumi": "482625",
        "receipt": "483029",
    }.get(id, "51322c")
    if id in ["ageha", "minto", "robot", "volk", "pass", "steve", "trophies"]:
        box(0, 0, -0.2, 40, 40, 0.4, mat(back, 0.02, 0.76, 25, 0.4))
    else:
        for i in range(-7, 9):
            box(0, i * 2.31 + 0.28, -0.2, 42, 2.302, 0.4, mat(back, 0, 0.56, 2, 0.19, (0.34, 5, 1)), b=0.02)
    if id in ["adam", "samples", "trophies"]:
        cloth = mat("231026" if id != "samples" else "18393d", 0, 0.86, 22, 0.25)
        for i in range(-15, 16):
            ball(i * 0.51, 5 + 0.25 * cos(i), 3, 0.72, 0.65, 10, cloth)


def stage_lighting(name):
    rng = Random(17)
    cases = name in {"mouthpieces", "equipment"}
    if name not in {"trophies", "adam", "samples"}:
        # Set a window in the key source, outside camera and reflection rays.
        def flag(o):
            o.visible_camera = o.visible_glossy = o.visible_diffuse = o.visible_transmission = False
            o.hide_set(True)

        g = group(
            -3.25,
            1.825,
            4,
            22 if name not in ("ageha", "naru", "receipt", "volk") else -29,
            name="Lighting · high window",
        )
        border = 2.73 if cases else 1.61
        for sign in [-1, 1]:
            flag(box(0, sign * (border + 1.43), 0, 14, 2.86, 0.031, black, g, 0))
            flag(box(sign * (border + 1.1), 0, 0, 1.56, 11, 0.031, black, g, 0))
        if not cases:
            flag(box(0, 1.07, 0.01, 12, 0.197, 0.011, black, g, 0))
            flag(box(-1.348, 0, 0.01, 0.203, 12, 0.011, black, g, 0))
            for j in range(14):
                flag(
                    ball(
                        -1.878 + rng.uniform(-0.73, 1.27),
                        1.461 + rng.uniform(-0.26, 0.58),
                        rng.uniform(-0.6, 0.5),
                        rng.uniform(0.232, 0.442),
                        0.135,
                        0.017,
                        black,
                        g,
                        rng.uniform(-59, 57),
                        10,
                    )
                )
    # Tiny specks catch the evening light. Kept behind the transparent overlay area.
    if name not in {"robot", "volk", "steve", "minto", "pass", "ageha", "trophies"}:
        # Knife nicks and scratches follow the grain of the shared table.
        for i in range(120):
            x = rng.uniform(-4.4, 4.4)
            y = rng.uniform(-5.62, 5.18)
            if abs(x) < 2 and abs(y) < 2:
                continue
            stripe(
                x,
                y,
                0.001,
                rng.uniform(0.075, 0.77),
                rng.uniform(0.004, 0.012),
                rng.choice(["2c1214", "906443", "2f101b"]),
                a=rng.uniform(-5, 5),
            )
    if not cases:
        for i in range(37):
            x = rng.uniform(-4, 4)
            y = rng.uniform(-5, 5)
            if abs(x) < 2.3 and abs(y) < 2.9:
                continue
            r = rng.uniform(0.005, 0.016)
            grain = ball(x, y, rng.uniform(1.3, 3.9), r, r, r, mat("ffd193", glow=1.75), n=8)
            grain.visible_shadow = False


def star(x, y, z, r, m, p=None, n=4):
    for i in range(n):
        a = 2 * pi * i / n
        ball(x + r * 0.38 * cos(a), y + r * 0.38 * sin(a), z, r * 0.62, r * 0.12, 0.013, m, p, a * 180 / pi, 14)


def jewel(x, y, z, r, m, p=None):
    cyl(x, y, z, r, 0.075, gold, p, n=10)
    cyl(x, y, z + 0.055, r * 0.78, 0.08, m, p, n=8)


def crown(x, y, z, r, m, p):
    def pairs(seq):
        return [(x + r * a, y + r * b, z) for a, b in seq]

    wire(
        pairs([(-1, 0.45), (-0.48, 0.09), (0, 0.68), (0.48, 0.09), (1, 0.45), (0.73, -0.42), (-0.73, -0.42)]),
        r * 0.065,
        m,
        p,
        True,
    )
    wire(pairs([(-0.76, -0.68), (0.76, -0.68)]), r * 0.07, m, p)
    for a, b, c in pairs([(-1, 0.45), (0, 0.68), (1, 0.45)]):
        ball(a, b, c, 0.1 * r, 0.1 * r, 0.1 * r, m, p)


def pen(x, y, z, a, p=None, body=None):
    g = group(x, y, z, a, p, "Pen")
    g.rotation_euler.x = radians(-90)
    c = body or ink
    rev(0, 0, 0, [(0, -2.4), (0.055, -2.27), (0.13, -1.89), (0.13, 2), (0.09, 2.07), (0, 2.07)], c, g)
    for yy in (1.22, 1.29, 1.95, -1.85):
        cyl(0, 0, yy, 0.135, 0.035, gold, g)
    box(0, -0.14, 1.35, 0.072, 0.06, 1.1, gold, g)


def cases(id):
    f = group(name="Lined case")
    a = id == "equipment"
    material = mat("2d4650" if a else "834339", 0, 0.48, 38, 0.45)
    lining = mat("27414b" if a else "3e2639", 0, 0.9, 44, 0.41)
    box(0, 0, 0.21, 7.36, 9.13, 0.42, material, f, 0.21)
    outline(0, 0, 0.421, 6.86, 8.52, 0.026, gold, f)
    box(0, 0, 0.447, 6.66, 8.29, 0.09, lining, f)
    cols = 2 if a else 4
    rows = 2 if a else 5
    for j in range(rows):
        for i in range(cols):
            x = (i + 0.5 - cols / 2) * 6.4 / cols
            y = (j + 0.5 - rows / 2) * 8 / rows
            w, h = 6.4 / cols, 8 / rows
            box(x, y, 0.558, w - 0.05, h - 0.05, 0.145, lining, f, 0.072)
            box(x, y, 0.63, w - 0.19, h - 0.19, 0.026, black, f, 0.011)
            box(x, y, 0.65, w - 0.26, h - 0.26, 0.05, mat("17202c" if a else "241624", 0, 0.91, 31, 0.28), f, 0.023)
            for k in (-1, 1):
                stripe(x, y + k * (h / 2 - 0.159), 0.681, 0.25, 0.02, gold, f)
    for i in (-1, 1):
        for j in (-1, 1):
            box(3.49 * i, 4.36 * j, 0.414, 0.38, 0.42, 0.09, gold, f)
            cyl(3.49 * i, 4.36 * j, 0.47, 0.091, 0.03, copper, f)
            stripe(3.49 * i, 4.36 * j, 0.493, 0.093, 0.017, ink, f, j * 32)
        for y in (-2.71, 2.71):
            box(3.63 * i, y, 0.332, 0.32, 0.82, 0.28, gold, f, 0.05)
        box(1.6 * i, -4.49, 0.46, 0.74, 0.38, 0.21, gold, f, 0.045)
        box(1.6 * i, -4.49, 0.596, 0.48, 0.24, 0.085, copper, f, 0.025)
        for k in range(-9, 10):
            stripe(k * 0.285, 4.4 * i, 0.425, 0.172, 0.022, "dabc8d", f)
    # Twisted thread at the corners and side seams of the leather.
    for side in [-1, 1]:
        for stitch in range(45):
            y = -4.02 + stitch * 0.182
            if abs(abs(y) - 2.73) < 0.55:
                continue
            wire([(side * 3.51, y, 0.423), (side * 3.53, y + 0.12, 0.427)], 0.011, "b3875d", f)
        for k in (-1, 1):
            for i in range(3):
                stripe(3.673 * side, 2.71 * k + 0.149 * (i - 1), 0.477, 0.164, 0.042, copper, f)
            cyl(side * 1.6, k * 0.063 - 4.493, 0.645, 0.048, 0.025, black, f)
    for x in (-0.9, 0.9):
        box(x, -4.586, 0.21, 0.21, 0.43, 0.28, gold, f)
    box(0, -4.78, 0.21, 2.12, 0.24, 0.36, material, f, 0.1)


def frame_scene():
    # Start in the framing used for the card, with local material colors.
    # Full rendering remains in Cycles.
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != "VIEW_3D":
                continue
            viewport = area.spaces.active
            viewport.region_3d.view_perspective = "CAMERA"
            viewport.region_3d.view_camera_zoom = 10
            viewport.shading.color_type = "MATERIAL"
            viewport.overlay.show_overlays = False


def gift(name):
    start(name)
    if name in ("mouthpieces", "equipment"):
        cases(name)
    elif name == "pass":
        pass_scene()
    else:
        globals()[name]()
    stage_lighting(name)
    S.render.filepath = "//../web/" + name + ".webp"
    bpy.context.preferences.filepaths.save_version = 0
    # Convert display text to editable outlines. No third party font files
    # in the generated .blend assets, and no dependency on the source path.
    labels = [ob for ob in S.objects if ob.type == "FONT"]
    if labels:
        bpy.ops.object.select_all(action="DESELECT")
        for ob in labels:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = labels[0]
        bpy.ops.object.convert(target="CURVE")
    for font in list(bpy.data.fonts):
        if font.filepath and font.users == 0:
            bpy.data.fonts.remove(font)
    bpy.data.orphans_purge(do_recursive=True)
    frame_scene()
    bpy.ops.wm.save_as_mainfile(filepath=str(P / "source" / (name + ".blend")), compress=True, relative_remap=False)
    if not os.environ.get("ART_NO_RENDER"):
        bpy.ops.render.render(write_still=True)


def passcard(p, origin_x, origin_y, z, a):
    f = group(origin_x, origin_y, z, a, p, "Tournament credential")
    box(0, 0, 0, 3.85, 5.55, 0.125, mat("936578", 0.15, 0.35), f)
    box(0, 0, 0.077, 3.62, 5.17, 0.08, paper, f)
    box(0, 0.32, 0.127, 3.49, 4.39, 0.025, mat("362548", 0, 0.62, 34, 0.11), f)
    outline(0, 0.32, 0.148, 3.23, 4.11, 0.018, gold, f)
    for i in range(11):
        y = -1.4 + 0.31 * i
        for x in (-1.47, 1.47):
            stripe(x, y, 0.149, 0.086, 0.055, gold, f, 45)
    ring(0, 0.85, 0.162, 0.88, 0.024, gold, f)
    ring(0, 0.85, 0.162, 0.98, 0.011, gold, f)
    crown(0, 0.85, 0.167, 0.59, gold, f)
    text("SMOKE", 0, -0.611, 0.15, 0.494, cream, f, 1)
    text("C R O W N   C U P", 0, -1.018, 0.151, 0.25, gold, f)
    text("C O M P E T I T O R", 0, -1.47, 0.15, 0.176, cream, f)
    for j in range(44):
        stripe(-1.48 + 0.05 * j, -2.207, 0.127, U.choice([0.012, 0.033, 0.043]), 0.35, ink, f)
    text("01", 1.14, -2.208, 0.127, 0.492, ink, f)
    for j in (-1, 1):
        wire(
            [(j * 0.28, 2.6, 0.17), (j * 0.38, 3.36, 0.17), (j * 2.16, 7.5, 0.11)],
            0.129,
            mat("672549", 0, 0.63, 32, 0.15),
            f,
            False,
            True,
        )
    box(0, 2.691, 0.27, 1.18, 0.56, 0.165, gold, f)
    box(0, 2.86, 0.36, 0.79, 0.2, 0.05, copper, f)
    box(0, 2.571, 0.377, 0.826, 0.166, 0.053, steel, f)
    for j in (-1, 1):
        cyl(j * 0.477, 2.696, 0.381, 0.05, 0.079, copper, f, n=12)
        for k in range(43):
            stripe(1.859 * j, -2.568 + 0.118 * k, 0.071, 0.021, 0.064, cream, f)
    ring(0, 3.09, 0.263, 0.324, 0.058, gold, f)
    for i in range(54):
        a = pi * i / 27
        stripe(
            1.153 * sin(a),
            0.856 + 1.153 * cos(a),
            0.164,
            0.015,
            0.124 if i % 3 == 0 else 0.073,
            mat("d9ac77", metal=0.286),
            f,
            -i * 180 / 27,
        )
    return f


def pass_scene():
    g = group(0, -0.9, 0.14, -12)
    passcard(g, 0, 0, 0, 0)
    # A visitor's wristband lies beneath the badge, with a punched snap.
    strap = group(-1.376, -2.737, 0.023, 47)
    box(0, 0, 0, 1.031, 7.229, 0.037, mat("882c4c", 0.033, 0.669, 16, 0.214), strap)
    for j in (-1, 1):
        stripe(j * 0.417, 0, 0.026, 0.049, 7.14, gold, strap)
    for k in range(8):
        cyl(0, -3.241 + 0.305 * k, 0.031, 0.085, 0.025, black, strap, n=18)
    text("S • C • C", 0, 2.509, 0.046, 0.328, cream, strap, 1, 90)
    # Additional wristbands and two-toned woven lanyard
    for i in range(9):
        x = 1.63 + i * 0.29
        stripe(x, -4.32, 0.015, 0.16, 2.4, gold, None, 36)
    for a in [-1, 1]:
        f = group(a * 1.25, 4.7, 0.072, -23 * a, g)
        box(0, 0, 0, 0.83, 4.1, 0.075, mat("562341", 0, 0.75, 45, 0.19), f)
        for j in (-1, 1):
            stripe(0.345 * j, 0, 0.046, 0.025, 4.05, cream, f)
        text("S M O K E    C R O W N", 0, 0, 0.048, 0.254, gold, f, 0, 90)
        for k in range(17):
            stripe(0, -1.892 + 0.056 * k, 0.042, 0.54, 0.021, "7b4758", f, 9)
        for j in (-1, 1):
            stripe(0.288 * j, 0, 0.048, 0.018, 4.028, "bd7a68", f)
    g.scale = (1.19,) * 3


def book(origin_x, origin_y, z, a, cover, title, sub):
    f = group(origin_x, origin_y, z, a, name="Hand stitched journal")
    # Worn, brass-clad corners and folded paper bookmarks.
    ws = Random(8)
    for j in [-1, 1]:
        box(2.328, j * 3.008, 0.78, 0.321, 0.339, 0.077, gold, f, 0.031)
        for i in (-1, 1):
            cyl(2.338 + 0.078 * i, j * 3.026, 0.827, 0.027, 0.013, copper, f, n=14)
        for i in range(19):
            stripe(
                ws.uniform(-1.83, 1.86),
                ws.uniform(2.898, 3.107) * j,
                0.794,
                ws.uniform(0.036, 0.217),
                0.012,
                ws.choice(["c89661", "5a3024"]),
                f,
                ws.randint(-14, 14),
            )
    for i in range(3):
        t = group(0.626 + i * 0.313, 3.11, 0.614 - i * 0.094, 7 * i, f)
        box(0, 0, 0, 0.229, 0.477, 0.034, ["dc9950", "534661", "446270"][i], t)
    # Worn creases where the cover folds back.
    for n in range(9):
        x = -2.06 + 0.03 * sin(0.72 * n)
        path(
            [(x - 0.079, 0.35 * n - 2.556), (x, 0.38 * n - 2.433), (x + 0.047, 0.438 * n - 2.22)],
            0.794,
            0.009,
            "976647",
            f,
        )
    for zz in [0.068, 0.724]:
        box(0, 0, zz, 4.98, 6.34, 0.136, cover, f, 0.064)
    box(0.02, 0, 0.392, 4.75, 6.09, 0.58, paper, f)
    for i in range(10):
        box(0.02, 0, 0.14 + 0.053 * i, 4.76, 6.106, 0.008, "c9a879", f, 0.002)
    box(-2.34, 0, 0.395, 0.434, 6.34, 0.79, cover, f, 0.188)
    for x in (-1.971, 2.25):
        for i in range(34):
            stripe(x, i * 0.177 - 2.96, 0.798, 0.023, 0.098, "c89b72", f)
    for y in (-2.904, 2.904):
        for i in range(23):
            stripe(i * 0.181 - 1.89, y, 0.798, 0.109, 0.02, "c89b72", f)
    for i in (-1, 1):
        stripe(0.109, i * 2.7, 0.797, 3.77, 0.027, gold, f)
        for j in (-1, 1):
            star(0.114 + 1.76 * j, 2.53 * i, 0.801, 0.104, gold, f)
    for i in range(10):
        stripe(-2.301, -2.62 + 0.59 * i, 0.796, 0.325, 0.052, leather, f)
    text(title, 0.119, 0.057, 0.799, 0.651, "302127", f, 1)
    text(title, 0.11, 0.08, 0.807, 0.651, mat("f4c97f", 0.386, 0.416), f, 1)
    text(sub, 0.11, -0.49, 0.802, 0.186, cream, f, 0)
    for y, w in [(-2.14, 1.47), (-2.204, 0.802), (0.595, 1.53)]:
        stripe(0.11, y, 0.802, w, 0.018, gold, f)
    for i in range(3):
        box(2.454, -2.24 + i * 0.773, 0.476, 0.51, 0.488, 0.035, [red, "437f82", "c2a645"][i], f, a=[-2, 3, 1][i])
    path([(-0.77, -3), (-0.67, -3.68), (-0.351, -3.86)], 0.231, 0.134, "9f3139", f, bez=True)
    return f


def journal():
    f = book(-0.362, 0, 0.087, 10, mat("693026", 0.024, 0.474, 24, 0.537), "tonari", "H A J I M E")
    note = group(2.171, 2.631, 0.042, -23)
    box(0, 0, 0.004, 2.167, 3.252, 0.055, paper, note)
    for i in range(10):
        stripe(0.037, -1.213 + 0.256 * i, 0.041, 1.935, 0.016, "89777f", note)
    for j, caption in enumerate(["Day 3", "Mint", "Lemon"]):
        text(caption, 0.132, 0.914 - 0.471 * j, 0.053, 0.36, ink, note, 2)
    ring(-0.756, 1.106, 0.085, 0.066, 0.022, steel, note)
    # Flat strap position and latch rivets.
    for j in range(28):
        stripe(1.712, -2.962 + j * 0.212, 0.931, 0.026, 0.105, "ae7155", f)
    ring(0.116, 1.51, 0.8, 0.573, 0.015, gold, f)
    for i in range(3):
        x = 0.116 + 0.182 * (i - 1)
        path([(x, 1.23), (x + 0.07, 1.39), (x - 0.04, 1.58), (x + 0.026, 1.764)], 0.81, 0.033, gold, f, bez=True)
    box(1.71, 0, 0.863, 0.222, 6.36, 0.122, mat("4e2428", 0, 0.66, 29, 0.32), f)
    box(1.72, -1.37, 0.96, 0.419, 0.669, 0.15, gold, f, 0.069)
    jewel(1.72, -1.37, 1.059, 0.16, "336163", f)
    pen(3, -0.4, 0.18, -14, None, "314952")
    cafe_cup(-3.351, 3.786, 0.035, 119, 0.744)


def naru():
    f = book(-0.74, 0.675, 0.019, -11, mat("193f48", 0, 0.54, 32, 0.33), "Recettes", "P Â T I S S E R I E")
    # A small spill from the almond jar and a worn recipe corner.
    for i in range(67):
        x = U.uniform(-3.467, -0.634)
        y = U.uniform(-4.08, -3.164)
        r = U.uniform(0.007, 0.033)
        ball(x, y, r, r * 1.129, r * 0.85, r, paper, a=U.random() * 180, n=8)
    # whisk emblem
    for w in [0.168, 0.39, 0.55]:
        path([(0.08, 1), (0.08 - w, 1.93), (0.08, 2.24), (0.08 + w, 1.93)], 0.82, 0.02, gold, f, True, True)
    stripe(0.08, 0.929, 0.827, 0.115, 0.32, gold, f)
    g = group(0.93, -2.31, 0.868, 26)
    for i, (r, a, cap) in enumerate([(0.684, 28, "15 ml"), (0.52, -2, "5 ml"), (0.391, -29, "2 ml")]):
        p = group(0, -1.016, 0.126 * i, a, g, "Measuring spoon")
        # Each bowl rests on the cover, while its handle sits over the next.
        p.rotation_euler.x = (0.63 * r - 0.057 - 0.126 * i) / (2.455 + r)
        box(0, 1.214, 0, 0.27, 2.518, 0.12, silver, p)
        cyl(0, 0.046, 0, 0.178, 0.12, silver, p)
        text(cap, 0.012, 1.96, 0.068, 0.194, steel, p, 3, 90)
        rev(
            0,
            2.455 + r,
            0,
            [
                (0, -r * 0.63),
                (r * 0.594, -r * 0.551),
                (r, -r * 0.188),
                (r, 0.016),
                (0.932 * r, 0.035),
                (0.873 * r, -r * 0.14),
                (0.472 * r, -r * 0.451),
                (0, -r * 0.5),
            ],
            silver,
            p,
        )
        for k in range(6):
            stripe(U.uniform(-0.11, 0.11), U.uniform(0.5, 1.62), 0.068, 0.012, 0.182, steel, p, U.randint(-6, 18))
    ring(0, -1, 0.337, 0.284, 0.052, gold, g)
    cyl(0, -0.975, 0.162, 0.088, 0.381, gold, g)
    for i in range(3):
        ball(
            -2.203 + i * 0.344, -3.799 + i * 0.142, 0.117, 0.19, 0.34, 0.133, mat("8d481f", 0, 0.43, 13, 0.38), a=40
        )


def receipt():
    f = group(-0.18, -0.06, 0.023, -8, name="Till clipboard")
    box(0, 0, 0.216, 5.28, 7.34, 0.427, leather, f, 0.142)
    outline(0, 0, 0.431, 4.98, 6.984, 0.015, gold, f)
    box(0, 0, 0.498, 4.55, 6.68, 0.131, paper, f, a=-2)
    box(0, 0.18, 0.612, 4.056, 6.19, 0.066, "f9f6ec", f, a=2)
    g = group(0, 0.18, 0.657, 2, f)
    text("tonari", 0, 1.916, 0, 0.71, ink, g, 1)
    text("T O U S U    /    A", 0, 1.486, 0, 0.205, ink, g, 3)
    for y in (1.13, -0.37, -1.11):
        for i in range(22):
            stripe(i * 0.147 - 1.545, y, 0, 0.086, 0.018, ink, g)
    for i, t in enumerate(
        ["FLAVOUR        12 g", "ALUMINIUM       x 1", "COAL            x 3", "", "TABLE            04"]
    ):
        text(t, 0, 0.815 - 0.39 * i, 0, 0.262, ink, g, 3)
    text("Thank you", 0, -1.65, 0.007, 0.57, "ac2843", g, 2, -6)
    for k in range(27):
        stripe(k * 0.144 - 1.873, -2.926, 0.007, 0.064, 0.018, "a18e77", g)
    for k in range(4):
        stripe(1.803 - 0.052 * k, 1.273, 0.011, 0.018, 2.7, "d6c9b0", g)
    for j in range(65):
        stripe(-1.41 + 0.044 * j, -2.458, 0, U.choice([0.012, 0.035, 0.021]), 0.411, ink, g)
    box(0, 3.21, 0.689, 2.3, 0.612, 0.213, steel, f)
    box(0, 3.08, 0.861, 2.488, 0.322, 0.153, silver, f)
    for x in (-0.728, 0.728):
        cyl(x, 3.113, 0.953, 0.091, 0.062, gold, f)
    pen(3, 0.25, 0.202, -16, None, "953e40")
    for x, y, z in [(-3.15, -3.7, 0.092), (-3.42, -3.19, 0.277), (-3.97, -3.9, 0.08)]:
        cyl(x, y, z, 0.529, 0.15, gold)
        ring(x, y, z + 0.087, 0.424, 0.022, copper)
        text("50", x, y, z + 0.089, 0.415, copper, None, 1, -28)


def cards():
    for i, (title, sub, color, accent, a) in enumerate(
        [
            ("EDEN", "D O U B L E    A P P L E", "300f22", "dc4858", 10),
            ("tonari", "T O U S U    /    A", "fbdfaa", "80502a", -8),
            ("MELTY PUFF", "Y U Z U G A Y A", "ed80a2", "511531", 9),
        ]
    ):
        f = group(-0.55 if i == 1 else 0.26, 2.702 - 2.733 * i, 0.117 + i * 0.182, a, name="Shop cards")
        box(0, 0, 0.043, 5.98, 3.238, 0.161, paper, f)
        box(0, 0, 0.133, 5.98, 3.238, 0.061, mat(color, 0, 0.88, 32, 0.115), f)
        outline(0, 0, 0.166, 5.634, 2.855, 0.015, accent, f)
        for j in (-1, 1):
            for k in (-1, 1):
                star(2.591 * j, 1.164 * k, 0.173, 0.136, accent, f)
        text(title, 0, 0.106, 0.177, 0.548 if i == 2 else 0.788, accent, f, 1)
        text(sub, 0, -0.569, 0.176, 0.214, accent, f)
        if i == 0:
            for j in (-1, 1):
                ball(j * 0.122, 0.874, 0.182, 0.148, 0.184, 0.012, accent, f, 22 * j)
            path([(0.02, 0.986), (0.084, 1.215)], 0.18, 0.022, gold, f)
        else:
            star(0, 0.964, 0.175, 0.217, accent, f)


def gingham(z, c1, c2):
    g = group(-0.7, -1.2, z, -16)
    for i in range(-12, 13):
        for j in (-1, 1):
            stripe(
                i * 0.927 if j == 1 else 0,
                i * 0.927 if j == -1 else 0,
                0.011 * j,
                0.343,
                27,
                c1,
                g,
                0 if j == 1 else 90,
            )
    # Alternating narrow companion stripes
    for i in range(-10, 11):
        stripe(i * 0.927 + 0.244, 0, 0.025, 0.044, 26, c2, g)
        stripe(0, i * 0.927 + 0.244, 0.026, 26, 0.044, c2, g)


def tabletcat(x, y, z, p, m, r):
    def l(pts, k=1, curve=True):
        path([(x + i * r, y + j * r) for i, j in pts], z, 0.026 * r * k, m, p, False, curve)

    l(
        [
            (-0.68, 0.49),
            (-0.69, 0.77),
            (-0.84, 1.14),
            (-0.31, 0.951),
            (0.258, 0.943),
            (0.72, 1.26),
            (0.614, 0.801),
            (0.72, 0.461),
            (0.494, 0.208),
            (0.298, 0.12),
            (0.364, -0.14),
            (0.642, -0.421),
            (0.694, -0.895),
            (0.56, -0.975),
            (-0.49, -0.976),
            (-0.719, -0.948),
            (-0.68, -0.851),
            (-0.48, -0.786),
            (-0.406, 0.096),
            (-0.668, 0.287),
            (-0.68, 0.49),
        ]
    )
    l([(0.582, -0.931), (1.1, -0.834), (1.274, -0.45), (0.95, 0.168), (1.114, 0.5), (1.14, 0.799)], 1.2)
    l([(0.669, -0.813), (0.973, -0.623), (0.823, -0.048), (0.931, 0.415)], 0.58)
    l([(-0.14, -0.269), (-0.159, -0.851), (-0.286, -0.95)], 0.85)
    l([(0.438, -0.403), (0.134, -0.57), (0.18, -0.829), (0.031, -0.918)], 0.72)
    for i in (-1, 1):
        l([(0.223 * i, 0.59), (0.35 * i, 0.586), (0.46 * i, 0.68)])
        l([(0.43 * i, 0.385), (0.922 * i, 0.462)], 0.56)
        l([(0.469 * i, 0.322), (0.826 * i, 0.281)], 0.65)
        l([(0.035 * i, 0.45), (0.12 * i, 0.37), (0.183 * i, 0.42)], 0.86)


def tsumugi():
    g = group(-0.065, -0.097, 0.09, 9, name="Scorched drawing tablet")
    # The corner of a folded shawl, embroidery and edge stitching.
    f = group(2.88, 4.442, 0.018, -17)
    lilac = mat("624578", 0, 0.81, 15, 0.45, (1.9, 1.1, 1))
    box(0, 0, 0.02, 5.1, 6.15, 0.055, lilac, f, 0.017)
    for j in range(4):
        stripe(-2.434 + j * 0.082, 0, 0.051, 0.036, 6.1, "c699ae", f)
    for j in range(7):
        for k in range(3):
            x = -1.596 + 1.363 * k + 0.529 * (j % 2)
            y = -2.64 + 0.885 * j
            for b in range(5):
                ang = 2 * pi * b / 5
                ball(
                    x + 0.123 * cos(ang),
                    y + 0.123 * sin(ang),
                    0.054,
                    0.131,
                    0.065,
                    0.013,
                    "bc91b5",
                    f,
                    72 * b,
                    n=12,
                )
            cyl(x, y, 0.069, 0.077, 0.029, "c99757", f, n=12)
    # Case with slightly worn lip, speakers, dock, four-layer drawing surface.
    box(0, 0, 0.149, 6.65, 4.95, 0.298, mat("4c3a46", 0.49, 0.287, 14, 0.192), g, 0.137)
    box(0, 0, 0.292, 6.531, 4.827, 0.092, black, g)
    outline(0, 0, 0.343, 6.339, 4.645, 0.009, mat("695761", 0.63, 0.318), g)
    box(0, 0, 0.348, 6.019, 4.203, 0.017, mat("302239", 0.32, 0.215, 5, 0.016, glow=0.28), g, 0.007)
    box(0, 0.035, 0.358, 5.977, 3.577, 0.018, mat("211c36", 0.18, 0.305, 12, 0.028, glow=0.47), g, 0.004)
    glass = mat("19192c", 0.54, 0.189)
    for i in range(11):
        for b in [-1, 1]:
            d = cyl((1.74 + i * 0.084) * b, -2.477, 0.157, 0.031, 0.033, black, g, n=10)
            d.rotation_euler.x = pi / 2
    box(0, -2.473, 0.147, 0.37, 0.023, 0.115, black, g)
    for i in range(9):
        cyl(
            -1.321 + i * 0.33,
            -1.914,
            0.379,
            0.096,
            0.016,
            mat(
                ["f2ae58", "a15454", "cf7d7f", "85669f", "a995c5", "5895ae", "77a980", "d1d5c3", "dca0ba"][i],
                glow=0.245,
            ),
            g,
        )
    ring(1.319, -1.914, 0.394, 0.132, 0.014, cream, g, n=32)
    for b in [-1, 1]:
        for j in range(3):
            stripe(b * (2.609 + j * 0.099), 1.936, 0.384, 0.036, 0.092 + 0.038 * j, "f0d3cb", g)
    for i in range(5):
        stripe(-0.421 + 0.176 * i, 1.969, 0.382, 0.071, 0.063, mat("fbba8d", glow=0.766), g, 45)
    cyl(0, 2.235, 0.358, 0.051, 0.024, glass, g)
    cyl(0.024, 2.248, 0.375, 0.019, 0.007, silver, g)
    # A small evening city and the leaf-eared cat with its smoke tail.
    rng = Random(3)
    for i in range(12):
        x = -2.718 + 0.494 * i
        height = rng.uniform(0.386, 1.421) if abs(x) > 1.42 else rng.uniform(0.222, 0.625)
        stripe(
            x,
            -1.711 + height / 2,
            0.373,
            0.415,
            height,
            mat(rng.choice(["32294a", "392943", "493257"]), glow=0.31),
            g,
        )
        for row in range(int(height / 0.217)):
            for col in (-1, 1):
                if rng.random() < 0.6:
                    stripe(x + 0.086 * col, -1.594 + 0.206 * row, 0.382, 0.084, 0.097, mat("f59a4b", glow=1.023), g)
    for i in range(21):
        x = rng.uniform(-2.84, 2.84)
        if abs(x) < 1.349:
            continue
        y = rng.uniform(0.11, 1.662)
        star(x, y, 0.386, rng.uniform(0.033, 0.106), mat("ffd08a", glow=0.88), g)
    for side in [-1, 1]:
        x = side * 2.018
        stripe(x, 1.462, 0.384, 0.023, 0.692, mat("f0bb79", glow=0.55), g)
        ring(x, 1.03, 0.383, 0.254, 0.017, mat("ffc580", glow=0.837), g, n=28)
        for k in range(7):
            stripe(
                x + 0.056 * (k - 3), 1.032, 0.388, 0.017, 0.415 - 0.036 * abs(k - 3), mat("cc8368", glow=0.598), g
            )
        star(x, 0.709, 0.39, 0.087, mat("ff9e6b", glow=1.463), g)
    tabletcat(-0.279, -0.102, 0.404, g, mat("ebb6c5", glow=0.592), 1.308)
    # Add pencilled hatching and whisker marks to the cat drawing.
    for i in range(5):
        stripe(0.187 + 0.058 * i, -0.985 + 0.045 * i, 0.419, 0.187, 0.015, "dc758e", g, 57)
    for arr in [
        [(-1.308, 1.273), (-1.049, 1.253), (-0.754, 1.124)],
        [(0.617, 1.421), (0.479, 1.179), (0.217, 0.978)],
    ]:
        path(arr, 0.414, 0.015, "f09981", g)
    # Distinct burn and radiating impact cracks, with small pieces of exposed silver.
    burn = mat("271712", 0, 0.857, 27, 0.79)
    for i in range(63):
        u = rng.random()
        r = rng.uniform(0.038, 0.148)
        ball(
            -3.177 + u**2 * 1.148,
            2.269 - (1 - u) ** 2 * 0.947,
            0.344,
            r,
            r * 0.868,
            r * 0.48,
            burn if i % 7 else copper,
            g,
            180 * u,
            n=10,
        )
    for i in range(34):
        x = rng.uniform(-2.714, 2.921)
        stripe(
            x,
            -2.397 + rng.uniform(0.0, 0.053),
            0.341,
            rng.uniform(0.027, 0.146),
            0.007,
            "b8957e",
            g,
            rng.uniform(-9, 9),
        )
    for j in range(13):
        x = -2.454
        y = -1.048
        angle = (2 * pi / 13) * j
        points = [(x, y)]
        for i in range(rng.randint(3, 10)):
            x += rng.uniform(0.077, 0.315) * cos(angle + 0.27 * sin(i * 1.214))
            y += rng.uniform(0.108, 0.255) * sin(angle + 0.12 * cos(i * 0.471))
            if abs(x) > 2.993 or abs(y) > 2.083:
                break
            points.append((x, y))
        if len(points) > 1:
            path(points, 0.423, 0.007 if j % 3 else 0.012, "8f8191", g)
    pen(0.769, -3.553, 0.169, -72, None, mat("ecdeba", 0.115, 0.287))
    # A cup just inside the frame.
    cafe_cup(-2.728, 3.839, 0.079, -29, 0.862)


def minto():
    gingham(0.022, mat("a7d0bc", 0, 0.77, 17, 0.22), "d0e1cb")

    def pad(origin_x, origin_y, z, a):
        p = group(origin_x, origin_y, z, a, name="Vintage coffee mat")
        c = mat("f1d6a1", 0, 0.75, 19, 0.33)
        cyl(0, 0, 0.078, 2.24, 0.156, mat("b16f3b", 0, 0.89, 25, 0.43), p)
        cyl(0, 0, 0.164, 2.197, 0.06, c, p)
        for r, k in [(2.073, 0.037), (1.907, 0.018), (1.327, 0.013)]:
            ring(0, 0, 0.203, r, k, "725130", p)
        for i in range(36):
            t = 2 * pi * i / 36
            stripe(1.679 * cos(t), 1.679 * sin(t), 0.207, 0.139, 0.045, "865933", p, 10 * i)
        # The friend's seat gets the old, faded coffee-cup emblem.
        q = mat("895b3d", 0, 0.81, 28, 0.11)
        path(
            [(-0.78, 0.25), (-0.59, -0.30), (-0.32, -0.50), (0.14, -0.50), (0.41, -0.30), (0.60, 0.25)],
            0.212,
            0.043,
            q,
            p,
            bez=True,
        )
        stripe(-0.09, 0.251, 0.219, 1.442, 0.085, q, p)
        path(
            [(0.59, 0.166), (0.823, 0.215), (0.90, 0.031), (0.748, -0.159), (0.46, -0.224)],
            0.21,
            0.042,
            q,
            p,
            bez=True,
        )
        path(
            [(-0.93, -0.49), (-0.55, -0.61), (-0.09, -0.635), (0.39, -0.61), (0.75, -0.49)],
            0.212,
            0.039,
            q,
            p,
            bez=True,
        )
        for x, top in [(-0.413, 0.861), (-0.09, 1.06), (0.232, 0.861)]:
            path(
                [(x, 0.425), (x + 0.061, 0.579), (x - 0.04, top - 0.149), (x + 0.025, top)],
                0.212,
                0.033,
                q,
                p,
                bez=True,
            )
        # Wear over the print is fixed to the logo rather than camera space.
        for x, y in [(-0.73, 0.03), (-0.09, 0.25), (0.32, -0.615), (0.867, 0.114)]:
            ball(x, y, 0.248, 0.054, 0.019, 0.016, c, p, a=28, n=12)
        text("C A F É", 0, -0.964, 0.212, 0.244, q, p, 1)
        for i in range(7):
            t = U.random() * pi * 2
            ball(
                2.074 * cos(t),
                2.074 * sin(t),
                0.218,
                U.uniform(0.038, 0.136),
                0.058,
                0.013,
                c,
                p,
                a=t * 180 / pi,
                n=12,
            )
        # Two irregular tide marks left by wet glassware.
        for t in range(3):
            path(
                [
                    (
                        0.07 + (1.413 + 0.025 * t + 0.013 * cos(i * 0.887)) * cos(i * 0.051),
                        -0.08 + (1.413 + 0.021 * t + 0.026 * sin(i * 0.341)) * sin(i * 0.051),
                    )
                    for i in range(6 * t, 125 - 7 * t)
                ],
                0.213,
                0.009,
                mat("b18a59", rough=0.81),
                p,
            )
        for i in range(64):
            a = i * 0.098
            r = U.uniform(1.732, 2.078)
            ball(
                r * cos(a),
                r * sin(a),
                0.236,
                0.036,
                0.017,
                0.005,
                U.choice(["cdb07f", "ab7648", "d8bb86"]),
                p,
                a=U.uniform(0, 177),
                n=10,
            )
        return p

    pad(-0.936, -0.75, 0.06, 17)
    pad(0.51, -1.164, 0.284, -11)
    cafe_cup(-1.759, 3.228, 0.062, 39, 1)
    leaves(2.21, 1.481)
    # Original teaspoon lying across a folded napkin.
    f = group(1.331, 3.03, 0.089, -42)
    box(0, 0, 0.019, 1.276, 3.097, 0.039, paper, f)
    for i in [-1, 1]:
        stripe(0.479 * i, 0, 0.042, 0.026, 3.049, "427568", f)
    box(0, -0.332, 0.167, 0.125, 2.106, 0.103, silver, f)
    basin = rev(
        0,
        0.882,
        0.159,
        [(0, -0.113), (0.16, -0.097), (0.27, 0.04), (0.269, 0.067), (0.159, -0.054), (0, -0.077)],
        silver,
        f,
    )
    basin.scale.y = 1.466
    for i in range(4):
        stripe(0, -1.306 + 0.053 * i, 0.229, 0.095, 0.012, copper, f)


def cafe_cup(x0, y0, z0, rotation, scale):
    u = group(x0, y0, z0, rotation)
    u.scale = (scale,) * 3
    cyl(0, 0, 0.123, 1.613, 0.236, cream, u)
    ring(0, 0, 0.249, 1.424, 0.033, gold, u)
    rev(
        0,
        0,
        0.236,
        [
            (0, 0),
            (0.691, 0.028),
            (0.934, 0.571),
            (1.003, 1.18),
            (0.962, 1.23),
            (0.903, 1.168),
            (0.653, 0.273),
            (0, 0.095),
        ],
        "ffedce",
        u,
    )
    cyl(0, 0, 1.317, 0.899, 0.139, mat("54271b", 0, 0.211), u)
    path([(0.89, 0.343), (1.552, 0.445), (1.552, -0.449), (0.89, -0.371)], 0.959, 0.124, cream, u, bez=True)
    for i in range(31):
        t = U.random() * 2 * pi
        v = U.random() * 0.044 + 0.012
        ball(0.83 * cos(t), 0.83 * sin(t), 1.391, v, v, 0.009, "a06430", u, n=12)
    ring(0, 0, 1.442, 0.975, 0.016, gold, u)
    ring(0, 0, 1.411, 0.88, 0.013, "be7835", u)
    for j in range(8):
        pts = []
        for i in range(36):
            angle = j * 0.453 + i * 0.091
            r = 0.731 + 0.023 * sin(j * 0.567) + 0.048 * cos(3 * angle + j * 0.227)
            pts.append((r * cos(angle), r * sin(angle)))
        path(pts, 1.398, 0.007, mat("985327", rough=0.223), u)


def leaves(x, y):
    # Serrated leaf edges and a slightly folded blade.
    for ang, scale in [(-68, 0.82), (-13, 1.2), (39, 1.04)]:
        q = group(x, y, 0.104, ang)
        q.scale = (scale,) * 3
        v = []
        f = []
        for k in range(25):
            t = k / 24
            w = sin(t * pi) ** 0.8 * (0.292 if k % 2 else 0.346)
            v.extend([(-w, t, 0.045), (0.023 * sin(2 * pi * t), t, 0.087 + sin(t * pi) * 0.094), (w, t, 0.045)])
            if k:
                i = k * 3
                f.extend([(i - 3, i - 2, i + 1, i), (i - 2, i - 1, i + 2, i + 1)])
        mesh(v, f, 0, 0, 0, mat("4c8157", 0, 0.69, 13, 0.42), q, smooth=True)
        wire([v[3 * i + 1] for i in range(25)], 0.009, "a3b369", q)
        for k in range(4, 21, 4):
            for side in (-1, 1):
                wire([v[3 * k + 1], v[(k + 2) * 3 + 1 + side]], 0.007, "87af65", q)


def ageha():
    pink = mat("f45e97", 0.22, 0.36)
    pearl = mat("fbb6c7", 0.18, 0.223)
    f = group(-1.034, 0.295, 0.056, 14, name="Decorated flip phone")
    for j in (-1, 1):
        box(0, j * 1.822, 0.24, 3.072, 3.47, 0.467, pink, f, 0.229)
        box(0, j * 1.822, 0.475, 2.982, 3.395, 0.143, silver, f, 0.062)
        box(0, j * 1.822, 0.574, 2.867, 3.285, 0.145, pearl, f, 0.062)
    o = cyl(0, 0, 0.461, 0.272, 2.927, pink, f)
    o.rotation_euler.y = pi / 2
    for x in (-1.2, 1.2):
        cyl(x, 0, 0.71, 0.11, 0.063, gold, f)
    box(0, 1.808, 0.648, 2.36, 2.526, 0.068, ink, f)
    box(0, 1.802, 0.69, 2.147, 2.322, 0.048, mat("ac285d", glow=0.176), f)
    text("17:08", 0, 2.004, 0.725, 0.601, "fff5ea", f)
    text("MELTY  PUFF", 0, 1.42, 0.724, 0.217, cream, f)
    for k in range(8):
        stripe(-0.816 + 0.229 * k, 1.033, 0.721, 0.111, 0.102, "f785a8", f, 45)
    for i in (-1, 1):
        for j in range(11):
            jewel(i * 1.298, 0.52 + j * 0.248, 0.67, 0.098, U.choice([pink, cream, "e53774"]), f)
        for j in range(5):
            jewel(i * (0.371 + j * 0.229), 3.25, 0.67, 0.096, cream, f)
        box(i * 0.91, -0.753, 0.743, 0.65, 0.462, 0.189, pink, f, 0.076)
    cyl(0, -0.741, 0.753, 0.489, 0.212, gold, f)
    cyl(0, -0.741, 0.847, 0.347, 0.131, pink, f)
    star(0, -0.741, 0.919, 0.221, cream, f)
    for i, q in enumerate("123456789*0#"):
        x = 0.816 * (i % 3 - 1)
        y = -1.529 - 0.507 * (i // 3)
        box(x, y, 0.715, 0.718, 0.418, 0.178, "f8ded7", f, 0.084)
        text(q, x, y, 0.814, 0.29, "8c3351", f)
    # Bezel, two tiny signal indicators and speaker mesh.
    for i in range(4):
        stripe(-0.872 + 0.078 * i, 2.706 + 0.035 * i, 0.723, 0.046, 0.09 + 0.07 * i, cream, f)
    outline(0.749, 2.73, 0.723, 0.371, 0.174, 0.018, cream, f)
    stripe(0.711, 2.733, 0.729, 0.238, 0.108, cream, f)
    for i in range(4):
        cyl(-0.122 + 0.083 * i, 3.249, 0.663, 0.026, 0.036, ink, f, n=10)
    for i, icons in enumerate(
        (("+-", "ABC", "DEF"), ("GHI", "JKL", "MNO"), ("PQRS", "TUV", "WXYZ"), ("", "+", ""))
    ):
        for j, icon in enumerate(icons):
            if icon:
                text(icon, (j - 1) * 0.816, -1.641 - 0.507 * i, 0.816, 0.082, "8c3351", f)
    # enamel and plush bear
    g = group(2.02, -0.98, 0.16, -16, name="Bear charm")
    fur = mat("b66945", 0, 0.86, 28, 0.74)
    for i in (-1, 1):
        ball(i * 0.556, 0.771, 0.485, 0.362, 0.376, 0.25, fur, g)
        ball(i * 0.556, 0.773, 0.68, 0.201, 0.223, 0.081, pearl, g)
        ball(i * 0.583, -0.689, 0.455, 0.226, 0.372, 0.245, fur, g, 36 * i)
        ball(i * 0.34, -1.41, 0.463, 0.289, 0.312, 0.362, fur, g)
    ball(0, -0.827, 0.469, 0.52, 0.731, 0.48, fur, g)
    ball(0, 0.27, 0.589, 0.872, 0.707, 0.563, fur, g)
    ball(0, 0.102, 1.103, 0.336, 0.212, 0.094, cream, g)
    ball(0, 0.18, 1.201, 0.132, 0.095, 0.036, ink, g)
    for side in [-1, 1]:
        path(
            [(0, 0.129), (0.019 * side, 0.056), (0.092 * side, 0.027), (0.158 * side, 0.07)],
            1.204,
            0.015,
            ink,
            g,
            bez=True,
        )
        ball(0.406 * side, 0.147, 1.096, 0.11, 0.043, 0.013, "bd675e", g)
        for j in range(6):
            hue = mat("cca773", 0, 0.69, 19, 0.114)
            stripe(0.233 * side + j * 0.043 * side, -1.47 + 0.018 * sin(j * 0.7), 0.804, 0.034, 0.013, hue, g, 39)
    for i in (-1, 1):
        ball(0.329 * i, 0.394, 1.102, 0.085, 0.091, 0.067, black, g)
        ball(0.329 * i - 0.022, 0.425, 1.16, 0.025, 0.025, 0.019, cream, g)
        ball(0.173 * i, -0.418, 0.927, 0.233, 0.166, 0.128, pink, g)
    ball(0, -0.418, 0.996, 0.112, 0.132, 0.105, gold, g)
    ring(0, 1.279, 0.351, 0.347, 0.066, gold, g)
    ring(1.535, 2.222, 0.358, 0.145, 0.039, gold, f)
    wire(
        [
            (2.451, 0.629, 0.564),
            (2.934, 1.612, 0.218),
            (1.972, 1.925, 0.171),
            (0.012, 2.776, 0.417),
            (-0.105, 2.801, 0.331),
        ],
        0.049,
        "943751",
        bez=True,
    )
    for i in range(16):
        jewel(
            U.uniform(1.12, 3.86),
            U.uniform(2.353, 4.791),
            0.062,
            U.uniform(0.059, 0.136),
            U.choice([pearl, pink, cream]),
        )


def dial(x, y, z, r, minutes, p):
    f = group(x, y, z, p=p)
    cyl(0, 0, 0.22, r, 0.44, red if minutes else steel, f, 0.109)
    ring(0, 0, 0.339, r * 0.987, 0.032, copper if minutes else silver, f)
    ring(0, 0, 0.56, r * 0.843, 0.013, copper if minutes else steel, f)
    for j in range(8):
        t = j * 0.25 * pi
        stripe(sin(t) * r * 0.901, cos(t) * r * 0.901, 0.529, 0.026, 0.06, steel, f, j * 45)
    cyl(0, 0, 0.444, r * 0.936, 0.11, silver, f)
    cyl(0, 0, 0.511, r * 0.867, 0.11, paper, f)
    for i in range(60 if minutes else 51):
        a = i * pi / 30 if minutes else (i - 25) * pi / 30
        major = i % 5 == 0
        stripe(
            r * 0.761 * sin(a),
            r * 0.761 * cos(a),
            0.57,
            0.042 if major else 0.022,
            r * (0.143 if major else 0.06),
            ink,
            f,
            -6 * i,
        )
        if major:
            text(
                str(i if minutes else (i * 2) % 120),
                r * 0.579 * sin(a),
                r * 0.579 * cos(a),
                0.575,
                r * 0.18,
                ink,
                f,
                3,
            )
    if minutes:
        cyl(0, 0, 0.66, 0.406 * r, 0.153, red, f)
        box(0, 0, 0.828, 0.345, 1.327, 0.414, red, f, 0.119, -29)
        stripe(0.296, 0.523, 1.035, 0.062, 0.287, paper, f, -29)
    else:
        stripe(0.324, 0.185, 0.613, 0.067, r * 0.872, "b92c33", f, -60)
        cyl(0, 0, 0.64, 0.12, 0.136, gold, f)
        text("%", 0, -0.377, 0.585, 0.268, ink, f, 1)


def steve():
    gingham(0.021, "d98571", "e0a47f")
    f = group(0.526, -1.33, 0.093, 12, name="Recipe cards")
    for i, a in enumerate([-6, 5, 0]):
        box(0, 0, 0.08 * i, 5.923, 3.737, 0.077, paper, f, a=a)
    for i in range(6):
        stripe(0, 0.756 - 0.426 * i, 0.204, 5.63, 0.015, "7e8aa7", f)
    stripe(-2.48, -0.334, 0.207, 0.019, 2.782, "c44b48", f)
    text("Mountain Mist", 0, 1.181, 0.213, 0.863, "313558", f, 2)
    for i, t in enumerate(["lemon + lime", "a pinch of mint", "low heat", "take it slow!"]):
        text(t, -0.172, 0.557 - i * 0.462, 0.216, 0.524, "3f4363", f, 2, i * 1.31)
    for i in range(2):
        ball(
            2.12 - 0.353 * i, -0.121 - 0.62 * i, 0.226, 0.293, 0.456, 0.023, ["b6bd46", "b9a432"][i], f, 18 + 29 * i
        )
        path(
            [(2.01 - 0.351 * i, 0.113 - 0.62 * i), (2.268 - 0.351 * i, 0.432 - 0.62 * i)], 0.235, 0.031, "45705a", f
        )
    dial(-0.886, 1.852, 0.333, 1.81, True, None)
    pen(-2.224, -3.202, 0.468, 64, None, "253857")


def volk():
    f = book(-0.52, -0.103, 0.028, -9, mat("152535", 0, 0.576, 43, 0.473), "NIGHTSIDE", "FIELD  NOTES")
    text("V. I.", 0, 1.619, 0.802, 0.721, silver, f, 1)
    g = group(0.361, -0.122, 0.856, 14, name="Thermo-hygrometer")
    box(0, 0, 0.362, 3.814, 5.961, 0.721, mat("233643", 0.44, 0.33, 26, 0.182), g, 0.242)
    outline(0, 0, 0.726, 3.561, 5.65, 0.027, silver, g)
    dial(0, 0.943, 0.739, 1.526, False, g)
    box(0, -1.438, 0.797, 2.976, 1.159, 0.151, black, g)
    box(0, -1.438, 0.871, 2.782, 0.986, 0.079, "83999a", g)
    text("22.8°C", 0, -1.458, 0.925, 0.701, "1a2c36", g, 3)
    for i in range(7):
        box(0.304 * (i - 3), -2.343, 0.757, 0.111, 0.333, 0.079, black, g)
    for x in (-1.582, 1.582):
        for y in (-2.563, 2.563):
            cyl(x, y, 0.742, 0.085, 0.061, silver, g)
            stripe(x, y, 0.78, 0.115, 0.012, ink, g, 42)
    pen(2.717, -0.198, 0.174, 9, None, steel)


def vertical(x, y, z, p=None, a=0):
    g = group(x, y, z, a, p)
    g.rotation_euler.x = pi / 2
    return g


def applemark(x, y, z, r, p):
    for i in (-1, 1):
        ball(x + i * 0.38 * r, y, z, 0.536 * r, 0.718 * r, 0.013, "b72937" if i < 0 else "74863a", p, a=i * 16)
    path([(x, y + 0.4 * r), (x + 0.29 * r, y + 1.128 * r)], z + 0.021, 0.045 * r, gold, p)
    ball(x - 0.18 * r, y + 0.88 * r, z, 0.32 * r, 0.128 * r, 0.023, "375331", p, -22)


def adam():
    # Two ranks of differently coloured double-apple tins
    w = mat("361525", 0, 0.48, 4, 0.086, (0.4, 3, 1))
    box(0, 4.489, 3.41, 11, 0.29, 8, w)
    for side in (-1, 1):
        box(side * 3.727, 3.52, 3.26, 0.208, 1.842, 6.71, w)
    for i in range(3):
        z = i * 2.004 + 0.12
        box(0, 3.459, z, 7.784, 2.074, 0.217, wood)
        box(0, 2.433, z, 7.629, 0.062, 0.042, gold)
        if i == 2:
            continue
        for j in range(5):
            x = (j - 2) * 1.42
            g = group(x, 3.198, z + 0.113, U.randint(-9, 9))
            clr = [
                "672334",
                "3c5b4b",
                "603c27",
                "4d1b29",
                "393042",
                "3a4652",
                "77332c",
                "27352f",
                "38304c",
                "81302f",
            ][i * 5 + j]
            cyl(0, 0, 0.754, 0.611, 1.481, mat(clr, 0.26, 0.362), g, 0.067)
            cyl(0, 0, 1.465, 0.642, 0.206, gold if j % 2 else steel, g)
            for height in (1.376, 1.512):
                ring(0, 0, height, 0.64, 0.013, mat("4c2e2d", metal=0.417), g, n=30)
            for height in (0.213, 1.107):
                ring(0, 0, height, 0.615, 0.014, mat("d0a379", metal=0.221), g, n=32)
            for a in (0.091, 1.282):
                cyl(0, 0, a, 0.622, 0.044, copper if j % 2 else gold, g)
            k = vertical(0, -0.615, 0.72, g)
            # Each producer chose a different cut for the pinstriped label.
            if (j + i) % 3 == 0:
                outline(0, 0.071, 0.004, 0.797, 0.831, 0.016, gold, k)
            if (j + i) % 3 == 1:
                ring(0, 0.081, 0.004, 0.434, 0.018, gold, k, n=36)
            applemark(0, 0.179, 0.013, 0.289, k)
            text(f"D. A.  {5 * i + j + 1:02d}", 0, -0.262, 0.014, 0.161, cream, k, 1)
    plaque = vertical(0, 3.327, 4.704)
    box(0, 0, 0, 4.723, 0.969, 0.168, w, plaque)
    outline(0, 0, 0.097, 4.557, 0.791, 0.023, gold, plaque)
    text("E D E N", 0, 0.021, 0.095, 0.647, gold, plaque, 1)
    for k in [-1, 1]:
        star(1.762 * k, 0, 0.111, 0.252, gold, plaque)
    base = group(-0.201, -1.123, 0.034, 4, name="EDEN perfume")
    cyl(0, 0, 0.136, 2.404, 0.265, black, base, 0.108)
    ring(0, 0, 0.223, 2.37, 0.041, gold, base)
    ring(0, 0, 0.271, 2.108, 0.022, gold, base)
    ruby = mat("950922", 0.525, 0.172)
    for j in range(84):
        a = pi * j / 42
        ball(2.235 * sin(a), 2.235 * cos(a), 0.276, 0.032, 0.033, 0.02, gold, base, n=8)
    bs = ruby.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Coat Weight"].default_value = 0.647
    bs.inputs["Transmission Weight"].default_value = 0.168
    bs.inputs["IOR"].default_value = 1.486
    bs.inputs["Coat Roughness"].default_value = 0.19
    rev(
        0,
        0,
        0.279,
        [
            (0, 0.188),
            (0.396, 0),
            (0.825, 0.018),
            (1.143, 0.222),
            (1.41, 0.666),
            (1.707, 1.486),
            (1.66, 2.086),
            (1.486, 2.412),
            (1.216, 2.681),
            (0.818, 2.756),
            (0.482, 2.57),
            (0, 2.52),
        ],
        ruby,
        base,
        96,
    )
    for r, z, h, m in [
        (0.524, 2.981, 0.296, gold),
        (0.394, 3.161, 0.179, black),
        (0.392, 3.411, 0.415, gold),
        (0.598, 3.727, 0.19, gold),
        (0.57, 3.844, 0.163, black),
    ]:
        cyl(0, 0, z, r, h, m, base)
    for i in range(28):
        ball(0.39 * cos(i * pi / 14), 0.39 * sin(i * pi / 14), 3.434, 0.027, 0.027, 0.21, copper, base, n=10)
    # Gold filigree leaf cut and folded in the round, with paired enamel veins.
    v = []
    faces = []
    for i in range(23):
        t = i / 22
        for s0 in (-1, 0, 1):
            rr = 0.367 * sin(t * pi) ** 0.78
            v.append(
                (
                    0.36 + 1.398 * t - 0.102 * rr * s0,
                    -0.136 - 0.294 * sin(t * pi) + abs(s0) * 0.163,
                    3.189 + 0.532 * t + s0 * rr + 0.068 * sin(2 * pi * t),
                )
            )
        if i:
            k = i * 3
            faces.extend([(k - 3, k - 2, k + 1, k), (k - 2, k - 1, k + 2, k + 1)])
    mesh(v, faces, 0, 0, 0, mat("346144", 0.461, 0.318), base, smooth=True)
    for edge in (0, 1, 2):
        wire(v[edge::3], 0.019, gold, base)
    for n in range(4, 19, 4):
        for j in (0, 2):
            wire([v[n * 3 + 1], v[(n + 3) * 3 + j]], 0.013, gold, base)
    # Soft ridges in the ruby bottle, with a jewel set into its stopper.
    ring(0, 0, 3.883, 0.503, 0.029, gold, base)
    jewel(0, 0, 3.942, 0.238, "751625", base)
    for j in range(25):
        a = pi * j / 12.5
        wire(
            [
                (r * sin(a), r * cos(a), z + 0.28)
                for r, z in [(0.59, 2.629), (0.817, 2.747), (1.206, 2.671), (1.477, 2.409), (1.663, 2.068)]
            ],
            0.026,
            ruby,
            base,
            bez=True,
        )
    k = vertical(0, -1.682, 1.899, base)
    k.rotation_euler.x = radians(64)
    cyl(0, 0, 0, 0.702, 0.102, gold, k)
    cyl(0, 0, 0.057, 0.643, 0.051, "380f21", k)
    ring(0, 0, 0.095, 0.568, 0.013, gold, k)
    text("EDEN", 0, 0.097, 0.101, 0.294, gold, k, 1)
    text("P A R F U M", 0, -0.13, 0.101, 0.126, cream, k, 1)
    # Silk atomizer bulb
    wire(
        [(-0.35, 0.022, 3.434), (-1.82, 0.022, 3.287), (-2.642, -0.211, 2.41), (-2.678, -0.956, 0.875)],
        0.084,
        black,
        base,
        bez=True,
    )
    ball(-2.611, -1.121, 0.662, 0.586, 0.524, 0.761, mat("581a2e", 0, 0.62, 29, 0.42), base)
    cyl(-2.62, -1.112, 1.345, 0.245, 0.221, gold, base)
    for j in range(17):
        a = j * pi / 8.5
        wire(
            [
                (
                    -2.611 + 0.587 * cos(a) * cos(i * 0.176),
                    -1.121 + 0.529 * sin(a) * cos(i * 0.176),
                    0.662 + 0.763 * sin(i * 0.176),
                )
                for i in range(-7, 8)
            ],
            0.012,
            mat("8e4b4b", 0.062, 0.543),
            base,
        )
    for r, z in [(0.228, 1.433), (0.191, 1.599)]:
        cyl(-2.62, -1.112, z, r, 0.179, copper, base)


def samples():
    for i in range(2):
        z = 0.242 + i * 1.879

        box(0, 1.285 - 2.513 * (1 - i), z * 0.5, 7.541, 2.588, z, wood, b=0.102)
        box(0, 1.285 - 2.513 * (1 - i) - 1.27, z - 0.061, 7.383, 0.08, 0.042, gold)
        for j in range(3):
            f = group((j - 1) * 2.244, -1.287 + 2.493 * i, z, U.randint(-10, 10), name="Sample vial")
            clr = ["eeb843", "ba3341", "559f75", "d97a3a", "694e86", "933955"][i * 3 + j]
            label = ["LEMON", "APPLE", "MINT", "PEACH", "GRAPE", "ROSE"][i * 3 + j]
            lacquer = mat(clr, 0.324, 0.167, 3, 0.044)
            shader = lacquer.node_tree.nodes.get("Principled BSDF")
            shader.inputs["Coat Weight"].default_value = 0.71
            shader.inputs["Coat Roughness"].default_value = 0.127
            shader.inputs["Transmission Weight"].default_value = 0.253
            for z1 in (0.108, 0.221, 1.798):
                ring(0, 0, z1, 0.791, 0.016, lacquer, f)
            # Ribbed lacquer caps. Contrasting foil on the edge of the seal.
            for k in range(36):
                a = k * pi / 18
                cyl(0.617 * sin(a), 0.617 * cos(a), 2.694, 0.029, 0.261, mat("513137", 0.228, 0.311), f, n=8)
            for z1 in (2.53, 2.825):
                ring(0, 0, z1, 0.634, 0.018, copper, f, n=40)
            rev(
                0,
                0,
                0,
                [
                    (0, 0),
                    (0.693, 0),
                    (0.781, 0.073),
                    (0.792, 0.351),
                    (0.792, 1.741),
                    (0.761, 1.917),
                    (0.525, 2.16),
                    (0.486, 2.251),
                    (0.486, 2.439),
                    (0, 2.439),
                ],
                lacquer,
                f,
            )
            for z1, r in [(2.313, 0.546), (2.462, 0.619)]:
                cyl(0, 0, z1, r, 0.144, gold, f)
            cyl(0, 0, 2.696, 0.628, 0.352, mat("382532", 0.26, 0.354, 18, 0.29, (2, 2, 0.25)), f)
            ring(0, 0, 2.861, 0.519, 0.019, gold, f)
            text(f"{3 * i + j + 1:02d}", 0, 0, 2.881, 0.467, gold, f, 1)
            for z1 in (0.421, 1.677):
                ring(0, 0, z1, 0.797, 0.024, gold, f)
            g = vertical(0, -0.801, 1.103, f)
            # The paper label wraps around the front edge of the bottle.
            v = []
            faces = []
            for k in range(33):
                a = (k - 16) * 0.058
                for dz in [-0.478, 0.478]:
                    v.append((0.812 * sin(a), -0.812 * cos(a), 1.103 + dz))
                if k:
                    faces.append((k * 2 - 2, k * 2, k * 2 + 1, k * 2 - 1))
            mesh(v, faces, 0, 0, 0, paper, f, smooth=True)
            box(0, 0, 0.015, 0.986, 0.956, 0.032, paper, g)
            outline(0, 0, 0.041, 0.957, 0.824, 0.016, "b48643", g)
            text("T O N A R I", 0, -0.333, 0.059, 0.086, ink, g, 1)
            text(label, 0, -0.035, 0.049, 0.221, ink, g, 1)
            star(0, 0.221, 0.047, 0.115, clr, g)
            stripe(0, -0.244, 0.049, 0.563, 0.022, clr, g)
    leaves(-1.5, -3.86)
    # A sliced wheel of citrus near the vials.
    for i in range(2):
        g = group(0.869 + i * 0.946, -3.386 - 0.318 * i, 0.141 + 0.277 * i, -14 + i * 8)
        cyl(0, 0, 0, 0.806, 0.254, mat("c67b28", 0, 0.47, 21, 0.184), g)
        cyl(0, 0, 0.129, 0.766, 0.028, paper, g)
        cyl(0, 0, 0.149, 0.664, 0.021, mat("eaad37", 0, 0.285, 27, 0.177), g)
        cyl(0, 0, 0.171, 0.091, 0.022, cream, g)
        for j in range(10):
            a = j * pi / 5
            stripe(0.34 * sin(a), 0.34 * cos(a), 0.164, 0.023, 0.672, cream, g, -36 * j)


def medal(x, y, z, a, p=None, metal=None):
    g = group(x, y, z, a, p, "Competition medal")
    ma = metal or gold
    cyl(0, 0, 0, 1.072, 0.168, ma, g)
    ring(0, 0, 0.095, 0.966, 0.035, ma, g)
    cyl(0, 0, 0.098, 0.865, 0.052, mat("522034", 0.233, 0.428), g)
    ring(0, 0, 0.149, 0.787, 0.011, ma, g)
    crown(0, 0.041, 0.148, 0.522, ma, g)
    for i in range(24):
        cyl(0.919 * cos(i * pi / 12), 0.919 * sin(i * pi / 12), 0.113, 0.024, 0.041, ma, g, n=8)
    ring(0, 1.14, 0.01, 0.191, 0.054, ma, g)
    for i in (-1, 1):
        f = group(0.34 * i, 1.929, 0.022, -22 * i, g)
        box(0, 0, 0.013, 0.504, 1.412, 0.046, mat("8b2933", 0, 0.78, 36, 0.38), f)
        for j in (-1, 1):
            stripe(0.174 * j, 0, 0.043, 0.041, 1.401, paper, f)
    return g


def trophies():
    f = group(-0.168, 0.598, 0.03, 5, name="Smoke Crown Cup")
    cyl(0, 0, 0.169, 1.824, 0.36, black, f, 0.124)
    cyl(0, 0, 0.392, 1.686, 0.094, gold, f)
    cyl(0, 0, 0.844, 1.583, 0.909, mat("2a1927", 0.222, 0.416, 9, 0.153), f, 0.118)
    cyl(0, 0, 1.302, 1.492, 0.155, gold, f)
    p = vertical(0, -1.61, 0.849, f)
    box(0, 0, 0.015, 2.227, 0.718, 0.083, gold, p)
    text("SMOKE CROWN", 0, 0.133, 0.076, 0.244, ink, p, 1)
    text("C U P", 0, -0.172, 0.076, 0.251, ink, p)
    rev(
        0,
        0,
        1.324,
        [
            (0, 0),
            (1.306, 0),
            (1.207, 0.218),
            (0.897, 0.361),
            (0.55, 0.599),
            (0.37, 1.308),
            (0.43, 1.939),
            (0.712, 2.295),
            (1.644, 2.84),
            (1.884, 3.186),
            (2.061, 4.183),
            (2.203, 4.594),
            (2.212, 4.674),
            (2.064, 4.654),
            (1.903, 4.039),
            (1.729, 3.291),
            (1.508, 2.979),
            (0.581, 2.511),
            (0, 2.484),
        ],
        gold,
        f,
        96,
    )
    for r, z in [(1.912, 4.655), (2.099, 5.599), (2.189, 5.993), (0.503, 3.293), (0.44, 2.461)]:
        ring(0, 0, z, r, 0.066, copper, f)
    ball(0, 0, 2.829, 0.626, 0.626, 0.406, gold, f)
    for side in (-1, 1):
        wire(
            [
                (x * side, 0, z)
                for x, z in [
                    (1.982, 5.528),
                    (2.878, 5.803),
                    (3.129, 5.49),
                    (2.777, 4.44),
                    (1.203, 3.428),
                    (0.823, 3.366),
                ]
            ],
            0.149,
            gold,
            f,
            bez=True,
        )
        ball(2.916 * side, 0, 5.776, 0.193, 0.209, 0.184, copper, f)
    q = vertical(0, -2.013, 5.053, f)
    q.rotation_euler.x = radians(78)
    crown(0, 0, 0.061, 0.603, mat("512437", 0.435, 0.416), q)
    # Hammered copper around the rim. Small gold leaf confetti at the base.
    for i in range(48):
        a = i * 2 * pi / 48
        ball(2.142 * cos(a), 2.142 * sin(a), 5.786, 0.041, 0.041, 0.077, copper, f, n=10)
    for i in range(38):
        x = U.uniform(-4.11, 4.11)
        y = U.uniform(-4.4, 3)
        if x * x + y * y < 4.61:
            continue
        stripe(
            x,
            y,
            0.019,
            U.uniform(0.076, 0.283),
            U.uniform(0.041, 0.096),
            U.choice([silver, gold, copper]),
            a=U.randint(-70, 70),
        )
    medal(1.303, -3, 0.197, -38)
    medal(-1.294, -2.923, 0.138, 35, None, silver)


def sumi():
    p = group(-0.183, 1.032, 0.075, -12, name="Old tool chest")
    # hand rubbed wooden rails with corner reinforcements, scratched latches
    for i in range(3):
        box(0, 0, 0.453 + i * 0.818, 6.289, 3.821, 0.811, wood, p, 0.079)
    box(0, 0, 2.648, 6.424, 3.933, 0.387, wood, p, 0.113)
    for k in (-1, 1):
        box(k * 2.28, 0, 2.873, 0.451, 3.901, 0.14, leather, p)
        box(k * 2.28, -1.96, 1.416, 0.442, 0.13, 2.819, leather, p)
        for j in (-1, 1):
            box(2.937 * k, 1.71 * j, 2.88, 0.46, 0.497, 0.115, steel, p)
            cyl(2.939 * k, 1.71 * j, 2.971, 0.082, 0.091, copper, p)
            cyl(2.28 * k, 1.53 * j, 2.975, 0.088, 0.09, gold, p)
        for h in (0.241, 1.598):
            box(2.28 * k, -2.027, h, 0.569, 0.164, 0.53, gold, p)
        box(2.28 * k, -2.15, 1.593, 0.267, 0.137, 0.268, copper, p)
        q = vertical(0, -1.947, 1.264 + 0.743 * k, p)
        for i in range(14):
            stripe(
                U.uniform(-1.97, 1.92),
                U.uniform(-0.255, 0.255),
                0.01,
                U.uniform(0.12, 0.54),
                0.011,
                "9e673b",
                q,
                U.randint(-17, 17),
            )
        box(k * 1.23, 0, 2.999, 0.627, 0.683, 0.255, gold, p)
    wire(
        [(-1.22, 0, 3.128), (-0.92, 0, 3.516), (0, 0, 3.574), (0.92, 0, 3.516), (1.22, 0, 3.128)],
        0.163,
        leather,
        p,
        bez=True,
    )
    q = vertical(0, -1.957, 0.497, p)
    box(0, 0, 0, 1.926, 0.576, 0.087, steel, q)
    text("tonari", 0, 0, 0.067, 0.418, gold, q, 1)
    medal(-1.54, -2.963, 0.132, 63, None, mat("b8b0a1", 0.67, 0.468, 19, 0.135))
    f = group(1.437, -2.51, 0.042, -18, name="Faded ticket")
    box(0, 0, 0.038, 3.316, 1.827, 0.055, mat("d9b686", 0, 0.86, 16, 0.292), f)
    outline(0, 0, 0.078, 3.073, 1.602, 0.016, "735437", f)
    text("WORLD", 0, 0.251, 0.089, 0.448, "773b31", f, 1)
    text("C H A M P I O N S H I P", 0, -0.184, 0.088, 0.191, "633e34", f)
    for j in range(44):
        stripe(-1.051 + 0.048 * j, -0.52, 0.082, U.choice([0.012, 0.033, 0.043]), 0.221, ink, f)
    # Torn perforations on a championship ticket. Patina around the hasps.
    for side in (-1, 1):
        for i in range(10):
            cyl(1.572 * side, -0.666 + i * 0.143, 0.078, 0.026, 0.011, "845730", f, n=10)
        for i in range(22):
            y = -1.375 + 0.129 * i
            for j in (-1, 1):
                stripe(side * 2.28 + 0.148 * j, y, 2.947, 0.016, 0.069, "b38a62", p)
        for i in range(19):
            u = U.uniform(-2.9, 2.9)
            stripe(
                u,
                side * U.uniform(1.26, 1.88),
                2.844,
                U.uniform(0.081, 0.306),
                0.017,
                U.choice(["ab7d42", "4a2319"]),
                p,
                U.randint(-26, 19),
            )
    for i in range(9):
        k = ring(-0.58 + 0.143 * i, 0, 3.575 - 0.032 * cos(i * 0.7854), 0.174, 0.023, "674536", p)
        k.rotation_euler.y = pi / 2
        # The wire was drawn in assembly coordinates, restore its center.
        k.location = (
            -0.58 + 0.143 * i - 3.575 + 0.032 * cos(i * 0.7854),
            0,
            3.575 - 0.032 * cos(i * 0.7854) - 0.58 + 0.143 * i,
        )


def robot():
    g = group(-0.118, -0.229, 0.035, -7, name="SHISHA-9000 • maintenance")
    navy = mat("263347", 0.5, 0.46, 27, 0.19)
    cyan = mat("4eeaff", glow=2.3)
    orange = mat("ff814b", glow=1.62)
    box(0, 0, 0.129, 6.861, 8.742, 0.258, navy, g, 0.104)
    box(0, 0, 0.285, 6.455, 8.291, 0.113, black, g)
    board = mat("164045", 0.263, 0.461, 53, 0.142)
    box(0.622, 0.911, 0.436, 4.566, 5.819, 0.153, board, g)
    for i in range(21):
        x = -1.246 + 0.173 * i
        path([(x, 3.75), (x, 2.988), (x + 0.441, 2.474), (x + 0.441, -0.917)], 0.532, 0.019, copper, g)
        cyl(x, 3.674, 0.554, 0.049, 0.073, gold, g, n=10)
    for i in range(3):
        box(1.457, 0.327 + 0.661 * i, 0.586, 1.903, 0.441, 0.202, steel, g)
        for j in range(8):
            box(0.746 + 0.195 * j, 0.327 + 0.661 * i, 0.711, 0.122, 0.313, 0.068, black, g)
    for i in range(7):
        box(0.492 + i * 0.34, 2.571, 0.913, 0.216, 1.009, 0.508, steel, g)
    # Paired solder pads around the bus and a printed reference scale.
    for j in range(3):
        for i in range(8):
            for side in (-1, 1):
                box(0.745 + 0.195 * i, 0.327 + 0.661 * j + 0.21 * side, 0.737, 0.053, 0.071, 0.019, silver, g)
    for j in range(3):
        text("CN-" + str(j + 1), 0.761 + j * 0.753, -0.806, 0.565, 0.131, cream, g, 3)
    # heat exchanger with brass manifold
    for i in range(15):
        box(-2.402, 1.61 + i * 0.13, 0.846, 1.097, 0.072, 0.999, silver, g, 0.019)
    for i in (-1, 1):
        x = -2.4 + i * 0.391
        wire([(x, 1.28, 1.3), (x, 3.675, 1.3), (-2.385, 3.824, 1.3)], 0.098, copper, g, bez=True)
    for x, y in [(-0.856, 2.344), (1.907, -2.253)]:
        p = group(x, y, 0.701, 0, g, "Cooling fan")
        box(0, 0, 0.03, 2.289, 2.244, 0.322, navy, p, 0.117)
        cyl(0, 0, 0.253, 1.071, 0.282, black, p)
        ring(0, 0, 0.498, 0.983, 0.041, silver, p)
        for i in range(9):
            f = group(a=i * 40, p=p)
            o = ball(0.587, 0.021, 0.43, 0.363, 0.165, 0.061, steel, f, 18)
            o.rotation_euler.x = -0.443
        cyl(0, 0, 0.534, 0.363, 0.173, silver, p)
        cyl(0, 0, 0.625, 0.262, 0.091, ink, p)
        ring(0, 0, 0.672, 0.193, 0.024, cyan, p)
    p = group(-1.182, -0.381, 0.617, 0, g, "Optics")
    box(0, 0, 0.067, 2.119, 2.011, 0.474, navy, p)
    for j in range(5):
        cyl(0, 0, 0.381 + 0.123 * j, 0.947 - 0.089 * j, 0.168, [black, silver, steel, copper, black][j], p)
    ring(0, 0, 0.983, 0.477, 0.046, cyan, p)
    ball(0, 0, 0.998, 0.389, 0.389, 0.245, mat("136883", 0.542, 0.101), p)
    cyl(0, 0, 1.217, 0.198, 0.115, black, p)
    ball(0.083, 0.028, 1.285, 0.048, 0.048, 0.019, cyan, p)
    for k in range(7):
        box(0.443 + 0.341 * k, -0.383, 0.641, 0.243, 0.511, 0.227, silver, g)
        box(0.443 + 0.341 * k, -0.383, 0.79, 0.163, 0.244, 0.103, orange if k < 2 else cyan, g)
    # Twin linear actuators
    for j in range(2):
        f = group(-1.156, -2.363 - 0.778 * j, 0.873, 0, g, "Actuator")
        f.rotation_euler.y = pi / 2
        for z, r, h, m in [
            (-1.291, 0.31, 0.54, copper),
            (-0.629, 0.295, 0.829, steel),
            (0.177, 0.149, 1.091, silver),
            (0.711, 0.248, 0.201, gold),
            (1.12, 0.34, 0.711, navy),
        ]:
            cyl(0, 0, z, r, h, m, f)
        for i in range(8):
            cyl(0, 0, -0.977 + 0.084 * i, 0.321, 0.038, silver, f)
    for i in range(5):
        d = 0.109 * i
        wire(
            [
                (-2.81, -3.36 + d, 1.071),
                (-3.293 - d, -2.293, 1.182),
                (-2.943 + d, -0.6, 1.081),
                (-2.81 + d, 1.703, 1.123),
            ],
            0.071,
            [red, black, copper, "286c99", "deb34e"][i],
            g,
            bez=True,
        )
    for i in range(3):
        d = i * 0.119
        wire(
            [
                (2.611 + d, 3.341, 1.123),
                (3.52 + d, 2, 1.242),
                (3.091 + d, -0.13, 1.153),
                (2.674 + d, -1.367, 1.207),
            ],
            0.069,
            [red, copper, black][i],
            g,
            bez=True,
        )
    for i in (-1, 1):
        for j in (-1, 1):
            cyl(3.16 * i, 4.097 * j, 0.376, 0.158, 0.258, silver, g, n=8)
            stripe(3.16 * i, 4.097 * j, 0.514, 0.232, 0.04, ink, g, 34)
    box(0, -3.892, 0.578, 4.031, 0.571, 0.376, steel, g)
    text("S H I S H A   -   9 0 0 0", 0, -3.875, 0.778, 0.302, cream, g)


SCENES = [
    "mouthpieces",
    "equipment",
    "journal",
    "trophies",
    "pass",
    "cards",
    "samples",
    "receipt",
    "adam",
    "naru",
    "steve",
    "ageha",
    "minto",
    "volk",
    "robot",
    "tsumugi",
    "sumi",
]
if __name__ == "__main__":
    keys = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    for key in keys or SCENES:
        if key not in SCENES:
            raise ValueError("Unknown scene " + key)
        gift(key)
