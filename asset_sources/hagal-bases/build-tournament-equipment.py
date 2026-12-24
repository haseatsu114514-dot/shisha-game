"""Blender scenes for the competition stand, shop finishes, and craft coals."""

import itertools
import math
import runpy
import sys
from pathlib import Path

import bpy
from mathutils import Vector

hmd = runpy.run_path(str(Path(__file__).with_name("build-heat-management.py")))
turn, material, strip_light = (hmd[name] for name in ("turn", "material", "strip_light"))
TAU = math.tau


def studio(name, center, scale, angle, resolution=(512, 512)):
    scene = bpy.data.scenes.new(name)
    bpy.context.window.scene = scene
    scene.world = hmd["equipment_world"]()
    camera = bpy.data.objects.new(name + "｜カメラ", bpy.data.cameras.new(name))
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = scale
    target = Vector(center)
    camera.location = target + Vector((0.22, -1, angle)).normalized() * scale * 1.8
    camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera
    for x, y, z, w, height, power in (
        (-0.72, -0.75, 0.64, 0.44, 1, 12),
        (0.68, -0.45, 0.35, 0.19, 0.92, 7),
        (0.28, 0.54, 0.91, 0.6, 0.45, 14),
    ):
        pos = target + Vector((x, y, z)) * scale
        strip_light(scene, "撮影用ソフトボックス", pos, center, w * scale, height * scale, power * scale**2)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_x, scene.render.resolution_y = resolution
    if "炭" not in name:
        hmd["metal_render"](scene)
    return scene


def part_group(scene, name):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    return group


def band(name, radius, z, thickness, height, group, mat):
    return turn(
        name,
        [
            (radius - thickness, z),
            (radius, z),
            (radius + 0.018, z + 0.03),
            (radius, z + height),
            (radius - thickness, z + height),
        ],
        group,
        mat,
    )


