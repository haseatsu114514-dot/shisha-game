"""Two late-night miso bowls for lover_hiyori_lv2.

Official Blender 4.3 with OpenImageDenoise or Python 3.11 and bpy==4.3.0.
Run python noodles.py or blender -b --python noodles.py. Optional names follow -- .
The counter artwork is not part of the render. Plate positions in its 1672x941 grid:
noodles / noodles-empty             (543, 540, 288, 192)
noodles-side / noodles-side-empty   (835, 560, 306, 204)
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
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
s = bpy.context.scene
s.render.engine = "CYCLES"
s.render.threads_mode = "FIXED"
s.render.threads = 2
s.render.resolution_x = int(os.getenv("WIDTH", "540"))
s.render.resolution_y = round(s.render.resolution_x * 2 / 3)
s.render.resolution_percentage = 100
s.render.image_settings.file_format = "WEBP"
s.render.image_settings.color_mode = "RGBA"
s.render.image_settings.quality = 94
s.render.film_transparent = True
s.cycles.use_denoising = True
s.cycles.samples = int(os.getenv("SPP", "12"))
s.cycles.max_bounces = 4
s.cycles.diffuse_bounces = 2
s.cycles.glossy_bounces = 2
s.cycles.sample_clamp_indirect = 3.5
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"
s.view_settings.exposure = -1.62
s.world = bpy.data.worlds.new("Room")
s.world.use_nodes = True
s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.31, 0.174, 0.11, 1)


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


cam = ob("Counter", bpy.data.cameras.new("Counter"))
cam.data.type = "ORTHO"
cam.data.ortho_scale = 3.5
cam.location = (0, -8, 0.42 + 8 * math.tan(math.radians(13.25)))
cam.rotation_euler = (V((0, 0, 0.42)) - cam.location).to_track_quat("-Z", "Y").to_euler()
s.camera = cam
light((-3.62, -2.18, 4.34), 612, "ffd293", 3.55)
light((1.46, 2.53, 3.3), 514, "ffc87b", 2.39)
light((1.57, -3, 0.86), 62, "ffd7b1", 2.24)
light((-1.5, 1.1, 1.84), 60, "ffe3c0", 0.64)
light((0.46, -0.87, -1.61), 9, "ffae6a", 2.0)
porcelain = mat("Ivory glaze", "dcc5ae", 0.215, "ffefda", 22, 0.00083, coat=0.37)
red = mat("Rouge slip", "8a1717", 0.3, "cc3d20", 21, 0.0015, coat=0.33)
blue = mat("Indigo underglaze", "133751", 0.26, "2f5470", 17, 0.0013, coat=0.28)
russet = mat("Brick red clay", "6d2718", 0.22, "b84927", 26, 0.0012, coat=0.4)
gold = mat("Honey lustre", "e4a04c", 0.28, metal=0.27)
celadon = mat("Willow", "306c60", 0.23)
foot = mat("Fired foot", "a86e43", 0.67, "e5c697", 18, 0.007)
broth = mat("Red miso", "99400a", 0.15, "ed9628", 13, 0.007, coat=0.4)
oil = mat("Fragrant oil", "feae2f", 0.098, coat=0.65)
tare = mat("Roasted chili oil", "b43408", 0.14, coat=0.44)
noodle = mat("Wavy noodle", "f6bc48", 0.25, "ffec9e", 11, 0.002, coat=0.31)
stem = mat("Scallion core", "b0d34c", 0.34, "e6ed9e", 3, 0.002, coat=0.25)
onion = mat("Spring onion", "379028", 0.31, "84c52c", 3, 0.004, coat=0.34)
leek = mat("Tokyo negi", "144b11", 0.34, "45a535", 7, 0.003, coat=0.3)
seaweed = mat("Roast nori", "07120c", 0.36, "34452e", 14, 0.034, coat=0.08)
pork = mat("Chashu", "a24925", 0.34, "efae83", 6, 0.011, coat=0.12, stretch=(1.3, 3, 0.3))
char = mat("Seared edge", "451608", 0.34, "b34816", 6, 0.01, coat=0.25)
fat = mat("Melted fat", "d9854f", 0.29, "ffe1ad", 7, 0.01, coat=0.26)
albumen = mat("Egg white", "f5d899", 0.29, "fff4d6", 7, 0.002, coat=0.22)
brine = mat("Soy marinade", "b65b22", 0.3, "d99a58", 7, 0.002)
yolk = mat("Jammy yolk", "d44201", 0.25, "f89b00", 6, 0.001, coat=0.21)
soft = mat("Liquid heart", "9e2800", 0.18, "e96b06", 5, 0.0028, coat=0.33)
orange = mat("Yolk edge", "ffa90d", 0.25)
sesame = mat("Sesame seed", "f4d48d", 0.37)
corn = mat("Corn", "f4a005", 0.3, "ffda45", 3, 0.002, coat=0.31)
bamboo = mat("Braised bamboo", "9c491e", 0.27, "e99144", 3, 0.013, coat=0.21, stretch=(1, 7, 0.3))
chili = mat("Red chili thread", "b1140c", 0.27)


# The lacquered counter is a separate illustration. Use the camera projection
# and footprint of the turned bowl to composite a transparent contact penumbra
# and a blurred warm reflection without repainting the original counter.
def contact():
    import numpy as np

    w = s.render.resolution_x
    h = s.render.resolution_y
    y, x = np.mgrid[0:h, 0:w].astype("float32")
    x = (x + 0.5 - w / 2) * 3.5 / w
    y = ((y + 0.5 - h / 2) * 3.5 / w + 0.42 * cos(math.radians(13.25))) / sin(math.radians(13.25))
    layer = bpy.data.images.new("Counter falloff", w, h, alpha=True, float_buffer=True)
    layer.alpha_mode = "PREMUL"

    def halo(dx, dy, wx, wy):
        return np.exp(-(((x - dx) / wx) ** 2) - ((y - dy) / wy) ** 2)

    contact = halo(0.007, 0.02, 0.444, 0.392)
    shadow = np.clip(
        contact * 1.18 + halo(0.13, 0.073, 0.875, 0.625) * 0.49 + halo(0.46, 0.216, 0.582, 0.468) * 0.36,
        0,
        1,
    )
    reflection = halo(-0.028, -0.601, 0.505, 0.323) * 0.224 + halo(-0.241, -0.572, 0.199, 0.287) * 0.124
    reflection *= 0.93 + 0.07 * np.sin(y * 63 + x * 1.21)
    alpha = shadow + (1 - shadow) * reflection
    a = np.zeros((h, w, 4), np.float32)
    for k, (shade, glaze) in enumerate(zip([0.103, 0.024, 0.011], [2.97, 1.203, 0.43])):
        a[:, :, k] = shade * shadow + glaze * reflection * (1 - shadow)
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


contact()


def bowl(c, ink):
    # Thrown foot, bell-shaped sides and rolled rim.
    lathe(
        c,
        [
            (0.304, 0.001),
            (0.346, 0.004),
            (0.35, 0.012),
            (0.353, 0.064),
            (0.346, 0.089),
            (0.375, 0.112),
            (0.504, 0.149),
            (0.617, 0.21),
            (0.69, 0.267),
            (0.737, 0.32),
            (0.807, 0.414),
            (0.865, 0.512),
            (0.932, 0.652),
            (0.97, 0.715),
            (0.982, 0.721),
            (0.984, 0.737),
            (0.972, 0.75),
            (0.955, 0.749),
            (0.946, 0.735),
            (0.918, 0.691),
            (0.813, 0.477),
            (0.697, 0.304),
            (0.581, 0.222),
            (0.456, 0.185),
            (0.27, 0.166),
            (0, 0.161),
        ],
        n=128,
    )
    circle(foot, 0.338, 0.009, 0.009)
    circle(ink, 0.35, 0.052, 0.008)
    circle(ink, 0.347, 0.078, 0.0036)
    circle(ink, 0.978, 0.719, 0.011)
    circle(gold, 0.954, 0.741, 0.004)
    circle(ink, 0.917, 0.622, 0.008)
    circle(ink, 0.908, 0.603, 0.0034)
    circle(ink, 0.821, 0.438, 0.0039)
    # Hand painted meander and rhythm of short brushstrokes.
    for j in range(38):
        pts = []
        for dx, z in [
            (0, 0.648),
            (0, 0.695),
            (0.813, 0.695),
            (0.813, 0.658),
            (0.306, 0.658),
            (0.306, 0.679),
            (0.588, 0.679),
        ]:
            a = (j + dx) * tau / 38
            rad = 0.933 + (z - 0.652) * 0.61
            pts.append(((rad + 0.005) * cos(a), (rad + 0.005) * sin(a), z + 0.0024 * sin(j)))
        curve(ink, pts, 0.0052)
    for j in range(13):
        a = j * tau / 13
        for i in range(7):
            pts = []
            for l in range(14):
                b = l * pi / 13
                z = 0.274 + 0.013 * i + 0.041 * sin(b)
                rad = 0.695 + (z - 0.274) * 0.817 - 0.00016 * i
                theta = a + 0.169 * cos(b)
                pts.append(((rad + 0.008) * cos(theta), (rad + 0.008) * sin(theta), z))
            curve(ink if i % 3 else gold, pts, 0.0039)
    for j in range(18):
        z = 0.51 - 0.012 * cos(j * pi)
        a = tau * j / 9
        rad = 0.863 + 0.56 * (z - 0.51)
        for k in range(5):
            b = k * tau / 5
            theta = a + 0.039 * cos(b)
            h = z + 0.035 * sin(b)
            r = rad + 0.56 * (h - z)
            bulb(
                ink,
                (r * cos(theta), r * sin(theta), h),
                (0.011, 0.013, 0.025),
                (0, X * 0.45, theta),
                n=10,
            )
        bulb(gold, (rad * cos(a), rad * sin(a), z), (0.015, 0.012, 0.014))
        for k in [-1, 1]:
            t = a + 0.091 * k
            r = rad - 0.002
            bulb(ink, (r * cos(t), r * sin(t), z - 0.006), (0.009, 0.012, 0.023), (0, 0.59, t))
    for j in range(24):
        a = tau * j / 24
        bulb(ink, (0.91 * cos(a), 0.91 * sin(a), 0.686), (0.011, 0.043, 0.017), (0, -0.52, a))
    circle(ink, 0.935, 0.713, 0.005)
    circle(ink, 0.881, 0.616, 0.005)


def spoon(p, angle):
    with Set("Renge", p, angle):
        # Long curved ceramic soup spoon, hollow bowl and swept-up handle.
        profile = [
            (-0.268, 0.002, 0.123),
            (-0.25, 0.069, 0.093),
            (-0.204, 0.125, 0.046),
            (-0.128, 0.159, 0.013),
            (-0.047, 0.161, 0.0),
            (0.026, 0.149, 0.006),
            (0.116, 0.109, 0.027),
            (0.186, 0.075, 0.068),
            (0.251, 0.059, 0.118),
            (0.346, 0.054, 0.214),
            (0.479, 0.052, 0.35),
            (0.638, 0.059, 0.472),
            (0.74, 0.064, 0.529),
            (0.81, 0.056, 0.534),
            (0.84, 0.036, 0.521),
            (0.854, 0.014, 0.509),
        ]
        verts = []
        faces = []
        for i, (x, w, z) in enumerate(profile):
            for j in range(15):
                t = (j - 7) / 7
                verts.append((x, w * t, z + (max(0.012, 0.132 - z) * t * t if i < 8 else 0.013 * t * t)))
                k = len(verts) - 1
                if i * j:
                    faces.append((k - 16, k - 1, k, k - 15))
        obj = mesh(porcelain, verts, faces)
        mod = obj.modifiers.new("Round", "SUBSURF")
        mod.levels = 2
        mod.render_levels = 2
        mod = obj.modifiers.new("Clay thickness", "SOLIDIFY")
        mod.thickness = 0.023
        mod = obj.modifiers.new("Soft edges", "BEVEL")
        mod.width = 0.009
        mod.segments = 3


def egg(p, angle):
    with Set("Half of ajitama", p, angle) as e:
        e.scale = (1.0, 1.27, 1.0)
        lathe(
            brine,
            [
                (0.001, -0.191),
                (0.092, -0.17),
                (0.133, -0.137),
                (0.169, -0.096),
                (0.189, -0.033),
                (0.192, -0.009),
                (0.188, -0.004),
                (0.143, -0.006),
            ],
            n=48,
        )
        lathe(
            albumen,
            [
                (0.186, -0.01),
                (0.184, 0.001),
                (0.181, 0.004),
                (0.138, 0.003),
                (0.117, 0.002),
                (0.09, -0.003),
                (0.01, -0.008),
            ],
            n=48,
        )
        with Set("Soft center", (0, -0.011, 0.002)) as c:
            c.scale = (1, 0.837, 1)
            lathe(
                orange,
                [(0.119, -0.002), (0.118, 0.003), (0.111, 0.008), (0.096, 0.007), (0.065, 0.003)],
                n=52,
                warp=lambda t: 0.015 * sin(9 * t),
            )
            lathe(
                yolk,
                [(0.108, 0.003), (0.106, 0.011), (0.097, 0.015), (0.046, 0.013), (0.02, 0.006)],
                n=48,
                warp=lambda t: 0.016 * cos(6 * t),
            )
            bulb(soft, (0.003, -0.002, 0.015), (0.08, 0.079, 0.016), n=40)
            bulb(albumen, (-0.031, 0.041, 0.028), (0.013, 0.005, 0.0015), (0, 0, 0.568), n=8)


def slice_(p, angle):
    with Set("Roast pork", p, angle) as root:
        root.scale = (1.0, 0.888, 1.0)

        def irregular(a):
            return 0.021 * sin(9 * a) + 0.032 * cos(5 * a + 0.6) + 0.03 * sin(a * 3) + 0.009 * cos(23 * a)

        lathe(
            char,
            [
                (0.28, -0.037),
                (0.316, -0.027),
                (0.326, -0.012),
                (0.324, 0.005),
                (0.313, 0.016),
                (0.27, 0.012),
            ],
            n=72,
            warp=irregular,
        )
        lathe(fat, [(0.316, 0.004), (0.31, 0.018), (0.283, 0.021), (0.07, 0.021)], n=72, warp=irregular)
        lathe(
            pork,
            [(0.284, 0.015), (0.286, 0.022), (0.208, 0.026), (0.075, 0.022), (0.001, 0.025)],
            n=72,
            warp=irregular,
        )
        points = []
        for j in range(144):
            t = j / 143
            a = 2.04 + t * tau * 1.83
            r = (0.035 + 0.253 * t) * (1 + irregular(a))
            points.append((r * cos(a), r * sin(a), 0.0253 + 0.004 * cos(a * 3)))
        curve(fat, points, 0.0115)
        for i in range(32):
            a = rr(0.1, 6.15)
            r = rr(0.226, 0.304)
            bulb(char, (r * cos(a), r * sin(a), 0.024), (0.009, 0.004, 0.0015), (0, 0, a + X), n=8)


def sheet(p, rot):
    with Set("Nori", p, rot):
        verts = []
        faces = []
        for i in range(25):
            for j in range(24):
                x = i / 24 - 0.5
                z = j / 23
                y = 0.024 * sin(x * 12) + 0.014 * sin(25 * x + z * 2) + rr(-0.004, 0.004)
                verts.append((0.327 * x + rr(-0.003, 0.003), y, 0.454 * z + rr(-0.006, 0.006)))
                k = len(verts) - 1
                if i * j:
                    faces.append((k - 25, k - 1, k, k - 24))
        mesh(seaweed, verts, faces)


def scallion(p):
    a = rr(0, tau)
    t = rr(0.021, 0.049)
    with Set("Sliced scallion", p, (rr(-0.6, 0.7), rr(-0.8, 0.9), a)) as q:
        q.scale = (rr(0.62, 1.3), rr(0.59, 1.24), 1)
        lathe(
            ch([onion, leek, leek, stem]),
            [(t, -0.013), (t, 0.012), (0.71 * t, 0.014), (0.71 * t, -0.014), (t, -0.013)],
            n=13,
            warp=lambda b: 0.091 * sin(3 * b),
        )


def miso():
    # Broad rings of oil follow the ripples near the bowl.
    lathe(
        broth,
        [
            (0.87, 0.631),
            (0.895, 0.643),
            (0.895, 0.655),
            (0.856, 0.648),
            (0.832, 0.650),
            (0.8, 0.647),
            (0.752, 0.648),
            (0.598, 0.649),
            (0.411, 0.648),
            (0.239, 0.65),
            (0.001, 0.648),
        ],
        n=96,
    )
    for j in range(203):
        a = rr(0, tau)
        r = rr(0.38, 0.886)
        t = rr(0.003, 0.029)
        bulb(ch([oil, oil, tare]), (r * cos(a), r * sin(a), 0.651), (t, t * 0.89, t * 0.148), n=9)
    # Individual braids relax into the stock at the ends.
    for j in range(15):
        pts = []
        p = rr(0, 6)
        for i in range(77):
            t = i / 76
            x = -0.643 + 1.268 * t + 0.042 * cos(j * 0.776 + 9 * t)
            y = -0.577 + j * 0.026 + 0.045 * sin(23 * t + p) + 0.061 * sin(t * 9)
            z = 0.552 + 0.182 * sin(pi * t) + 0.036 * cos(15 * t + p) + 0.034 * sin(3.86 * j + 4 * t)
            pts.append((x, y, z))
        curve(noodle, pts, rr(0.0105, 0.0156), False, 2)
    for j in range(2):
        tooth = rr(-0.26, 0.26)
        pts = []
        for i in range(72):
            a = tau * i / 72
            pts.append(
                (
                    0.457 + 0.312 * cos(a) + 0.049 * sin(9 * a + tooth),
                    -0.065 + 0.348 * sin(a),
                    0.642 + 0.04 * rr(-0.1, 0.5) + 0.054 * sin(4 * a + j * 2.6),
                )
            )
        curve(noodle, pts, 0.0141, True)
    for i in range(9):
        a = 0.069 * i - 0.165
        with Set(
            "Menma",
            (0.508 + 0.052 * sin(i * 2.762), 0.187 + i * 0.033, 0.666 + i * 0.011),
            (0.159, -0.076, a),
        ):
            x = 0.147 + rr(0.0, 0.03)
            v = [
                (-x, -0.031, -0.022),
                (x, -0.031, -0.022),
                (x, 0.031, -0.022),
                (-x, 0.031, -0.022),
                (-x, -0.031, 0.022),
                (x, -0.031, 0.022),
                (x, 0.031, 0.022),
                (-x, 0.031, 0.022),
            ]
            obj = mesh(
                bamboo,
                v,
                [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)],
            )
            b = obj.modifiers.new("Braised", "BEVEL")
            b.width = 0.011
            b.segments = 2
    sheet((-0.651, 0.375, 0.636), (-0.32, -0.23, -0.39))
    sheet((-0.528, 0.464, 0.674), (-0.35, 0.107, -0.19))
    sheet((-0.325, 0.557, 0.629), (-0.49, 0.33, -0.04))
    slice_((-0.522, 0.046, 0.752), (0.57, -0.19, 0.107))
    slice_((-0.261, 0.223, 0.797), (0.631, 0.168, -0.068))
    for j in range(32):
        a = j * 2.4
        r = 0.155 * math.sqrt(j / 32)
        bulb(
            corn,
            (-0.528 + r * cos(a), -0.361 + r * sin(a), 0.827 - 0.617 * r),
            (0.041, 0.032, 0.037),
            (0.15, a, rr(0, 1)),
        )
    egg((0.501, -0.252, 0.797), (0.538, 0.0, -0.378))
    egg((0.282, 0.037, 0.841), (0.769, 0.102, -0.203))
    for i in range(92):
        a = i * 2.39
        r = 0.238 * math.sqrt(i / 92)
        scallion((-0.039 + r * cos(a), -0.199 + r * sin(a), 0.932 - r * 0.659 + rr(-0.023, 0.015)))
    for i in range(29):
        scallion((rr(-0.381, 0.272), rr(-0.612, -0.537), rr(0.678, 0.706)))
    for i in range(16):
        pts = []
        a = rr(0, 6)
        y = rr(-0.23, -0.147)
        for j in range(25):
            t = j / 24
            pts.append(
                (
                    -0.189 + 0.331 * t + 0.048 * sin(a + 4 * t),
                    y + 0.052 * cos(6 * t + a),
                    0.82 + 0.125 * sin(t * pi) + 0.042 * sin(a + 6 * t),
                )
            )
        curve(chili, pts, 0.0031)
    for i in range(103):
        a = rr(0, 6.28)
        r = rr(0.326, 0.793)
        x = r * cos(a)
        y = r * sin(a)
        z = 0.654
        if -0.58 < y < -0.23 and -0.18 < x < 0.197:
            z = 0.716 + 0.068 * (0.5 + y)
        bulb(sesame, (x, y, z), (0.016, 0.0065, 0.004), (0, 0, a * 0.7), n=9)


def remnants():
    lathe(broth, [(0.62, 0.254), (0.63, 0.265), (0.604, 0.259), (0.001, 0.259)], n=72)
    for j in range(34):
        a = rr(0, 6)
        r = rr(0.13, 0.567)
        size = rr(0.004, 0.031)
        bulb(ch([oil, tare, oil]), (r * cos(a), r * sin(a), 0.261), (size, size, 0.003), n=9)
    for j in range(8):
        a = rr(0, tau)
        r = rr(0.625, 0.845)
        z = 0.248 + (r - 0.617) * 1.53
        bulb(broth, (r * cos(a), r * sin(a), z), (0.013, 0.031, 0.004), (0, -0.851, a), n=10)
    for j in range(5):
        scallion((rr(-0.27, 0.33), rr(0.043, 0.255), 0.272))
    # A pair of used chopsticks rests across the rim.
    bamboo_wood = mat("Split bamboo", "bb7d47", 0.47, "ebca8e", 4, 0.001, stretch=(5, 5, 0.25))
    for j in range(2):
        lathe(
            bamboo_wood,
            [(0.011, -1.08), (0.013, -0.35), (0.022, 0.78), (0.024, 1.062), (0.021, 1.071)],
            (0.124, -0.181 + j * 0.137, 0.787 + j * 0.003),
            (0, X, -0.266 + j * 0.058),
            n=8,
        )


with Set("Hiyori") as main:
    bowl(porcelain, red)
with Set("Hajime") as side:
    bowl(russet, porcelain)
with Set("Served") as served:
    miso()
with Set("Spoon") as renge:
    spoon((0.575, 0.182, 0.605), (0.034, -0.025, 0.562))
with Set("Afterwards") as empty:
    remnants()
    spoon((-0.292, 0.134, 0.35), (0.036, -0.322, 2.625))


def toggle(obj, active):
    for part in obj.children_recursive:
        part.hide_render = not active
        part.hide_viewport = not active


def configure(second, finished):
    toggle(main, not second)
    toggle(side, second)
    toggle(served, not finished)
    toggle(renge, not finished)
    toggle(empty, finished)
    served.rotation_euler.z = -1.86 if second else 0.14
    renge.rotation_euler.z = 2.52 if second else 0.14
    empty.rotation_euler.z = -0.42 if second else 0.09


def build(name):
    configure("side" in name, name.endswith("empty"))
    s.render.filepath = str(P / (name + ".webp"))
    if name == "noodles" and not os.getenv("PROOF"):
        for a in bpy.context.screen.areas:
            if a.type == "VIEW_3D":
                a.spaces.active.region_3d.view_perspective = "CAMERA"
        bpy.ops.wm.save_as_mainfile(filepath=str(P / "noodles.blend"), compress=True)
    bpy.ops.render.render(write_still=True)


names = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
for name in names or ["noodles", "noodles-side", "noodles-empty", "noodles-side-empty"]:
    build(name)
