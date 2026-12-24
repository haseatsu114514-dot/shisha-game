"""Light passes for the painted backgrounds. Run with Blender 4.3 or bpy==4.3.0.

One camera unit spans the luminous opening. Leave the socket, chain and mounting
in the artwork. A dark bounce card collects the spill for screen compositing.
"""

import bpy
from math import cos, sin, pi, tau
from mathutils import Vector
from pathlib import Path

OUT = Path(__file__).resolve().parent


def rgb(s):
    return tuple((int(s[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


def finish(name, tint, power=0, metal=0, rough=0.3, clear=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*rgb(tint), 1)
    t = m.node_tree
    bs = t.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = m.diffuse_color
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Emission Color"].default_value = m.diffuse_color
    bs.inputs["Emission Strength"].default_value = power
    if clear:
        mix = t.nodes.new("ShaderNodeMixShader")
        mix.location = (350, 200)
        trans = t.nodes.new("ShaderNodeBsdfTransparent")
        trans.location = (50, -270)
        fres = t.nodes.new("ShaderNodeFresnel")
        fres.location = (-480, 340)
        fres.inputs[0].default_value = 1.45
        fade = t.nodes.new("ShaderNodeMath")
        fade.operation = "MULTIPLY_ADD"
        fade.location = (-240, 420)
        t.links.new(fres.outputs[0], fade.inputs[0])
        fade.inputs[1].default_value = 0.54
        fade.inputs[2].default_value = 1 - clear
        t.links.new(fade.outputs[0], mix.inputs[0])
        t.links.new(trans.outputs[0], mix.inputs[1])
        t.links.new(bs.outputs[0], mix.inputs[2])
        out = t.nodes["Material Output"]
        out.location = (600, 200)
        t.links.new(mix.outputs[0], out.inputs[0])
    return m


def place(name, data, pos=(0, 0, 0), material=None):
    o = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(o)
    o.location = pos
    if material:
        data.materials.append(material)
    return o


def turn(name, material, profile, n=96, ribs=0):
    mesh = bpy.data.meshes.new(name)
    verts = []
    for r, z in profile:
        for i in range(n):
            a = i * tau / n
            radius = r * (1 + 0.015 * cos(a * ribs)) if ribs else r
            verts.append((radius * cos(a), radius * sin(a), z))
    faces = []
    for i in range(len(profile) - 1):
        for j in range(n):
            p = i * n + j
            q = i * n + (j + 1) % n
            faces.append((p, q, q + n, p + n))
    mesh.from_pydata(verts, [], faces)
    for poly in mesh.polygons:
        poly.use_smooth = n > 12
    return place(name, mesh, material=material)


def wire(name, material, points, radius):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = radius
    c.bevel_resolution = 2
    spline = c.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for p, xyz in zip(spline.points, points):
        p.co = (*xyz, 1)
    return place(name, c, material=material)


def lamp(name, kind, xyz, tint, power, size, target=(0, 0, 0)):
    d = bpy.data.lights.new(name, kind)
    d.energy = power
    d.color = rgb(tint)
    if kind == "AREA":
        d.size = size
    else:
        d.shadow_soft_size = size
    o = place(name, d, xyz)
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()
    return d


def start(name, field=5.6, tilt=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    s = bpy.context.scene
    s.name = name
    s.world = bpy.data.worlds.new("Night")
    s.world.color = (0, 0, 0)
    s.render.engine = "CYCLES"
    s.cycles.samples = 12
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 4
    s.cycles.sample_clamp_indirect = 2
    s.render.threads_mode = "FIXED"
    s.render.threads = 3
    s.render.resolution_percentage = 100
    s.render.resolution_x = s.render.resolution_y = 352
    s.render.image_settings.file_format = "WEBP"
    s.render.image_settings.quality = 97
    s.render.image_settings.color_mode = "RGB"
    s.render.filepath = "//" + name + ".webp"
    s.view_settings.view_transform = "Standard"
    cam = place("Front elevation", bpy.data.cameras.new("Light pass"), (0, -10, -tilt))
    cam.rotation_euler = (-cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = field
    s.camera = cam
    # Diffuse backing. The edge falls to zero well before the image border.
    m = finish("Bounce card", "dbdbdb", rough=1)
    t = m.node_tree
    uv = t.nodes.new("ShaderNodeTexCoord")
    uv.location = (-860, 100)
    dist = t.nodes.new("ShaderNodeVectorMath")
    dist.operation = "DISTANCE"
    dist.location = (-640, 100)
    t.links.new(uv.outputs["Generated"], dist.inputs[0])
    dist.inputs[1].default_value = (0.5, 0.5, 0.5)
    fade = t.nodes.new("ShaderNodeMapRange")
    fade.interpolation_type = "SMOOTHERSTEP"
    fade.location = (-400, 120)
    fade.inputs[1].default_value = 0.08
    fade.inputs[2].default_value = 0.46
    fade.inputs[3].default_value = 0.49
    fade.inputs[4].default_value = 0
    t.links.new(dist.outputs["Value"], fade.inputs[0])
    bs = t.nodes["Principled BSDF"]
    bs.inputs["Specular IOR Level"].default_value = 0
    t.links.new(fade.outputs[0], bs.inputs["Base Color"])
    bpy.ops.mesh.primitive_plane_add(size=field, location=(0, 0.83, 0), rotation=(pi / 2, 0, 0))
    card = bpy.context.object
    card.name = "Reflected pool"
    card.data.materials.append(m)
    s.use_nodes = True
    t = s.node_tree
    t.nodes.clear()
    src = t.nodes.new("CompositorNodeRLayers")
    gl = t.nodes.new("CompositorNodeGlare")
    gl.glare_type = "FOG_GLOW"
    gl.quality = "HIGH"
    gl.size = 7
    gl.threshold = 0.66
    gl.location = (240, 0)
    out = t.nodes.new("CompositorNodeComposite")
    out.location = (520, 0)
    t.links.new(src.outputs[0], gl.inputs[0])
    t.links.new(gl.outputs[0], out.inputs[0])


def tungsten():
    start("tungsten")
    glass = finish("Warm soda glass", "ffc469", 0.36, 0.33, 0.15, 0.968)
    brass = finish("Brass", "7e4d21", metal=0.88)
    wire_mat = finish("Annealed lead", "602c11", metal=0.65)
    coil = finish("Tungsten", "ffae48", 8)
    turn(
        "Hand blown envelope",
        glass,
        [
            (0.001, -0.72),
            (0.09, -0.705),
            (0.23, -0.66),
            (0.34, -0.58),
            (0.428, -0.47),
            (0.482, -0.33),
            (0.497, -0.19),
            (0.482, -0.03),
            (0.435, 0.145),
            (0.32, 0.37),
            (0.242, 0.53),
            (0.226, 0.615),
            (0.226, 0.72),
        ],
    )
    turn(
        "Crimp", brass, [(0.22, 0.68), (0.25, 0.69), (0.26, 0.71), (0.26, 0.77), (0.218, 0.8), (0.002, 0.8)]
    )
    turn("Stem", glass, [(0.001, -0.32), (0.042, -0.29), (0.046, 0.41), (0.1, 0.51), (0.112, 0.71)])
    for j in range(6):
        a = (j + 0.26) * tau / 6
        x, y = 0.212 * cos(a), 0.212 * sin(a)
        z = 0.34 if j % 2 else -0.395
        wire("Lead", wire_mat, [(0, 0, 0.67), (0, 0, z), (x, y, z)], 0.009)
        b = a + tau / 6
        other = 0.34 if not j % 2 else -0.395
        points = []
        for k in range(201):
            f = k / 200
            points.append(
                (
                    x * (1 - f) + 0.212 * cos(b) * f + 0.007 * cos(41 * tau * f),
                    y * (1 - f) + 0.212 * sin(b) * f + 0.007 * sin(41 * tau * f),
                    z * (1 - f) + other * f,
                )
            )
        wire("Coiled filament", coil, points, 0.009)
    lamp("Amber bounce", "POINT", (0, 0.547, -0.04), "ff912e", 12, 0.54)
    lamp("Window glint", "AREA", (-1.92, -1.47, 1.6), "ffeacc", 15, 1.24)


def opal():
    start("opal", 4.6)
    glass = finish("Fluted opal", "ffc385", 0.39, 0.13, 0.28, 0.67)
    turn(
        "Hand pressed shade",
        glass,
        [(0.5 * sin(i * pi / 40), -0.49 * cos(i * pi / 40)) for i in range(41)],
        192,
        24,
    )
    turn(
        "Milk glass core",
        finish("Warm white", "ffbf73", 1.5),
        [(0.228 * sin(i * pi / 24), -0.23 * cos(i * pi / 24)) for i in range(25)],
    )
    lamp("Warm diffusion", "POINT", (0, 0.52, -0.02), "ff9947", 8, 0.56)
    lamp("Porcelain glint", "AREA", (1.2, -1.8, 1.8), "ffce93", 5, 1.26)


def shade():
    start("reflector", 3.6, 1.65)
    black = finish("Black enamel", "040302", metal=0.2)
    turn("Folded lip", black, [(0.49, -0.02), (0.51, -0.024), (0.506, 0.018), (0.21, 0.33), (0.001, 0.33)])
    turn(
        "Polished bell",
        finish("Reflector", "ffad4b", 0.8, 0.67, 0.38),
        [(0.49, -0.02), (0.46, 0.008), (0.25, 0.105), (0.001, 0.12)],
    )
    turn(
        "Lamp",
        finish("Incandescent core", "ffcb67", 3.3),
        [(0.119 * sin(i * pi / 24), -0.092 * cos(i * pi / 24)) for i in range(25)],
    )
    spot = lamp("Pool below shade", "SPOT", (0, 0.08, 0.08), "ff963d", 42, 0.24, (0, 0.83, -0.59))
    spot.spot_size = 1.82
    spot.spot_blend = 0.97
    lamp("Rim", "POINT", (0, 0.565, -0.033), "ff8e31", 1.4, 0.38)


def lantern():
    start("lantern", 4.8)
    silk = finish("China silk", "ffa73d", 0.42, clear=0.62)
    turn("Six panels", silk, [(0.32, -0.45), (0.5, -0.36), (0.5, 0.36), (0.32, 0.45)], 6)
    turn(
        "Oil glow",
        finish("Yellow light", "ffbb57", 1.72),
        [(0.215 * sin(i * pi / 24), -0.29 * cos(i * pi / 24)) for i in range(25)],
    )
    edge = finish("Ornamental ribs", "7e3809", 0.23, 0.6)
    for j in range(6):
        a = j * tau / 6
        wire(
            "Ribs",
            edge,
            [
                (r * cos(a), r * sin(a), z)
                for r, z in [(0.32, -0.45), (0.5, -0.36), (0.5, 0.36), (0.32, 0.45)]
            ],
            0.011,
        )
    lamp("Warm spill", "POINT", (0, 0.53, -0.025), "ff8121", 7, 0.45)


def rail_spot():
    # An adjustable low-voltage track light. The lens is at frame centre,
    # leaving room below for a pool on the curtain or the back of a shelf.
    start("spot", 15, 4.1)
    shell = finish("Blackened brass", "140f0e", metal=0.86, rough=0.24)
    turn(
        "Barrel",
        shell,
        [(0.49, -0.032), (0.565, -0.045), (0.58, 0), (0.58, 1.12), (0.53, 1.2), (0.002, 1.2)],
    )
    turn(
        "Baffle",
        finish("Brushed gold", "d28227", 0.42, 0.72),
        [(0.494, -0.03), (0.47, 0), (0.443, 0.057), (0.34, 0.146), (0.002, 0.19)],
    )
    turn(
        "Plano convex lens",
        finish("Warm lens", "ffdb92", 2.42, 0.1, 0.22),
        [(0.001, -0.077), (0.17, -0.068), (0.322, -0.05), (0.464, -0.021), (0.464, 0.048), (0.001, 0.056)],
    )
    lamp("Rim light", "POINT", (0, 0.57, -0.06), "ff9e49", 2.35, 0.39)
    beam = lamp("Curtain light", "SPOT", (0, 0.04, -0.09), "ffb167", 192, 0.16, (0, 0.83, -2.7))
    beam.spot_size = 0.74
    beam.spot_blend = 0.92


def led(tint, name):
    start(name, 6)
    lens = finish("Lenses", tint, 3.5, 0.18)
    for j in range(7):
        a = j * tau / 6
        r = 0.355 if j else 0
        face = turn(
            "Convex lens", lens, [(0.001, 0), (0.133, 0), (0.128, 0.042), (0.11, 0.07), (0.001, 0.095)], 24
        )
        face.location = (r * cos(a), 0, r * sin(a))
        face.rotation_euler.x = pi / 2
    lamp("Wash", "POINT", (0, 0.41, -0.1), tint, 10, 0.58)
    spot = lamp("Haze", "SPOT", (0, 0, 0.17), tint, 70, 0.32, (0, 0.83, -0.9))
    spot.spot_size = 1.4
    spot.spot_blend = 0.93


for model in [
    tungsten,
    opal,
    shade,
    rail_spot,
    lantern,
    lambda: led("3fbeff", "aqua"),
    lambda: led("ad53ff", "violet"),
]:
    model()
    scene = bpy.context.scene
    for a in bpy.context.screen.areas:
        if a.type == "VIEW_3D":
            a.spaces.active.region_3d.view_perspective = "CAMERA"
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / (scene.name + ".blend")), compress=True)
    bpy.ops.render.render(write_still=True)
