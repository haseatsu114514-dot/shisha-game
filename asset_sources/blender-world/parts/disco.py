"""SEAM, motorised silver mirror sphere. Blender 4.3 or official bpy 4.3.
    blender -b -t 2 --python disco.py
    python disco.py --reference /path/to/bg_club_seam.webp
Use ImageMagick 7 'magick' to pack the rendered RGBA cells and create the optional proof.
No source illustration or sound is used for the animation. The reference is read only
by the optional final proof composite. 24 cells at 16 fps; 22.5 degrees/cycle.
Raw frames are 256×256 at (512, 36) on the 1280×720 background.
The packed cells omit transparent borders and are 128×160 at (576, 68).
"""

from pathlib import Path
import bpy
import math, random, os, sys, subprocess
import numpy as np
from math import pi, sin, cos
from mathutils import Vector, Matrix

home = Path(__file__).resolve().parent
frames = home / "frames"
frames.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
D = bpy.data
scene = bpy.context.scene
scene.name = "SEAM • 夜の地下"
scene.render.engine = "CYCLES"
scene.render.threads_mode = "FIXED"
scene.render.threads = 2
scene.cycles.samples = int(os.getenv("SAMPLES", "12"))
scene.cycles.use_denoising = False
scene.cycles.use_adaptive_sampling = False
scene.cycles.max_bounces = 2
scene.cycles.diffuse_bounces = 0
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 256
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"
scene.render.dither_intensity = 0.0
scene.render.filepath = "//frames/"
scene.frame_start = 1
scene.frame_end = 24
scene.render.fps = 16
scene.render.use_persistent_data = True
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = D.worlds.new("Indigo ambience")
scene.world.color = (0.041, 0.078, 0.205)
rng = random.Random(5)
tau = 2 * pi


def collection(name):
    global group
    group = D.collections.new(name)
    scene.collection.children.link(group)


def node(name, data, p=(0, 0, 0)):
    o = D.objects.new(name, data)
    group.objects.link(o)
    o.location = p
    return o


def move(o, title):
    for c in list(o.users_collection):
        c.objects.unlink(o)
    group.objects.link(o)
    o.name = title
    return o


def material(name, rgb, rough=0.466, metal=0.0, energy=0):
    m = D.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    m.diffuse_color = (*rgb, 1)
    p.inputs["Base Color"].default_value = (*rgb, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if energy:
        p.inputs["Emission Color"].default_value = (*rgb, 1)
        p.inputs["Emission Strength"].default_value = energy
        m.cycles.emission_sampling = "NONE"
    return m


def metal(name, xyz, r, h, m, sides=32, rot=None, bevel=0.003):
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=r, depth=h, location=xyz)
    o = move(bpy.context.object, name)
    o.data.materials.append(m)
    if rot:
        o.rotation_euler = rot
    if bevel:
        f = o.modifiers.new("Rolled edge", "BEVEL")
        f.width = bevel
        f.segments = 2
    return o


def rod(p, q, r, m):
    v = Vector(q) - Vector(p)
    return metal(
        "Stay",
        (Vector(p) + Vector(q)) * 0.5,
        r,
        v.length,
        m,
        12,
        v.to_track_quat("Z", "Y").to_euler(),
        0.001,
    )


def light(name, p, c, w, size):
    li = D.lights.new(name, "AREA")
    li.energy = w
    li.color = c
    li.size = size
    li.shape = "DISK"
    o = node(name, li, p)
    o.rotation_euler = (-Vector(p)).to_track_quat("-Z", "Y").to_euler()


def ring(p, r, width, m):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=r, minor_radius=width, major_segments=48, minor_segments=8, location=p
    )
    o = move(bpy.context.object, "Machined rim")
    o.data.materials.append(m)


