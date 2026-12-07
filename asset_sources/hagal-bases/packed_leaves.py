"""Blender geometry shared by the editable project and the craft renders."""
import math
import random

import bpy
from mathutils import Vector, noise

BOWLS = {
    "phunnel": ("01 ファンネル", "04 詰め方｜ファンネル", .98, 2.89, 6.40),
    "straight": ("02 ストレート", "05 詰め方｜ストレート", .002, 2.74, 7.13),
    "silicone": ("03 シリコン", "06 詰め方｜シリコン", .96, 3.14, 8.10),
}
PACKS = {
    "airy": ("ふんわり", .09, .48, 145, .17, .34),
    "normal": ("ノーマル", .01, .32, 165, .15, .28),
    "firm": ("デンスパック", -.13, .22, 120, .12, .21),
}
LEAF_COLORS = (
    (.228, .016, .007), (.197, .012, .005), (.264, .022, .009), (.306, .027, .009),
    (.251, .032, .011), (.354, .054, .017), (.209, .015, .005),
)
LEAF_GROUP = "刻み葉｜共通の色・湿り気"


def leaf_controls():
    group = bpy.data.node_groups.new(LEAF_GROUP, "ShaderNodeTree")
    for name, direction, kind in [
        ("Color", "INPUT", "NodeSocketColor"),
        ("Roughness", "INPUT", "NodeSocketFloat"),
        ("Color", "OUTPUT", "NodeSocketColor"),
        ("Roughness", "OUTPUT", "NodeSocketFloat"),
        ("Coat", "OUTPUT", "NodeSocketFloat"),
    ]:
        group.interface.new_socket(name=name, in_out=direction, socket_type=kind)
    nodes, links = group.nodes, group.links
    inputs = nodes.new("NodeGroupInput")
    inputs.location = (-480, 0)
    output = nodes.new("NodeGroupOutput")
    output.location = (260, 0)

    tint = nodes.new("ShaderNodeRGB")
    tint.label = "葉の色"
    tint.location = (-480, 220)
    tint.outputs[0].default_value = (1, 1, 1, 1)
    multiply = nodes.new("ShaderNodeMixRGB")
    multiply.blend_type = "MULTIPLY"
    multiply.inputs[0].default_value = 1
    multiply.location = (-90, 190)
    links.new(inputs.outputs["Color"], multiply.inputs[1])
    links.new(tint.outputs[0], multiply.inputs[2])
    links.new(multiply.outputs[0], output.inputs["Color"])

    wetness = nodes.new("ShaderNodeValue")
    wetness.label = "湿り気（0〜1）"
    wetness.location = (-480, -145)
    wetness.outputs[0].default_value = .62
    subtract = nodes.new("ShaderNodeMath")
    subtract.operation = "SUBTRACT"
    subtract.inputs[0].default_value = .5
    subtract.location = (-260, -145)
    links.new(wetness.outputs[0], subtract.inputs[1])
    roughness = nodes.new("ShaderNodeMath")
    roughness.operation = "ADD"
    roughness.use_clamp = True
    roughness.location = (-45, -110)
    links.new(subtract.outputs[0], roughness.inputs[0])
    links.new(inputs.outputs["Roughness"], roughness.inputs[1])
    links.new(roughness.outputs[0], output.inputs["Roughness"])
    coat = nodes.new("ShaderNodeMath")
    coat.operation = "MULTIPLY"
    coat.inputs[1].default_value = .45
    coat.location = (-70, -290)
    links.new(wetness.outputs[0], coat.inputs[0])
    links.new(coat.outputs[0], output.inputs["Coat"])
    return group


def leaf_materials():
    existing = bpy.data.node_groups.get(LEAF_GROUP)
    group = existing if existing else leaf_controls()
    materials = []
    for index, color in enumerate(LEAF_COLORS):
        name = f"刻み葉｜{index + 1:02d}"
        material = bpy.data.materials.get(name)
        if not material:
            material = bpy.data.materials.new(name)
            material.diffuse_color = (*color, 1)
            material.use_nodes = True
            nodes = material.node_tree.nodes
            links = material.node_tree.links
            shader = nodes.get("Principled BSDF")
            palette = nodes.new("ShaderNodeGroup")
            palette.node_tree = group
            palette.label = "刻み葉｜共通の色・湿り気"
            palette.location = (-320, 185)
            palette.inputs["Color"].default_value = (*color, 1)
            palette.inputs["Roughness"].default_value = .275 if index == 6 else .345 + (index % 3) * .065
            links.new(palette.outputs["Roughness"], shader.inputs["Roughness"])
            links.new(palette.outputs["Coat"], shader.inputs["Coat Weight"])
            shader.inputs["Specular IOR Level"].default_value = .27
            shader.inputs["Coat Tint"].default_value = (1, .73, .53, 1)
            shader.inputs["Coat Roughness"].default_value = .26
            shader.inputs["Subsurface Weight"].default_value = .067
            shader.inputs["Subsurface Radius"].default_value = (1, .32, .20)
            shader.inputs["Subsurface Scale"].default_value = .16

            coords = nodes.new("ShaderNodeTexCoord")
            coords.location = (-925, -145)
            color_noise = nodes.new("ShaderNodeTexNoise")
            color_noise.location = (-725, -105)
            color_noise.inputs["Scale"].default_value = 12
            color_noise.inputs["Detail"].default_value = 3
            links.new(coords.outputs["Object"], color_noise.inputs["Vector"])
            shade = nodes.new("ShaderNodeMixRGB")
            shade.location = (-45, 150)
            shade.blend_type = "MULTIPLY"
            shade.inputs[2].default_value = (.56, .49, .45, 1)
            links.new(color_noise.outputs["Fac"], shade.inputs[0])
            links.new(palette.outputs["Color"], shade.inputs[1])
            links.new(shade.outputs[0], shader.inputs["Base Color"])

            texture = nodes.new("ShaderNodeTexNoise")
            texture.location = (-720, -440)
            texture.inputs["Scale"].default_value = 41
            texture.inputs["Detail"].default_value = 2.6
            links.new(coords.outputs["Object"], texture.inputs["Vector"])
            bump = nodes.new("ShaderNodeBump")
            bump.location = (-305, -320)
            bump.inputs["Strength"].default_value = .32
            bump.inputs["Distance"].default_value = .024
            links.new(texture.outputs["Fac"], bump.inputs["Height"])
            links.new(bump.outputs[0], shader.inputs["Normal"])
        materials.append(material)
    return materials


