"""EN:CODE — Enmaku and EDEN window inserts. Official bpy 4.3, Cycles + OpenImageDenoise.
Use python shops.py or python shops.py enmaku or python shops.py eden.
Placement in shop-details.js is measured from the top left of the background.
"""

import os
import sys
from math import cos, pi, radians, sin, sqrt
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector

P = Path(os.environ.get("ART_OUT", Path(__file__).parent)).resolve()
P.mkdir(parents=True, exist_ok=True)
S = None
U = None
UNIT = 0.025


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
    if name.startswith("Canopy"):
        bs.inputs["Subsurface Weight"].default_value = 0
        bs.inputs["Transmission Weight"].default_value = 0.045
        bs.inputs["Sheen Weight"].default_value = 0.22
        bs.inputs["Sheen Tint"].default_value = (*rgb("ceba6b"), 1)
    return m


def obj(name, data, pos, p=None, m=None):
    o = bpy.data.objects.new(name, data)
    S.collection.objects.link(o)
    o.parent = p
    o.location = pos
    if m:
        o.data.materials.append(m)
    return o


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


def light(name, pos, energy, color, size):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = energy
    d.color = rgb(color)
    d.shape = "DISK"
    d.size = size
    o = obj(name, d, pos)
    o.rotation_euler = (Vector((0, 0, 0.66)) - o.location).to_track_quat("-Z", "Y").to_euler()


def setup(name, w, h, density, tilt):
    global S, U
    U = Random(758)
    S = bpy.context.scene
    S.name = name
    S.render.engine = "CYCLES"
    S.cycles.samples = int(os.environ.get("ART_SAMPLES", "7" if name == "eden" else "10"))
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
    S.view_settings.view_transform = "AgX"
    S.view_settings.look = "AgX - Medium High Contrast"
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
    gain.inputs[1].default_value = 0.065 if name.startswith("enmaku") else 0.035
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

    S.render.resolution_x = w * density
    S.render.resolution_y = h * density
    S.render.resolution_percentage = int(os.environ.get("ART_SCALE", "100"))
    S.render.filepath = "//" + name + ".webp"
    cam = bpy.data.cameras.new(name)
    cam.type = "ORTHO"
    cam.ortho_scale = UNIT * max(w, h)
    S.camera = obj("Camera", cam, (0, -30 * cos(tilt), 30 * sin(tilt)))
    S.camera.rotation_euler.x = pi / 2 - tilt
    S.world.color = (0.12, 0.083, 0.074)


def ellipsoid(name, p, pos, w, h, d, m, a=0, n=24):
    o = lathe(name, p, [(cos(i * pi / 12) * w, sin(i * pi / 12) * d) for i in range(-6, 7)], m, n)
    o.scale.y = h / w
    o.location = pos
    o.rotation_euler.z = a
    return o


