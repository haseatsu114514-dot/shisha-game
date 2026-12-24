"""Blender 4.3 / bpy standalone. Build editable shop inserts and RGBA sheets.
  python shop_spin.py --target sugar
  python shop_spin.py --target shark --backgrounds /path/to/remake/img/backgrounds
  blender -b -t 2 --python shop_spin.py -- --target all --backgrounds /path/to/remake/img/backgrounds
Sugar bowl: [140,620,104,76] on portrait cafe backgrounds. Rendered at 2x.
Door notice: raw frames at [964,476,88,144], packed cells at [976,478,64,136].
ImageMagick 7 is used for lossless packing and optional placement proofs.
The original paper is sampled from bg_shishark_preparing_night.webp for its typography,
then packed into the blend file. No audio or background frames are included in WebP sheets.
"""

import bpy, os, sys, math, random, argparse, subprocess
from pathlib import Path
from math import sin, cos, pi, radians
from mathutils import Vector

P = argparse.ArgumentParser()
P.add_argument("--target", default="all")
P.add_argument("--backgrounds", type=Path)
P.add_argument("--proof", action="store_true")
P.add_argument("--blend-only", action="store_true")
args, _ = P.parse_known_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:])
HOME = Path(__file__).resolve().parent
for name in ["web", "blend", "proof", "raw"]:
    (HOME / name).mkdir(exist_ok=True)
os.environ["MAGICK_THREAD_LIMIT"] = "2"


def magick(*words):
    subprocess.run(["magick", *map(str, words)], check=True)


D = bpy.data
rng = random.Random(333)


