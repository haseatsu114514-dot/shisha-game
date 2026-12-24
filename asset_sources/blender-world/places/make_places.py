"""Blender 4.3.2 - small editions from the shops & cities
    blender -b -t 2 --python make_places.py -- all
    blender -b -t 2 --python make_places.py -- sign-tonari city-3 figures
Requires Debian fonts-urw-base35 and fonts-noto-cjk. All type is outlined in the .blend.
"""

import bpy, bmesh, random, math, os, sys
from mathutils import Vector, Matrix
from math import sin, cos, pi
from pathlib import Path

HERE = Path(__file__).resolve().parent
(HERE / "web").mkdir(exist_ok=True)
(HERE / "blend").mkdir(exist_ok=True)
TAU = 2 * pi
D = bpy.data
test = os.getenv("PROOF") == "1"


def hex3(code):
    return tuple(
        (v / 255 / 12.92 if v <= 10 else ((v / 255 + 0.055) / 1.055) ** 2.4) for v in bytes.fromhex(code)
    )


def mat(name, col, rough=0.45, metal=0, emit=0, grain=None):
    m = D.materials.new(name)
    mats[name] = m
    m.use_nodes = True
    n = m.node_tree.nodes
    link = m.node_tree.links.new
    bs = n["Principled BSDF"]
    bs.inputs["Base Color"].default_value = (*hex3(col), 1)
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Roughness"].default_value = rough
    m.diffuse_color = (*hex3(col), 1)
    if emit:
        bs.inputs["Emission Color"].default_value = (*hex3(col), 1)
        bs.inputs["Emission Strength"].default_value = emit
        m.cycles.emission_sampling = "NONE"
    if grain:
        light, st, size = grain
        co = n.new("ShaderNodeTexCoord")
        mul = n.new("ShaderNodeVectorMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = st
        link(co.outputs["Generated"], mul.inputs[0])
        noise = n.new("ShaderNodeTexNoise")
        link(mul.outputs[0], noise.inputs[0])
        noise.inputs["Scale"].default_value = size
        noise.inputs["Detail"].default_value = 3
        noise.inputs["Roughness"].default_value = 0.53
        ramp = n.new("ShaderNodeValToRGB")
        for stop, t, c in zip(ramp.color_ramp.elements, [0.27, 0.68], [col, light]):
            stop.position = t
            stop.color = (*hex3(c), 1)
        link(noise.outputs[0], ramp.inputs[0])
        link(ramp.outputs[0], bs.inputs[0])
        bump = n.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.22
        bump.inputs["Distance"].default_value = 0.015
        link(noise.outputs[0], bump.inputs["Height"])
        link(bump.outputs[0], bs.inputs["Normal"])
        for i, a in enumerate([co, mul, noise, ramp]):
            a.location = (-1040 + i * 250, 450)
        bump.location = (-300, -10)
    return name


def paint(c):
    if c not in mats:
        mat(c, c)
    return mats[c]


def group(name):
    global collection
    collection = D.collections.new(name)
    scene.collection.children.link(collection)


def obj(name, data, p, rot=None):
    o = D.objects.new(name, data)
    collection.objects.link(o)
    o.location = p
    if rot is not None:
        o.rotation_euler = rot
    return o


def mesh(name, coords, faces, p, c, rot=None, smooth=False):
    m = D.meshes.new(name)
    m.from_pydata(coords, [], faces)
    m.materials.append(paint(c))
    m.update()
    if smooth:
        for f in m.polygons:
            f.use_smooth = True
    return obj(name, m, p, rot)


def primitive(key, p, rot, c):
    if key not in geom:
        op, args, bevel = key
        bm = bmesh.new()
        if op == "Panel":
            bmesh.ops.create_cube(bm, size=1)
            bmesh.ops.scale(bm, vec=Vector(args), verts=bm.verts)
        elif op == "Turned":
            n, rx, rt, h = args
            bmesh.ops.create_cone(
                bm, segments=n, radius1=rx, radius2=rt, depth=h, cap_ends=True, cap_tris=False
            )
        elif op == "Bead":
            bmesh.ops.create_uvsphere(bm, u_segments=args, v_segments=args // 2, radius=1)
        if bevel:
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=bevel,
                segments=3,
                affect="EDGES",
                clamp_overlap=True,
                profile=0.5,
            )
        if op == "Bead":
            for f in bm.faces:
                f.smooth = True
        elif op == "Turned":
            for f in bm.faces:
                f.smooth = abs(f.normal.z) < 0.995
        m = D.meshes.new(op)
        bm.to_mesh(m)
        bm.free()
        m.materials.append(paint(c))
        geom[key] = m
    o = obj(key[0] + " · " + c, geom[key], p, rot)
    o.material_slots[0].link = "OBJECT"
    o.material_slots[0].material = paint(c)
    return o


def box(p, d, c, b=0, r=None):
    return primitive(("Panel", tuple(d), b), p, r, c)


def ball(p, s, c, r=None, n=24):
    o = primitive(("Bead", n, 0), p, r, c)
    o.scale = s if type(s) in (list, tuple, Vector) else (s, s, s)
    return o


def cyl(p, rr, h, c, b=0.0, r=None, n=48, top=None):
    return primitive(("Turned", (n, rr, rr if top is None else top, h), b), p, r, c)


front = (pi / 2, 0, 0)


def pin(p, rr, h, c, b=0.0, n=48):
    return cyl(p, rr, h, c, b, front, n)


def line(a, z, rr, c, n=12):
    v = Vector(z) - Vector(a)
    return cyl((Vector(z) + Vector(a)) * 0.5, rr, v.length, c, 0, v.to_track_quat("Z", "Y").to_euler(), n)


def stroke(points, rr, c, loop=False, bezier=True, radii=None):
    cu = D.curves.new("Inlay", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = rr
    cu.bevel_resolution = 3
    cu.resolution_u = 8
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER" if bezier else "POLY")
    pts = sp.bezier_points if bezier else sp.points
    pts.add(len(points) - 1)
    for i, (p, q) in enumerate(zip(pts, points)):
        if bezier:
            p.co = q
            p.handle_left_type = "AUTO"
            p.handle_right_type = "AUTO"
        else:
            p.co = (*q, 1)
        if radii is not None:
            p.radius = radii[i]
    sp.use_cyclic_u = loop
    cu.materials.append(paint(c))
    return obj("Wire · " + c, cu, (0, 0, 0))


def ring(p, a, b, rr, c, xy=False):
    x, y, z = p
    stroke(
        [
            (x + a * cos(t), y + (b * sin(t) if xy else 0), z + (0 if xy else b * sin(t)))
            for t in [i * pi / 8 for i in range(16)]
        ],
        rr,
        c,
        True,
    )


def text(word, p, w, h, c, font="P052-Bold", bevel=0.006, depth=0.04, rot=front):
    if font not in fonts:
        path = "/usr/share/fonts/opentype/" + (
            "noto/" + font + ".ttc" if font.startswith("Noto") else "urw-base35/" + font + ".otf"
        )
        fonts[font] = D.fonts.load(path)
    cu = D.curves.new(word, "FONT")
    cu.body = word
    cu.font = fonts[font]
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.resolution_u = 8
    o = obj(word, cu, (0, 0, 0))
    o.data.materials.append(paint(c))
    ctx = bpy.context
    dg = ctx.evaluated_depsgraph_get()
    if not o.dimensions[0] or not o.dimensions[1]:
        raise ValueError(word)
    sx = w / o.dimensions[0]
    sy = h / o.dimensions[1]
    cu.extrude = depth * 0.5 / sy
    cu.bevel_depth = bevel / sy
    cu.bevel_resolution = 2
    dg.update()
    m = D.meshes.new_from_object(o.evaluated_get(dg))
    D.objects.remove(o, do_unlink=True)
    D.curves.remove(cu)
    mn = Vector([min(v.co[i] for v in m.vertices) for i in range(3)])
    mx = Vector([max(v.co[i] for v in m.vertices) for i in range(3)])
    m.transform(Matrix.Diagonal(Vector((sx, sy, sy, 1))) @ Matrix.Translation(-(mn + mx) * 0.5))
    m.name = "Outline · " + word
    return obj(word, m, p, rot)


def light(name, p, c, power, size, aim=None):
    m = D.lights.new(name, "AREA" if aim else "POINT")
    o = obj(name, m, p)
    m.color = hex3(c)
    m.energy = power
    if aim:
        m.shape = "DISK"
        m.size = size
        o.rotation_euler = (Vector(aim) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    else:
        m.shadow_soft_size = size
    return o


def lens(p, aim, zoom):
    cam = D.cameras.new("Portrait")
    o = obj("Portrait", cam, p)
    cam.type = "ORTHO"
    cam.ortho_scale = zoom
    o.rotation_euler = (Vector(aim) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = o


def start(name):
    global scene, mats, geom, fonts
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = {}
    geom = {}
    fonts = {}
    random.seed(1)
    scene = bpy.context.scene
    scene.name = name
    bpy.context.preferences.filepaths.save_version = 0
    scene.render.engine = "CYCLES"
    cy = scene.cycles
    cy.device = "CPU"
    cy.samples = 4 if test else int(os.getenv("SPP", "9" if name.startswith("city") else "12"))
    cy.use_denoising = False
    cy.max_bounces = 3
    cy.diffuse_bounces = 1
    cy.glossy_bounces = 2
    cy.sample_clamp_indirect = 3
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.09
    scene.render.resolution_x = 720
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 45 if test else 100
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 95
    scene.render.film_transparent = False
    scene.render.filepath = "//../web/" + name + ".webp"
    scene.world = D.worlds.new("Skylight")
    scene.world.color = (0.16, 0.18, 0.25)
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    group("01 • Lighting and set")
    scene.view_layers[0].use_pass_diffuse_color = True
    scene.view_layers[0].use_pass_normal = True
    scene.use_nodes = True
    nodes = scene.node_tree.nodes
    links = scene.node_tree.links
    den = nodes.new("CompositorNodeBilateralblur")
    den.sigma_space = 2
    den.sigma_color = 0.106
    den.iterations = 1
    den.location = (260, 255)
    out = next(n for n in nodes if n.type == "COMPOSITE")
    out.location = (510, 255)
    im = next(n for n in nodes if n.type == "R_LAYERS")
    im.location = (-115, 255)
    mix = nodes.new("CompositorNodeMixRGB")
    mix.location = (25, -88)
    mix.inputs[0].default_value = 0.36
    links.new(im.outputs["DiffCol"], mix.inputs[1])
    links.new(im.outputs["Normal"], mix.inputs[2])
    links.new(im.outputs[0], den.inputs[0])
    links.new(mix.outputs[0], den.inputs[1])
    links.new(den.outputs[0], out.inputs[0])
    mat("gilt", "eeb661", 0.255, 0.79)
    mat("aged", "a25a24", 0.33, 0.61)
    mat("steel", "93a6be", 0.22, 0.8)
    mat("brass", "ffdb81", 0.33, 0.47)
    mat("ink", "282535", 0.32, 0.44)
    mat("china", "fff4d5", 0.3, 0.03)
    mat("walnut", "351913", 0.41, 0.05, 0, ("b76531", (1, 3, 13), 3.3))
    mat("ebony", "100c11", 0.4, 0.09, 0, ("543838", (8, 1, 1), 5))
    mat("glow", "ffbc61", 0.28, 0.01, 2.4)


def end(name):
    if not test:
        # Letters are outline meshes. Remove Blender's leftover font data blocks.
        assert not any(o.type == "FONT" for o in scene.objects)
        for font in list(D.fonts):
            D.fonts.remove(font, do_unlink=True)
        for screen in D.screens:
            for area in screen.areas:
                if area.type == "VIEW_3D":
                    a = area.spaces.active
                    a.region_3d.view_perspective = "CAMERA"
                    a.overlay.show_overlays = False
                    a.shading.color_type = "MATERIAL"
        bpy.ops.wm.save_as_mainfile(
            filepath=str(HERE / "blend" / (name + ".blend")), compress=True, relative_remap=False
        )
    scene.render.filepath = str((HERE if test else HERE / "web") / (name + ".webp"))
    bpy.ops.render.render(write_still=True)


def stage(wall, accent, bracket="gilt", shift=0, zoom=7.3, side=1):
    lens((side * 4, -15, 4.94 + shift), (0, 0, 3.35 + shift), zoom)
    light("Apricot", (-4, -4, 8), "ffddb4", 640, 4, (0, 0, 3))
    light("Fill", (4.2, -4, 3), "c1dfff", 270, 3, (0, 0, 3))
    light("Rim", (2, 1, 7), accent, 166, 3.1, (0, 0, 3))
    light("Wash", (-1, 0.66, 3.2), accent, 18, 0.8)
    box((0, 2.5, 3), (18, 0.4, 14), wall)
    for i in range(-3, 10):
        for j in range(-4, 5):
            box(
                ((j + i % 2 * 0.5) * 1.8, 2.25 + random.random() * 0.035, i * 0.85),
                (1.78, 0.15, 0.83),
                wall,
                0.025,
            )
    for x in [-3.9, 2.23]:
        box((x, 2.14, 3), (0.45, 0.9, 13), wall, 0.055)
        box((x - 0.23, 1.71, 3), (0.025, 0.05, 13), bracket, 0.008)
    group("02 • Suspended armature")
    line((-3.6, 0, 6.27), (3.6, 0, 6.27), 0.067, "ink", 32)
    for x in [-2.34, 2.34]:
        line((x, 0, 6.27), (x, 2.1, 6.27), 0.07, "ink")
        ball((x, 0, 6.27), 0.105, bracket)
    for x in [-1.43, 1.43]:
        cyl((x, 0, 6.27), 0.095, 0.19, bracket, 0.01, (0, pi / 2, 0))


def hang(x, base, c="gilt"):
    n = max(1, round((6.26 - base) / 0.245))
    l = (6.26 - base) / n
    for i in range(n):
        z = 6.27 - l * (i + 0.5)
        a = pi / 2 * (i % 2)
        stroke(
            [
                (
                    x + 0.083 * cos(a) * sin(j * pi / 6),
                    0.083 * sin(a) * sin(j * pi / 6),
                    z + 0.7 * l * cos(j * pi / 6),
                )
                for j in range(12)
            ],
            0.026,
            c,
            True,
        )
    ball((x, 0, base), 0.105, c)


def stud(x, y, z, c="gilt", rr=0.075):
    pin((x, y, z), rr, 0.045, c, 0.009)
    box((x, y - 0.024, z), (rr * 1.28, 0.01, rr * 0.22), "ink", 0.005, (0, x + z, 0))


def star(x, y, z, rr, c, k=4):
    for i in range(k):
        ball((x, y, z), (rr * 0.19, rr * 0.22, rr if i % 2 == 0 else rr * 0.72), c, (0, i * pi / k, 0), 16)


def tonari():
    stage("403635", "ffb34c")
    for x in (-1.53, 1.53):
        hang(x, 4.33, "aged")
    group("03 • Walnut and brass")
    box((0, 0, 3.07), (4.82, 0.43, 2.55), "walnut", 0.135)
    box((0, -0.202, 3.07), (4.58, 0.094, 2.28), "aged", 0.04)
    box((0, -0.251, 3.07), (4.47, 0.095, 2.18), "walnut", 0.043)
    text("tonari", (0, -0.339, 2.99), 3.65, 0.81, "china", "URWBookman-Demi", 0.015, 0.094)
    text(
        "S H I S H A    &    C A F E",
        (0, -0.329, 2.345),
        2.1,
        0.12,
        "brass",
        "NimbusSans-Bold",
        0.003,
        0.032,
    )
    for s in (-1, 1):
        for z in (2.19, 3.95):
            stud(s * 2, -0.31, z)
        line((s * 0.6, -0.322, 3.77), (s * 1.67, -0.322, 3.77), 0.018, "gilt")
        star(s * 0.45, -0.335, 3.77, 0.115, "gilt")
    group("04 • Mosaic lamp")
    cyl((0, 0, 5.79), 0.043, 0.97, "aged")
    mat("amber", "ff9e22", 0.28, 0.02, 2.5)
    mat("lagoon", "23b4bc", 0.29, 0.25, 1.1)
    z = 4.93
    ball((0, -0.19, z), (0.67, 0.61, 0.49), "amber", n=48)
    for i in range(5):
        t = i * pi / 7 - pi * 2 / 7
        for j in range(26):
            a = (j + 0.5 * (i % 2)) * TAU / 26
            radial = 0.663 * cos(t)
            q = (radial * cos(a), -0.19 + radial * sin(a), z + sin(t) * 0.49)
            rot = (
                Matrix.Rotation(a, 3, "Z") @ Matrix.Rotation(-t, 3, "Y") @ Matrix.Rotation(pi / 4, 3, "X")
            ).to_euler()
            box(
                q,
                (0.075, 0.119 * cos(t * 0.59), 0.119 * cos(t * 0.59)),
                ["lagoon", "glow", "aged", "glow"][(j + i % 2) % 4],
                0.015,
                rot,
            )
    for s in (-1, 1):
        for i in range(3):
            cyl(
                (0, -0.19, z + s * (0.41 + 0.075 * i)),
                0.37 - 0.075 * i,
                0.09,
                "aged" if i == 1 else "gilt",
                0.02,
            )
    for i in range(12):
        t = i * pi / 6
        stroke(
            [
                (0.7 * sin(a) * cos(t), -0.19 + 0.634 * sin(a) * sin(t), z + 0.51 * cos(a))
                for a in [j * pi / 12 for j in range(2, 11)]
            ],
            0.014,
            "aged",
        )
    light("Lantern", (0, -0.53, 4.49), "ffab39", 10, 0.18)
    for s in [-1, 1]:
        stroke(
            [
                (s * 0.15, -0.26, 4.29),
                (s * 0.81, -0.2, 4.51),
                (s * 1.01, -0.12, 4.91),
                (s * 0.85, -0.15, 4.97),
                (s * 0.83, -0.15, 4.82),
            ],
            0.039,
            "aged",
        )
    group("05 • Pothos")
    for s in [-1, 1]:
        x = s * 2.67
        for i in range(9 if s == 1 else 6):
            a = s * (-1) ** i
            xx = x + 0.115 * a
            z = 6.31 - i * 0.27
            line((x, 0.04, z), (x + a * 0.028, 0.04, z - 0.3), 0.017, "344e28")
            ball(
                (xx, 0.025, z - 0.14),
                (0.129, 0.059, 0.246),
                ["62803e", "446839", "879f42"][i % 3],
                (0.14, 0.66 * -a, 0.5 * a),
            )
            line((x, -0.04, z), (xx + 0.06 * a, -0.048, z - 0.25), 0.009, "a3a256")


def eden():
    stage("201525", "ff3040", bracket="steel", side=-1)
    for x in [-1.28, 1.28]:
        hang(x, 4.93, "steel")
    group("03 • Vitreous enamel")
    mat("glass", "4a1024", 0.18, 0.21)
    mat("red", "ff232b", 0.2, 0.03, 4.2)
    mat("leaf", "8bf449", 0.19, 0.06, 3)
    mat("ivory", "fff0d2", 0.2, 0.07, 1.25)
    pin((0, 0, 3.31), 2.17, 0.39, "ink", 0.09, 96)
    pin((0, -0.185, 3.31), 2.01, 0.12, "glass", 0.048, 96)
    ring((0, -0.224, 3.31), 2.07, 2.07, 0.025, "aged")
    group("04 • Glass tube apple")

    def tube(lst, c, s=0.047):
        pts = [(x, -0.335, z) for x, z in lst]
        stroke(pts, s, c)
        ball(pts[0], s, c)
        ball(pts[-1], s, c)

    for a in [1, -1]:
        tube([(a * 0.05, 4.31), (a * 0.86, 4.52), (a * 1.47, 4.23), (a * 1.72, 3.68)], "red", 0.056)
        tube([(a * 0.05, 2.09), (a * 0.7, 1.94), (a * 1.33, 2.33), (a * 1.61, 2.69)], "red", 0.056)
        for x, z in [(1.57, 4.57), (0.87, 1.5), (1.96, 3.25)]:
            stud(x * a, -0.253, z, "steel", 0.045)
        light("Apple light", (1.42 * a, -0.49, 3.97), "ff041d", 4, 0.19)
        light("Apple light", (0.89 * a, -0.45, 2.18), "ff000b", 3, 0.35)
    tube([(0, 4.42), (0.34, 4.9), (0.97, 5.03), (0.58, 4.66), (0.22, 4.53)], "leaf", 0.047)
    tube([(-0.09, 4.42), (-0.24, 4.84), (-0.46, 5.07)], "ivory", 0.04)
    light("Fresh", (0, -0.48, 4.91), "8df542", 3, 0.18)
    text("EDEN", (0, -0.34, 3.21), 3.35, 0.77, "ivory", "NimbusRoman-Bold", 0.016, 0.11)
    star(0, -0.335, 3.995, 0.182, "gilt")
    text("D O U B L E   A P P L E", (0, -0.331, 2.48), 1.84, 0.119, "brass", "NimbusSans-Bold", 0.003, 0.03)


def minto():
    stage("354241", "74f5db", bracket="aged", shift=0.12)
    for x in [-1.37, 1.37]:
        hang(x, 4.65)
    group("03 • Marquee")
    mat("mint", "75d6b6", 0.29)
    mat("choc", "4b2434", 0.36)
    mat("cream", "fff1ce", 0.27, 0.05, 0.3)
    for yy, ww, hh, dd, c in [
        (0, 5.05, 2.63, 0.54, "choc"),
        (-0.16, 4.9, 2.5, 0.33, "mint"),
        (-0.284, 4.43, 1.97, 0.23, "choc"),
        (-0.356, 4.27, 1.79, 0.14, "mint"),
    ]:
        box((0, yy, 3.36), (ww, dd, hh), c, min(dd * 0.45, 0.1))
    for s in [-1, 1]:
        for i in range(13):
            x = (i - 6) * 0.362
            z = 3.36 + 1.102 * s
            if s == 1 and abs(x) < 0.61:
                continue
            pin((x, -0.35, z), 0.105, 0.072, "aged", 0.019)
            ball((x, -0.42, z), 0.083, "glow")
        for i in range(6):
            z = 2.56 + 0.32 * i
            pin((s * 2.32, -0.35, z), 0.098, 0.072, "aged", 0.017)
            ball((s * 2.32, -0.42, z), 0.078, "glow")
    text("ぺぱーみんと", (0, -0.485, 3.465), 3.91, 0.596, "choc", "NotoSansCJK-Bold", 0.012, 0.105)
    text("P E P P E R M I N T", (0, -0.467, 2.91), 2.16, 0.145, "choc", "URWBookman-Demi", 0.004, 0.05)
    for s in [-1, 1]:
        star(s * 1.43, -0.515, 2.91, 0.14, "cream")
        line((s * 0.89, -0.463, 4.005), (s * 1.73, -0.463, 4.005), 0.015, "cream")
    group("04 • Mint chip sundae")
    cyl((0, -0.5, 4.267), 0.139, 0.532, "aged", 0.017, top=0.369)
    cyl((0, -0.5, 4.527), 0.409, 0.125, "brass", 0.02)
    ball((0, -0.5, 4.741), 0.461, "mint", n=48)
    for i in range(10):
        a = i * pi / 5
        ball((0.389 * sin(a), -0.5 + 0.39 * cos(a), 4.624), 0.116, "mint")
    for i in range(15):
        t = i * 0.37 + 1.43
        z = random.uniform(-0.08, 0.38)
        d = math.sqrt(0.46**2 - z**2)
        box((sin(t) * d, -0.5 + cos(t) * d, 4.741 + z), (0.086, 0.098, 0.079), "choc", 0.018, (i, i / 2, i))
    for a in [-1, 1]:
        ball((a * 0.19, -0.475, 5.256), (0.114, 0.084, 0.285), "28774b", (0, 0.94 * a, 0))
    ball((0, -0.62, 5.208), 0.142, "cc2141")
    stroke([(0, -0.62, 5.294), (0.015, -0.62, 5.52), (0.151, -0.62, 5.622)], 0.024, "choc")


def heart(p, s, c):
    x, y, z = p
    for side in [-1, 1]:
        ball((x + side * 0.338 * s, y, z), (0.49 * s, 0.34 * s, 0.8 * s), c, (0, side * 0.638, 0))


def ageha():
    stage("855768", "ffacd2", bracket="brass", side=-1)
    for x in [-1.45, 1.45]:
        hang(x, 4.899)
    mat("frost", "ffe3cf", 0.29)
    mat("fondant", "ff80ab", 0.3)
    mat("lip", "bc195c", 0.3)
    mat("bead", "fff5f5", 0.18, 0.18)
    mat("golden", "ffce51", 0.25, 0.19)
    group("03 • Rhinestones and frosting")
    box((0, 0, 3.34), (4.77, 0.611, 3.21), "fondant", 0.301)
    box((0, -0.263, 3.34), (4.52, 0.23, 2.83), "frost", 0.1)
    for j in range(2):
        for s in [-1, 1]:
            m = 9 if j == 0 else 6
            for i in range(-m, m + 1):
                x, z = (i * 0.23, s * 1.43) if j == 0 else (s * 2.25, i * 0.213)
                ball((x, -0.368, 3.34 + z), (0.16, 0.147, 0.168), "bead" if i % 2 else "frost")
                ball((x * 0.89, -0.44, 3.34 + z * 0.859), 0.056, "golden" if i % 3 != 0 else "fondant")
    for word, w, z in [("MELTY", 3.196, 3.81), ("PUFF", 2.54, 2.842)]:
        text(word, (0, -0.479, z), w, 0.705, "lip", "URWBookman-Demi", 0.057, 0.094)
        text(word, (0, -0.58, z + 0.037), w, 0.705, "fondant", "URWBookman-Demi", 0.024, 0.099)
    for x, z, s in [(-2, 4.57, 0.41), (1.695, 2.833, 0.29), (1.96, 2.13, 0.395), (-1.377, 2.116, 0.264)]:
        heart((x, -0.62, z), s, "lip")
    for x, z in [(-1.713, 2.838), (2.167, 4.154), (-2.249, 3.57), (0.74, 1.945)]:
        star(x, -0.715, z, 0.24, "golden", 5)
    group("04 • Bear charm and bow")
    for a in [-1, 1]:
        ball((a * 0.77, -0.39, 4.855), (0.586, 0.25, 0.384), "lip", (0, -0.345 * a, 0))
        ball((a * 0.356, -0.586, 5.217), 0.208, "fondant")
        ball((a * 0.356, -0.734, 5.232), 0.096, "frost")
    ball((0, -0.53, 4.91), (0.53, 0.367, 0.486), "fondant", n=48)
    for a in [-1, 1]:
        ball((a * 0.216, -0.867, 4.96), 0.063, "451e37")
    ball((0, -0.858, 4.758), (0.206, 0.091, 0.13), "frost")
    ball((0, -0.956, 4.82), (0.072, 0.032, 0.045), "451e37")
    for j in range(12):
        x = 1.565 + 0.29 * cos(j * pi / 6)
        z = 4.67 + 0.29 * sin(j * pi / 6)
        ball((x, -0.626, z), (0.139, 0.083, 0.051), "frost", (0, -j * pi / 6, 0))
    ball((1.565, -0.652, 4.67), 0.162, "golden")


def kanzaki():
    stage("403435", "ff9a35", bracket="aged", zoom=7.44)
    for x in [-0.64, 0.64]:
        hang(x, 5.981)
    group("03 • Carved sign")
    mat("black", "160f13", 0.31, 0.06, 0, ("47312f", (16, 1, 1), 3))
    box((0, 0, 3.343), (2.435, 0.517, 5.305), "black", 0.094)
    box((0, -0.217, 3.343), (2.211, 0.155, 5.107), "gilt", 0.047)
    box((0, -0.273, 3.343), (2.117, 0.128, 5.009), "black", 0.028)
    for x in [-0.984, 0.984]:
        line((x, -0.343, 1), (x, -0.343, 5.699), 0.015, "aged")
        for z in [1.001, 5.691]:
            stud(x, -0.357, z, "brass", 0.073)
    for i, a in enumerate("侠煙堂"):
        z = 4.806 - 1.471 * i
        text(a, (0, -0.352, z), 1.44, 1.308, "aged", "NotoSerifCJK-Bold", 0.008, 0.051)
        text(a, (0, -0.413, z + 0.02), 1.413, 1.29, "brass", "NotoSerifCJK-Bold", 0.004, 0.041)
    group("04 • Decorative corner plates")
    for s in [-1, 1]:
        for k in [-1, 1]:
            x = 0.898 * s
            z = 3.343 + k * 2.359
            for j in range(3):
                a = 0.1 + j * 0.084
                stroke(
                    [
                        (x - a * s, -0.354, z),
                        (x - a * s, -0.354, z - 0.096 * k),
                        (x - 0.1 * s, -0.354, z - 0.096 * k),
                        (x - 0.1 * s, -0.354, z - a * k),
                        (x, -0.354, z - a * k),
                    ],
                    0.018,
                    "gilt",
                    False,
                    False,
                )
        for z in [1.04, 5.633]:
            line((s * 0.142, -0.353, z), (s * 0.549, -0.353, z), 0.017, "gilt")
        x = s * 1.823
        z = 3.215
        cyl((x, 0.23, 4.762), 0.023, 3.044, "aged")
        ball((x, 0.21, z), (0.361, 0.361, 0.816), "glow", n=40)
        for j in range(13):
            h = j * 0.11 - 0.66
            ring(
                (x, 0.21, z + h),
                0.365 * math.sqrt(1 - (h / 0.816) ** 2),
                0.365 * math.sqrt(1 - (h / 0.816) ** 2),
                0.012,
                "aged",
                True,
            )
        for k in [-1, 1]:
            cyl((x, 0.21, z + k * 0.778), 0.199, 0.19, "ebony", 0.028)
        light("Paper lantern", (x, -0.198, z), "ff9e35", 12, 0.33)
    for z in [1.04, 5.633]:
        star(0, -0.364, z, 0.103, "brass")


def rose(x, y, z, s):
    ball((x, y + 0.063 * s, z), (0.74 * s, 0.257 * s, 0.74 * s), "560d26")
    for j in range(14):
        a = j * 2.4
        c = ["b41136", "c72141", "8c1030", "a01033"][j % 4]
        pts = []
        f = []
        for i in range(7):
            v = i / 6
            for k in range(13):
                u = k / 6 - 1
                ang = a + (0.52 + 0.35 * v) * u + 0.32 * v
                r = s * (
                    0.037 + 0.021 * j + (0.114 + 0.031 * j) * v + 0.118 * v**5 - 0.077 * u * u + 0.076 * u
                )
                d = s * (0.731 - j * 0.018 - 0.257 * u * u + 0.044 * cos(2 * pi * u))
                pts.append((r * cos(ang), -0.024 * s - d * v, r * sin(ang)))
                if i and k:
                    m = i * 13 + k
                    f.append((m - 14, m - 1, m, m - 13))
        o = mesh("Folded petal", pts, f, (x, y, z), c, smooth=True)
        solid = o.modifiers.new("Lacquer thickness", "SOLIDIFY")
        solid.thickness = 0.034 * s
        stroke([(x + p[0], y + p[1], z + p[2]) for p in pts[-13:]], s * 0.016, "db3051")
    for a in [-0.71, 2.47]:
        ball(
            (x + s * 0.989 * cos(a), y + s * 0.18, z + s * 0.989 * sin(a)),
            (s * 0.675, s * 0.109, s * 0.284),
            "294641",
            (0, -a, 0),
        )


def kuraudo():
    stage("282135", "c45ee4", bracket="steel", side=-1)
    for x in [-1.46, 1.46]:
        hang(x, 5.087, "steel")
    group("03 • Wrought iron")
    pin((0, 0, 3.29), 2.22, 0.28, "ink", 0.054, 96)
    ring((0, -0.167, 3.29), 2.179, 2.179, 0.044, "steel")
    ring((0, -0.19, 3.29), 2.025, 2.025, 0.018, "steel")
    for j in range(24):
        a = j * pi / 12
        x = 2.391 * cos(a)
        z = 3.29 + 2.391 * sin(a)
        ball((x, 0, z), (0.319, 0.062, 0.119), "ink", (0, -a, 0))
        ball((2.398 * cos(a), -0.067, 3.29 + 2.398 * sin(a)), 0.049, "steel")
    for s in [-1, 1]:
        for t in [-1, 1]:
            stroke(
                [
                    (s * x, -0.211, 3.29 + t * z)
                    for x, z in [
                        (1.548, 0.329),
                        (1.181, 0.368),
                        (0.974, 0.676),
                        (1.161, 0.776),
                        (1.223, 0.645),
                    ]
                ],
                0.034,
                "steel",
            )
            stroke(
                [
                    (s * x, -0.192, 3.29 + t * z)
                    for x, z in [
                        (0.129, 0.923),
                        (0.54, 0.713),
                        (0.894, 0.934),
                        (0.66, 1.311),
                        (0.521, 1.127),
                        (0.646, 1.013),
                    ]
                ],
                0.039,
                "steel",
            )
    text("貴方ノ為ノ此ノ煙。", (0, -0.241, 3.29), 3.848, 0.47, "china", "NotoSerifCJK-Bold", 0.003, 0.067)
    group("04 • Velvet roses")
    for x, z, size in [
        (-1.675, 4.73, 0.5),
        (-2.058, 4.17, 0.338),
        (-1.067, 5.155, 0.314),
        (1.574, 1.762, 0.52),
        (2.065, 2.311, 0.349),
        (0.936, 1.296, 0.323),
    ]:
        rose(x, -0.345, z, size)
    for s in [-1, 1]:
        x = 0
        z = 3.29 + s * 1.37
        line((x, -0.244, z - 0.518 * s), (x, -0.244, z + 0.355 * s), 0.036, "steel")
        line((x - 0.201, -0.244, z + 0.132 * s), (x + 0.201, -0.244, z + 0.132 * s), 0.036, "steel")
        star(x, -0.28, z + s * 0.134, 0.134, "brass")
    light("Gel", (-1.92, -0.998, 4.68), "ff2644", 16, 0.68)


# Small city maps • 6.4 cm lacquer plinths
def cityset(name, c, ground, lightcol):
    lens((8, -15, 12.5), (0, 0, 1.217 if name == "ドバイ" else 1.044), 11.34)
    scene.world.color = (0.29, 0.34, 0.42)
    light("Sunlit window", (-5, -4.6, 9.5), lightcol, 1260, 4.5, (0, 0, 1))
    light("Softbox", (6, -3, 6), "e3f2ff", 690, 5, (0, 0, 1.5))
    light("Rear", (0, 4, 6), "ffe5c5", 720, 3.1, (0, 0, 1))
    mat("iron", "3b4256", 0.31, 0.11)
    mat("pool", "289eac", 0.225, 0.2)
    mat("glass", "305673", 0.255, 0.26)
    mat("blue", "65bacc", 0.27, 0.13)
    mat("lit", "ffbd63", 0.24, 0.13, 0.78)
    mat("plate", c, 0.291, 0.12)
    box((0, 0, -0.806), (60, 60, 0.14), ground, 0.033)
    group("02 • Plinth")
    for z, w, h, t in [
        (-0.644, 6.045, 0.194, "iron"),
        (-0.539, 6.185, 0.067, "gilt"),
        (-0.31, 6.301, 0.443, "plate"),
        (-0.119, 6.321, 0.089, "brass"),
        (-0.036, 6.338, 0.106, "e4d6b9"),
    ]:
        box((0, 0, z), (w, w, h), t, min(0.061, h * 0.44))
    box((0, -3.155, -0.325), (2.4, 0.087, 0.373), "aged", 0.039)
    box((0, -3.199, -0.325), (2.33, 0.031, 0.315), "brass", 0.014)
    for s in [-1, 1]:
        stud(s * 1.007, -3.222, -0.312, "aged", 0.051)
        for i in range(3):
            line(
                (s * 1.5, -3.157, -0.292 - 0.051 * i),
                (s * (2.75 - i * 0.22), -3.157, -0.292 - 0.051 * i),
                0.009,
                "gilt",
            )
    text(
        name,
        (0, -3.222, -0.321),
        min(len(name) * 0.314, 1.766),
        0.208,
        "242238",
        "NotoSerifCJK-Bold",
        0.0015,
        0.027,
    )


def tree(x, y, s=0.87, col=None, z=0.036):
    c = col or random.choice(["92b348", "527e48", "386951", "91b852"])
    cyl((x, y, z + 0.211 * s), 0.043 * s, 0.421 * s, "70462e", n=12)
    for a, b, h, w in [
        (0, 0, 0.542, 0.272),
        (0.151, -0.042, 0.496, 0.153),
        (-0.121, -0.122, 0.465, 0.146),
        (0.062, 0.084, 0.655, 0.178),
    ]:
        ball((x + a * s, y + b * s, z + h * s), (s * w, s * w, s * w * 1.097), c, n=16)


def office(x, y, w, d, h, c, glass="glass", roof=True, lit=False):
    box((x, y, h / 2), (w, d, h), c, 0.032)
    n = max(2, round(h / 0.36))
    dh = h / n
    for j in range(n):
        z = (j + 0.496) * dh
        g = "lit" if lit and j % 3 == 1 else glass
        box((x, y - d / 2, z), (w * 0.89, 0.04, dh * 0.593), g, 0.009)
        box((x + w / 2, y, z), (0.032, d * 0.875, dh * 0.593), g, 0.008)
    for i in range(1, max(2, int(w / 0.246))):
        box(
            (x - w * 0.454 + i * w * 0.908 / max(2, int(w / 0.246)), y - d / 2 - 0.021, h / 2),
            (0.036, 0.027, h * 0.976),
            c,
            0.004,
        )
    for i in range(1, max(2, int(d / 0.24))):
        box(
            (x + w / 2 + 0.019, y - d * 0.451 + i * d * 0.909 / max(2, int(d / 0.24)), h / 2),
            (0.022, 0.034, h * 0.976),
            c,
            0.004,
        )
    box((x, y, h + 0.028), (w + 0.056, d + 0.045, 0.083), c, 0.021)
    if roof:
        box((x - 0.087, y + 0.058, h + 0.146), (w * 0.556, d * 0.492, 0.194), "a5aeae", 0.017)
        for s in [-1, 1]:
            cyl((x - 0.087 + s * w * 0.12, y + 0.055, h + 0.257), 0.076, 0.056, "iron", 0.011, n=16)


def rails(y, c, top=0.94, brick=False):
    group("03 • Elevated railway")
    a = "a04a3b" if brick else "b4c4c6"
    for i in range(-3, 4):
        box((i * 0.916, y, top / 2), (0.219 if not brick else 0.38, 0.364, top), a, 0.027)
        box((i * 0.916, y, top - 0.215), (0.377 if not brick else 0.55, 0.426, 0.193), a, 0.028)
    box((0, y, top - 0.061), (6.279, 0.551, 0.197), a, 0.03)
    for k in [-1, 1]:
        box((0, y + k * 0.174, top + 0.066), (6.289, 0.058, 0.073), "iron", 0.012)
    for i in range(-1, 2):
        x = 1.748 * i + 0.322
        z = top + 0.326
        box((x, y, z), (1.733, 0.432, 0.42), "e9e4d8", 0.068)
        box((x, y - 0.211, z - 0.089), (1.706, 0.045, 0.074), c, 0.011)
        box((x + 0.859, y, z + 0.049), (0.039, 0.361, 0.188), "glass", 0.013)
        for j in range(7):
            box((x + (j - 3) * 0.226, y - 0.222, z + 0.053), (0.18, 0.033, 0.143), "glass", 0.015)
        for s in [-1, 1]:
            box((x + s * 0.481, y, z + 0.224), (0.36, 0.249, 0.077), "89979b", 0.016)
            box((x + 0.859, y + s * 0.128, z - 0.094), (0.048, 0.076, 0.06), "lit", 0.016)
    for x in [-2.831, -0.109, 2.598]:
        box((x, y + 0.258, top + 0.446), (0.04, 0.04, 0.884), "iron")
        box((x, y, top + 0.89), (0.034, 0.627, 0.034), "iron")
    stroke(
        [
            (-2.831, y, top + 0.903),
            (-1.59, y, top + 0.793),
            (-0.109, y, top + 0.903),
            (1.21, y, top + 0.793),
            (2.598, y, top + 0.903),
        ],
        0.008,
        "iron",
    )


def street(y, x=0):
    road = "6b707a"
    box((0, y, 0.033), (6.282, 1.205, 0.048), road, 0.011)
    box((x, 0, 0.029), (1.151, 6.279, 0.046), road, 0.011)
    for i in range(-7, 8):
        if abs(i * 0.406 - x) > 0.688:
            box((i * 0.406, y, 0.061), (0.22, 0.023, 0.014), "china")
        if abs(i * 0.406 - y) > 0.69:
            box((x, i * 0.406, 0.061), (0.024, 0.22, 0.014), "china")
    for k in range(-3, 4):
        for s in [-1, 1]:
            if abs(x + s * 0.846) < 3:
                box((x + s * 0.846, y + k * 0.145, 0.067), (0.34, 0.079, 0.014), "china", 0.009)
            if abs(y + s * 0.826) < 3:
                box((x + k * 0.145, y + s * 0.826, 0.067), (0.079, 0.329, 0.014), "china", 0.009)
    for s in [-1, 1]:
        X = x + s * 0.731
        Y = y + s * 0.69
        line((X, Y, 0.016), (X, Y, 0.778), 0.024, "iron")
        box((X - 0.195 * s, Y, 0.761), (0.407, 0.104, 0.136), "iron", 0.024)
        for i, col in enumerate(["67dec5", "lit", "df3944"]):
            pin((X - s * (i + 1) * 0.104, Y - 0.05, 0.761), 0.042, 0.042, col)


def car(x, y, c, bus=False):
    w = 1.058 if bus else 0.61
    h = 0.327 if bus else 0.192
    box((x, y, 0.223), (w, 0.32, 0.229), c, 0.045)
    box((x - 0.028, y, 0.293 + h * 0.5), (w * 0.854 if bus else w * 0.62, 0.289, h), "glass", 0.043)
    box(
        (x - 0.028, y, 0.297 + h),
        (w * 0.843 if bus else w * 0.59, 0.296, 0.057),
        "china" if bus else c,
        0.023,
    )
    for i in range(4 if bus else 1):
        box(
            (x - 0.055 + 0.209 * (i - 1.5 if bus else 0), y - 0.148, 0.293 + h * 0.5),
            (0.033, 0.026, h),
            c,
            0.004,
        )
    for s in [-1, 1]:
        pin((x + s * w * 0.313, y - 0.113, 0.149), 0.092, 0.128, "iron", 0.016, 24)
        pin((x + s * w * 0.313, y - 0.18, 0.149), 0.041, 0.015, "steel", 0.005, 24)
        box((x + w * 0.49, y + 0.089 * s, 0.232), (0.045, 0.069, 0.05), "lit", 0.013)


def roof(x, y, z, w, d, c):
    # Hipped roof with gently raised corners
    pts = []
    for i, (a, b, k) in enumerate(
        [(w / 2, d / 2, 0), (w * 0.362, d * 0.349, 0.087), (max(w - d, 0.171) * 0.5, 0.018, 0.423)]
    ):
        pts.extend([(s * a, t * b, k) for s, t in [(-1, -1), (1, -1), (1, 1), (-1, 1)]])
    f = [(3, 2, 1, 0), (8, 9, 10, 11)]
    for i in range(2):
        for a in range(4):
            u = i * 4 + a
            v = i * 4 + (a + 1) % 4
            f.append((u, v, v + 4, u + 4))
    mesh("Hipped roof", pts, f, (x, y, z), c)
    box((x, y, z - 0.021), (w, d, 0.061), c, 0.021)
    for a in [-1, 1]:
        for b in [-1, 1]:
            stroke(
                [
                    (x + pts[k][0], y + pts[k][1], z + pts[k][2] + 0.025)
                    for k in [
                        (0 if a == -1 and b == -1 else 1 if b == -1 else 2 if a == 1 else 3) + j * 4
                        for j in range(3)
                    ]
                ],
                0.032,
                c,
            )
    line((x - max(w - d, 0.171) * 0.59, y, z + 0.43), (x + max(w - d, 0.171) * 0.59, y, z + 0.43), 0.047, c)


def shop(x, y, w, sign, c, canopy, word="china", h=1.271):
    box((x, y, 0.5 * h), (w, 0.873, h), c, 0.024)
    box((x, y - 0.441, 0.413), (0.854 * w, 0.046, 0.716), "glass", 0.014)
    for i in [-2, -1, 0, 1, 2]:
        box((x + i * w * 0.209, y - 0.465, 0.42), (0.04, 0.05, 0.781), c)
    for i in range(7):
        box(
            (x + (i - 3) * w / 7, y - 0.566, 0.849),
            (w * 0.145, 0.351, 0.068),
            canopy if i % 2 == 0 else "china",
            0.014,
            (0.34, 0, 0),
        )
    box((x, y - 0.478, 1.109), (w + 0.051, 0.119, 0.344), canopy, 0.027)
    japanese = not sign.isascii()
    width = min(w * 0.85, 0.245 * len(sign)) if japanese else w * 0.85
    text(
        sign,
        (x, y - 0.548, 1.11),
        width,
        0.215 if japanese and len(sign) < 4 else 0.189,
        word,
        "NotoSansCJK-Bold" if japanese else "URWBookman-Demi",
        0.001 if japanese and len(sign) < 4 else 0.003,
        0.021,
    )
    if width < w * 0.61:
        for s in [-1, 1]:
            line(
                (x + s * w * 0.401, y - 0.549, 1.112),
                (x + s * (width * 0.5 + 0.056), y - 0.549, 1.112),
                0.009,
                word,
            )
    box((x, y, h), (0.049 + w, 0.928, 0.082), "iron", 0.019)
    if h > 1.594:
        box((x, y - 0.439, (h + 1.292) * 0.5), (w * 0.84, 0.043, h - 1.474), "blue", 0.014)
        for i in [-1, 0, 1]:
            box((x + 0.213 * w * i, y - 0.462, (h + 1.292) * 0.5), (0.048, 0.038, h - 1.384), c)
    for j in [-1, 1]:
        a = x + j * (w * 0.47)
        cyl((a, y - 0.609, 0.115), 0.072, 0.205, "ad5b37", 0.011, n=16, top=0.098)
        ball((a, y - 0.609, 0.266), (0.139, 0.132, 0.18), "58915e", n=16)


def mast(x, y, red=False):
    t = "d53222" if red else "8393a2"
    layers = [
        (0, 0.745),
        (0.631, 0.479),
        (1.272, 0.308),
        (1.827, 0.231),
        (2.37, 0.179),
        (2.951, 0.139),
        (3.42, 0.102),
    ]
    for j, ((z, a), (h, b)) in enumerate(zip(layers, layers[1:])):
        c = "china" if red and j in [2, 5] else t
        for u in [-1, 1]:
            for v in [-1, 1]:
                p = (x + u * a, y + v * a, z)
                line(p, (x + u * b, y + v * b, h), 0.045 if red else 0.036, c)
                line(p, (x - u * b, y + v * b, h), 0.021, c)
                line(p, (x + u * b, y - v * b, h), 0.023, c)
                line(p, (x - u * a, y + v * a, z), 0.032, c)
                line(p, (x + u * a, y - v * a, z), 0.032, c)
    for z, a in [(1.57, 0.98 if red else 0.841), (3.04, 0.57)]:
        box((x, y, z), (a, a, 0.284), "china", 0.048)
        box((x, y, z + 0.014), (a + 0.019, a + 0.019, 0.148), "glass", 0.022)
        box((x, y, z + 0.149), (a + 0.054, a + 0.054, 0.062), t, 0.012)
    for i in range(9):
        cyl((x, y, 3.465 + i * 0.12), 0.081 - i * 0.007, 0.127, t if i % 2 == 0 else "china", n=16)
    ball((x, y, 4.525), 0.048, "lit")


def shrine(x, y, z, w):
    for i in range(3):
        box(
            (x, y - 0.073 * i, z + 0.101 * i),
            (w * 0.886 - 0.12 * i, w * 0.675 - 0.081 * i, 0.132),
            "cbb498",
            0.024,
        )
    box((x, y, z + 0.652), (w * 0.704, w * 0.47, 0.872), "e05229", 0.032)
    box((x, y - w * 0.237, z + 0.617), (w * 0.616, 0.045, 0.543), "6e3226", 0.016)
    for i in [-2, -1, 0, 1, 2]:
        cyl((x + w * 0.154 * i, y - w * 0.264, z + 0.659), 0.046, 0.899, "cc3022", 0.009, n=20)
        box((x + w * 0.154 * i, y - w * 0.264, z + 0.968), (0.157, 0.116, 0.084), "china", 0.016)
    ball((x, y - w * 0.307, z + 0.763), (0.129, 0.131, 0.192), "lit")
    roof(x, y, z + 1.101, w, w * 0.733, "20455a")
    for i in [-1, 1]:
        x0 = x + i * w * 0.366
        y0 = y - w * 0.45
        cyl((x0, y0, z + 0.345), 0.029, 0.638, "7c4e31", 0.008, n=16)
        ball((x0, y0, z + 0.59), (0.091, 0.091, 0.14), "e94227")


def wheel(x, y, z, r):
    for dx in [-1, 1]:
        line((x + dx * r * 0.486, y, z - r - 0.079), (x, y, z), 0.038, "b34031")
    for dy in [-0.06, 0.06]:
        ring((x, y + dy, z), r, r, 0.032, "e4ccc5")
    for j in range(14):
        a = j * TAU / 14
        p = (x + r * cos(a), y, z + r * sin(a))
        line((x, y, z), p, 0.018, "china")
        box(p, (0.174, 0.229, 0.165), ["e14d40", "efb02e", "51b4bc"][j % 3], 0.037)
    pin((x, y, z), 0.141, 0.345, "e43b22", 0.034)


def osu():
    cityset("橙須", "88402a", "c96e3a", "ffd09c")
    rails(2.664, "cf4b38", 1.031)
    group("04 • Sakae skyline")
    first = len(collection.objects)
    mast(1.113, 1.474)
    for o in list(collection.objects)[first:]:
        o.location.z += 0.478
    office(1.116, 1.474, 1.482, 1.479, 0.485, "96a5a6", "blue", False)
    wheel(-0.944, 1.953, 1.756, 1.026)
    office(-2.53, 1.61, 0.926, 1.052, 1.899, "d0a675")
    office(2.49, 1.656, 0.951, 0.983, 2.027, "7b9bb0", "blue")
    office(2.363, 0.525, 1.127, 0.894, 1.412, "eac9a1")
    office(-0.118, 0.885, 0.886, 0.71, 0.917, "bba470")
    group("05 • Temple and shops")
    street(-1.231, 0.95)
    shrine(-0.833, 0.037, 0.019, 1.902)
    shop(-2.429, -0.035, 1.221, "tonari", "c28f5b", "67311d")
    shop(2.223, -2.45, 1.373, "EDEN", "d77c65", "ae1f2f")
    shop(-2.164, -2.391, 1.38, "ぺぱーみんと", "85b09e", "146859")
    for x in [-2.876, -1.696, 0.341, 1.834, 2.861]:
        tree(x, -0.624, random.uniform(0.63, 0.942), random.choice(["dc7623", "8b9f45", "60833d"]))
    for x in [-1.338, 0.193]:
        box((x, -2.6, 0.592), (0.131, 0.194, 1.089), "c7382e", 0.022)
        box((x, -2.6, 0.23), (0.211, 0.238, 0.42), "4c4c57", 0.022)
    box((-0.582, -2.599, 1.119), (1.903, 0.22, 0.455), "b6361c", 0.047)
    text("橙須商店街", (-0.583, -2.731, 1.121), 1.578, 0.284, "china", "NotoSansCJK-Bold", 0.003, 0.016)
    for j in [-1, 1]:
        ball((-0.583 + j * 0.692, -2.664, 0.79), (0.094, 0.094, 0.156), "lit")
    car(2.425, -1.478, "f2c045")
    car(-1.68, -1.092, "4b8b87")
    # Beckoning cat perched above the arcade
    x = -0.582
    y = -2.596
    ball((x, y, 1.518), (0.201, 0.164, 0.256), "china")
    ball((x, y, 1.793), (0.25, 0.185, 0.188), "china")
    for s in [-1, 1]:
        cyl((x + 0.168 * s, y, 1.968), 0.083, 0.17, "china", 0.007, n=12, top=0.009)
        ball((x + 0.083 * s, y - 0.164, 1.817), 0.028, "iron")
    ball((x, y - 0.197, 1.768), 0.027, "cf713f")
    ring((x, y, 1.637), 0.178, 0.136, 0.038, "ce3129", True)
    ball((x + 0.227, y - 0.079, 1.594), (0.072, 0.071, 0.172), "china")
    pin((x, y - 0.169, 1.504), 0.079, 0.032, "brass")


def yuzu():
    cityset("柚ヶ谷", "204757", "33889a", "ffefc6")
    rails(0.93, "3da588", 1.28)
    group("04 • Station and bath house")
    office(-0.284, 2.22, 1.033, 1.03, 2.994, "95adaf", "glass", True, True)
    office(2.008, 2.21, 1.981, 1.331, 2.076, "dddaca", "blue", False)
    ball((2.026, 2.211, 2.127), (0.984, 0.61, 0.707), "blue", n=48)
    for j in range(-3, 4):
        x = j * 0.25
        k = math.sqrt(1 - x * x)
        stroke(
            [
                (2.026 + x, 2.211 + 0.622 * k * cos(i * pi / 12), 2.127 + 0.723 * k * sin(i * pi / 12))
                for i in range(13)
            ],
            0.024,
            "china",
        )
    box((2.008, 1.487, 1.913), (1.893, 0.098, 0.326), "204d68", 0.022)
    text("C.STATION", (2.008, 1.413, 1.924), 1.548, 0.209, "china", "NimbusSans-Bold", 0.002, 0.026)
    # Bathhouse chimney with round yunoren and tile roof
    shop(-1.696, 2.163, 1.213, "ゆ", "edd9bd", "247f98")
    roof(-1.701, 2.17, 1.332, 1.527, 1.129, "304666")
    cyl((-2.702, 2.348, 1.778), 0.237, 3.523, "f9e3c5", 0.028, n=32, top=0.141)
    for i in range(3):
        cyl((-2.702, 2.348, 3.466 - i * 0.401), 0.175 + i * 0.009, 0.197, "d35b41", 0.012, n=32)
    for j in range(4):
        ball(
            (-2.729 + 0.165 * j, 2.39, 3.77 + 0.189 * j),
            (0.195 + j * 0.034, 0.146, 0.159 + j * 0.031),
            "f6f9f8",
        )
    pin((-1.713, 1.746, 1.939), 0.326, 0.161, "df562a", 0.03)
    text("ゆ", (-1.713, 1.62, 1.93), 0.419, 0.39, "china", "NotoSansCJK-Bold", 0.004, 0.071)
    group("05 • Intersection")
    street(-1.032, -0.067)
    shop(-2.477, 0.071, 1.131, "CINEMA", "d9a968", "b83d38", "china", 2.313)
    shop(-1.303, 0.059, 1.08, "喫茶", "658481", "3e5847", "china", 1.709)
    shop(1.417, 0.063, 1.338, "MELTY PUFF", "eb9aab", "ab2468", "china", 1.828)
    shop(2.607, 0.059, 0.945, "侠煙堂", "9a9193", "211c24", "brass", 2.275)
    # Tin yuzu sculpture
    ball((1.4, 0.036, 2.189), (0.459, 0.424, 0.393), "f4aa23")
    ball((1.557, 0.026, 2.62), (0.25, 0.138, 0.052), "4c9748", (0, -0.377, 0))
    line((1.389, 0, 2.476), (1.426, 0, 2.654), 0.029, "44632a")
    office(-2.367, -2.437, 1.075, 1.028, 1.146, "b8d6d9", "glass")
    shop(2.347, -2.406, 1.431, "煙", "665476", "202531", "china", 1.414)
    car(2.212, -1.142, "f4c642")
    car(-2.154, -0.813, "d95e37")
    for x in [-1.457, 1.148]:
        tree(x, -1.971, 0.871)
        tree(x + 0.129, -2.85, 0.651, "f4aa23")
    # Pedestrian footbridge
    for s in [-1, 1]:
        for j in range(5):
            box(
                (s * (0.812 + 0.135 * j), -2.426, 0.124 + 0.062 * (4 - j)),
                (0.14, 0.37, 0.144 * (5 - j)),
                "9facaa",
                0.014,
            )
        box((0.73 * s, -2.426, 0.287), (0.148, 0.387, 0.521), "7b8a96", 0.018)
    box((0, -2.426, 0.561), (1.662, 0.421, 0.152), "b7bbb1", 0.014)
    for s in [-1, 1]:
        line((-0.847, -2.426 + s * 0.19, 0.86), (0.847, -2.426 + s * 0.19, 0.86), 0.029, "859395")
        for i in range(-5, 6):
            line(
                (i * 0.157, -2.426 + s * 0.19, 0.63), (i * 0.157, -2.426 + s * 0.19, 0.86), 0.013, "859395"
            )
    transform = Matrix.Translation(Vector((-0.218, -2.523, 0))) @ Matrix.Rotation(-pi / 2, 4, "Z")
    first = len(collection.objects)
    car(0, 0, "ef8046")
    for o in list(collection.objects)[first:]:
        o.location = transform @ o.location
        o.rotation_euler = (transform.to_3x3() @ o.rotation_euler.to_matrix()).to_euler()


def tokyo():
    cityset("東京", "202839", "586489", "ffcaad")
    rails(1.119, "4c9e59", 1.229, True)
    group("04 • Skyline")
    office(-2.602, 2.334, 0.834, 1.032, 2.861, "8395a9")
    office(-1.584, 2.288, 0.816, 1.156, 3.397, "98a6be", "glass", True, True)
    office(-0.618, 2.392, 0.895, 0.981, 2.494, "5f7590", "blue")
    office(2.6, 2.258, 0.738, 1.103, 3.147, "938e95", "glass", True, True)
    first = len(collection.objects)
    mast(1.018, 2.25, True)
    for o in list(collection.objects)[first:]:
        o.location.z += 0.62
    office(1.02, 2.25, 1.52, 1.51, 0.62, "8a929e", "blue", False)
    group("05 • Station and park")
    street(-1.302, 0.057)
    # Brick station, clock and lantern crowns
    box((-1.25, 0.124, 0.643), (3.315, 0.965, 1.229), "ae503b", 0.03)
    roof(-1.252, 0.128, 1.242, 3.544, 1.071, "434960")
    for i in range(8):
        x = -2.621 + 0.394 * i
        for j in range(2):
            box((x, -0.361, 0.325 + 0.578 * j), (0.249, 0.062, 0.369), "f6e8ce", 0.014)
            box((x, -0.409, 0.325 + 0.578 * j), (0.169, 0.042, 0.281), "glass", 0.009)
    box((-1.251, -0.429, 0.61), (3.488, 0.099, 0.082), "china", 0.011)
    for s in [-1, 1]:
        x = -1.251 + s * 1.298
        cyl((x, 0.055, 0.737), 0.484, 1.421, "9b4333", 0.027, n=8)
        for z in [0.171, 0.665, 1.377]:
            cyl((x, 0.055, z), 0.512, 0.068, "e7d6bf", 0.016, n=8)
        for i in range(8):
            a = (i + 0.5) * pi / 4
            for k in range(2):
                box(
                    (x + 0.452 * sin(a), 0.055 - 0.452 * cos(a), 0.429 + 0.568 * k),
                    (0.179, 0.046, 0.294),
                    "lit" if k == 1 else "glass",
                    0.012,
                    (0, 0, a),
                )
        ball((x, 0.055, 1.449), (0.479, 0.479, 0.511), "38455a", n=24)
        cyl((x, 0.055, 1.965), 0.118, 0.209, "38455a", 0.021)
        ball((x, 0.055, 2.111), 0.095, "gilt")
    pin((-1.251, -0.419, 1.366), 0.29, 0.184, "aged", 0.021)
    pin((-1.251, -0.52, 1.366), 0.24, 0.023, "china", 0.011)
    line((-1.251, -0.549, 1.366), (-1.168, -0.549, 1.467), 0.021, "iron")
    line((-1.251, -0.549, 1.366), (-1.398, -0.549, 1.392), 0.021, "iron")
    shop(-2.222, -2.426, 1.45, "mukai", "af7953", "70422d")
    roof(-2.211, -2.421, 1.363, 1.598, 0.988, "354052")
    car(-1.332, -1.272, "de5737", True)
    ball((1.851, 0.045, 0.01), (1.291, 0.746, 0.081), "pool", n=48)
    ball((1.938, 0.084, 0.103), (0.715, 0.616, 0.153), "779e54")
    shrine(1.961, 0.149, 0.199, 1.269)
    for x, y, k in [
        (0.886, -0.388, 0.833),
        (2.843, -0.227, 0.96),
        (2.895, 0.698, 1.02),
        (0.938, 0.598, 0.91),
        (-1.094, -2.775, 0.862),
        (-0.86, -2.243, 0.913),
    ]:
        tree(x, y, k, "e88d9d")
    office(2.442, -2.547, 1.076, 0.813, 1.319, "8790a0", "glass", True, True)
    shop(1.255, -2.528, 1.055, "雲窯", "c8a87c", "383d53")
    car(1.921, -1.037, "efa53d")


def palm(x, y, s):
    for i in range(7):
        cyl((x, y, s * (0.085 + 0.134 * i)), 0.083 * s, 0.15 * s, "987149", 0.011, n=9, top=0.058 * s)
    for i in range(9):
        a = i * TAU / 9
        q = [
            (x + cos(a) * r * s, y + sin(a) * r * s, (z + 0.056 * (i % 2)) * s)
            for r, z in [(0, 0.887), (0.211, 1.022), (0.414, 0.992), (0.504, 0.81)]
        ]
        stroke(q, s * 0.091, ["42654b", "77a24f", "568556"][i % 3], False, True, [0.229, 1, 0.754, 0.031])


def dubai():
    cityset("ドバイ", "134a57", "d88960", "ffc68b")
    group("03 • Creek and towers")
    box((0, 0, 0.039), (6.272, 6.291, 0.089), "31acb7", 0.028)
    for s in [-1, 1]:
        box((s * 1.972, 0, 0.134), (2.339, 6.287, 0.22), "eac286", 0.053)
        box((s * 0.826, 0, 0.222), (0.133, 6.256, 0.13), "ccb68b", 0.028)
        for i in range(-5, 6):
            x = s * 0.684 + random.uniform(-0.415, 0.062)
            box((x, 0.51 * i, 0.092), (0.073, 0.019, 0.017), "a3e6dd", 0.008)
    office(2.674, 2.445, 0.634, 1.018, 2.818, "77a7aa", "glass", False)
    office(2.568, 1.231, 0.719, 1.041, 2.086, "f4e9d3", "blue")
    # Stepped sky tower
    for a in [0, 2.09, 4.18]:
        for k in range(4):
            h = 2.211 + 0.458 * k + 0.149 * a
            x = 1.54 + (0.381 - 0.091 * k) * cos(a)
            y = 2.069 + (0.381 - 0.091 * k) * sin(a)
            r = 0.249 - 0.027 * k
            cyl((x, y, h / 2), r, h, "glass", 0.016, n=20)
            for i in range(1, round(h / 0.152)):
                cyl((x, y, i * 0.152), r + 0.014, 0.038, "8fcbd2", 0.007, n=20)
    for i in range(7):
        cyl((1.54, 2.069, 4.183 + 0.146 * i), 0.156 - 0.019 * i, 0.15, "blue", 0.012, n=20)
    cyl((1.54, 2.069, 5.429), 0.026, 0.529, "steel", n=16, top=0.011)
    group("04 • Mosque and old souq")
    box((-1.967, 1.661, 0.746), (1.597, 1.484, 1.004), "f4e4be", 0.031)
    for i in range(4):
        x = -2.553 + 0.396 * i
        box((x, 0.908, 0.625), (0.211, 0.092, 0.554), "566c73", 0.014)
        pin((x, 0.908, 0.914), 0.109, 0.088, "566c73")
    for x in [-2.65, -1.291]:
        for y in [0.876, 2.368]:
            cyl((x, y, 1.288), 0.114, 2.122, "f4e7cf", 0.022, n=24, top=0.072)
            for z in [1.437, 2.106, 2.302]:
                cyl((x, y, z), 0.141, 0.077, "brass", 0.018, n=24)
            cyl((x, y, 2.502), 0.119, 0.345, "gilt", 0.013, n=24, top=0.009)
    for x, y, s in [(-1.967, 1.661, 0.606), (-2.438, 1.229, 0.177), (-1.493, 1.229, 0.177)]:
        cyl((x, y, 1.349), s, 0.276, "e3c092", 0.017)
        ball((x, y, 1.472), (s, s, s * 1.038), "gilt", n=48)
        cyl((x, y, 1.511 + s), s * 0.043, 0.383 * s, "brass", 0.011)
        ball((x, y, 1.47 + s * 1.316), s * 0.066, "brass")
    for x in [-2.593, -1.646]:
        for y in [-0.276, -1.845]:
            h = 1.074 + random.uniform(-0.2, 0.26)
            box((x, y, h / 2), (0.848, 0.968, h), "d2a267", 0.034)
            for j in [-1, 0, 1]:
                box((x + 0.239 * j, y - 0.497, 0.616), (0.147, 0.056, 0.301), "724934", 0.017)
                pin((x + 0.239 * j, y - 0.497, 0.768), 0.074, 0.056, "724934")
            for j in range(5):
                box(
                    (x + (j - 2) * 0.17, y - 0.628, 0.87),
                    (0.168, 0.411, 0.071),
                    "c15333" if j % 2 else "efd299",
                    0.009,
                    (0.303, 0, 0),
                )
            box((x, y, h), (0.89, 1.039, 0.091), "f5db9d", 0.026)
            box((x - 0.079, y + 0.142, h + 0.166), (0.371, 0.354, 0.328), "c49161", 0.018)
            for k in [-1, 1]:
                box((x - 0.079 + 0.083 * k, y - 0.034, h + 0.169), (0.083, 0.046, 0.226), "754e30", 0.011)
    group("05 • Conference court and crossing")
    office(2.07, -0.38, 1.56, 1.243, 1.392, "f1dbb2", "blue", False)
    for i in range(7):
        a = i * pi / 7
        ball(
            (2.059 + 0.244 * sin(a), -0.38 + 0.158 * cos(a), 1.431),
            (0.774, 0.165, 0.211),
            "china",
            (0, 0.14, a),
        )
    text("FESTA", (2.097, -1.06, 1.232), 1.179, 0.308, "brass", "NimbusSans-Bold", 0.004, 0.047)
    for x in [1.559, 2.531]:
        for a in [-1, 1]:
            cyl((x + 0.249 * a, -1.968, 0.602), 0.026, 0.755, "aged")
        box((x, -1.969, 0.361), (0.609, 0.388, 0.248), "d18b4f", 0.024)
        cyl(
            (x, -1.969, 1.09),
            0.494,
            0.37,
            "ffdf99" if x > 2 else "df7246",
            0.012,
            (0, 0, 0.785),
            n=4,
            top=0.026,
        )
    box((0, 0.164, 0.382), (1.966, 0.503, 0.159), "f1d8ae", 0.031)
    for y in [-0.083, 0.398]:
        line((-0.968, y, 0.616), (0.968, y, 0.616), 0.034, "aged")
        for j in range(-6, 7):
            line((j * 0.15, y, 0.43), (j * 0.15, y, 0.62), 0.018, "aged")
    for s in [-1, 1]:
        box((s * 0.998, 0.164, 0.324), (0.304, 0.537, 0.124), "d8b587", 0.022)
        for y in [-2.766, -1.219, 1.517]:
            palm(s * 1.024, y, 0.797)
    palm(2.826, -2.681, 1.213)
    palm(-2.762, -2.787, 1.016)
    # Passenger abra
    for x, y in [(-0.142, -1.859), (0.17, 1.671)]:
        ball((x, y, 0.186), (0.221, 0.565, 0.135), "78482d")
        for j in [-1, 1]:
            for s in [-1, 1]:
                line(
                    (x + j * 0.149, y + s * 0.258, 0.25),
                    (x + j * 0.149, y + s * 0.258, 0.531),
                    0.017,
                    "brass",
                )
        box((x, y, 0.532), (0.411, 0.646, 0.068), "b33b31", 0.021)
        for j in [-1, 1]:
            stroke(
                [
                    (x + j * 0.22, y - 0.055, 0.095),
                    (x + j * 0.27, y + 0.404, 0.095),
                    (x + j * 0.398, y + 0.677, 0.095),
                ],
                0.016,
                "b7f1e8",
            )


def figure(who, x0, y0, z0, tag, accent):
    group("02 • " + who)
    skin = "d29a70" if who == "sumi" else "ffca98" if who in ("adam", "hajime") else "ffdab4"
    base = "1b1b29"
    hair = {
        "hajime": "282437",
        "adam": "c72532",
        "sumi": "2b2023",
        "naru": "bfc3cb",
        "ageha": "edaf55",
        "minto": "262039",
    }[who]

    def P(x, y, z):
        return (x0 + x, y0 + y, z0 + z)

    def B(x, y, z, s, c, r=None, n=28):
        return ball(P(x, y, z), s, c, r, n)

    def Q(x, y, z, d, c, b=0.012, r=None):
        return box(P(x, y, z), d, c, b, r)

    def L(u, v, a, c):
        return line(P(*u), P(*v), a, c)

    def U(lst, a, c, v=None):
        return stroke([P(*p) for p in lst], a, c, False, True, v)

    def C(x, y, z, a, h, c, r=0.012, n=32, top=None):
        return cyl(P(x, y, z), a, h, c, r, n=n, top=top)

    def H(x, y, z, s, c):
        heart(P(x, y, z), s, c)

    C(0, 0, 0.079, 0.827, 0.158, accent, 0.036, 64)
    C(0, 0, 0.14, 0.806, 0.038, "brass", 0.012, 64)
    C(0, 0, 0.168, 0.771, 0.052, "vanilla", 0.018, 64)
    Q(0, -0.763, 0.109, (0.994, 0.121, 0.221), accent, 0.033)
    text(tag, P(0, -0.833, 0.117), 0.768, 0.129, "china", "URWBookman-Demi", 0.002, 0.017)
    girl = who in ("minto", "ageha")
    top = {"minto": base, "ageha": "ec679b", "sumi": "393641", "naru": "222333"}.get(who, "vanilla")
    for s in [-1, 1]:
        boot = "vanilla" if who == "naru" else base
        B(s * 0.163, -0.049, 0.304, (0.143, 0.197, 0.113), boot)
        B(s * 0.163, -0.057, 0.247, (0.149, 0.207, 0.056), "b9946b" if who == "naru" else "3b3242")
        C(s * 0.161, 0, 0.535, 0.115, 0.484, base, 0.033)
        if girl:
            C(s * 0.161, 0, 0.622, 0.116, 0.117, skin, 0.018)
            C(s * 0.161, 0, 0.578, 0.116, 0.048, "151428", 0.009)
            Q(s * 0.161, -0.219, 0.33, (0.129, 0.021, 0.039), "brass")
        if who == "naru":
            Q(s * 0.253, -0.048, 0.573, (0.11, 0.179, 0.197), "3c3947", 0.017)
            for j in range(2):
                Q(s * 0.16, -0.19, 0.363 + j * 0.028, (0.145, 0.038, 0.024), "steel", 0.006)
    B(0, 0.027, 0.959, (0.312, 0.24, 0.399), top)
    C(0, 0, 1.251, 0.171, 0.188, skin, 0.021)
    if girl:
        C(0, 0, 0.787, 0.423, 0.259, base, 0.03, 40, 0.276)
        for i in range(14):
            a = TAU * i / 14
            B(
                0.352 * sin(a),
                -0.35 * cos(a),
                0.771,
                (0.083, 0.041, 0.154),
                "332642" if i % 2 else base,
                (-0.473, 0, a),
                20,
            )
        C(0, 0, 1.236, 0.206, 0.058, base, 0.013)
        H(0, -0.193, 1.206, 0.081, "brass" if who == "ageha" else accent)
        if who == "minto":
            for s in [-1, 1]:
                B(s * 0.166, -0.238, 1.054, (0.152, 0.067, 0.11), accent, (0, -s * 0.344, 0))
                Q(s * 0.128, -0.265, 0.918, (0.089, 0.052, 0.22), accent, 0.022, (0, -s * 0.459, 0))
            B(0, -0.303, 1.035, 0.072, "bafa61")
            ring(P(0, 0, 0.698), 0.413, 0.412, 0.023, accent, True)
        else:
            H(0, -0.246, 1.048, 0.146, "f9bac3")
            for s in [-1, 1]:
                B(s * 0.265, -0.029, 1.058, (0.128, 0.216, 0.235), "b37543")
                Q(s * 0.214, -0.218, 1.02, (0.078, 0.064, 0.35), "e5a45a", 0.019, (0, s * 0.276, 0))
                for j in range(4):
                    B(
                        s * (0.219 + 0.049 * (j % 2)),
                        -0.259,
                        0.907 + 0.066 * j,
                        (0.027, 0.016, 0.019),
                        "4c2835",
                    )
    elif who in ["adam", "hajime", "sumi"]:
        apron = {"adam": base, "hajime": "79503d", "sumi": "875139"}[who]
        C(0, 0, 0.756, 0.359, 0.364, apron, 0.027, 40, 0.315)
        if who == "hajime":
            Q(0, -0.212, 1.011, (0.436, 0.076, 0.281), apron, 0.022)
            for s in [-1, 1]:
                Q(s * 0.176, -0.123, 1.169, (0.071, 0.074, 0.287), apron, 0.011, (-0.887, 0, 0))
                B(s * 0.156, -0.259, 1.114, 0.027, "brass")
            text("tonari", P(0, -0.27, 1.019), 0.358, 0.092, "china", "URWBookman-Demi", 0.001, 0.018)
        Q(0.031, -0.338, 0.744, (0.28, 0.052, 0.18), apron, 0.025)
        Q(0.031, -0.369, 0.811, (0.262, 0.016, 0.018), "cda888")
        for i in range(2):
            B(0.031 + (0.11 if i else -0.11), -0.368, 0.688, 0.013, "brass")
    else:
        for a in [-1, 1]:
            B(0.221 * a, -0.069, 1.001, (0.169, 0.22, 0.337), base)
            Q(0.131 * a, -0.215, 1.002, (0.067, 0.07, 0.496), "4d535f", 0.027, (0, 0.129 * a, 0))
        for i in range(2):
            U(
                [(-0.135, -0.216, 1.218), (0, -0.247, 1.128 - 0.084 * i), (0.135, -0.216, 1.218)],
                0.011,
                "steel",
            )
        U([(0.098, -0.266, 0.839), (0.242, -0.266, 0.74), (0.339, -0.167, 0.792)], 0.013, "steel")
    # Arms are separate pieces for simple pose changes.
    for s in [-1, 1]:
        wave = (who == "hajime" and s == 1) or (who == "ageha" and s == -1) or who == "adam"
        hand = (0.592 * s, -0.209, 1.147) if wave else (0.428 * s, -0.162, 0.788)
        elbow = (0.472 * s, -0.032, 0.972) if wave else (0.397 * s, -0.041, 0.931)
        sleeve = top if who not in ["ageha", "naru"] else "bd8449" if who == "ageha" else "vanilla"
        L((0.246 * s, 0, 1.107), elbow, 0.127, sleeve)
        B(*elbow, 0.128, sleeve)
        L(elbow, hand, 0.093, skin)
        if who in ["naru", "ageha"]:
            L(elbow, hand, 0.113, base if who == "naru" else sleeve)
            if who == "ageha":
                for i in range(5):
                    B((0.332 + i * 0.029) * s, -0.139, 1.109 - 0.058 * i, (0.034, 0.019, 0.039), "5a302c")
        B(*hand, (0.112, 0.117, 0.12), skin)
        B(hand[0] - 0.068 * s, hand[1] - 0.061, hand[2] + 0.038, 0.058, skin)
        if who == "adam":
            apple = "c92529" if s == -1 else "7db726"
            x = s * 0.729
            y = -0.302
            B(x, y, 1.339, (0.177, 0.168, 0.169), apple)
            U([(x, y, 1.465), (x, y, 1.546), (x + 0.035, y, 1.607)], 0.017, "5f3025")
            B(x + 0.063, y - 0.001, 1.544, (0.088, 0.031, 0.037), "64912d", (0, -0.49, 0))
    # Soft vinyl head. Adam's split is indexed by his anatomical side.
    B(0, 0, 1.827, (0.66, 0.575, 0.605), skin, n=48)
    for s in [-1, 1]:
        B(s * 0.621, 0, 1.732, (0.108, 0.094, 0.137), skin)
        if who == "naru" and s == 1:
            B(0.666, -0.096, 1.717, 0.049, "steel")

    def haircolor(u):
        return "7cbd2f" if who == "adam" and u > 0 else hair

    for s in [-1, 1]:
        # Two continuously joined half caps. Longer at the nape.
        pts = []
        faces = []
        for i in range(25):
            a = pi * i / 24
            for j in range(14):
                b = 0.002 + (1.857 - 0.756 * cos(a)) * j / 13
                pts.append((s * 0.693 * sin(a) * sin(b), -0.61 * cos(a) * sin(b), 1.84 + 0.658 * cos(b)))
                if i and j:
                    t = i * 14 + j
                    q = (t - 15, t - 14, t, t - 1)
                    faces.append(q if s == 1 else q[::-1])
        mesh("Sculpted cap", pts, faces, P(0, 0, 0), haircolor(s), smooth=True)

    # Molded fringe and side pieces. Each profile follows the silhouette.
    def lock(points, width, c, flat=0.57):
        pts = []
        faces = []
        for i, (x, y, z, f) in enumerate(points):
            for j in range(16):
                a = TAU * j / 16
                pts.append((x + width * f * cos(a), y + flat * width * f * sin(a), z))
                if i:
                    u = (i - 1) * 16 + j
                    v = (i - 1) * 16 + (j + 1) % 16
                    faces.append((u, u + 16, v + 16, v))
        faces.append(tuple(range(16)))
        faces.append(tuple(range(len(pts) - 1, len(pts) - 17, -1)))
        o = mesh("Lock", pts, faces, P(0, 0, 0), c, smooth=True)
        o.modifiers.new("Round ends", "SUBSURF").render_levels = 1

    for s in [-1, 1]:
        c = haircolor(s)
        if who == "minto":
            B(0.445 * s, 0.224, 1.519, (0.293, 0.323, 0.792), c)
            lock(
                [
                    (0.501 * s, -0.162, 2.318, 0.45),
                    (0.534 * s, -0.298, 2.129, 1),
                    (0.591 * s, -0.271, 1.759, 0.854),
                    (0.676 * s, -0.211, 1.219, 0.808),
                    (0.584 * s, -0.253, 0.892, 0.059),
                ],
                0.178,
                c,
                0.897,
            )
            for j in range(3):
                x = (0.088 + j * 0.168) * s
                lock(
                    [
                        (x * 0.312, -0.048, 2.497, 0.132),
                        (x * 0.826, -0.321, 2.434, 1),
                        (x, -0.563 + x * x * 0.834, 2.211, 1.211),
                        (x, -0.573 + x * x * 0.799, 2.036, 1),
                        (x, -0.573 + x * x * 0.799, 2.003, 0.957),
                    ],
                    0.111,
                    c,
                    0.834,
                )
            U(
                [(0.442 * s, -0.054, 2.311), (0.556 * s, -0.103, 2.539), (0.504 * s, -0.041, 2.749)],
                0.128,
                base,
                [1, 0.651, 0.019],
            )
            B(0.681 * s, -0.215, 2.223, (0.16, 0.061, 0.077), base, (0, -0.667 * s, 0))
            B(0.67 * s, -0.238, 2.117, (0.121, 0.059, 0.073), base, (0, 0.292 * s, 0))
            H(0.604 * s, -0.317, 2.174, 0.081, accent)
        elif who == "ageha":
            B(0.647 * s, 0.062, 1.983, (0.268, 0.276, 0.426), hair, (0.039, -s * 0.367, 0))
            lock(
                [
                    (0.615 * s, -0.012, 2.295, 0.65),
                    (0.747 * s, -0.063, 2.118, 1.001),
                    (0.787 * s, -0.017, 1.739, 0.91),
                    (0.693 * s, 0.042, 1.431, 0.716),
                    (0.794 * s, 0.023, 1.226, 0.265),
                    (0.879 * s, 0.016, 1.281, 0.026),
                ],
                0.221,
                hair,
                0.881,
            )
            B(0.548 * s, -0.327, 1.861, (0.113, 0.111, 0.396), hair, (0, -0.078 * s, 0))
            ca = "fc97bc" if s == 1 else "ffedcd"
            B(0.554 * s, -0.278, 2.255, 0.132, ca)
            for j in [-1, 1]:
                B(0.554 * s + j * 0.098, -0.281, 2.333, 0.063, ca)
                B(0.554 * s + j * 0.054, -0.402, 2.264, 0.019, "4c2b31")
            B(0.554 * s, -0.411, 2.217, 0.031, "f6d899")
        else:
            lock(
                [
                    (0.41 * s, -0.051, 2.31, 0.413),
                    (0.507 * s, -0.214, 2.227, 0.87),
                    (0.58 * s, -0.272, 1.981, 0.76),
                    (0.564 * s, -0.264, 1.728, 0.07),
                ],
                0.191,
                c,
                0.926,
            )
            if who != "sumi":
                lock(
                    [
                        (0.192 * s, 0.004, 2.443, 0.33),
                        (0.414 * s, -0.089, 2.39, 1),
                        (0.601 * s, -0.091, 2.249, 0.69),
                        (0.801 * s, -0.046, 2.177, 0.017),
                    ],
                    0.217,
                    c,
                    0.972,
                )
    if who not in ["sumi", "minto"]:
        for i in range(7):
            x = (i - 3) * 0.16
            off = {"hajime": 0.096, "ageha": 0.168, "adam": -0.073, "naru": -0.148}[who]
            z = 2.046 - [0.031, 0.119, 0.033, 0.136, 0.054, 0.091, 0.039][i]
            if who == "naru" and i == 4:
                z = 1.806
            if who == "ageha":
                z += 0.071
            if who == "adam":
                off = 0.117 if x < 0 else -0.081
            end = x - off + (i % 2) * 0.029
            lock(
                [
                    (x * 0.314, -0.038, 2.497, 0.071),
                    (x * 0.71 + off * 0.526, -0.246, 2.467, 1),
                    (x + off * 0.24, -0.51 + x * x * 0.693, 2.291, 1.053),
                    (x, -0.566 + x * x * 0.726, 2.118, 0.896),
                    (end, -0.632 + end * end * 0.749, z, 0.038),
                ],
                0.19 if who == "ageha" else 0.178,
                haircolor(x),
                0.771,
            )
    if who == "sumi":
        B(0, 0.004, 2.282, (0.763, 0.649, 0.368), "242637", n=40)
        for j in range(7):
            a = TAU * j / 7
            B(0.33 * cos(a), 0.242 * sin(a), 2.419, (0.425, 0.383, 0.224), "282836", (0, 0, a))
        B(0, -0.397, 2.179, (0.71, 0.438, 0.097), "181927", (-0.091, 0, 0))
        B(0, 0, 2.654, (0.095, 0.095, 0.043), "303142")
        B(0, -0.129, 1.428, (0.475, 0.359, 0.261), hair)
        for s in [-1, 1]:
            B(0.394 * s, -0.296, 1.52, (0.129, 0.132, 0.243), hair, (0, 0.489 * s, 0))
            B(0.135 * s, -0.528, 1.56, (0.17, 0.054, 0.063), hair, (0, 0.302 * s, 0))
            B(0.29 * s, -0.487, 1.921, (0.166, 0.06, 0.044), hair, (0, -s * 0.186, 0))
    # Eyes, brows, catchlights and expression
    eye = {"ageha": "be6730", "minto": "47b864", "naru": "ce883a"}.get(who, "864125")
    for s in [-1, 1]:
        if (who == "minto" and s == 1) or who == "ageha":
            U(
                [(0.137 * s, -0.556, 1.745), (0.249 * s, -0.549, 1.813), (0.367 * s, -0.481, 1.739)],
                0.025,
                "171328",
                [0.687, 1.231, 0.73],
            )
        else:
            B(0.252 * s, -0.521, 1.752, (0.092, 0.051, 0.132), "eye")
            B(0.252 * s, -0.557, 1.691, (0.066, 0.024, 0.059), eye)
            B(0.252 * s - 0.027, -0.567, 1.799, 0.029, "vanilla")
            B(0.252 * s + 0.019, -0.585, 1.707, 0.013, "vanilla")
        if who not in ["sumi", "minto"]:
            U(
                [(0.145 * s, -0.553, 1.932), (0.245 * s, -0.541, 1.961), (0.356 * s, -0.473, 1.939)],
                0.022,
                haircolor(s),
                [0.646, 0.977, 0.542],
            )
        if who != "sumi":
            B(0.377 * s, -0.462, 1.633, (0.088, 0.017, 0.045), "f38e76", (0.307, 0, 0.59 * s))
        if who == "sumi":
            stroke(
                [
                    P(0.245 * s + dx, -0.589, 1.75 + dz)
                    for dx, dz in [
                        (-0.194, -0.092),
                        (-0.165, -0.145),
                        (0, -0.15),
                        (0.162, -0.139),
                        (0.188, -0.09),
                        (0.188, 0.108),
                        (0.14, 0.139),
                        (0, 0.14),
                        (-0.162, 0.139),
                        (-0.194, 0.099),
                    ]
                ],
                0.027,
                "141321",
                True,
            )
            L((0.437 * s, -0.589, 1.843), (0.668 * s, -0.097, 1.822), 0.024, "141321")
    if who == "sumi":
        L((-0.064, -0.589, 1.787), (0.064, -0.589, 1.787), 0.026, "141321")
    if who == "ageha":
        B(0, -0.509, 1.559, (0.102, 0.052, 0.078), "963b40")
        B(0, -0.539, 1.529, (0.071, 0.025, 0.034), "ed7a75")
    else:
        yy = -0.561 if who == "sumi" else -0.519
        zz = 1.502 if who == "sumi" else 1.572
        U(
            [(-0.094, yy, zz), (0.011, yy - 0.018, zz - 0.045), (0.101, yy, zz + 0.02)],
            0.017,
            "792e2b" if who != "sumi" else "e99875",
            [0.811, 1.117, 0.801],
        )


def figures():
    lens((0.551, -17, 6.907), (0, 0, 2.589), 8.027)
    scene.world.color = (0.227, 0.22, 0.27)
    light("Softbox", (-4, -6, 8), "ffe5ca", 1131, 4.5, (0, 0, 2.7))
    light("Window", (3, -3, 6), "dfecff", 368, 3.5, (0, 0, 2.4))
    light("Halo", (0, 1.818, 7), "ffc588", 517, 2.9, (0, 0, 3))
    mat("vanilla", "fff4df", 0.392, 0.016)
    mat("eye", "1e1424", 0.143, 0.118)
    box((0, 0, -0.522), (32, 26, 0.972), "173742", 0.168)
    box((0, 3.216, 4.311), (16, 0.36, 16), "244852", 0.067)
    for i in range(-7, 8):
        box((i * 0.568, 2.916, 4), (0.448, 0.284, 15), "26515a", 0.111)
    for j in range(2):
        z = j * 2.482
        y = -1.043 + j * 2.186
        box((0, y, z - 1.452), (6.373, 2.17, 2.81), "6d4134", 0.055)
        box((0, y, z - 0.191), (6.431, 2.155, 0.336), "walnut", 0.057)
        box((0, y, z - 0.086), (6.446, 2.17, 0.053), "brass", 0.023)
        box((0, y, z - 0.032), (6.411, 2.112, 0.071), "845743", 0.021)
        for s in [-1, 1]:
            cyl((3.059 * s, y + 0.89, z + 1.32), 0.045, 2.742, "gilt")
            ball((3.059 * s, y + 0.89, z + 2.659), 0.124, "brass")
    for j, (who, tag, c) in enumerate(
        [
            ("adam", "ADAM", "a42338"),
            ("hajime", "HAJIME", "714332"),
            ("minto", "MINTO", "619e27"),
            ("sumi", "SUMI", "3f4153"),
            ("naru", "NARU", "446082"),
            ("ageha", "AGEHA", "cd4576"),
        ]
    ):
        figure(who, (j % 3 - 1) * 1.947, -1.067 + j // 3 * 2.186, j // 3 * 2.482, tag, c)


if __name__ == "__main__":
    keys = [
        "sign-tonari",
        "sign-eden",
        "sign-minto",
        "sign-ageha",
        "sign-kanzaki",
        "sign-kuraudo",
        "city-1",
        "city-2",
        "city-3",
        "city-4",
        "figures",
    ]
    selected = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else ["all"]
    for name in keys if selected == ["all"] else selected:
        start(name)
        if name.startswith("city"):
            [osu, yuzu, tokyo, dubai][int(name[-1]) - 1]()
        else:
            globals()[name.split("-")[-1]]()
        end(name)