def box(name, p, x, y, z, w, h, d, m, b=0.4):
    v = [
        (x + u * w / 2, y + v * h / 2, z + i * d / 2)
        for i in (-1, 1)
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


def leafy(p, wet):
    green = [
        mat("Canopy " + str(i), c, 0.4, grain=16)
        for i, c in enumerate(["325125", "486623", "677c31", "5d803d", "405a1b"])
    ]
    stem = mat("Stem", "617033", 0.482)
    vein = mat("Sun through midrib", "91a250", 0.622)
    russet = mat("Rust at margins", "ae5424", 0.62, grain=7)
    dry = mat("Parched tip", "c0864c", 0.65, grain=11)
    dark = mat("Lower leaf", "34431c", 0.52, grain=13)
    dew = mat("Reflections", "86a4a6", 0.065, 0.12)
    sparkle = mat("Pin light", "fff8cd", 0.121, 0.288)
    bs = sparkle.node_tree.nodes["Principled BSDF"]
    bs.inputs["Emission Color"].default_value = (*rgb("fff4c0"), 1)
    bs.inputs["Emission Strength"].default_value = 1.73
    # Leaves have distinct ridged sections, twists, veins and dry ochre tips.
    for i, (a, h, r, length, wide, rise, arch) in enumerate(
        [
            (1.7, 51, 9, 22, 6.8, 14, 6),
            (-1.9, 41, 8, 17, 6.6, -10, 4),
            (2.38, 64, 12, 22, 8, 13, 6),
            (-0.377, 51, 13, 20, 8, -12, 6),
            (3.23, 42, 13, 22, 5.6, -7, 3.8),
            (1.02, 63, 6, 26, 7, 19, 6.9),
            (-2.65, 56, 5, 27, 8.3, -7, 10.6),
            (-0.8, 68, 9, 19, 7.3, 4, 6),
            (0.296, 64, 18, 20, 7.5, -7, 4.8),
            (2.07, 78, 4, 12, 4.6, 16, 3.7),
            (-1.25, 54, 5, 18, 7, -12, 7.4),
            (-0.14, 79, 7, 18, 6.5, 10, 4.3),
            (3.266, 76, 8, 19, 5.5, 9, 1.6),
            (3.39, 66, 7, 21, 5.3, -4, 6.7),
            (0.38, 41, 10, 22, 6.7, -7, 6.2),
            (-2.39, 69, 5, 14, 6, 1, 6.1),
        ]
    ):
        g = obj(f"Leaf and stem {i:02d}", None, (0, 0, 0), p)
        g.rotation_euler.z = a
        wire(
            "Petiole",
            g,
            [
                (U.uniform(-3, 3), 0, 25),
                (0.2 * r, 0, (25 + h) * 0.5),
                (0.48 * r, 0, h - 4),
                (r + 0.3, 0, h + 0.1),
            ],
            stem,
            U.uniform(0.456, 0.657),
        )
        twist = U.uniform(-0.31, 0.56)
        # Backlit leaves bend toward the window and turn to the viewer.
        twist += 0.46 if cos(a) > 0 else -0.55

        def at(t, u, wide=wide, r=r, length=length, h=h, rise=rise, arch=arch, twist=twist):
            wav = sin(pi * t) ** 0.694
            width = wide * wav * (1.33 - 0.77 * t) + 0.018
            return (
                r + t * length,
                width * u + 1.7 * sin(pi * t),
                h
                + t * rise
                + arch * sin(pi * t * 0.983)
                + width * (twist * u - 0.343 * abs(u) + 0.081 * cos(t * 11) * u),
            )

        v = [at(k / 18, j / 4) for k in range(19) for j in range(-4, 5)]
        f = []
        for k in range(18):
            for j in range(8):
                q = k * 9 + j
                f.append((q, q + 9, q + 10, q + 1))
        o = mesh("Veined blade", g, v, f, U.choice(green), smooth=True)
        for m in [russet, dry, dark]:
            o.data.materials.append(m)
        for n, q in enumerate(o.data.polygons):
            k, j = divmod(n, 8)
            if i % 4 != 1 and k >= (14 if i % 2 == 0 else 15):
                q.material_index = 1 + (k >= 16)
            elif j in (0, 7) and i % 3 == 0:
                q.material_index = 3
        wire("Central vein", g, [at(k / 18, 0) for k in range(15)], vein, 0.163)
        for j in range(3):
            for sign in (-1, 1):
                t = 0.146 + j * 0.174
                wire(
                    "Lateral vein",
                    g,
                    [at(t + u * 0.189, sign * u) for u in (0, 0.3, 0.6, 0.928)],
                    vein,
                    0.065,
                )
        if wet and i in (2, 3, 4, 6, 8, 10, 11, 12, 13, 14, 15):
            x, y, z = at(0.743 if i % 2 else 0.86, -0.45)
            ellipsoid("Water bead", g, (x, y, z + 0.654), 1.32, 1.19, 1.55, dew, n=15)
            ellipsoid("Reflected window", g, (x, y, z + 1.611), 0.77, 0.783, 0.659, sparkle, n=12)
    if wet:
        for j in range(5):
            a = (-0.33, -0.71, 0.41, 0.52, 1.2)[j] - pi / 2
            z = (15.68, 24.3, 21, 16.31, 10.21)[j]
            r = 13.1 + 0.068 * z
            x, y = cos(a) * r, sin(a) * r
            ellipsoid("Runoff", p, (x, y, z), 0.893, 0.89, 1.511, dew)
            ellipsoid("Catchlight", p, (x, y - 0.5, z + 0.827), 0.41, 0.456, 0.36, sparkle)


def window(day, wet):
    tilt = radians(5.12)
    name = "enmaku-" + ("day" if day else "dusk") + ("-wet" if wet else "")
    setup(name, 112, 128, 4, tilt)
    p = obj("Set on window stool", None, (0, 0, -52.55 * UNIT / cos(tilt)))
    p.scale = (UNIT,) * 3
    terra = mat("Fired clay", "a26c43", 0.73, grain=22)
    ivory = mat("Oatmeal glaze", "d3b384", 0.356, grain=25)
    gold = mat("Iron slip", "7a452a", 0.45, 0.394)
    m = mat(
        "Post watering earth" if wet else "Earth",
        "332225" if wet else "655245",
        0.262 if wet else 0.67,
        grain=7,
    )
    water = mat("Wet sheen", "87aace", 0.103, 0.702)
    lathe(
        "Drip saucer",
        p,
        [
            (0, 0),
            (16, 0.11),
            (18.4, 1.56),
            (18.73, 4.25),
            (18.19, 4.72),
            (17.14, 4.45),
            (16, 2.48),
            (0, 2.48),
        ],
        terra,
    )
    lathe("Foot", p, [(0, 2.5), (11.7, 2.5), (12.28, 4.4), (12.34, 7.5), (0, 7.5)], terra)
    lathe(
        "Speckled pot",
        p,
        [
            (0, 5),
            (11.85, 5),
            (13.22, 6.2),
            (14.78, 25),
            (15.46, 25.7),
            (15.52, 28.4),
            (14.92, 29.1),
            (13.4, 29.2),
            (13.26, 27.3),
            (12.48, 13),
            (0, 11),
        ],
        ivory,
    )
    lathe("Rust brown rim", p, [(15.4, 25.78), (15.81, 26.17), (15.66, 27.28)], gold)
    lathe("Bare clay", p, [(13.21, 6.26), (13.36, 7.42), (13.43, 8.4)], terra)
    lathe("Soil", p, [(0, 23), (13.51, 24.3), (13.31, 27.9), (8.19, 28.7), (2.3, 29.12), (0, 29.15)], m)
    for k in range(42):
        a = U.uniform(0, 2 * pi)
        t = U.uniform(0, 12.16)
        ellipsoid(
            "Gravel",
            p,
            (t * cos(a), t * sin(a), 29 - t * 0.073),
            0.77,
            0.83,
            U.uniform(0.376, 0.96),
            m,
            n=10,
        )
    if wet:
        lathe("Damp saucer", p, [(0, 2.8), (17.28, 3.7), (17.46, 4.684), (13.7, 4.62), (0, 4.62)], water)
        for i in range(3):
            wire(
                "Rim glints",
                p,
                [
                    (16.33 * cos(t), 16.33 * sin(t), 4.718)
                    for t in [-2.711 + 0.847 * i + j * 0.141 for j in range(5)]
                ],
                water,
                0.434,
            )
    leafy(p, wet)
    floor = mesh(
        "Window ledge • shadow only",
        p,
        [(-25, -18, 0), (25, -18, 0), (20, 18, 0), (-21, 18, 0)],
        [(0, 1, 2, 3)],
        terra,
    )
    floor.is_shadow_catcher = True
    if day:
        S.world.color = (0.293, 0.237, 0.221)
        light("Sun through curtains", (3, 4, 4), 942, "ffe4b1", 1.741)
        light("Window", (-2, 4, 2), 421, "ffecc9", 3.44)
        light("Reflected light", (-0.5, -4, 2), 118, "ffdfbd", 5.25)
    else:
        S.world.color = (0.096, 0.081, 0.104)
        light("Sunset", (3, 5, 2.3), 643, "ffb05f", 1.23)
        light("Twilight", (-2, 4, 2), 162, "948af2", 3.44)
        light("Amber bounce", (-4, -2, 1), 104, "ffbf71", 4.24)
        light("Evening fill", (1, -3, 4), 143, "b8b7e7", 4.14)


def eden_wall():
    setup("eden", 342, 152, 3, pi / 2)
    root = obj("Enamel over carved pearwood", None, (0, 0, 0))
    root.scale = (UNIT,) * 3
    gold = mat("Water gilding", "edb044", 0.33, 0.654, grain=11)
    pale = mat("Shell", "efca83", 0.511, 0.235, grain=14)
    bronze = mat("Bronze", "9c5d23", 0.387, 0.675, grain=8)
    wood = mat("Dark walnut", "532310", 0.54, grain=17)
    carved = mat("Hand rubbed walnut", "693019", 0.53, grain=9)
    canvas = mat("Oil on linen", "28101c", 0.77, grain=37)
    board = mat("Billiard enamel", "11352b", 0.578, grain=24)
    red = mat("Red apple", "b70a11", 0.421, grain=14)
    green = mat("Green apple", "7ca011", 0.421, grain=22)
    flesh = mat("Apple flesh", "fff0b1", 0.593, grain=25)
    seed = mat("Pip", "3c140a", 0.441)
    olive = mat("Viridian", "44632a", 0.48, grain=8)
    pin = mat("Paint fleck", "fff4c1", 0.257)
    wall = box("Wall • shadow only", root, 0, 0, -0.57, 341, 151, 1, mat("Adobe", "946748", 0.835))
    wall.is_shadow_catcher = True

    def local(label, x, y, angle=0):
        p = obj(label, None, (x - 499, 394 - y, 0), root)
        p.rotation_euler.z = radians(angle)
        return p

    def border(p, w, h, z, depth, m, b=0.721):
        for k in [-1, 1]:
            box("Rail", p, 0, k * (h / 2 - depth / 2), z, w, depth, depth, m, b)
            box("Rail", p, k * (w / 2 - depth / 2), 0, z, depth, h - 2 * depth, depth, m, b)

    def fruit(p, color, cut):
        # Low-relief still life. The outline expands at the shoulders and
        # dips around the stem. The cut face has a paper-thin stripe of peel.
        def layer(m, s, z):
            verts = []
            faces = []
            n = 71
            for k in range(15):
                t = k / 14
                for i in range(n):
                    a = i * 2 * pi / n
                    x = 17.2 * cos(a) * (1 + 0.114 * sin(a) + 0.023 * cos(5 * a + 0.3))
                    y = (
                        17 * sin(a)
                        + 0.299 * sin(5 * a + 0.119)
                        - 5.17 * max(0, sin(a)) ** 17
                        + 1.77 * max(0, -sin(a)) ** 13
                    )
                    verts.append(
                        (
                            x * s * t,
                            y * s * t - 1.15,
                            z
                            + sqrt(1 - t * t) * (1.06 if cut else 6.13)
                            + (0.147 if cut else 0.403) * sin(a * 5 + 0.18) * t,
                        )
                    )
                    if k > 0:
                        q = (k - 1) * n + i
                        j = (k - 1) * n + (i + 1) % n
                        faces.append((q, q + n, j + n, j))
            mesh("Apple", p, verts, faces, m, smooth=True)

        wire("Russet stem", p, [(0.1, 7, 3.04), (-0.83, 14.7, 3.96), (-3.16, 20.45, 3.346)], wood, 1.32)
        wire("Stem edge", p, [(-0.2, 13.11, 5.07), (-1.5, 18.95, 4.19)], bronze, 0.36)
        ellipsoid("Single leaf", p, (5.31, 17.76, 3.683), 7.13, 2.912, 1.19, olive, 0.318)
        wire("Leaf rib", p, [(-0.25, 15.77, 5), (5.09, 17.73, 5), (11.47, 19.18, 4.311)], gold, 0.281)
        layer(color, 1, 3.41)
        if cut:
            layer(flesh, 0.89, 4.432)
            for j in (-1, 1):
                for k in (-1, 1):
                    ellipsoid(
                        "Pip",
                        p,
                        (j * 3.597, k * 3.194 - 1.09, 5.744),
                        1.271,
                        2.507,
                        0.645,
                        seed,
                        -j * k * 0.438,
                    )
            wire("Core", p, [(0, -13.29, 5.021), (0, -0.88, 5.62), (0, 9.88, 5.178)], pale, 0.702)
        else:
            # Curved glazes along the peel. Lower values read like short strokes.
            for m in range(9):
                b = -1 if m % 2 else 1
                x = b * (12.4 + 0.721 * (m // 2))
                z0 = 1.42 * cos(m * 2.36)
                y0 = -7 + 2.1 * sin(m * 1.57)
                pts = []
                for q in range(9):
                    y = y0 + q * 1.36
                    x0 = x - 0.018 * y * y + 0.15 * cos(q * 0.856)
                    ff = max(0.071, 1 - (x0 / 17.26) ** 2 - (y / 17.41) ** 2)
                    pts.append((x0, y - 0.821, 3.59 + 6.14 * sqrt(ff) + z0 * 0.103))
                wire("Brush stroke", p, pts, carved if color == red else olive, 0.109)
            ellipsoid("Painted shine", p, (-8.123, 7.918, 8.462), 0.829, 2.322, 0.454, pin, -0.637)
            ellipsoid("Fleck", p, (-5.332, 9.704, 8.523), 0.79, 0.655, 0.343, pale)
            for i in range(33):
                u, v = U.uniform(-0.83, 0.83), U.uniform(-0.88, 0.733)
                if u * u + v * v > 0.796:
                    continue
                ellipsoid(
                    "Freckle",
                    p,
                    (16 * u, 16 * v - 1.15, 3.51 + 5.97 * sqrt(1 - u * u - v * v)),
                    0.213,
                    0.176,
                    0.21,
                    pale,
                    n=8,
                )

    for k, (x, y, w, h, a) in enumerate(
        [(395, 387, 61.2, 71.2, 0.657), (465, 382, 62.5, 76.3, -0.455), (535, 386, 61.1, 72, -0.716)]
    ):
        g = local(("Crimson", "Section", "Orchard")[k], x, y, a)
        box("Pearwood panel", g, 0, 0, 1.13, w, h, 2.13, wood, 0.88)
        box("Linen", g, 0, 0, 2.24, w - 12, h - 12, 0.74, canvas if k != 0 else board, 0.33)
        border(g, w, h, 2.92, 4.214, carved)
        border(g, w - 1.87, h - 1.87, 5.074, 1.24, gold, 0.34)
        border(g, w - 7.28, h - 7.28, 3.51, 3.87, bronze)
        border(g, w - 10.48, h - 10.48, 4.56, 1.507, pale, 0.353)
        border(g, w - 14.64, h - 14.64, 2.95, 1.458, wood, 0.456)
        for side in (-1, 1):
            for ends in (-1, 1):
                X = side * (w / 2 - 4.511)
                Y = ends * (h / 2 - 4.452)
                ellipsoid("Rose rivet", g, (X, Y, 5.66), 2.351, 2.311, 1.074, gold)
                ellipsoid("Center dot", g, (X, Y, 6.633), 0.943, 0.894, 0.372, pale)
                for idx in range(4):
                    dx = side * (w / 2 - 12.31 - idx * 4.12)
                    dy = ends * (h / 2 - 11.58 - idx * 4.97)
                    ellipsoid(
                        "Notched border",
                        g,
                        (dx, Y, 5.598),
                        1.584,
                        0.611,
                        0.384,
                        gold,
                        0.6 * ends * side,
                        n=14,
                    )
                    ellipsoid(
                        "Notched border",
                        g,
                        (X, dy, 5.621),
                        0.612,
                        1.692,
                        0.463,
                        gold,
                        0.63 * ends * side,
                        n=14,
                    )
            # Finger-cut, nonidentical twining decoration.
            wire(
                "Twist",
                g,
                [
                    (side * (w / 2 - 4.432 + 0.822 * sin(j * 1.223 + k)), (j - 12) * 2.07, 5.379)
                    for j in range(25)
                ],
                bronze,
                0.421,
            )
        box("Ground", g, 0, -18.83, 2.851, w - 17.37, 4.19, 0.454, carved)
        box("Horizon", g, 0, -16.97, 3.132, w - 17.55, 0.66, 0.407, bronze)
        relief = obj("Fruit", None, (0, 0.62, 0), g)
        relief.rotation_euler.z = radians([6, -2, -10][k])
        fruit(relief, green if k == 2 else red, k == 1)
        box("Brass plate", g, 0, -h / 2 + 4.41, 5.81, 11.55, 3.14, 0.836, gold)
        for j in range(k + 1):
            box("Number", g, 1.53 * (j - k / 2), -h / 2 + 4.382, 6.27, 0.633, 1.886, 0.234, wood, 0.099)
    g = local("Wall menu", 608, 399, 0.127)
    box("Menu panel", g, 0, 0, 1.394, 68.2, 58.1, 2.61, wood)
    box("Enamel face", g, 0, 0, 2.685, 64.7, 54.57, 0.67, board)
    border(g, 68.1, 58, 3, 2.805, carved)
    border(g, 65.7, 55.6, 4.274, 1.151, gold, 0.235)
    border(g, 61.6, 51.5, 3.212, 0.413, pale, 0.12)
    serif = Path("/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf")
    font = bpy.data.fonts.load(str(serif)) if serif.is_file() else None

    def label(t, x, y, size, m):
        c = bpy.data.curves.new(t, "FONT")
        c.body = t
        c.space_character = 1.18 if t == "Blueberry" else 1.0
        if font:
            c.font = font
        c.size = size
        c.align_x = "CENTER"
        c.align_y = "CENTER"
        c.extrude = 0.083
        c.resolution_u = 4
        return obj(t, c, (x, y, 3.495), g, m)

    label("E D E N", 0, 18.824, 10.36, pale)
    for j in [-1, 1]:
        ellipsoid("Gem", g, (22.87 * j, 18.876, 3.62), 1.42, 1.42, 0.697, gold)
        box("Rule", g, 0, 13.69 * j, 3.13, 53.71, 0.46, 0.167, bronze, 0.069)
    berry = mat("Blueberry", "6383d1", 0.36)
    mango = mat("Mango", "fcc32c", 0.429)
    pitaya = mat("Pitaya", "e6447c", 0.367)
    for i, t in enumerate(["Double Apple", "Blueberry", "Pitaya", "Mango"]):
        y = 8.61 - i * 8.916
        label(t, 2.18, y, 6.637, pale)
        if i == 0:
            for j in (-1, 1):
                ellipsoid(
                    "Apple icon",
                    g,
                    (-23 + 1.61 * j, y, 3.945),
                    2.365,
                    2.814,
                    0.637,
                    green if j == 1 else red,
                )
        if i == 1:
            for j in range(3):
                ellipsoid(
                    "Berry",
                    g,
                    (-23 + 1.731 * cos(j * 2.094), y + 1.65 * sin(j * 2.094), 3.956),
                    1.831,
                    1.838,
                    0.824,
                    berry,
                )
        if i >= 2:
            ellipsoid(
                "Tropical fruit",
                g,
                (-23, y, 3.733),
                3.051,
                2.258,
                0.883,
                pitaya if i == 2 else mango,
                0.741,
            )
        ellipsoid("Leaf", g, (-20.93, y + 2.636, 3.799), 1.861, 0.942, 0.693, olive, 0.461)
        ellipsoid("Stud", g, (25.43, y, 3.525), 0.934, 0.917, 0.55, gold)
    labels = [o for o in S.objects if o.type == "FONT"]
    for o in labels:
        o.select_set(True)
    bpy.context.view_layer.objects.active = labels[0]
    bpy.ops.object.convert(target="CURVE")
    for f in list(bpy.data.fonts):
        if f.filepath and not f.users:
            bpy.data.fonts.remove(f)
    for m in [canvas, board, flesh, green, red]:
        m.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.245
    S.world.color = (0.146, 0.119, 0.088)
    light("Lanterns overhead", (-2.21, 4.02, 3), 396, "ffdda4", 2.079)
    light("Far pendant", (3.02, 2.23, 3.69), 179, "ffc886", 2.371)
    light("Diffuse skylight", (-1, -2.04, 5.33), 103, "f0ebff", 4.136)


def create(shop):
    if shop not in ("eden", "enmaku"):
        raise ValueError(f"Unknown insert {shop}")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    if shop == "enmaku":
        for j in range(4):
            if j:
                bpy.ops.scene.new(type="EMPTY")
            window(j >= 2, j % 2 == 1)
    else:
        eden_wall()
    bpy.context.window.scene = bpy.data.scenes[0]
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.region_3d.view_perspective = "CAMERA"
            view.overlay.show_overlays = False
            view.shading.color_type = "MATERIAL"
    bpy.ops.wm.save_as_mainfile(filepath=str(P / (shop + ".blend")), compress=True, relative_remap=False)
    for scene in bpy.data.scenes:
        bpy.ops.render.render(write_still=True, scene=scene.name)


if __name__ == "__main__":
    for shop in sys.argv[1:] or ["enmaku", "eden"]:
        create(shop)
