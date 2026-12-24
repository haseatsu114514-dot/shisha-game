"""Handmade shop counter props for EN:CODE. Blender 4.3 with OIDN.
Run python bakes.py with bpy==4.3.0 or blender -b -P bakes.py.
Optional asset names after -- e.g. -- cookies gummies pizza-open
All foreground scenes use original geometry. No backdrop is needed.
"""

import bpy, sys, os, math, random
from pathlib import Path
from math import cos, sin, pi
from mathutils import Vector

P = Path(__file__).resolve().parent
V = Vector
tau = 2 * pi
X = pi / 2
O = (0, 0, 0)
R = random.Random(341)
rr = R.uniform
ch = R.choice


def color(c):
    return tuple((int(c[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)


def mat(name, c, rough=0.4, light=None, freq=8, bump=0.0, metal=0.0, coat=0.0, stretch=(1, 1, 1)):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    bs = t.nodes["Principled BSDF"]
    m.diffuse_color = color(c)
    bs.inputs["Base Color"].default_value = m.diffuse_color
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Coat Weight"].default_value = coat
    bs.inputs["Coat Roughness"].default_value = 0.11
    if light:
        uv = t.nodes.new("ShaderNodeTexCoord")
        stretch_node = t.nodes.new("ShaderNodeVectorMath")
        stretch_node.operation = "MULTIPLY"
        stretch_node.inputs[1].default_value = stretch
        t.links.new(uv.outputs["Generated"], stretch_node.inputs[0])
        tex = t.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = freq
        tex.inputs["Detail"].default_value = 5.0
        tex.inputs["Distortion"].default_value = 0.8
        t.links.new(stretch_node.outputs[0], tex.inputs[0])
        ramp = t.nodes.new("ShaderNodeValToRGB")
        e = ramp.color_ramp.elements
        e[0].color = color(c)
        e[0].position = 0.36
        e[1].color = color(light)
        e[1].position = 0.69
        t.links.new(tex.outputs["Fac"], ramp.inputs[0])
        t.links.new(ramp.outputs[0], bs.inputs[0])
        height = t.nodes.new("ShaderNodeBump")
        height.inputs["Strength"].default_value = 0.22
        height.inputs["Distance"].default_value = bump
        t.links.new(tex.outputs["Fac"], height.inputs["Height"])
        t.links.new(height.outputs["Normal"], bs.inputs["Normal"])
    return m


g = None


class Set:
    def __init__(self, name, p=O, rot=O):
        self.ob = ob(name, None, p, rot)

    def __enter__(self):
        global g
        self.old = g
        g = self.ob
        return self.ob

    def __exit__(self, *args):
        global g
        g = self.old


def ob(name, d, p=O, rot=O):
    obj = bpy.data.objects.new(name, d)
    s.collection.objects.link(obj)
    obj.parent = g
    obj.location = p
    obj.rotation_euler = rot
    return obj


def mesh(m, v, f, p=O, rot=O):
    d = bpy.data.meshes.new(m.name)
    d.from_pydata(v, [], f)
    d.update()
    d.materials.append(m)
    d.polygons.foreach_set("use_smooth", [True] * len(d.polygons))
    return ob(m.name, d, p, rot)


def lathe(m, prof, p=O, rot=O, n=64, warp=None):
    v = []
    f = []
    for i, (r, z) in enumerate(prof):
        for j in range(n):
            a = tau * j / n
            q = r * (1 + warp(a)) if warp else r
            v.append((q * cos(a), q * sin(a), z))
            if i:
                k = n * (i - 1) + j
                l = n * (i - 1) + (j + 1) % n
                f.append((k, l, l + n, k + n))
    if prof[0][0]:
        f.append(tuple(reversed(range(n))))
    if prof[-1][0]:
        f.append(tuple(range(len(v) - n, len(v))))
    return mesh(m, v, f, p, rot)


sphere_cache = {}


def bulb(m, p, sz, rot=O, n=14):
    key = (m, n)
    if key not in sphere_cache:
        a = lathe(m, [(cos(j * pi / 10), sin(j * pi / 10)) for j in range(-5, 6)], p, rot, n)
        sphere_cache[key] = a.data
    else:
        a = ob(m.name, sphere_cache[key], p, rot)
    a.scale = sz
    return a


def curve(m, pts, r, closed=False, n=1):
    d = bpy.data.curves.new(m.name, "CURVE")
    d.dimensions = "3D"
    d.bevel_depth = r
    d.bevel_resolution = n
    d.materials.append(m)
    spl = d.splines.new("POLY")
    spl.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        spl.points[i].co = (*p, 1)
    spl.use_cyclic_u = closed
    return ob(m.name, d)


def circle(m, r, z, t, n=96):
    return curve(m, [(r * cos(tau * i / n), r * sin(tau * i / n), z) for i in range(n)], t, True)


def light(p, watts, c, size, target=(0, 0, 0.43)):
    d = bpy.data.lights.new("Pool of light", "AREA")
    d.size = size
    d.energy = watts
    d.color = color(c)[:3]
    o = ob("Pool of light", d, p)
    o.rotation_euler = (V(target) - V(p)).to_track_quat("-Z", "Y").to_euler()


def block(m, p, sz, bevel=0.008, rot=O):
    x, y, z = [h * 0.5 for h in sz]
    o = mesh(
        m,
        [(a * x, b * y, c * z) for c in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
        [(0, 3, 2, 1), (4, 5, 6, 7)] + [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)],
        p,
        rot,
    )
    if bevel:
        b = o.modifiers.new("Worn edges", "BEVEL")
        b.width = bevel
        b.segments = 3
        b.harden_normals = True
        o.modifiers.new("Smooth normals", "WEIGHTED_NORMAL")
    return o


def init(tag):
    global s, W, tilt, tz
    sphere_cache.clear()
    R.seed(211)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.render.threads_mode = "FIXED"
    s.render.threads = 2
    s.render.resolution_x = int(os.getenv("WIDTH", "640"))
    s.render.resolution_y = round(s.render.resolution_x * 2 / 3)
    s.render.resolution_percentage = 100
    s.render.image_settings.file_format = "WEBP"
    s.render.image_settings.color_mode = "RGBA"
    s.render.image_settings.quality = 94
    s.render.film_transparent = True
    s.cycles.use_denoising = True
    s.cycles.samples = int(os.getenv("SPP", "9" if tag == "pizza" else "14"))
    s.cycles.max_bounces = 4
    s.cycles.diffuse_bounces = 2
    s.cycles.glossy_bounces = 2
    s.cycles.sample_clamp_indirect = 3.5
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - High Contrast"
    s.view_settings.exposure = -1.44
    s.world = bpy.data.worlds.new("Room")
    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.31, 0.174, 0.11, 1)

    scale, ang, tz, ratio = {
        "cookies": (2.58, 12.7, 0.215, 2 / 3),
        "gummies": (3.5, 4.6, 1.37, 1.3),
        "pizza": (2.42, 6.8, 0.94, 1),
    }[tag]
    s.render.resolution_y = round(s.render.resolution_x * ratio)
    W = scale / max(1, ratio)
    tilt = math.radians(ang)
    cam = ob("Counter", bpy.data.cameras.new("Counter"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = scale
    cam.location = (0, -8, tz + 8 * math.tan(tilt))
    cam.rotation_euler = (V((0, 0, tz)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    s.camera = cam
    if tag == "gummies":
        light((-0.46, -3.21, 2.78), 172, "fff6f6", 2.21)
        s.view_settings.exposure = -0.78
        light((-3, -1, 4), 353, "ffceea", 1.6)
        light((2.58, 1.7, 4.4), 551, "ffd6a1", 1.1)
        light((2, -2, 1), 78, "ffe3ee", 1.52)
        light((-1, 1, 0.42), 45, "ff407e", 0.73)
        light((0.8, -0.3, -2.1), 19, "ff7e93", 1.6)
        s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.4, 0.07, 0.123, 1)
        s.cycles.transparent_max_bounces = 18
    elif tag == "pizza":
        s.view_settings.exposure = -1.63
        light((-2.72, -1.94, 3.74), 412, "ffe9d1", 2.19)
        light((1.61, 2.73, 3.6), 553, "ffc480", 1.98)
        light((1.75, -3, 1.13), 104, "fff6e7", 2.14)
        light((-1.57, 0.96, 1.67), 68, "ffe7ca", 0.7)
        light((0.32, -0.64, -1.34), 12, "ffa855", 2.02)
    else:
        light((-3.62, -2.18, 4.34), 498, "ffdfba", 2.18)
        light((1.46, 2.53, 3.3), 610, "ffbd75", 1.26)
        light((1.57, -3, 0.86), 62, "ffe9d2", 2.24)
        light((-1.5, 1.1, 1.84), 76, "fff4e8", 0.64)
        light((0.46, -0.87, -1.61), 8, "ffae6a", 2)
    contact(tag)


def contact(tag):
    import numpy as np

    w = s.render.resolution_x
    h = s.render.resolution_y
    y, x = np.mgrid[0:h, 0:w].astype("float32")
    x = (x + 0.5 - w / 2) * W / w
    y = ((y + 0.5 - h / 2) * W / w + tz * cos(tilt)) / sin(tilt)
    layer = bpy.data.images.new("Counter falloff", w, h, alpha=True, float_buffer=True)
    layer.alpha_mode = "PREMUL"

    def halo(dx, dy, wx, wy, n=2):
        return np.exp(-(((x - dx) / wx) ** n) - ((y - dy) / wy) ** n)

    shade = (0.084, 0.014, 0.004)
    glaze = (2.97, 1.203, 0.43)
    if tag == "pizza":
        shadow = halo(0.003, -0.09, 1.036, 1.164, 22) * 0.91 + halo(0.03, -0.081, 1.055, 1.303, 12) * 0.42
        reflection = halo(-0.08, -1.17, 0.73, 0.245) * 0.07
    elif tag == "cookies":
        shadow = halo(0.005, 0, 0.54, 0.55) * 1.81 + halo(0.21, 0.14, 0.57, 0.65) * 0.55
        reflection = halo(-0.09, -0.68, 0.55, 0.26) * 0.42
    else:
        shadow = halo(0.012, 0.035, 0.71, 0.77, 6) * 0.81 + halo(0.24, 0.04, 0.56, 0.92) * 0.31
        reflection = halo(-0.06, -1.07, 0.68, 0.48, 4) * 0.39
        shade = (0.154, 0.006, 0.043)
        glaze = (3.2, 1.04, 1.77)
    shadow = np.clip(shadow, 0, 1)
    alpha = shadow + (1 - shadow) * reflection
    a = np.zeros((h, w, 4), np.float32)
    for k, (d, r) in enumerate(zip(shade, glaze)):
        a[:, :, k] = d * shadow + r * reflection * (1 - shadow)
    a[:, :, 3] = alpha
    layer.pixels.foreach_set(a.reshape(-1))
    layer.update()
    layer.pack()
    s.use_nodes = True
    tree = s.node_tree
    tree.nodes.clear()
    raw = tree.nodes.new("CompositorNodeRLayers")
    penumbra = tree.nodes.new("CompositorNodeImage")
    penumbra.image = layer
    over = tree.nodes.new("CompositorNodeAlphaOver")
    tree.links.new(penumbra.outputs["Image"], over.inputs[1])
    tree.links.new(raw.outputs["Image"], over.inputs[2])
    tree.links.new(over.outputs[0], tree.nodes.new("CompositorNodeComposite").inputs["Image"])


def cookies():
    china = mat("Speckled ivory", "e2d3b3", 0.26, "ffffed", 71, 0.0016, coat=0.41)
    stripe = mat("Roasted coffee stripe", "4e2517", 0.27, coat=0.34)
    gold = mat("Gilt edge", "d8963a", 0.27, metal=0.51)
    lathe(
        china,
        [
            (0, 0.034),
            (0.42, 0.034),
            (0.45, 0.006),
            (0.52, 0.006),
            (0.537, 0.032),
            (0.62, 0.044),
            (0.79, 0.089),
            (0.985, 0.16),
            (1, 0.176),
            (0.998, 0.195),
            (0.988, 0.204),
            (0.963, 0.207),
            (0.858, 0.166),
            (0.76, 0.13),
            (0.65, 0.103),
            (0.54, 0.092),
            (0, 0.092),
        ],
        n=140,
    )
    circle(gold, 0.999, 0.194, 0.009)
    circle(stripe, 0.946, 0.2, 0.012)
    circle(stripe, 0.897, 0.183, 0.005)
    for j in range(96):
        a = tau * j / 96
        bulb(gold, (0.921 * cos(a), 0.921 * sin(a), 0.193), (0.009, 0.012, 0.003), rot=(0, 0, a))
    dough = mat("Shortbread", "ac4714", 0.62, "ffcd74", 18, 0.025)
    edge = mat("Caramelised sugar", "672211", 0.52, "c97324", 14, 0.016)
    flour = mat("Crumb", "deb164", 0.71, "ffe2a6", 24, 0.025)
    chips = [
        mat("Chocolate dark", "260e09", 0.38, "512610", 6, 0.009),
        mat("Chocolate milk", "4c2111", 0.34, "783213", 6, 0.009),
    ]
    nut = mat("Toasted almonds", "c88242", 0.54, "ffebbb", 11, 0.01)

    def biscuit(p, rot, broken=False):
        with Set("Biscuit", p, rot):
            n = 84
            start = 0
            end = tau if not broken else pi
            profiles = [
                (0.01, 0),
                (0.276, 0),
                (0.31, 0.009),
                (0.328, 0.032),
                (0.331, 0.07),
                (0.313, 0.097),
                (0.274, 0.113),
                (0.212, 0.125),
                (0.135, 0.131),
                (0.061, 0.136),
                (0, 0.134),
            ]
            v = []
            f = []
            for i, (r, z) in enumerate(profiles):
                for j in range(n + 1):
                    a = start + (end - start) * j / n
                    dr = (
                        0.014 * cos(a * 6 + 0.43)
                        + 0.027 * sin(a * 7)
                        + 0.015 * cos(a * 22)
                        + rr(-0.013, 0.013)
                    )
                    b = r * (1 + dr)
                    v.append((b * cos(a), b * sin(a), z + rr(-0.008, 0.008)))
                    if i and j:
                        k = i * (n + 1) + j
                        f.append((k - n - 2, k - n - 1, k, k - 1))
            o = mesh(dough, v, f)
            o.data.materials.append(edge)
            for pol in list(o.data.polygons)[0 : 3 * n]:
                pol.material_index = 1
            if broken:
                v = []
                f = []
                for i in range(9):
                    for j in range(51):
                        x = 0.64 * (j / 50 - 0.5)
                        v.append(
                            (
                                x,
                                rr(-0.032, -0.009),
                                0.008 + i * (0.121 - 0.041 * (x / 0.32) ** 4) / 8 + rr(-0.006, 0.006),
                            )
                        )
                        if i and j:
                            k = i * 51 + j
                            f.append((k - 52, k - 51, k, k - 1))
                mesh(dough, v, f)
                for i in range(56):
                    x = rr(-0.292, 0.291)
                    z = rr(0.018, 0.102 - 0.033 * (x / 0.32) ** 4)
                    t = rr(0.009, 0.022)
                    bulb(
                        ch([flour, dough, dough, flour, edge]), (x, -0.022, z), (t * 1.2, t, t * 0.82), n=6
                    )
                for i in range(6):
                    x = rr(-0.291, 0.291)
                    z = rr(0.038, 0.079)
                    block(ch(chips), (x, -0.019, z), (0.041, 0.032, 0.037), 0.009, (0.247, 0.85, -0.125))
            for _ in range(38 if broken else 71):
                a = rr(start, end)
                r = 0.282 * math.sqrt(rr(0, 1))
                x = r * cos(a)
                y = r * sin(a)
                z = 0.126 - 0.017 * (r / 0.3) ** 2
                t = rr(0.014, 0.038)
                if _ < 12:
                    block(
                        ch(chips + [nut]),
                        (x, y, z),
                        (t * 1.85, t * 1.52, t * 1.53),
                        t * 0.48,
                        (rr(-0.58, 0.58), rr(-0.8, 0.8), rr(0, 3)),
                    )
                else:
                    bulb(
                        ch([edge, dough, dough, flour]),
                        (x, y, z + 0.003),
                        (t * 0.64, t * 0.51, t * 0.29),
                        rot=(0, 0, a),
                        n=7,
                    )

    biscuit((-0.32, 0.19, 0.104), (0, 0.069, -0.92))
    biscuit((-0.362, 0.164, 0.224), (0.01, 0.098, 0.48))
    biscuit((-0.381, 0.082, 0.357), (0.147, 0.102, 0.37))
    biscuit((0.247, 0.295, 0.098), (0, 0.062, -0.1))
    biscuit((0.332, 0.176, 0.218), (0.23, 0.11, -0.4))
    biscuit((0.172, -0.278, 0.152), (0.46, 0.19, -0.56))
    biscuit((-0.264, -0.58, 0.159), (0.186, -0.14, -0.12), True)
    for j in range(76):
        a = rr(-2.6, -0.06)
        r = rr(0.56, 0.828)
        t = rr(0.004, 0.023)
        z = 0.102 + max(0, r - 0.66) * 0.296
        bulb(
            ch([flour, edge, dough, chips[0]]),
            (r * cos(a), r * sin(a), z + t * 0.23),
            (1.44 * t, t, t * 0.87),
            rot=(0, 0, rr(-3, 3)),
            n=6,
        )


def render(name):
    tag = name.split("-")[0]
    init(tag)
    if tag == "cookies":
        cookies()
    if tag == "gummies":
        gummies()
    if tag == "pizza":
        pizza(name)
    s.render.filepath = str(P / (name + ".webp"))
    if not os.getenv("PROOF"):
        for a in bpy.context.screen.areas:
            if a.type == "VIEW_3D":
                a.spaces.active.region_3d.view_perspective = "CAMERA"
        bpy.ops.wm.save_as_mainfile(filepath=str(P / (name + ".blend")), compress=True)
    bpy.ops.render.render(write_still=True)


def glass_shader(name, edge=0.32, clear=0.025, hue="ffb1d8"):
    m = mat(name, hue, 0.14, metal=0.31, coat=0.8)
    t = m.node_tree
    sn = t.nodes.new
    bs = t.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = color("f2c1ce")
    fresnel = sn("ShaderNodeLayerWeight")
    fresnel.inputs["Blend"].default_value = 0.26
    transparent = sn("ShaderNodeBsdfTransparent")
    transparent.inputs["Color"].default_value = color("fff7f9")
    mix = sn("ShaderNodeMixShader")
    ramp = sn("ShaderNodeValToRGB")
    el = ramp.color_ramp.elements
    el[0].color = (clear, clear, clear, 1)
    el[0].position = 0.01
    el[1].color = (edge, edge, edge, 1)
    el[1].position = 0.82
    t.links.new(fresnel.outputs["Facing"], ramp.inputs[0])
    t.links.new(ramp.outputs[0], mix.inputs[0])
    t.links.new(transparent.outputs[0], mix.inputs[1])
    t.links.new(bs.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], t.nodes["Material Output"].inputs["Surface"])
    return m


def gummies():
    glass = glass_shader("Rose crystal", 0.54, 0.033)
    rim = glass_shader("Folded glass", 0.8, 0.19)
    white = mat("Window highlights", "fff1dd", 0.12, metal=0.07, coat=0.79)
    bs = white.node_tree.nodes["Principled BSDF"]
    bs.inputs["Emission Color"].default_value = color("fff1df")
    bs.inputs["Emission Strength"].default_value = 5.1
    gold = mat("Warm brass", "c57737", 0.19, metal=0.72, coat=0.26)
    blush = mat("Pearly lacquer", "f76f98", 0.187, "ffd4cc", 0.62, 0.005, metal=0.41, coat=0.69)
    pink = mat("Fuchsia", "c8204b", 0.21, "ea719d", 3, 0.001, metal=0.19, coat=0.31)
    lathe(
        glass,
        [
            (0, 0.032),
            (0.623, 0.032),
            (0.708, 0.041),
            (0.759, 0.083),
            (0.779, 0.153),
            (0.78, 1.763),
            (0.779, 1.862),
            (0.752, 1.954),
            (0.721, 1.996),
            (0.659, 2.036),
            (0.62, 2.055),
            (0.612, 2.168),
        ],
        n=124,
    )
    circle(rim, 0.725, 0.083, 0.054)
    circle(rim, 0.74, 0.146, 0.018)
    circle(rim, 0.62, 2.085, 0.028)
    circle(rim, 0.616, 2.031, 0.015)
    lathe(
        blush,
        [
            (0, 2.123),
            (0.626, 2.123),
            (0.643, 2.139),
            (0.654, 2.163),
            (0.654, 2.221),
            (0.643, 2.251),
            (0.62, 2.261),
            (0.55, 2.268),
            (0.534, 2.299),
            (0.474, 2.338),
            (0.314, 2.378),
            (0.213, 2.399),
            (0.137, 2.404),
            (0.112, 2.46),
            (0, 2.47),
        ],
        n=108,
    )
    for r, z, t in [
        (0.651, 2.148, 0.023),
        (0.653, 2.232, 0.016),
        (0.534, 2.293, 0.013),
        (0.144, 2.412, 0.021),
        (0.101, 2.46, 0.016),
    ]:
        circle(gold, r, z, t)
    for j in range(96):
        a = tau * j / 96
        bulb(
            ch([blush, blush, blush, pink]),
            (0.658 * cos(a), 0.658 * sin(a), 2.19),
            (0.009, 0.014, 0.034),
            rot=(0, 0, a),
            n=7,
        )
    with Set("Rose quartz knob", (0, 0, 2.435), (0.034, -0.22, -0.15)):
        v = []
        f = []
        n = 84
        for j in range(13):
            a = pi * (j - 0.05) / 12
            for i in range(n):
                u = tau * i / n
                x = sin(u) ** 3
                z = (13 * cos(u) - 5 * cos(2 * u) - 2 * cos(3 * u) - cos(4 * u)) / 16
                v.append((x * 0.209 * sin(a), 0.105 * cos(a), 0.206 + z * 0.216 * sin(a)))
                if j:
                    q = (j - 1) * n + i
                    w = (j - 1) * n + (i + 1) % n
                    f.append((q, q + n, w + n, w))
        mesh(pink, v, f)
        bulb(white, (0.122, -0.087, 0.308), (0.035, 0.012, 0.013), (0.18, 0.52, 0))
    # Elaborate bears by instancing a joined embossed candy matrix.
    tones = [("fff8ef", "f5d7c3"), ("ffeed9", "f8bbbf"), ("fff6e6", "e5cdcc")]
    sweet = []
    for i, (a, b) in enumerate(tones):
        t = mat("Milk candy %s" % i, b, 0.287, a, 3, 0.009, coat=0.53)
        bs = t.node_tree.nodes["Principled BSDF"]
        bs.inputs["Subsurface Weight"].default_value = 0.116
        bs.inputs["Subsurface Scale"].default_value = 0.04
        sweet.append(t)
    detail = mat("Candy relief", "c07c67", 0.413, coat=0.23)

    def bear(p, rot, size):
        sugar = ch(sweet)
        with Set("Gummy bear", p, rot) as o:
            o.scale = (size, size, size)
            bulb(sugar, (0, 0, -0.03), (0.138, 0.084, 0.163))
            bulb(sugar, (0, -0.01, 0.115), (0.142, 0.084, 0.126))
            for k in (1, -1):
                bulb(sugar, (k * 0.103, 0, 0.206), (0.065, 0.051, 0.067))
                bulb(sugar, (k * 0.134, -0.041, 0.004), (0.055, 0.071, 0.079), (0.26, -0.55 * k, 0))
                bulb(sugar, (k * 0.085, -0.042, -0.154), (0.089, 0.092, 0.095), (-0.39, 0, 0))
                bulb(detail, (k * 0.055, -0.092, 0.139), (0.013, 0.009, 0.012), n=8)
            bulb(sugar, (0, -0.084, 0.083), (0.07, 0.031, 0.048))
            bulb(detail, (0, -0.116, 0.102), (0.021, 0.009, 0.013), n=8)

    for layer in range(4):
        z = 0.37 + 0.436 * layer
        for ring, r in [(10, 0.578), (5, 0.298), (1, 0.04)]:
            for i in range(ring):
                a = tau * (i + (0.43 if layer % 2 else 0)) / ring + rr(-0.042, 0.042)
                bear(
                    (r * sin(a), -r * cos(a), z + rr(-0.05, 0.05)),
                    (rr(-0.48, 0.58), rr(-0.77, 0.72), a + rr(-0.52, 0.47)),
                    rr(0.863, 1.015),
                )
    for i in range(8):
        a = tau * i / 8
        bear((0.382 * sin(a), -0.382 * cos(a), 1.928), (1.41, rr(-1.05, 1), a), 0.86)
    for x, r, segments in [
        (-0.723, 0.013, [(0.247, 0.75), (0.81, 1.54), (1.7, 1.868)]),
        (-0.691, 0.022, [(1.57, 1.858)]),
        (-0.766, 0.008, [(0.1, 1.87)]),
        (0.758, 0.011, [(0.19, 1.11), (1.31, 1.92)]),
        (0.694, 0.008, [(0.32, 0.758), (1.843, 1.938)]),
        (0.419, 0.007, [(0.58, 0.891)]),
    ]:
        for a, b in segments:
            bulb(white, (x, -math.sqrt(0.788**2 - x * x), (a + b) / 2), (r, 0.006, (b - a) / 2), n=12)
    for x, y, z, size in [
        (-0.54, -0.477, 1.962, 0.028),
        (0.675, -0.26, 1.16, 0.023),
        (0.434, -0.56, 0.43, 0.013),
        (-0.655, -0.442, 1.45, 0.017),
        (0.442, -0.516, 2.231, 0.023),
    ]:
        bulb(white, (x, y, z), (size, size * 0.52, size))
        bulb(white, (x, y, z), (0.003, 0.004, size * 3.43))
        bulb(white, (x, y, z), (size * 2.61, 0.004, 0.003))


def lettering(m, text, p, size, rot=O):
    d = bpy.data.curves.new(text, "FONT")
    d.materials.append(m)
    d.body = text
    d.align_x = "CENTER"
    d.align_y = "CENTER"
    d.size = size
    d.extrude = 0.0012
    d.bevel_depth = 0.0008
    return ob(text, d, p, rot)


def pizza(name):
    closed = name.endswith("closed")
    empty = name.endswith("empty")
    paper = mat("Folded kraft", "966438", 0.61, "b7834a", 122, 0.00024)
    card = mat("White-lined board", "c49a62", 0.63, "f7d48f", 161, 0.0003)
    red = mat("Woodcut red", "811111", 0.69, "bf3523", 24, 0.001)
    black = mat("Toasted brown", "391a12", 0.67)
    seam = mat("Fold lines", "723817", 0.68, "ac6938", 32, 0.002)
    dust = mat("Grease mark", "904616", 0.46, "cc8445", 9, 0.00033)
    oil = mat("Chili oil", "c3440b", 0.27, "e2900d", 4, 0.003, coat=0.36)
    stain = mat("Olive oil stain", "bd854f", 0.47, "e9bb79", 42, 0.00016)
    crumbs = mat("Semolina", "db772c", 0.54, "ffd286", 12, 0.0017)
    with Set("Corrugated box", O, (0, 0, -0.015)):
        block(paper, O, (2, 2, 0.03))
        for side in (-1, 1):
            block(paper, (side * 0.996, 0, 0.098), (0.023, 2, 0.2))
            block(card, (side * 0.974, -0.045, 0.097), (0.026, 1.81, 0.191))
            block(seam, (side * 0.986, -0.047, 0.193), (0.011, 1.79, 0.006))
            with Set("Folded front and back flaps") as flap:
                if side == -1:
                    flap.scale.z = 0.702
                block(paper, (0, side * 0.994, 0.098), (2, 0.027, 0.2))
                block(card, (0, side * 0.971, 0.092), (1.97, 0.026, 0.18))
                block(seam, (0, side * 0.982, 0.185), (1.972, 0.01, 0.006))
            with Set("Flexographic border") as line:
                line.scale.z = 0.702
                for k in range(9):
                    for j in range(3):
                        a = 0.528 + 0.053 * k
                        if (k + j) % 2 == 0:
                            block(red, (side * a, -1.008, 0.04 + 0.052 * j), (0.053, 0.003, 0.052), 0.001)
                block(red, (side * 0.29, -1.009, 0.104), (0.433, 0.005, 0.132), 0.006)
                for z in (0.027, 0.178):
                    block(card, (side * 0.452, -1.009, z), (1.046, 0.003, 0.006), 0.001)
        block(red, (0, -1.01, 0.073), (0.282, 0.004, 0.093), 0.002)
        lettering(card, "S M O K E   &   G L O R Y", (0, -1.014, 0.073), 0.077, (X, 0, 0))
        block(card, (0, 0, 0.018), (1.92, 1.92, 0.009))
        for i in range(7):
            t = -0.815 + 0.277 * i
            for k in (-1, 1):
                block(seam, (k * 0.966, t, 0.194), (0.011, 0.102, 0.009), 0.001)
        # A few grease pools and crumbs remain on the paper after serving.
        for idx, (cx, cy, rx, ry) in enumerate(
            [
                (-0.58, 0.29, 0.205, 0.13),
                (-0.35, 0.55, 0.196, 0.15),
                (-0.416, 0.41, 0.15, 0.22),
                (0.43, 0.61, 0.26, 0.12),
                (0.61, 0.38, 0.158, 0.125),
                (0.065, 0.237, 0.187, 0.178),
                (-0.32, -0.341, 0.098, 0.194),
                (0.68, -0.137, 0.148, 0.192),
                (0.531, -0.216, 0.131, 0.122),
            ]
        ):
            pts = []
            for j in range(61):
                a = tau * j / 61
                r = 1.0 + 0.14 * sin(4 * a + idx) + 0.16 * cos(3 * a + idx * 1.9) + rr(-0.149, 0.128)
                pts.append((cx + r * rx * cos(a), cy + r * ry * sin(a), 0.023 + idx * 0.0001))
            mesh(stain, pts, [list(range(len(pts)))])
            for _ in range(8):
                a = rr(-pi, pi)
                r = rr(0.69, 1.18)
                t = rr(0.008, 0.043)
                bulb(
                    ch([stain, stain, stain, dust]),
                    (cx + r * rx * cos(a), cy + r * ry * sin(a), 0.0245),
                    (t, t * rr(0.34, 1), 0.0009),
                    n=10,
                )
        for _ in range(32):
            x = rr(-0.784, 0.798)
            y = rr(-0.396, 0.919)
            t = rr(0.004, 0.024)
            bulb(
                ch([crumbs, red, crumbs, crumbs, dust]),
                (x, y, 0.023 + t * 0.42),
                (t * 1.31, t * 0.89, t * 0.67),
                rot=(0, 0, rr(-1.57, 1.57)),
                n=8,
            )
        with Set("Folding lid", (0, 1, 0.208), (-math.radians(0 if closed else 134), 0, 0)):
            block(paper, (0, -1, 0), (2.038, 2.029, 0.023))
            for side in (-1, 1):
                block(card, (side * 1.011, -1, -0.07), (0.021, 1.786, 0.126))
                block(seam, (side * 1.011, -1, -0.136), (0.012, 1.78, 0.009))
                for j in range(16):
                    if j % 2 == 0:
                        block(red, (side * 0.891, -0.21 - 0.104 * j, 0.013), (0.096, 0.097, 0.004), 0.003)
                    else:
                        block(red, (side * 0.792, -0.21 - 0.104 * j, 0.013), (0.096, 0.097, 0.004), 0.003)
            block(paper, (0, -2.005, -0.036), (1.966, 0.016, 0.075))
            block(seam, (0, -2.014, -0.071), (1.927, 0.009, 0.007))
            for j in range(2):
                curve(
                    red,
                    [
                        (
                            (0.688 + j * 0.022) * cos(tau * i / 88),
                            -1 + (0.69 + j * 0.022) * sin(tau * i / 88),
                            0.014,
                        )
                        for i in range(88)
                    ],
                    0.007,
                    True,
                )
            lettering(red, "SMOKE", (0, -0.68, 0.014), 0.282)
            lettering(red, "&", (0, -0.97, 0.014), 0.237)
            lettering(red, "GLORY", (0, -1.272, 0.014), 0.292)
            # Condensation and pizza steam left on the lining.
            for j in range(12):
                r = 0.672 + rr(-0.11, 0.084)
                a = tau * j / 12
                sz = rr(0.054, 0.138)
                bulb(dust, (cos(a) * r, -1 + sin(a) * r, -0.012), (sz, sz * 0.63, 0.001), (0, 0, a - X))
            for j in range(194):
                r = 0.812 * math.sqrt(rr(0, 1))
                a = rr(-pi, pi)
                t = rr(0.002, 0.015)
                bulb(
                    ch([dust, oil, dust, seam]),
                    (r * cos(a), -1 + r * sin(a), -0.013),
                    (t, t * 1.56, 0.0025),
                    n=6,
                )
            for j in (-1, 1):
                for k in (-1, 1):
                    bulb(black, (0.846 * j, -1 + k * 0.747, -0.013), (0.057, 0.031, 0.003))
            # A two-colour stamp inside the lid echoes the brick vault of the shop.
            with Set("Brick oven stamp", (0, -1.083, -0.016), (pi, 0, -0.065)):
                for k, (r, t) in enumerate([(0.473, 0.008), (0.495, 0.003)]):
                    circle(red, r, 0, t)
                for i in range(42):
                    a = tau * i / 42
                    bulb(red, (0.444 * cos(a), 0.444 * sin(a), 0), (0.008, 0.008, 0.0015), n=8)
                for k in range(11):
                    a1 = k * pi / 11 + 0.011
                    a2 = (k + 1) * pi / 11 - 0.011
                    mesh(
                        red,
                        [
                            (r * cos(a), 0.035 + r * sin(a), 0)
                            for r, a in [(0.188, a1), (0.275, a1), (0.275, a2), (0.188, a2)]
                        ],
                        [(0, 1, 2, 3)],
                    )
                block(red, (0, 0.01, 0), (0.68, 0.022, 0.002), 0.001)
                for i in range(3):
                    x = (i - 1) * 0.078
                    mesh(
                        red,
                        [
                            (x + dx, 0.019 + z * (1.43 if i == 1 else 0.85), 0)
                            for dx, z in [
                                (-0.034, 0.012),
                                (-0.038, 0.043),
                                (0.004, 0.113),
                                (-0.002, 0.067),
                                (0.033, 0.036),
                                (0.022, 0.01),
                            ]
                        ],
                        [list(range(6))],
                    )
                lettering(red, "SMOKE & GLORY", (0, -0.091, 0), 0.091)
                for i in (-1, 1):
                    block(red, (i * 0.196, -0.207, 0), (0.146, 0.009, 0.002), 0.001)
                lettering(red, "* * *", (0, -0.224, 0), 0.112)
            for j in range(89):
                block(seam, (-0.86 + j * 0.0194, -2.014, -0.071), (0.007, 0.008, 0.016), 0.002)
        if closed or empty:
            return
        crust = mat("Oven-baked crust", "994516", 0.51, "ffbe54", 18, 0.022)
        cheese = mat("Bubbling mozzarella", "efa635", 0.27, "fff4c6", 9, 0.012, coat=0.39)
        sauce = mat("San Marzano", "9a1a03", 0.24, "ec4516", 9, 0.008, coat=0.43)
        cured = mat("Spicy salami", "8f1b0d", 0.24, "df461c", 15, 0.005, coat=0.44)
        leaf = mat("Genovese basil", "2c550e", 0.36, "88b12a", 5, 0.004, coat=0.41)
        scorch = mat("Wood fired char", "38130a", 0.55, "7a2a07", 7, 0.001)
        for j in range(8):
            a = tau * j / 8 - X
            rot = (0, 0, a)
            p = (0.014 * cos(a), 0.014 * sin(a), 0.028)
            if j == 0:
                p = (0.031, -0.14, 0.069)
                rot = (0.022, -0.103, a + 0.067)
            with Set("Slice %d" % (j + 1), p, rot):
                v = []
                f = []
                n = 30
                profiles = [
                    (0.018, 0),
                    (0.55, 0),
                    (0.83, 0.002),
                    (0.893, 0.018),
                    (0.926, 0.067),
                    (0.924, 0.121),
                    (0.897, 0.152),
                    (0.862, 0.166),
                    (0.807, 0.159),
                    (0.773, 0.134),
                    (0.728, 0.086),
                    (0.586, 0.072),
                    (0.012, 0.049),
                ]
                for i, (r, z) in enumerate(profiles):
                    for k in range(n + 1):
                        b = 0.382 * (2 * k / n - 1)
                        r2 = r * (1 + 0.019 * cos(11 * b + j) + 0.011 * sin(25 * b + j) + rr(-0.005, 0.005))
                        v.append(
                            (
                                r2 * cos(b),
                                r2 * sin(b),
                                z + (rr(-0.012, 0.014) + 0.017 * cos(12 * b + j)) * r**2,
                            )
                        )
                        if i and k:
                            m = i * (n + 1) + k
                            f.append((m - n - 2, m - n - 1, m, m - 1))
                f.extend([tuple(range(0, len(v), n + 1)), tuple(reversed(range(n, len(v), n + 1)))])
                mesh(crust, v, f)
                for i in range(49):
                    b = rr(-0.349, 0.349)
                    r = rr(0.793, 0.945)
                    z = rr(0.09, 0.167)
                    if r > 0.905:
                        z = rr(0.066, 0.118)
                    if r < 0.884:
                        z = rr(0.151, 0.167)
                    t = rr(0.003, 0.029)
                    bulb(
                        ch([scorch, scorch, crust, crumbs]),
                        (r * cos(b), r * sin(b), z),
                        (t, 0.782 * t, 0.676 * t),
                        n=8,
                    )
                for i, (m, r, z) in enumerate([(sauce, 0.812, 0.091), (cheese, 0.736, 0.112)]):
                    v = []
                    f = []
                    for k in range(14):
                        for h in range(17):
                            b = 0.38 * (h / 8 - 1)
                            d = ((k + 0.24) / 13.24) * r + rr(-0.008, 0.008)
                            v.append((d * cos(b), d * sin(b), z + rr(-0.013, 0.013) + 0.015 * k / 13))
                            if k and h:
                                l = k * 17 + h
                                f.append((l - 18, l - 1, l, l - 17))
                    mesh(m, v, f)
                for k in range(38):
                    b = rr(-0.36, 0.36)
                    d = 0.747 * math.sqrt(rr(0.03, 1))
                    t = rr(0.027, 0.075)
                    bulb(
                        ch([cheese, cheese, sauce, oil, cheese]),
                        (d * cos(b), d * sin(b), 0.132),
                        (t, t * 0.91, 0.033),
                        n=10,
                    )
                for d, b in [(0.372, 0.021), (0.632, -0.174), (0.632, 0.185)]:
                    p = (d * cos(b), d * sin(b), 0.156)
                    with Set("Pepperoni", p, (rr(-0.231, 0.231), rr(-0.184, 0.184), b)):
                        lathe(
                            cured,
                            [
                                (0, -0.012),
                                (0.086, -0.012),
                                (0.098, -0.003),
                                (0.092, 0.019),
                                (0.079, 0.016),
                                (0.045, 0.006),
                                (0, 0.006),
                            ],
                            n=27,
                            warp=lambda t: 0.034 * sin(7 * t),
                        )
                        for i in range(16):
                            x = rr(-0.068, 0.068)
                            y = rr(-0.068, 0.068)
                            if x * x + y * y < 0.0067:
                                bulb(
                                    ch([cheese, oil, oil, cured, scorch]),
                                    (x, y, 0.009 + (x * x + y * y) * 0.88),
                                    (0.009, 0.007, 0.004),
                                    n=7,
                                )
                b = rr(-0.23, 0.23)
                d = rr(0.393, 0.66)
                with Set("Fresh basil", (d * cos(b), d * sin(b), 0.165), (0, 0, rr(-3, 3))):
                    for j in range(2):
                        bulb(
                            leaf,
                            ((j - 0.5) * 0.095, 0, 0.021),
                            (0.093, 0.044, 0.013),
                            (rr(-0.9, 0.9), 0.39 if j else -0.34, j * 0.827),
                        )
        for i in range(6):
            curve(
                cheese,
                [
                    (
                        -0.07 + i * 0.031 + 0.014 * sin(u * 0.31),
                        -0.039 - u * 0.014,
                        0.067 + 0.044 * (u / 20) ** 2 + 0.009 * sin(0.53 * u + i),
                    )
                    for u in range(21)
                ],
                rr(0.005, 0.012),
            )


names = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
for name in names or ["cookies", "gummies", "pizza-closed", "pizza-open", "pizza-empty"]:
    render(name)