def rgb(c):
    if isinstance(c, str):
        return tuple(((int(c[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in [0, 2, 4])
    return c


def new(name, w, h, scale, eye, look=(0, 0, 0), samples=6, frames=30, fps=16):
    global s, cam, group
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.name = name
    s.render.engine = "CYCLES"
    s.render.threads_mode = "FIXED"
    s.render.threads = 2
    s.render.resolution_percentage = 100
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.render.film_transparent = True
    s.render.dither_intensity = 0
    s.render.use_persistent_data = True
    s.render.filepath = "//../raw/"
    s.render.fps = fps
    s.frame_start = 1
    s.frame_end = frames
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = False
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 2
    s.cycles.diffuse_bounces = 0
    s.world = D.worlds.new("Quiet ambient")
    s.world.color = rgb("918681")
    s.view_settings.view_transform = "Standard"
    bpy.context.preferences.filepaths.save_version = 0
    coll("Rig")
    cam = node("Camera", D.cameras.new("Composition"), eye)
    cam.data.type = "ORTHO"
    s.camera = cam
    cam.data.clip_end = 3000
    aim(cam, look)
    resolution(w, h, scale)


def resolution(w, h, scale):
    s.render.resolution_x = w
    s.render.resolution_y = h
    cam.data.ortho_scale = scale


def coll(name):
    global group
    group = D.collections.new(name)
    s.collection.children.link(group)


def aim(o, t):
    o.rotation_euler = (Vector(t) - o.location).to_track_quat("-Z", "Y").to_euler()


def node(name, dat, loc=(0, 0, 0)):
    o = D.objects.new(name, dat)
    group.objects.link(o)
    o.location = loc
    return o


def lamp(name, loc, color, energy, size, target=(0, 0, 0)):
    d = D.lights.new(name, "AREA")
    d.energy = energy
    d.color = rgb(color)
    d.size = size
    o = node(name, d, loc)
    aim(o, target)
    return o


def material(name, color, r=0.43, m=0, e=0, grain=0):
    c = rgb(color)
    mat = D.materials.new(name)
    mat.diffuse_color = (*c, 1)
    mat.use_nodes = True
    n = mat.node_tree.nodes
    l = mat.node_tree.links.new
    b = n.get("Principled BSDF")
    v = b.inputs
    v["Base Color"].default_value = (*c, 1)
    v["Roughness"].default_value = r
    v["Metallic"].default_value = m
    if e:
        v["Emission Color"].default_value = (*c, 1)
        v["Emission Strength"].default_value = e
    v["Specular IOR Level"].default_value = 0.32
    if grain:
        t = n.new("ShaderNodeTexCoord")
        t.location = (-1040, 40)
        sc = n.new("ShaderNodeVectorMath")
        sc.operation = "MULTIPLY"
        sc.location = (-817, 40)
        sc.inputs[1].default_value = (2.2, 39, 11)
        noise = n.new("ShaderNodeTexNoise")
        noise.location = (-608, 40)
        noise.inputs["Scale"].default_value = grain
        ramp = n.new("ShaderNodeValToRGB")
        ramp.location = (-348, 40)
        for p, k, pt in zip(ramp.color_ramp.elements, (0.422, 1.371), (0.223, 0.723)):
            p.position = pt
            p.color = (*[a * k for a in c], 1)
        l(t.outputs["Generated"], sc.inputs[0])
        l(sc.outputs[0], noise.inputs[0])
        l(noise.outputs[0], ramp.inputs[0])
        l(ramp.outputs[0], v[0])
    return mat


def mesh(name, verts, faces, mat, loc=(0, 0, 0), smooth=False):
    d = D.meshes.new(name)
    d.from_pydata(verts, [], faces)
    d.update()
    if mat:
        d.materials.append(mat)
    if smooth:
        for f in d.polygons:
            f.use_smooth = True
    return node(name, d, loc)


def finish(o, mat=None, bevel=0, smooth=False):
    for c in list(o.users_collection):
        c.objects.unlink(o)
    group.objects.link(o)
    if mat:
        o.data.materials.append(mat)
    if smooth:
        for f in o.data.polygons:
            f.use_smooth = True
    if bevel:
        b = o.modifiers.new("Small bevel", "BEVEL")
        b.width = bevel
        b.segments = 3
        b.harden_normals = True
        o.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    return o


def box(name, loc, dims, mat, b=0, spin=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    for v in o.data.vertices:
        v.co = Vector([v.co[i] * dims[i] for i in range(3)])
    o.rotation_euler.z = spin
    return finish(o, mat, b)


def disc(name, loc, r, h, mat, b=0, N=64):
    bpy.ops.mesh.primitive_cylinder_add(vertices=N, radius=r, depth=h, location=loc)
    o = bpy.context.object
    o.name = name
    return finish(o, mat, b)


def ring(name, loc, r, th, mat):
    bpy.ops.mesh.primitive_torus_add(
        location=loc, major_radius=r, minor_radius=th, major_segments=96, minor_segments=6
    )
    o = bpy.context.object
    o.name = name
    return finish(o, mat, 0, True)


def rod(name, a, b, r, mat):
    v = Vector(b) - Vector(a)
    o = disc(name, (Vector(a) + Vector(b)) * 0.5, r, v.length, mat, 0, 24)
    o.rotation_euler = v.to_track_quat("Z", "Y").to_euler()
    return o


def bez(name, pts, r, mat):
    curve = D.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 10
    curve.bevel_depth = r
    curve.bevel_resolution = 3
    sp = curve.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for p, co in zip(sp.bezier_points, pts):
        p.co = co[:3]
        p.handle_left_type = p.handle_right_type = "AUTO"
        p.radius = co[3] if len(co) > 3 else 1
    curve.materials.append(mat)
    return node(name, curve)


def evening(name, updates, world):
    alt = s.copy()
    alt.name = name
    alt.world = s.world.copy()
    alt.world.color = rgb(world)
    rig = s.collection.children["Rig"]
    night = rig.copy()
    night.name = "Rig | " + name
    alt.collection.children.unlink(rig)
    alt.collection.children.link(night)
    for obj, power, color in updates:
        copy = obj.copy()
        copy.data = obj.data.copy()
        copy.data.energy = power
        if color:
            copy.data.color = rgb(color)
        night.objects.unlink(obj)
        night.objects.link(copy)
    return alt


def save(id):
    for scene in D.scenes:
        scene.use_fake_user = True
    for sc in D.screens:
        for a in sc.areas:
            if a.type == "VIEW_3D":
                sp = a.spaces.active
                sp.region_3d.view_perspective = "CAMERA"
                sp.shading.color_type = "MATERIAL"
                sp.overlay.show_overlays = False
    s.frame_set(1)
    s.render.filepath = "//../raw/"
    bpy.ops.wm.save_as_mainfile(filepath=str(HOME / "blend" / (id + ".blend")), compress=True)


def bake(id, n=1, crop=None):
    files = []
    for f in range(1, (1 if args.proof else n) + 1):
        out = HOME / "raw" / ("%s-%02d.png" % (id, f))
        files.append(out)
        s.frame_set(f)
        s.render.filepath = str(out)
        bpy.ops.render.render(write_still=True)
    # Keep the raw frames intact for placement proofs. Every cell uses the same crop.
    trim = ["-crop", crop, "+repage"] if crop else []
    pack = ["-define", "webp:exact=true", "-define", "webp:method=6", "-quality", "100"] if crop else []
    magick(*files, *trim, "+append", "-define", "webp:lossless=true", *pack, HOME / "web" / (id + ".webp"))


def proof(id, items):
    if not args.backgrounds:
        return
    cmd = [args.backgrounds / ("bg_" + id + ".webp")]
    for name, x, y, w, h in items:
        cmd += [
            "(",
            HOME / "raw" / (name + "-01.png"),
            "-resize",
            f"{w}x{h}!",
            ")",
            "-geometry",
            f"+{x}+{y}",
            "-compose",
            "Over",
            "-composite",
        ]
    magick(*cmd, HOME / "proof" / (id + ".png"))


def sugar():
    new(
        "喫茶こはく • 磁器の砂糖入れ",
        208,
        152,
        104 / 24,
        (0, -10, 2.25),
        look=(0, 0, 0.966),
        samples=32,
        frames=1,
    )
    # At the viewing angle in the illustration, the foot projects onto
    # (192,681), on the wooden tabletop left of the drinking glass.
    s.world.color = rgb("75645b")
    key = lamp("Window", (4, -1, 4.82), "ffeddb", 335, 3.58, (0, 0, 0.77))
    warm = lamp("Pendant", (-2.79, -2.53, 4.3), "ffbd7b", 173, 1.9, (0, 0, 0.87))
    rim = lamp("Rim", (2.62, 2.41, 2.5), "fff4e1", 159, 1.86, (0, 0, 0.8))
    coll("01 | Ivory stoneware")
    glaze = material("Warm ivory", "f8e4c5", 0.247, 0.026, 0.047)
    gold = material("Gilt", "c78737", 0.262, 0.628, 0.136)
    border = material("Oxide", "6c2d20", 0.263, 0.11, 0.052)
    silver = material("Polished silver", "e7e8f4", 0.22, 0.722, 0.19)
    shadow = material("Rim shadow", "391d14", 0.415, 0.082)

    def wheel(label, profile, m, rib=False, gap=False):
        N = 168
        v = []
        f = []
        for i, (r, z) in enumerate(profile):
            for j in range(N):
                a = j * 2 * pi / N
                lobes = (
                    (0.013 * cos(21 * a) + 0.005 * cos(42 * a)) * max(0, sin(pi * (z - 0.135) / 0.857))
                    if rib and 0.135 < z < 0.992
                    else 0
                )
                notch = max(0, 1 - abs(math.atan2(sin(a + 0.283), cos(a + 0.283))) / 0.165)
                R = r + lobes
                if gap and r > 0.52:
                    R -= max(0, notch**0.46) * 0.182
                v.append((R * cos(a), R * sin(a), z))
                if i:
                    k = i * N + j
                    l = i * N + (j + 1) % N
                    f.append((k - N, l - N, l, k))
        return mesh(label, v, f, m, smooth=True)

    wheel(
        "Bowl",
        [
            (0, 0.018),
            (0.531, 0.018),
            (0.585, 0.039),
            (0.599, 0.096),
            (0.572, 0.137),
            (0.597, 0.172),
            (0.687, 0.249),
            (0.775, 0.33),
            (0.858, 0.448),
            (0.924, 0.579),
            (0.935, 0.701),
            (0.902, 0.819),
            (0.834, 0.909),
            (0.754, 0.994),
            (0.735, 1.044),
            (0.749, 1.091),
            (0.773, 1.138),
            (0.751, 1.17),
            (0.685, 1.173),
            (0.658, 1.123),
            (0.66, 1.001),
            (0.745, 0.85),
            (0.796, 0.67),
            (0.731, 0.411),
            (0.459, 0.201),
            (0, 0.183),
        ],
        glaze,
        True,
    )
    ring("Foot trim", (0, 0, 0.098), 0.593, 0.018, gold)
    ring("Caramel stripe", (0, 0, 1.024), 0.746, 0.031, border)
    ring("Gilded lip", (0, 0, 1.137), 0.771, 0.021, gold)
    disc("Shadow inside", (0, 0, 1.085), 0.679, 0.034, shadow)
    coll("02 | Notched lid")
    wheel(
        "Inset lid",
        [
            (0.539, 1.146),
            (0.665, 1.146),
            (0.735, 1.171),
            (0.744, 1.218),
            (0.727, 1.25),
            (0.62, 1.292),
            (0.503, 1.36),
            (0.343, 1.401),
            (0.172, 1.414),
            (0, 1.414),
        ],
        glaze,
        False,
        True,
    )
    wheel(
        "Gilt edging", [(0.736, 1.174), (0.753, 1.191), (0.756, 1.217), (0.741, 1.228)], gold, False, True
    )
    wheel(
        "Knob stem", [(0.198, 1.398), (0.229, 1.421), (0.172, 1.46), (0.085, 1.506), (0.114, 1.546)], gold
    )
    wheel(
        "Porcelain knob",
        [(0.077, 1.489), (0.134, 1.53), (0.18, 1.599), (0.169, 1.675), (0.12, 1.723), (0, 1.758)],
        border,
    )
    ring("Knob line", (0, 0, 1.597), 0.179, 0.013, gold)
    coll("03 | Demitasse spoon")
    bez(
        "Spindle",
        [(0.408, -0.125, 0.872), (0.713, -0.197, 1.216), (1.089, -0.273, 1.691), (1.359, -0.292, 2.009)],
        0.039,
        silver,
    )
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, location=(1.318, -0.295, 1.946))
    o = bpy.context.object
    o.name = "Teaspoon end"
    o.scale = (0.097, 0.033, 0.302)
    o.rotation_euler.y = 0.69
    finish(o, silver, 0, True)
    bez(
        "Handle engraving",
        [(1.233, -0.327, 1.849), (1.342, -0.331, 1.969), (1.442, -0.322, 2.082)],
        0.011,
        gold,
    )
    coll("04 | Contact with the wooden table")
    # Ambient contact and slightly asymmetric lamp shadow. Their reach is
    # restricted to the tabletop polygon in the original perspective.
    m = D.materials.new("Amber penumbra")
    m.use_nodes = True
    n = m.node_tree.nodes
    link = m.node_tree.links.new
    trans = n.new("ShaderNodeBsdfTransparent")
    attr = n.new("ShaderNodeAttribute")
    attr.attribute_name = "Transmission"
    link(attr.outputs[0], trans.inputs[0])
    link(trans.outputs[0], n.get("Material Output").inputs[0])
    v = []
    f = []
    val = []
    for j in range(35):
        for i in range(85):
            x = i - 43
            y = (j - 17) * 0.433
            a = max(
                0.884 * math.exp(-(((x + 0.2) / 15.44) ** 6) - (y / 2.16) ** 2),
                0.568 * math.exp(-(((x + 8.1) / 18.77) ** 2) - ((y + 0.53) / 3.742) ** 2),
            )
            a *= min(1, i / 4, j / 3, (34 - j) / 3, (84 - i) / 4)
            v.append((x / 24, (y - 22.9) / 24, -17))
            val.append((1 - a, 1 - 1.072 * a, 1 - 1.116 * a, 1))
            k = j * 85 + i
            if i * j:
                f.append((k - 86, k - 85, k, k - 1))
    q = mesh("Contact", v, f, m)
    q.parent = cam
    q.visible_shadow = False
    colors = q.data.color_attributes.new(name="Transmission", type="FLOAT_COLOR", domain="POINT")
    for e, t in zip(colors.data, val):
        e.color = t
    night = evening(
        "喫茶こはく • 閉店前", [(key, 38, "c9d2ed"), (warm, 266, "ffbd78"), (rim, 66, "ffc485")], "5a4642"
    )
    save("sugar")
    if args.blend_only:
        return
    bake("sugar-day")
    proof("cafe_day", [("sugar-day", 140, 620, 104, 76)])
    bpy.context.window.scene = night
    night.frame_set(1)
    night.render.filepath = str(HOME / "raw/sugar-night-01.png")
    bpy.ops.render.render(write_still=True)
    magick(night.render.filepath, "-define", "webp:lossless=true", HOME / "web/sugar-night.webp")
    proof("cafe_night", [("sugar-night", 140, 620, 104, 76)])
    bpy.context.window.scene = s


if args.target in ["all", "sugar"]:
    sugar()


# SHISHARK — the insert is sculpted in rectified sign coordinates at double
# resolution. Each cavity, tooth and rail can be selected separately in Blender.
def at(x, y, z):
    return ((x - 480) * 0.005, (320 - y) * 0.005, z * 0.005)


def path(name, data, r, mat, z=7):
    return bez(name, [(*at(x, y, z), w) for x, y, w in data], r * 0.005, mat)


def roundel(name, x, y, z, rx, ry, h, m, skew=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=at(x, y, z))
    o = bpy.context.object
    o.scale = (rx * 0.005, ry * 0.005, h * 0.005)
    o.rotation_euler.z = radians(skew)
    o.name = name
    return finish(o, m, 0, True)


def tooth(a, b, c, d, w, ivory, tip):
    L = math.hypot(c - a, d - b)
    nx = -(d - b) / L
    ny = (c - a) / L
    v = []
    f = []
    N = 16
    pieces = [
        (-0.056, 0.0),
        (0.025, 0.874),
        (0.139, 1),
        (0.34, 0.843),
        (0.62, 0.544),
        (0.86, 0.286),
        (0.984, 0.12),
        (1.015, 0),
    ]
    for t, (s0, r) in enumerate(pieces):
        for j in range(N):
            g = j * 2 * pi / N
            r0 = w * r
            u = r0 * cos(g) + w * 0.117 * sin(pi * s0)
            v.append(
                at(
                    a + (c - a) * s0 + nx * u,
                    b + (d - b) * s0 + ny * u,
                    7 + sin(g) * r0 * 0.821 + 4 * sin(pi * 0.724 * s0),
                )
            )
            if t:
                i = t * N + j
                k = t * N + (j + 1) % N
                f.append((i - N, k - N, k, i))
    o = mesh("Glazed tooth", v, f, ivory, smooth=True)
    o.data.materials.append(tip)
    for p in o.data.polygons:
        if p.index < N:
            p.material_index = 1
    return o


def cat(a, b, c, d, t):
    return tuple(
        0.5 * (2 * y + (-x + z) * t + (2 * x - 5 * y + 4 * z - w) * t * t + (-x + 3 * y - 3 * z + w) * t**3)
        for x, y, z, w in zip(a, b, c, d)
    )


def ridge(name, pts, z, mats):
    """Domed cast resin. The broad band is rolled over at the crest and
    returns to the wall at the two tapered ends."""
    path = [pts[0], *pts, pts[-1]]
    centers = [cat(*path[i : i + 4], j / 8) for i in range(len(path) - 3) for j in range(8)] + [pts[-1]]
    v = []
    f = []
    N = 16
    for i, (x, y, w) in enumerate(centers):
        p = centers[max(0, i - 1)]
        q = centers[min(len(centers) - 1, i + 1)]
        a = math.atan2(q[1] - p[1], q[0] - p[0])
        for j in range(N):
            ang = pi * j / (N - 1)
            t = cos(ang)
            v.append(at(x + sin(a) * w * t, y - cos(a) * w * t, z + w * 0.77 * sin(ang)))
            if i and j:
                k = i * N + j
                f.append((k - N - 1, k - 1, k, k - N))
    o = mesh(name, v, f, None, smooth=True)
    for m in mats:
        o.data.materials.append(m)
    for p in o.data.polygons:
        j = p.index % (N - 1)
        p.material_index = 0 if j < 2 else 1 if j < 10 else 2 if j < 13 else 3


def shark():
    new("SHISHARK • carved fascia", 480, 320, 4.8, (0, 0, 10), samples=24, frames=24, fps=20)
    s.render.fps_base = 3
    cool = lamp("High sky", (-3, 4, 6), "d2eaff", 412, 4.4)
    glow = lamp("Shop spill", (1, -3, 3), "ffbc67", 249, 1.62)
    rim = lamp("Late side light", (-2.7, 1.4, 1), "ffcf85", 81, 1.34)
    s.world.color = rgb("a6aac4")
    coll("01 | Glazed teeth and illuminated eye")
    ivory = material("Ivory enamel", "e2ccb0", 0.259, 0.26, 0.103)
    cap = material("Root", "cba47b", 0.4, 0.24)
    ink = material("Indigo ceramic", "0b111b", 0.153, 0.283, 0.061)
    iris = material("Bottle blue", "153048", 0.233, 0.271)
    hot = material("Glint", "fff8cf", 0.217, 0.09, 2.36)
    # The original dark brush line remains visible in the gap around each tooth.
    teeth = [
        (410, 231, 420, 248, 7.8),
        (425, 220, 436, 240, 8.5),
        (444, 211, 451, 232, 9.8),
        (467, 205, 471, 227, 10.8),
        (494, 202, 493, 225, 10.4),
        (518, 204, 516, 226, 10.1),
        (543, 209, 540, 229, 9.0),
        (566, 218, 561, 232, 7.8),
        (412, 251, 418, 261, 5.7),
        (426, 269, 430, 265, 3.7),
        (434, 303, 439, 287, 5.1),
        (449, 307, 448, 291, 6.8),
        (468, 306, 465, 289, 7.6),
        (488, 301, 481, 282, 9.1),
        (512, 293, 504, 271, 9.2),
        (536, 281, 528, 264, 7.7),
        (547, 273, 542, 261, 4.5),
        (565, 262, 560, 250, 6.3),
    ]
    for t in teeth:
        tooth(*t, ivory, cap)
    roundel("Eye rim", 564, 130, 7, 17.4, 20.9, 7, iris, 23)
    roundel("Onyx eye", 564, 130, 10, 15.7, 18.5, 12.7, ink, 23)
    roundel("Window reflection", 557, 122, 22.8, 3.29, 4.42, 1, hot, -21)
    roundel("Spill", 569, 141, 21.9, 1.97, 1.41, 0.62, ivory)
    # Fine enamel ridges follow the existing illustration instead of flattening the shop lettering.
    pearl = material("Sunlit lip", "ffdca3", 0.331, 0.31, 0.242)
    path("Chin", [(429, 309, 0.13), (445, 323, 0.64), (487, 319, 0.95), (531, 303, 0.14)], 1.67, pearl, 3)
    path(
        "Crown",
        [(373, 61, 0.14), (422, 49, 0.85), (515, 52, 1), (611, 69, 0.72), (688, 94, 0.05)],
        2.19,
        pearl,
        2,
    )
    coll("02 | Wave moulding")
    aqua = material("Pool", "1680a9", 0.243, 0.26, 0.187)
    teal = material("Wavetop", "74b2be", 0.31, 0.077, 0.185)
    white = material("Reflected sky", "c3efeb", 0.222, 0.158, 0.224)
    cyan = material("Reef", "1a628d", 0.282, 0.141, 0.127)
    blue = material("Marine", "123c68", 0.318, 0.126, 0.082)
    deep = material("Lip shadow", "0f2b4c", 0.335, 0.207)
    ridge(
        "Left breaker",
        [
            (63, 484, 0.2),
            (84, 428, 8.8),
            (104, 392, 14),
            (132, 378, 20),
            (163, 379, 22.4),
            (176, 401, 19),
            (173, 421, 17),
            (159, 434, 13),
            (148, 430, 6),
            (155, 421, 0.1),
        ],
        9,
        [pearl, teal, aqua, cyan],
    )
    ridge(
        "Crest",
        [
            (194, 401, 0.2),
            (216, 383, 8),
            (240, 341, 16),
            (269, 302, 20),
            (302, 284, 24),
            (333, 284, 24),
            (347, 301, 22),
            (341, 316, 19),
            (330, 320, 13),
            (325, 317, 6),
            (330, 311, 0.2),
        ],
        8,
        [pearl, teal, aqua, cyan],
    )
    ridge(
        "Foam",
        [
            (282, 382, 0.1),
            (305, 366, 8.8),
            (324, 366, 11),
            (347, 371, 10),
            (368, 388, 12.7),
            (392, 389, 6),
            (407, 384, 0.18),
        ],
        11,
        [white, teal, cyan, blue],
    )
    ridge(
        "Reef",
        [(75, 502, 0.2), (100, 447, 5), (121, 419, 6.8), (140, 413, 0.1)],
        7,
        [aqua, cyan, blue, deep],
    )
    ridge(
        "Small breaker",
        [
            (208, 477, 0.14),
            (191, 457, 4.3),
            (197, 433, 9),
            (222, 407, 9.3),
            (242, 388, 7),
            (255, 384, 0.23),
        ],
        7,
        [teal, aqua, cyan, blue],
    )
    path(
        "Wave front edge",
        [
            (10, 568, 0.17),
            (76, 531, 0.837),
            (142, 521, 1),
            (181, 526, 0.96),
            (225, 543, 0.81),
            (243, 542, 0.16),
        ],
        2.379,
        pearl,
    )
    path("Ribbon A", [(127, 471, 0.17), (136, 486, 0.87), (156, 499, 1), (184, 506, 0.03)], 2.65, aqua)
    path("Ribbon B", [(324, 351, 0.01), (355, 343, 0.76), (374, 326, 0.91), (382, 314, 0.01)], 2.19, aqua)
    for x, y, r in [
        (207, 364, 5),
        (219, 342, 3.4),
        (197, 342, 2.2),
        (385, 296, 4.5),
        (390, 311, 2.4),
        (403, 326, 3.3),
        (193, 474, 2.82),
        (183, 466, 1.72),
    ]:
        roundel("Sea spray", x, y, 9, r * 0.84, r, r * 0.67, white, -28)
    coll("03 | Brass trim")
    gold = material("Mellow brass", "e6a353", 0.293, 0.54, 0.237)
    warm = material("Gilded highlight", "ffe096", 0.292, 0.46, 0.203)
    for label, points in [
        ("Upper rail", [(307, 445, 0.12), (485, 411, 1), (743, 361, 1), (758, 357, 0.1)]),
        ("Lower rail", [(299, 605, 0.11), (501, 580, 1), (737, 549, 1), (902, 526, 0.19)]),
        ("Top rail right", [(830, 344, 0.19), (871, 337, 1), (911, 328, 0.39)]),
        ("Brass fillet", [(278, 485, 0.09), (277, 535, 1), (277, 579, 0.12)]),
    ]:
        path(label, points, 3.3, gold)
    for x, y in [
        (248, 558),
        (356, 594),
        (495, 577),
        (647, 556),
        (789, 539),
        (879, 527),
        (339, 439),
        (469, 414),
        (633, 381),
        (884, 334),
    ]:
        roundel("Brass fastener", x, y, 6, 3.98, 4.24, 3.81, gold, 12)
        path("Slot", [(x - 1.47, y - 1.3, 0.37), (x, y, 1), (x + 1.47, y + 1.3, 0.37)], 0.92, deep, 10)
    # Enamel bands pick up the two original shop lamps.
    for x, y, tilt in [(271, 453, 4), (790, 350, 17)]:
        path(
            "Bell rim",
            [
                (x - 34, y - 3 - tilt, 0.15),
                (x - 26, y + 12 - tilt * 0.63, 0.92),
                (x, y + 19, 1),
                (x + 22, y + 14 + tilt * 0.61, 0.87),
                (x + 34, y + tilt, 0.14),
            ],
            2.33,
            warm,
            11,
        )
    # Wet paper is offset in scene space to keep the editable views separate.
    if not args.backgrounds:
        raise ValueError("SHISHARK requires --backgrounds to read the illustrated door notice")
    build_paper()
    night = evening(
        "SHISHARK • Night", [(cool, 213, "bed6ff"), (glow, 294, None), (rim, 98, None)], "6c7399"
    )
    scene2 = night.copy()
    scene2.name = "SHISHARK • 開店準備中"
    scene2.camera = D.objects["Notice camera"]
    scene2.render.resolution_x = 88
    scene2.render.resolution_y = 144
    scene2.cycles.samples = 28
    scene2.timeline_markers.new("Notice • gentle breeze", frame=1)
    scene2.timeline_markers.new("Gust", frame=13)
    save("shark")
    if args.blend_only:
        return
    bake("shark")
    proof("shishark", [("shark", 680, 48, 480, 320)])
    cool.data.energy = 213
    cool.data.color = rgb("bed6ff")
    glow.data.energy = 294
    rim.data.energy = 98
    s.world.color = rgb("6c7399")
    bake("shark-night")
    s.camera = D.objects["Notice camera"]
    resolution(88, 144, 1.44)
    s.camera.data.ortho_scale = 1.44
    s.cycles.samples = 28
    s.cycles.use_denoising = True
    bake("shark-paper", 24, crop="64x136+12+2")
    proof(
        "shishark_preparing_night", [("shark-night", 680, 48, 480, 320), ("shark-paper", 964, 476, 88, 144)]
    )


def build_paper():
    coll("04 | Door notice • 24 frames")
    pc = node("Notice camera", D.cameras.new("Door preparation"), (4, 0, 10))
    pc.data.type = "ORTHO"
    pc.data.ortho_scale = 1.44
    raw = HOME / "raw" / "type.png"
    magick(args.backgrounds / "bg_shishark_preparing_night.webp", "-crop", "34x100+990+495", "+repage", raw)
    image = D.images.load(str(raw))
    image.pack()
    m = material("Original brush lettering", "ffe5d1", 0.987)
    n = m.node_tree.nodes
    link = m.node_tree.links.new
    tex = n.new("ShaderNodeTexImage")
    tex.image = image
    tex.extension = "EXTEND"
    tex.interpolation = "Cubic"
    tex.location = (-606, 225)
    b = n.get("Principled BSDF")
    link(tex.outputs[0], b.inputs[0])
    link(tex.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0.626
    b.inputs["Specular IOR Level"].default_value = 0
    # Upper corners under the tape remain fixed. Wind falls away during most of the cycle,
    # then curls the free edge. It never moves the already painted attachment points.
    W = 16
    H = 32

    def paper(u, v, t):
        d = 2 * pi * t
        q = sin(pi * t) ** 5
        pulse = q * (0.8 + 0.2 * cos(4 * d + 3 * v - 0.65 * u))
        lift = (0.75 + 5.026 * pulse) * v**4
        flutter = sin(5.3 * u + 8 * v + 2 * d) * (0.268 + q * 0.83)
        x = 17.5 + 50.73 * u - 1.95 * v + 1.25 * lift * (0.224 + u * 0.591) + v * v * 0.857 * flutter
        y = (
            12.57
            - 1.19 * u
            + (115.51 + 2.683 * u) * v
            - lift * (0.29 + u**2 * 1.65)
            + v**5 * 1.641 * flutter
        )
        z = (
            0.27
            + v * (0.583 + 1.42 * sin(u * 8 + v * 2.4))
            + lift * (1.103 + u * 3.527)
            + v**5 * 1.5 * flutter
        )
        return (4 + 0.01 * (x - 44), 0.01 * (72 - y), 0.01 * z)

    uv = [(i / W, j / H) for j in range(H + 1) for i in range(W + 1)]
    face = [(k, k + W + 1, k + W + 2, k + 1) for k in range(H * (W + 1)) if k % (W + 1) != W]
    obj = mesh("開店準備中 • undulating notice", [paper(u, v, 0) for u, v in uv], face, m, smooth=True)
    texcoords = obj.data.uv_layers.new(name="Door art")
    for poly in obj.data.polygons:
        for loop in poly.loop_indices:
            u, v = uv[obj.data.loops[loop].vertex_index]
            texcoords.data[loop].uv = ((u - 0.156) / 0.695, 1 - (v - 0.059) / 0.872)
    obj.shape_key_add(name="Basis")
    for j in range(1, 24):
        t = j / 24
        key = obj.shape_key_add(name="Wind %02d" % j)
        for point, (u, v) in zip(key.data, uv):
            point.co = paper(u, v, t)
        for k, a in [(j, 0), (j + 1, 1), (j + 2, 0)]:
            key.value = a
            key.keyframe_insert("value", frame=k)
    mod = obj.modifiers.new("Paper thickness", "SOLIDIFY")
    mod.thickness = 0.004
    m = material("Thin green tape", "728352", 0.89, 0.01, 0.277)
    pin = material("Brass thumbtack", "d4993a", 0.283, 0.57, 0.136)
    for i in [22, 64]:
        x = 4 + 0.01 * (i - 44)
        box("Masking tape", (x, 0.584, 0.016), (0.073, 0.142, 0.008), m, 0.002, 0.35 if i == 22 else -0.22)
        disc("Pin", (x, 0.546, 0.031), 0.017, 0.025, pin, 0.007, 24)
    # Under the paper, a faint projected umber shadow on the protective plastic.
    shadow = material("Rain-softened paper shadow", "2c150c", 0.871)
    n = shadow.node_tree.nodes
    link = shadow.node_tree.links.new
    mix = n.new("ShaderNodeMixShader")
    mix.inputs[0].default_value = 0.373
    link(n.new("ShaderNodeBsdfTransparent").outputs[0], mix.inputs[1])
    link(n.get("Principled BSDF").outputs[0], mix.inputs[2])
    link(mix.outputs[0], n.get("Material Output").inputs[0])
    box("Contact on sheeting", (4.001, -0.010, -0.056), (0.551, 1.206, 0.01), shadow, 0.004, 0.015)
    lamp("Notice • streetlight", (4.71, -0.52, 0.743), "ffcf9c", 2.37, 0.81, (4, 0, 0))


if args.target in ["all", "shark"]:
    shark()