collection("01 • SEAM stage")
camera = D.cameras.new("Booth view")
o = node("Camera", camera, (0, -8, -1.08))
o.rotation_euler = (-o.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = o
camera.type = "ORTHO"
camera.ortho_scale = 256 / 54
light("House left • Ultra violet", (-2.41, -2.521, 2.312), (0.542, 0.047, 1), 68, 2.7)
light("House right • Blue", (3.14, -1.209, 1.774), (0.029, 0.372, 1), 98, 2.26)
light("Overhead • Ice", (0.453, -2.041, 4.172), (0.281, 0.614, 1.0), 31, 1.147)
light("Back • Lilac", (-1.642, 1.943, -0.987), (0.313, 0.038, 1), 47, 1.82)
gun = material("Gunmetal", (0.031, 0.033, 0.065), 0.285, 0.798)
nickel = material("Nickel trim", (0.343, 0.374, 0.594), 0.202, 0.898)
blue = material("Blue pilot", (0.025, 0.268, 0.916), 0.11, 0.026, 1.231)
black = material("Blued steel", (0.007, 0.009, 0.032), 0.431, 0.414)
edge = material("Mirror edge", (0.065, 0.108, 0.266), 0.194, 0.684)


def reflection_plate():
    """Angular light rig, stored in camera-space normal coordinates.
    Under orthographic projection every normal selects one reflected direction.
    A flat pane therefore reflects a single distant patch as the motor turns.
    This static shader lookup is generated once, then packed in the blend.
    """
    n = 512
    v, u = np.mgrid[0:n, 0:n]
    x = (u + 0.5) / n * 2 - 1
    y = (v + 0.5) / n * 2 - 1
    R = np.hypot(x, y)
    f = np.zeros((n, n, 3), dtype="f")

    def add(c, a):
        f[:] += np.maximum(a, 0)[:, :, None] * np.asarray(c)

    def pool(a, b, s, t, c, power=1):
        add(c, np.exp(-0.5 * (((x - a) / s) ** 2 + ((y - b) / t) ** 2)) * power)

    def window(a, b, w, h, c, angle=0.0, power=1.0):
        i = (x - a) * cos(angle) + (y - b) * sin(angle)
        j = -(x - a) * sin(angle) + (y - b) * cos(angle)
        add(c, power * np.exp(-((i / w) ** 8 + (j / h) ** 8)))

    ice = (0.335, 0.916, 1.53)
    vac = (0.077, 0.314, 1.042)
    periwinkle = (0.333, 0.106, 1.431)
    violet = (0.716, 0.086, 1.231)
    rose = (1.121, 0.128, 0.642)
    cobalt = (0.011, 0.151, 0.923)
    f[:] = (0.004, 0.004, 0.024)
    # Beam spill from the booth, blue across the middle and violet at its edges.
    pool(-0.62, 0.466, 0.621, 0.368, periwinkle, 0.189)
    pool(0.618, 0.138, 0.382, 0.783, cobalt, 0.175)
    pool(0.022, 0.861, 0.621, 0.266, vac, 0.195)
    pool(-0.221, -0.662, 0.577, 0.204, violet, 0.093)
    add(
        (0.12, 0.316, 0.83),
        np.exp(-(((R - 0.95) / 0.038) ** 2)) * (0.313 + 0.218 * np.sin(11 * x + 16 * y)),
    )
    lights = [
        (-0.51, 0.411, ice, 1.39),
        (0.391, 0.572, violet, 1.618),
        (0.605, -0.18, ice, 1.352),
        (-0.72, -0.338, violet, 0.742),
        (0.102, -0.664, periwinkle, 0.691),
    ]
    # The small LEDs form ragged bright blocks with a white-hot central lens.
    for a, b, c, e in lights:
        pool(a, b, 0.144, 0.123, c, 0.24 * e)
        for j in range(6):
            r = 0.13
            ang = j * pi / 3
            pool(a + r * cos(ang), b + r * sin(ang), 0.026, 0.024, c, 0.856 * e)
        pool(a, b, 0.039, 0.047, (0.647, 0.868, 1.29), 4.43 * e)
    window(0.082, 0.841, 0.259, 0.039, ice, 0.139, 1.702)
    window(-0.319, -0.049, 0.037, 0.169, rose, 0.134, 0.482)
    window(0.014, 0.126, 0.012, 0.227, cobalt, 0.31, 1.92)
    window(-0.589, -0.612, 0.157, 0.036, periwinkle, -0.632, 1.218)
    window(-0.762, 0.108, 0.059, 0.19, vac, -0.12, 0.739)
    window(0.834, 0.288, 0.044, 0.168, rose, -0.351, 0.928)
    window(0.26, -0.288, 0.22, 0.04, periwinkle, 0.26, 0.451)
    window(0.61, -0.537, 0.083, 0.097, (1.0, 0.26, 0.045), 0.316, 0.54)
    # Smaller glints and violet edge stripes echoed from the truss.
    for j in range(128):
        a = rng.uniform(-1, 1)
        b = rng.uniform(-1, 1)
        c = rng.choice([ice, vac, periwinkle, violet, cobalt])
        pool(a, b, rng.uniform(0.011, 0.034), rng.uniform(0.011, 0.032), c, rng.uniform(0.14, 1.074))
    for j in range(4):
        window(-0.132 + j * 0.107, 0.466, 0.027, 0.086, vac, -0.172, 0.477)
    buf = np.concatenate((f, np.ones((n, n, 1), dtype="f")), axis=-1)
    plate = D.images.new("SEAM • Angular reflections", width=n, height=n, alpha=False, float_buffer=True)
    plate.colorspace_settings.name = "Non-Color"
    plate.pixels.foreach_set(buf.ravel())
    plate.update()
    plate.pack()
    return plate


def mirror_glass():
    m = D.materials.new("Silver mirror • angular stage lights")
    m.use_nodes = True
    m.diffuse_color = (0.267, 0.379, 0.758, 1)
    n = m.node_tree.nodes
    link = m.node_tree.links.new
    n.clear()

    def N(t, x, y):
        a = n.new("ShaderNode" + t)
        a.location = (x, y)
        return a

    geo = N("NewGeometry", -920, 245)
    cam = N("VectorTransform", -703, 245)
    cam.vector_type = "NORMAL"
    cam.convert_from = "WORLD"
    cam.convert_to = "CAMERA"
    uv = N("VectorMath", -467, 245)
    uv.operation = "MULTIPLY_ADD"
    uv.inputs[1].default_value = (0.5, 0.5, 0)
    uv.inputs[2].default_value = (0.5, 0.5, 0)
    tex = N("TexImage", -241, 245)
    tex.image = reflection_plate()
    tex.extension = "EXTEND"
    pigment = N("VertexColor", -241, -102)
    pigment.layer_name = "Backing"
    mix = N("MixRGB", 73, 239)
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1
    emit = N("Emission", 293, 239)
    out = N("OutputMaterial", 529, 239)
    link(geo.outputs["Normal"], cam.inputs[0])
    link(cam.outputs[0], uv.inputs[0])
    link(uv.outputs[0], tex.inputs[0])
    link(tex.outputs[0], mix.inputs[1])
    link(pigment.outputs[0], mix.inputs[2])
    link(mix.outputs[0], emit.inputs[0])
    link(emit.outputs[0], out.inputs[0])
    m.cycles.emission_sampling = "NONE"
    return m


collection("02 • Clamp and motor")
for z, r, h, material0 in [
    (1.556, 0.121, 0.144, gun),
    (1.493, 0.192, 0.036, nickel),
    (1.406, 0.169, 0.141, black),
    (1.336, 0.191, 0.026, gun),
    (1.296, 0.118, 0.071, gun),
    (1.173, 0.03, 0.216, nickel),
    (1.079, 0.1, 0.036, black),
    (1.038, 0.139, 0.054, gun),
    (0.998, 0.187, 0.058, black),
]:
    metal("Motor and flange", (0, 0, z), r, h, material0)
for z, r in [(1.499, 0.188), (1.346, 0.189), (1.304, 0.114), (1.045, 0.139), (1.011, 0.187)]:
    ring((0, 0, z), r, 0.009, nickel)
for j in range(18):
    a = j * tau / 18
    rod((0.169 * sin(a), -0.169 * cos(a), 1.361), (0.169 * sin(a), -0.169 * cos(a), 1.465), 0.009, gun)
for j in [-1, 1]:
    rod((0.041 * j, 0, 1.295), (0.156 * j, 0, 1.032), 0.011, gun)
    metal("Truss clamp", (0.109 * j, 0, 1.566), 0.044, 0.083, nickel, 8, (pi / 2, 0, 0))
metal("Status", (0, -0.171, 1.406), 0.018, 0.014, blue, 12, (pi / 2, 0, 0))
collection("03 • Glass and core")
root = node("SEAM • 2.5 rpm", None)
root.empty_display_size = 0.27
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=0.989)
shell = move(bpy.context.object, "Dark lacquer and grout")
shell.data.materials.append(black)
shell.parent = root
# The pane count around each latitude is a multiple of 16. Every 1/16 turn
# restores exactly the same arrangement of tiny bevels, tilts and tints.
coords = []
faces = []
indices = []
tints = []
for row in range(30):
    step = pi / 32
    phi = (row - 14.5) * step
    count = 16 * max(1, round(4 * cos(phi)))
    dl = tau / count
    dy = math.sin(step / 2) * 0.927
    dx = math.sin(dl / 2) * cos(phi) * 0.915
    for index in range(count // 16):
        tilt = rng.uniform(-0.034, 0.034)
        roll = rng.uniform(-0.041, 0.041)
        yaw = rng.uniform(-0.012, 0.012)
        br = rng.uniform(0.476, 1.239)
        color = (
            br * rng.uniform(0.782, 1.148),
            br * rng.uniform(0.847, 1.11),
            br * rng.uniform(0.934, 1.152),
            1,
        )
        for sector in range(16):
            theta = (index + 0.5 + 0.272 * (row % 2)) * dl + sector * tau / 16
            q = Matrix.Rotation(theta, 3, "Z") @ Matrix.Rotation(-phi, 3, "X")
            v = q @ Vector((0, -0.9988, 0))
            rot = (
                q
                @ Matrix.Rotation(tilt, 3, "X")
                @ Matrix.Rotation(roll, 3, "Z")
                @ Matrix.Rotation(yaw, 3, "Y")
            )
            a = len(coords)
            for inset, offset in [(0, 0.012), (0, -0.0001), (0.0026, -0.00282)]:
                for m, k in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
                    pos = rot @ Vector(
                        (m * (dx - inset) * (1 - 0.5 * k * step * math.tan(phi)), offset, k * (dy - inset))
                    )
                    coords.append(tuple(v + pos))
                    tints.append(color)
            for j in [0, 4]:
                for k in range(4):
                    b = a + j + k
                    c = a + j + (k + 1) % 4
                    faces.append((b, c, c + 4, b + 4))
                    indices.append(1)
            faces.append((a + 8, a + 9, a + 10, a + 11))
            indices.append(0)
me = D.meshes.new("Glass panes")
me.from_pydata(coords, [], faces)
me.update()
me.materials.append(mirror_glass())
me.materials.append(edge)
me.polygons.foreach_set("material_index", np.array(indices, dtype=np.int32))
ca = me.color_attributes.new(name="Backing", type="FLOAT_COLOR", domain="POINT")
ca.data.foreach_set("color", np.array(tints, dtype="f").ravel())
glass = node("Individually tilted mirror facets", me)
glass.parent = root
for f, a in [(1, 0), (25, tau / 16)]:
    root.rotation_euler = (0, 0, a)
    root.keyframe_insert(data_path="rotation_euler", frame=f)
for curve in root.animation_data.action.fcurves:
    for pt in curve.keyframe_points:
        pt.interpolation = "LINEAR"
    curve.modifiers.new("CYCLES")
collection("04 • Diffraction glints")
# Each glint tracks a real pane as it crosses the axis of a bright source.
# Dimensions are in screen-plane pixels and taper continuously to zero.
ex = Vector((1, 0, 0))
ey = Vector((0, -0.135, 1)).normalized()
ez = ex.cross(ey)


def flare_track(name, x, y, angle, c, max_length, phase):
    pos = []
    fs = []
    col = []
    for k in range(4):
        a = angle + k * pi * 0.5
        length = max_length * (1 if k % 2 == 1 else 0.727) / 54
        wide = 1.468 / 54
        head = ex * cos(a) + ey * sin(a)
        side = -ex * sin(a) + ey * cos(a)
        start = len(pos)
        for t, width, glow in [(0, 1, 7.15), (0.239, 0.57, 3.711), (0.651, 0.239, 1.318), (1, 0.01, 0.306)]:
            for d in [-1, 0, 1]:
                pos.append(tuple(t * length * head + side * d * wide * width))
                col.append(tuple(u * glow * (0.816 if d else 1.82) for u in c) + (1,))
        for i in range(3):
            for j in range(2):
                b = start + i * 3 + j
                fs.append((b, b + 3, b + 4, b + 1))
    mesh = D.meshes.new(name)
    mesh.from_pydata(pos, [], fs)
    mesh.update()
    ca = mesh.color_attributes.new(name="Iridescence", type="FLOAT_COLOR", domain="POINT")
    ca.data.foreach_set("color", np.array(col, dtype="f").ravel())
    m = D.materials.new(name)
    m.use_nodes = True
    m.cycles.emission_sampling = "NONE"
    nd = m.node_tree.nodes
    out = nd["Material Output"]
    glint = nd.new("ShaderNodeEmission")
    glint.location = (15, -111)
    clr = nd.new("ShaderNodeVertexColor")
    clr.layer_name = "Iridescence"
    clr.location = (-265, -115)
    m.node_tree.links.new(clr.outputs[0], glint.inputs[0])
    m.node_tree.links.new(glint.outputs[0], out.inputs[0])
    mesh.materials.append(m)
    o = node(name, mesh)
    o.visible_shadow = False
    # The pane nearest the light when the flare reaches its peak.
    key = Matrix.Rotation(tau * phase / 16, 3, "Z")

    def score(pt):
        q = key @ pt
        return (q.dot(ex) - x) ** 2 + (q.dot(ey) - y) ** 2 if q.dot(ez) > 0.241 else 8

    best = min((p.center.copy() for p in me.polygons if p.material_index == 0), key=score)
    for frame in range(1, 26):
        u = (frame - 1) / 24
        distance = (u - phase + 0.5) % 1 - 0.5
        p = Matrix.Rotation(tau * (phase + distance) / 16, 3, "Z") @ best
        strength = max(0, cos(min(1, abs(distance) / 0.218) * pi / 2)) ** 2
        o.scale = (0.00001 + strength,) * 3
        o.location = ex * p.dot(ex) + ey * p.dot(ey) + ez * 1.147
        o.keyframe_insert(data_path="scale", frame=frame)
        o.keyframe_insert(data_path="location", frame=frame)
    for fc in o.animation_data.action.fcurves:
        for k in fc.keyframe_points:
            k.interpolation = "LINEAR"


flare_track("Left moving head", -0.51, 0.411, 0.183, (0.348, 0.767, 1), 11.94, 0.0)
flare_track("Right moving head", 0.605, -0.18, -0.176, (0.238, 0.79, 1), 9.772, 0.287)
flare_track("Violet par", 0.391, 0.572, 0.138, (0.894, 0.413, 1), 12.042, 0.585)
flare_track("Bounce", -0.72, -0.338, -0.111, (0.549, 0.22, 0.994), 7.816, 0.834)

scene.use_nodes = True
n = scene.node_tree.nodes
l = scene.node_tree.links.new
im = next(a for a in n if a.type == "R_LAYERS")
out = next(a for a in n if a.type == "COMPOSITE")
im.location = (-860, 85)
out.location = (821, 85)


def comp(what, x, y):
    a = n.new("CompositorNode" + what)
    a.location = (x, y)
    return a


def glare(mode, y, t):
    g = comp("Glare", -584, y)
    g.glare_type = mode
    g.quality = "HIGH"
    g.threshold = t
    g.mix = 1
    g.size = 6
    if mode == "STREAKS":
        g.streaks = 4
        g.fade = 0.753
        g.iterations = 2
        g.angle_offset = 0.167
        g.color_modulation = 0.145
    l(im.outputs["Image"], g.inputs[0])
    return g


bloom = glare("FOG_GLOW", 12, 0.794)
flare = glare("STREAKS", -283, 2.043)


def add(a, b, p, x, y):
    mix = comp("MixRGB", x, y)
    mix.blend_type = "ADD"
    mix.inputs[0].default_value = p
    l(a.outputs[0], mix.inputs[1])
    l(b.outputs[0], mix.inputs[2])
    return mix


g = add(bloom, flare, 0.764, -331, -104)
lum = comp("RGBToBW", -92, -99)
l(g.outputs[0], lum.inputs[0])
alpha = comp("Math", 121, -98)
alpha.operation = "MULTIPLY_ADD"
alpha.use_clamp = True
alpha.inputs[1].default_value = 0.864
l(lum.outputs[0], alpha.inputs[0])
l(im.outputs["Alpha"], alpha.inputs[2])
final = add(im, g, 0.689, 119, 233)
setalpha = comp("SetAlpha", 373, 116)
setalpha.mode = "REPLACE_ALPHA"
l(final.outputs[0], setalpha.inputs[0])
l(alpha.outputs[0], setalpha.inputs[1])
l(setalpha.outputs[0], out.inputs[0])
scene.frame_set(1)
for screen in D.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.region_3d.view_perspective = "CAMERA"
            space.shading.color_type = "MATERIAL"
            space.overlay.show_overlays = False
bpy.ops.wm.save_as_mainfile(filepath=str(home / "disco.blend"), compress=True, relative_remap=False)
print(len(coords) // 12, "mirrors", flush=True)
proof = os.getenv("PROOF") == "1"
nums = [1, 7, 13] if proof else list(range(1, 25))
for f in nums:
    scene.frame_set(f)
    scene.render.filepath = str(frames / ("%04d.png" % f))
    bpy.ops.render.render(write_still=True)
if not proof:
    subprocess.run(
        ["magick"]
        + [str(frames / ("%04d.png" % i)) for i in nums]
        + ["-crop", "128x160+64+32", "+repage", "+append"]
        + ["-define", "webp:lossless=true", "-define", "webp:exact=true"]
        + ["-define", "webp:method=6", "-quality", "100", str(home / "disco.webp")],
        check=True,
    )
if "--reference" in sys.argv:
    ref = sys.argv[sys.argv.index("--reference") + 1]
    subprocess.run(
        [
            "magick",
            ref,
            str(frames / "0001.png"),
            "-geometry",
            "+512+36",
            "-compose",
            "Over",
            "-composite",
            str(home / "proof.png"),
        ],
        check=True,
    )