def leaf_bed(collection, name, inner, outer, height, lift, count, width, length, materials):
    rng = random.Random(139)
    vertices, faces, tones, uv = [], [], [], []
    # A connected, crumpled mat supports the saturated surface. Only a few leaf folds
    # sit over it, so even the airy pack reads as wet clumps instead of loose chips.
    sides, rings = 240, 48
    margin = outer - inner

    def sample(x, y, scale):
        return noise.noise_vector(Vector((x * scale, y * scale, 4.8)))[0]

    def upper_surface(x, y):
        broad = sample(x, y, 2.43)
        creases = sample(x + 1.87, y - 2.4, 10.0)
        specks = sample(x + .54, y + .67, 25.5)
        raised = .56 * broad + .31 * creases + .13 * specks
        return height - .09 + lift * raised

    def edge_radius(angle, t):
        nx, ny = math.cos(angle), math.sin(angle)
        warp = sample(nx, ny, 4.6)
        small_warp = sample(nx - .23, ny + .81, 16)
        rim_in = inner
        if inner > .01:
            rim_in += .14 + (.14 + lift * .20) * (.55 * warp + .45 * small_warp)
        rim_out = outer - .075 + (.13 + lift * .24) * (.60 * warp + .40 * small_warp)
        return rim_in + (rim_out - rim_in) * t

    for row in range(rings + 1):
        t = row / rings
        for step in range(sides):
            angle = step * math.tau / sides
            radius = edge_radius(angle, t)
            x, y = radius * math.cos(angle), radius * math.sin(angle)
            edge = (1 - min(1, (1 - t) * 17)) ** 1.45
            if inner > .01:
                edge += (1 - min(1, t * 16)) ** 1.5
            z = upper_surface(x, y) - .19 * edge
            vertices.append((x, y, z))
            uv.append((step / sides, t))
    for row in range(rings):
        for step in range(sides):
            nxt = (step + 1) % sides
            faces.append((row * sides + step, (row + 1) * sides + step,
                          (row + 1) * sides + nxt, row * sides + nxt))
            tones.append(6)

    rows, cols = 7, 4
    for _ in range(count):
        azimuth = rng.random() * math.tau
        position = math.sqrt(rng.uniform(inner * inner, outer * outer))
        r_min, r_max = edge_radius(azimuth, 0), edge_radius(azimuth, 1)
        position = max(r_min + .03, min(r_max - .04, position))
        x, y = position * math.cos(azimuth), position * math.sin(azimuth)
        direction = rng.random() * math.tau
        dx, dy = math.cos(direction), math.sin(direction)
        phase = rng.random() * math.tau
        strip_length = length * rng.uniform(.56, 1.64)
        strip_width = width * rng.uniform(.53, 1.44)
        tone = rng.choices(range(6), [21, 26, 29, 14, 17, 5])[0]
        start = len(vertices)
        for row in range(rows):
            t = row / (rows - 1)
            bend = .30 * math.sin(math.tau * t + phase)
            taper = .55 + .36 * math.sin(math.pi * t) + rng.uniform(-.09, .12)
            for col in range(cols):
                across = col / (cols - 1) * 2 - 1
                along = (t - .5) * strip_length
                side = strip_width * (bend + across * taper * .70)
                nx, ny = x + dx * along - dy * side, y + dy * along + dx * side
                radius = max(math.hypot(nx, ny), .0001)
                angle = math.atan2(ny, nx)
                low, high = edge_radius(angle, 0), edge_radius(angle, 1)
                fit = max(low, min(high + .03, radius)) / radius
                nx, ny = nx * fit, ny * fit
                crease = .40 * math.sin(t * 7 + phase) + .30 * math.sin(t * 9 + phase) * across
                z = upper_surface(nx, ny) + strip_width * crease - .017
                vertices.append((nx, ny, z))
                uv.append((t, across * .5 + .5))
        for row in range(rows - 1):
            for col in range(cols - 1):
                first = start + row * cols + col
                faces.append((first, first + cols, first + cols + 1, first + 1))
                tones.append(tone)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    item = bpy.data.objects.new(name, mesh)
    collection.objects.link(item)
    for material in materials:
        mesh.materials.append(material)
    uv_layer = mesh.uv_layers.new(name="葉の繊維")
    for polygon, tone in zip(mesh.polygons, tones):
        polygon.material_index = tone
        polygon.use_smooth = True
        for loop in polygon.loop_indices:
            uv_layer.data[loop].uv = uv[mesh.loops[loop].vertex_index]
    return item


def make_pack(collection, bowl, pack, materials):
    _, _, inner, outer, top = BOWLS[bowl]
    label, height, lift, count, width, length = PACKS[pack]
    return leaf_bed(collection, f"刻み葉｜{label}", inner, outer, top + height, lift,
                    count, width, length, materials)