def crown_mark(group, trim):
    for outline, width in hmd["CROWN_EMBLEM"]:
        curve = bpy.data.curves.new("冠の刻印", "CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth, curve.bevel_resolution = width, 3
        line = curve.splines.new("POLY")
        line.points.add(len(outline) - 1)
        for point, (x, z) in zip(line.points, outline):
            angle = hmd["TANUKI_FRONT"] + x / 4.56
            point.co = (3.83 * math.cos(angle), 3.83 * math.sin(angle), 3.19 + z, 1)
        curve.materials.append(trim)
        group.objects.link(bpy.data.objects.new("冠の刻印", curve))


def shop_finish(key, name, source_name, metal, trim):
    if name in bpy.data.scenes:
        return bpy.data.scenes[name]
    base = bpy.data.scenes[source_name]
    sleeve = source_name.startswith("08 ")
    scene = studio(
        name,
        (1.64, 0, 2.83) if sleeve else (0.68, 0, 1.49),
        base.camera.data.ortho_scale,
        0.57 if sleeve else 0.78,
    )
    group = part_group(scene, name + "・部品")
    for original in base.collection.children[0].objects:
        if key == "crown_lid" and original.name.startswith("たぬき印"):
            continue
        obj = original.copy()
        group.objects.link(obj)
        if obj.active_material.node_tree.nodes.get("Principled BSDF").inputs["Metallic"].default_value > 0.5:
            obj.material_slots[0].link = "OBJECT"
            obj.material_slots[0].material = trim if "プレート" in original.name else metal
    if key == "winkwink_hagal":
        enamel = material("七宝｜夜藍", (0.024, 0.068, 0.101), 0.73, 0.26, 0)
        band("紺七宝の帯", 3.833, 0.57, 0.045, 0.34, group, enamel)
        for z in (0.53, 0.92):
            band("帯の金線", 3.848, z, 0.06, 0.055, group, trim)
        for i in range(16):
            a = i * TAU / 16
            tile = hmd["rounded_block"](
                "菱形象嵌",
                (3.85 * math.cos(a), 3.85 * math.sin(a), 0.76),
                (0.04, 0.19, 0.19),
                0.021,
                group,
                trim,
            )
            tile.rotation_euler = (math.pi / 4, 0, a)
    elif key == "crown_lid":
        crown_mark(group, trim)
        for z in (.55, .76):
            band("金環", 3.84, z, .055, .07, group, trim)
    else:
        band("下胴の縁", 3.744, 0.62, 0.12, 0.095, group, trim)
        band("蓋の縁", 3.636, 2.12, 0.06, 0.073, group, trim)
    return scene


def hmd_finishes(gold, steel):
    blue = material("群青の陽極酸化仕上げ", (0.11, 0.24, 0.34), 0.81, 0.265, 0.002)
    brass = material("金環の黄銅", (.78, .38, .075), .91, .265, .001)
    rim = material("金環の磨き縁", (.98, .76, .37), .87, .21, .001)
    jade = material("極光の青緑", (.048, .42, .44), .78, .31, .002)
    satin = material("試作機の梨地", (.63, .72, .84), .74, .35, .002)
    for key, name, base, metal, trim in (
        ("winkwink_hagal", "14 ビッグタヌキッシュ｜金七宝", "08 タヌキッシュ｜単体", gold, gold),
        ("lotos_plus", "15 ロートスプラス｜群青金縁", "10 ロートス｜単体", blue, gold),
        ("crown_lid", "19 金環リッド", "08 タヌキッシュ｜単体", brass, rim),
        ("aurora_lotos", "20 極光ロートス", "10 ロートス｜単体", jade, steel),
        ("dr_kemuri_proto_hmd", "21 博士の試作HMD", "10 ロートス｜単体", satin, steel),
    ):
        yield key, shop_finish(key, name, base, metal, trim)


def clear_glass():
    name = "大会台｜無色のガラス"
    if glass := bpy.data.materials.get(name):
        return glass
    glass = bpy.data.materials.new(name)
    glass.use_nodes = True
    glass.diffuse_color = (0.94, 0.94, 0.94, 0.18)
    nodes, links = glass.node_tree.nodes, glass.node_tree.links
    nodes.remove(nodes.get("Principled BSDF"))
    dielectric = nodes.new("ShaderNodeBsdfGlass")
    dielectric.inputs["Color"].default_value = (0.995, 0.995, 0.995, 1)
    dielectric.inputs["IOR"].default_value = 1.50
    dielectric.inputs["Roughness"].default_value = 0.044
    links.new(dielectric.outputs[0], nodes.get("Material Output").inputs["Surface"])
    return glass


def glass_render(scene):
    # Transmitted rays keep the game's backdrop visible in the transparent sprite.
    scene.cycles.film_transparent_glass = True
    scene.cycles.film_transparent_roughness = 0.115
    scene.cycles.samples = 144
    world_name = "大会台の撮影室｜無彩色の映り込み"
    world = bpy.data.worlds.get(world_name)
    if world is None:
        world = hmd["equipment_world"]().copy()
        world.name = world_name
        nodes, links = world.node_tree.nodes, world.node_tree.links
        background = nodes.get("Background").inputs["Color"]
        neutral = nodes.new("ShaderNodeRGBToBW")
        links.new(background.links[0].from_socket, neutral.inputs["Color"])
        links.new(neutral.outputs[0], background)
    scene.world = world
    strip_light(scene, "ガラスの窓の反射", (-12, -9, 17), (0, 0, 12), 3.3, 21, 1750)
    strip_light(scene, "ガラスの背の反射", (8, 7, 15), (0, 0, 9), 3.7, 14, 1550)


def tournament_stand(gold, steel):
    scene = studio("16 大会公式モデル", (0, 0, 31), 69, 0.13, (480, 900))
    glass_render(scene)
    base = part_group(scene, "大会台｜金彩のガラス")
    stem = part_group(scene, "大会台｜ステム")
    tray = part_group(scene, "大会台｜受け皿")
    profile = [
        (8.4, 0.1),
        (9.2, 0.38),
        (9.6, 0.8),
        (9.55, 1.4),
        (9.15, 2.1),
        (8.35, 2.65),
        (7.35, 3.65),
        (6.55, 5.35),
        (6.12, 8.2),
        (5.95, 10.9),
        (5.5, 13.1),
        (4.7, 15),
        (3.1, 17.35),
        (2.62, 18.8),
        (2.57, 21.4),
        (2.85, 21.65),
    ]
    turn(
        "ベル形の厚いガラス",
        [(0.002, 0.1)]
        + profile
        + [
            (2.39, 21.65),
            (2.32, 19.1),
            (2.78, 17.3),
            (4.32, 14.8),
            (5.59, 10.7),
            (5.93, 6),
            (7.02, 3.45),
            (8.15, 1.16),
            (0.002, 1.16),
        ],
        base,
        clear_glass(),
    )

    def outer(z):
        for (r0, z0), (r1, z1) in itertools.pairwise(profile):
            if z <= z1:
                return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
        return profile[-1][0]

    for z in (0.87, 1.64):
        band("台座の金線", outer(z) + 0.07, z, 0.11, 0.15, base, gold)
    for j in range(2):
        curve = bpy.data.curves.new("煙の曲線", "CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth, curve.bevel_resolution = 0.115, 3
        spline = curve.splines.new("POLY")
        spline.points.add(139)
        for i, p in enumerate(spline.points):
            t = i / 139
            z = 2.48 + 15.9 * t
            a = TAU * (t * 1.15 + j * 0.48 + 0.16 * math.sin(t * TAU))
            r = outer(z) + 0.04
            p.co = (r * math.cos(a), r * math.sin(a), z, 1)
            p.radius = 0.22 + 0.78 * math.sin(t * math.pi) ** 0.5
        obj = bpy.data.objects.new("ガラスの金彩", curve)
        base.objects.link(obj)
        curve.materials.append(gold)
    black = material("大会台｜黒漆", (0.022, 0.021, 0.024), 0.68, 0.19, 0)
    turn(
        "取り外せる側面ポートのハブ",
        [
            (0.002, 24.35),
            (2.72, 24.35),
            (2.91, 24.68),
            (3.23, 25.12),
            (3.18, 26.1),
            (2.26, 26.67),
            (2.19, 27.35),
            (2.67, 28.1),
            (2.58, 29.1),
            (1.38, 30.5),
            (0.002, 30.5),
        ],
        stem,
        steel,
    )
    turn(
        "黒い口金",
        [(2.55, 21.3), (2.96, 21.3), (3.01, 21.52), (2.99, 24.60), (2.87, 24.70), (2.54, 24.70)],
        base,
        black,
    )
    for z in (21.64, 23.65, 24.40):
        band("口金の象嵌", 3.04, z, 0.12, 0.09, base, gold)
    turn("水中の管", [(0.47, 2.38), (0.67, 2.38), (0.69, 22), (0.47, 22)], stem, steel)
    for name, side, length in (("ホース差し口", 1, 3.6), ("排気弁", -1, 2.55)):
        port = turn(
            name,
            [
                (0.55, 0),
                (0.94, 0),
                (0.89, length - 0.36),
                (1.02, length - 0.28),
                (0.97, length),
                (0.59, length),
            ],
            stem,
            steel,
        )
        port.rotation_euler.y = side * 0.67
        port.location = (side * 1.91, -0.17, 27.53)
    turn(
        "銀のステムと菱形の節",
        [
            (0.002, 29.8),
            (1.59, 29.8),
            (1.05, 32.3),
            (0.91, 34.5),
            (1.82, 34.95),
            (1.9, 35.45),
            (1.12, 36.1),
            (1.06, 37.0),
            (2.28, 39),
            (1.11, 40.8),
            (1.03, 41.6),
            (1.82, 41.9),
            (1.8, 42.62),
            (1.04, 43.22),
            (0.8, 46.5),
            (1.5, 47.55),
            (1.43, 48.2),
            (1.1, 48.78),
            (2.21, 51),
            (2.43, 51.4),
            (1.11, 52.1),
            (1.06, 54.2),
            (1.54, 54.5),
            (1.50, 55.35),
            (0.94, 55.72),
            (0.78, 57.85),
            (0.002, 57.85),
        ],
        stem,
        steel,
    )
    turn(
        "浅い受け皿",
        [
            (1.0, 51.65),
            (3.86, 51.7),
            (5.5, 52.05),
            (8.4, 53.08),
            (9.40, 54.0),
            (9.46, 54.21),
            (9.19, 54.29),
            (8.21, 53.62),
            (5.22, 52.59),
            (1.0, 52.37),
        ],
        tray,
        steel,
    )
    band("受け皿の細い金縁", 9.45, 54.04, 0.20, 0.12, tray, gold)
    return scene, base, stem, tray


def charcoal_material(state):
    mat = material("ヤシ殻炭｜" + state, (0.015, 0.015, 0.016), 0, 0.92, 0)
    mat.use_fake_user = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Specular IOR Level"].default_value = 0.16
    coords = nodes.new("ShaderNodeTexCoord").outputs["Generated"]

    def noise(scale, detail, label):
        tex = nodes.new("ShaderNodeTexNoise")
        tex.label = label
        tex.inputs["Scale"].default_value = scale
        tex.inputs["Detail"].default_value = detail
        links.new(coords, tex.inputs["Vector"])
        return tex.outputs["Fac"]

    def math_node(op, left, right):
        node = nodes.new("ShaderNodeMath")
        node.operation = op
        for socket, value in zip(node.inputs, (left, right)):
            if isinstance(value, (int, float)):
                socket.default_value = value
            else:
                links.new(value, socket)
        return node.outputs[0]

    def color_ramp(source, points):
        node = nodes.new("ShaderNodeValToRGB")
        stops = node.color_ramp.elements
        for i, (pos, color) in enumerate(points):
            stop = stops[0] if i == 0 else stops[-1] if i == len(points) - 1 else stops.new(pos)
            stop.position, stop.color = pos, (*color, 1)
        links.new(source, node.inputs[0])
        return node.outputs[0]

    pores = noise(66, 3.5, "細かい炭粉と圧縮面の小孔")
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.34
    bump.inputs["Distance"].default_value = 0.011
    links.new(pores, bump.inputs["Height"])
    links.new(bump.outputs[0], bsdf.inputs["Normal"])
    dark = [(0.28, (0.006, 0.0065, 0.007)), (0.52, (0.014, 0.014, 0.015)), (0.72, (0.023, 0.023, 0.024))]
    ash = [(0.38, (0.020, 0.019, 0.018)), (0.51, (0.145, 0.135, 0.12)), (0.64, (0.40, 0.395, 0.37))]
    white_ash = [(0.25, (0.20, 0.195, 0.183)), (0.52, (0.385, 0.37, 0.35)), (0.74, (0.55, 0.54, 0.51))]
    if state == "cold":
        links.new(color_ramp(pores, dark), bsdf.inputs["Base Color"])
        return mat

    if state == "glowing":
        bsdf.inputs["Specular IOR Level"].default_value = 0.035
        # Hot fissures break through the cooler, powdery skin. The bottom stays hottest.
        coarse = noise(4.7, 5, "熱が通った炭と黒皮のむら")
        aggregate = noise(19, 3, "炭粉の集まり")

        def weighted(a, b, share):
            return math_node("ADD", math_node("MULTIPLY", a, share), math_node("MULTIPLY", b, 1 - share))

        texture = weighted(weighted(coarse, aggregate, 0.72), pores, 0.8)
        warp = nodes.new("ShaderNodeTexNoise")
        warp.inputs["Scale"].default_value = 3.8
        links.new(coords, warp.inputs["Vector"])
        drift = nodes.new("ShaderNodeVectorMath")
        drift.operation = "SCALE"
        drift.inputs["Scale"].default_value = 0.28
        links.new(warp.outputs["Color"], drift.inputs[0])
        domain = nodes.new("ShaderNodeVectorMath")
        domain.operation = "ADD"
        links.new(coords, domain.inputs[0])
        links.new(drift.outputs[0], domain.inputs[1])
        cracks = nodes.new("ShaderNodeTexVoronoi")
        cracks.feature = "DISTANCE_TO_EDGE"
        cracks.inputs["Scale"].default_value = 3.1
        links.new(domain.outputs[0], cracks.inputs["Vector"])
        fissure = color_ramp(cracks.outputs["Distance"], [(0, (1, 1, 1)), (0.022, (0, 0, 0))])
        # Short, interrupted fissures; a compressed briquette retains broad intact faces.
        broken = color_ramp(aggregate, [(0.42, (0, 0, 0)), (0.53, (0.3, 0.3, 0.3)), (0.63, (1, 1, 1))])
        fissure = math_node("MULTIPLY", fissure, broken)
        split = nodes.new("ShaderNodeSeparateXYZ")
        links.new(coords, split.inputs[0])
        normal = nodes.new("ShaderNodeSeparateXYZ")
        links.new(nodes.new("ShaderNodeNewGeometry").outputs["Normal"], normal.inputs[0])
        lower = math_node("SUBTRACT", 1, split.outputs["Z"])
        warmth = math_node("ADD", texture, math_node("MULTIPLY", lower, 0.12))
        warmth = math_node("SUBTRACT", warmth, math_node("MULTIPLY", normal.outputs["Z"], 0.062))
        warmth = math_node("ADD", warmth, math_node("MULTIPLY", fissure, 0.10))
        ember = color_ramp(
            warmth,
            [
                (0.24, (0.043, 0.0007, 0.0002)),
                (0.39, (0.17, 0.002, 0.0004)),
                (0.52, (0.50, 0.012, 0.0008)),
                (0.65, (1.25, 0.082, 0.002)),
                (0.79, (2.5, 0.36, 0.016)),
            ],
        )
        ash_dust = color_ramp(
            weighted(coarse, pores, 0.40),
            [(0.30, (0.77, 0.77, 0.77)), (0.44, (0.18, 0.18, 0.18)), (0.54, (0, 0, 0))],
        )
        uncovered = math_node("SUBTRACT", 1, ash_dust)
        links.new(ember, bsdf.inputs["Emission Color"])
        links.new(math_node("MULTIPLY", uncovered, 1.17), bsdf.inputs["Emission Strength"])
        skin = color_ramp(
            texture,
            [(0.24, (0.038, 0.029, 0.027)), (0.37, (0.018, 0.012, 0.011)), (0.56, (0.006, 0.004, 0.003))],
        )
        links.new(skin, bsdf.inputs["Base Color"])
        return mat

    # Two coordinates near the boundary identify an edge of the pressed block.
    centered = nodes.new("ShaderNodeVectorMath")
    centered.operation = "SUBTRACT"
    links.new(coords, centered.inputs[0])
    centered.inputs[1].default_value = (0.5, 0.5, 0.5)
    absolute = nodes.new("ShaderNodeVectorMath")
    absolute.operation = "ABSOLUTE"
    links.new(centered.outputs[0], absolute.inputs[0])
    xyz = nodes.new("ShaderNodeSeparateXYZ")
    links.new(absolute.outputs[0], xyz.inputs[0])
    x, y, z = xyz.outputs
    near_edge = math_node(
        "MAXIMUM", math_node("MINIMUM", x, y), math_node("MINIMUM", math_node("MAXIMUM", x, y), z)
    )
    variation = noise(8.2, 5, "局所的な灰の剥がれ")
    shifted = math_node("ADD", near_edge, math_node("MULTIPLY", math_node("SUBTRACT", variation, 0.5), 0.32))
    pos = nodes.new("ShaderNodeSeparateXYZ")
    links.new(coords, pos.inputs[0])
    # On the burner the lower faces glow first. Ash gathers on the broad top face.
    lower = math_node("SUBTRACT", 1, pos.outputs["Z"])
    strength = math_node("ADD", shifted, math_node("MULTIPLY", lower, 0.16 if state == "red" else 0.092))
    limits = {"red": (0.29, 0.59), "just": (0.45, 0.565), "white": (0.55, 0.64)}
    start, end = limits[state]
    emissive = color_ramp(
        strength, [(start, (0, 0, 0)), ((start + end) / 2, (0.32, 0.016, 0.002)), (end, (1, 0.14, 0.009))]
    )
    links.new(emissive, bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = {"red": 1.70, "just": 1.35, "white": 0.43}[state]
    deposits = math_node("ADD", math_node("MULTIPLY", pores, 0.55), math_node("MULTIPLY", variation, 0.45))
    face = color_ramp(deposits, {"red": dark, "just": ash, "white": white_ash}[state])
    # Dark exposed carbon under the ember glow breaks up the powdery ash at the rim.
    mix = nodes.new("ShaderNodeMixRGB")
    links.new(color_ramp(strength, [(start, (0, 0, 0)), (end, (0.94, 0.94, 0.94))]), mix.inputs[0])
    links.new(face, mix.inputs[1])
    mix.inputs[2].default_value = (0.023, 0.012, 0.009, 1)
    links.new(mix.outputs[0], bsdf.inputs["Base Color"])
    return mat


def coal_studio(name, height, materials):
    scene = studio(name, (0, 0, 0), 4.05, 0.65)
    group = part_group(scene, name + "・炭")
    obj = hmd["rounded_block"](
        "圧縮した角炭", (0, 0, 0), (2.5, 2.5, height), 0.075, group, materials["cold"], -0.26
    )
    bevel = obj.modifiers[0]
    bevel.segments = 5
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    obj.modifiers.clear()
    sub = obj.modifiers.new("表面の分割", "SUBSURF")
    sub.subdivision_type = "SIMPLE"
    sub.levels = sub.render_levels = 4
    pits = bpy.data.textures.new(name + "｜成形面の凹凸", type="CLOUDS")
    pits.noise_scale = 0.13
    disp = obj.modifiers.new("炭の小さな欠け", "DISPLACE")
    disp.texture, disp.strength = pits, 0.028
    return scene


def starter_silicone():
    bowl = next(o for o in bpy.data.scenes["03 シリコン"].objects if o.type == "MESH")
    mat = bowl.active_material
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    if nodes.get("使い込んだシリコンの擦れ"):
        return
    bsdf = nodes.get("Principled BSDF")
    original = bsdf.inputs["Base Color"].links[0].from_socket
    grain = nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 14
    grain.inputs["Detail"].default_value = 4
    level = nodes.new("ShaderNodeValToRGB")
    level.color_ramp.elements[0].position = 0.49
    level.color_ramp.elements[1].position = 0.72
    level.color_ramp.elements[1].color = (0.16, 0.16, 0.16, 1)
    links.new(grain.outputs["Fac"], level.inputs[0])
    mix = nodes.new("ShaderNodeMixRGB")
    mix.name = "使い込んだシリコンの擦れ"
    mix.inputs[2].default_value = (0.11, 0.094, 0.081, 1)
    links.new(level.outputs[0], mix.inputs[0])
    links.new(original, mix.inputs[1])
    links.new(mix.outputs[0], bsdf.inputs["Base Color"])


def main(out):
    out.mkdir(parents=True, exist_ok=True)
    gold = material("大会の金象嵌", (0.70, 0.39, 0.095), 0.88, 0.29, 0.001)
    steel = material("大会台の磨き銀", (0.67, 0.69, 0.71), 0.94, 0.285, 0.001)
    starter_silicone()
    jobs = list(hmd_finishes(gold, steel))
    stand_name = "16 大会公式モデル"
    if stand_name in bpy.data.scenes:
        stand = bpy.data.scenes[stand_name]
        groups = list(stand.collection.children)
    else:
        stand, *groups = tournament_stand(gold, steel)
    jobs.append(("shisha_tournament", stand))
    for key, group, center, scale in zip(("base", "stem", "tray"), groups, (12.35, 30.2, 53.0), (28, 61, 21.5)):
        name = "大会台部品｜" + key
        if name in bpy.data.scenes:
            part = bpy.data.scenes[name]
        else:
            part = studio(name, (0, 0, center), scale, 0.13)
            part.collection.children.link(group)
            if key == "base":
                glass_render(part)
        jobs.append(("tournament_" + key, part))
    materials = {
        key: charcoal_material(key)
        if "ヤシ殻炭｜" + key not in bpy.data.materials
        else bpy.data.materials["ヤシ殻炭｜" + key]
        for key in ("cold", "red", "glowing", "just", "white")
    }
    coals = []
    for key, name, height in (("flat", "17 フラット炭", 1.5), ("cube", "18 キューブ炭", 2.5)):
        scene = bpy.data.scenes.get(name) or coal_studio(name, height, materials)
        coals.append((key, scene))
    bpy.context.window.scene = stand
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "大会と制作機材.blend"), compress=True)

    def render(key, scene):
        scene.render.filepath = str(out / (key + ".png"))
        bpy.ops.render.render(write_still=True, scene=scene.name)

    render("bowl_empty_silicone", bpy.data.scenes["03 シリコン"])
    pack = bpy.data.scenes["06 詰め方｜シリコン"]
    for key, label in (("airy", "ふんわり"), ("normal", "ノーマル"), ("firm", "デンスパック")):
        for layer in pack.view_layers:
            layer.use = layer.name == label
        render("bowl_packed_" + key, pack)
    for key, scene in jobs:
        render(key, scene)
    for shape, scene in coals:
        obj = next(o for o in scene.objects if o.type == "MESH")
        for stage, mat in materials.items():
            obj.active_material = mat
            render(shape + "_" + stage, scene)


if __name__ == "__main__":
    main(Path(sys.argv[sys.argv.index("--") + 1]).resolve())
