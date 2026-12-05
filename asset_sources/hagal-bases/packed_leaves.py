"""Blender geometry shared by the editable project and the craft renders."""
import math
import random

import bpy

BOWLS = {
    "phunnel": ("01 ファンネル", "04 詰め方｜ファンネル", .98, 2.89, 6.40),
    "straight": ("02 ストレート", "05 詰め方｜ストレート", .002, 2.74, 7.13),
    "silicone": ("03 シリコン", "06 詰め方｜シリコン", .96, 3.14, 8.10),
}
PACKS = {
    "airy": ("ふんわり", .08, .42, 860, .26, .45),
    "normal": ("ノーマル", 0, .24, 1190, .22, .35),
    "firm": ("デンスパック", -.13, .12, 1890, .18, .28),
}
LEAF_COLORS = (
    (.079, .018, .009), (.112, .031, .017), (.159, .045, .024), (.194, .057, .029),
    (.129, .034, .015), (.249, .078, .039), (.038, .009, .004),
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
    wetness.outputs[0].default_value = .5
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
    coat.inputs[1].default_value = .42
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
            palette.inputs["Roughness"].default_value = .22 if index == 6 else .32 + (index % 3) * .065
            links.new(palette.outputs["Color"], shader.inputs["Base Color"])
            links.new(palette.outputs["Roughness"], shader.inputs["Roughness"])
            links.new(palette.outputs["Coat"], shader.inputs["Coat Weight"])
            shader.inputs["Specular IOR Level"].default_value = .28
            shader.inputs["Specular Tint"].default_value = (.84, .53, .33, 1)
            shader.inputs["Coat Tint"].default_value = (.91, .72, .57, 1)
            shader.inputs["Coat Roughness"].default_value = .29
            shader.inputs["Subsurface Weight"].default_value = .035

            texture = nodes.new("ShaderNodeTexNoise")
            texture.location = (-530, -135)
            texture.inputs["Scale"].default_value = 7
            texture.inputs["Detail"].default_value = 2.2
            uv = nodes.new("ShaderNodeTexCoord")
            uv.location = (-935, -135)
            grain = nodes.new("ShaderNodeVectorMath")
            grain.operation = "MULTIPLY"
            grain.location = (-750, -135)
            grain.inputs[1].default_value = (1.6, 13, 1)
            links.new(uv.outputs["UV"], grain.inputs[0])
            links.new(grain.outputs[0], texture.inputs["Vector"])
            bump = nodes.new("ShaderNodeBump")
            bump.location = (-290, -135)
            bump.inputs["Strength"].default_value = .24
            bump.inputs["Distance"].default_value = .020
            links.new(texture.outputs["Fac"], bump.inputs["Height"])
            links.new(bump.outputs[0], shader.inputs["Normal"])
        materials.append(material)
    return materials


def leaf_bed(collection, name, inner, outer, height, lift, count, width, length, materials):
    rng = random.Random(139)
    vertices, faces, tones, uv = [], [], [], []
    sides = 96
    margin = outer - inner

    def mound(x, y):
        first = math.sin(x * 4 + y * 2.5)
        second = math.cos(y * 4.6 - x * 1.8)
        return lift * (.32 * first + .20 * second)

    def point():
        angle = rng.random() * math.tau
        radius = math.sqrt(rng.uniform(inner * inner, outer * outer))
        return radius * math.cos(angle), radius * math.sin(angle)

    # Keep the syrup just below the visible ribbons. Low areas catch light between the leaves.
    for index in range(4):
        radius = inner + margin * index / 3
        for step in range(sides):
            angle = step * math.tau / sides
            x, y = radius * math.cos(angle), radius * math.sin(angle)
            vertices.append((x, y, height - .10 - lift * .32 + mound(x, y)))
            uv.append((x * .22, y * .22))
    for ring in range(3):
        for step in range(sides):
            nxt = (step + 1) % sides
            faces.append((ring * sides + step, (ring + 1) * sides + step,
                          (ring + 1) * sides + nxt, ring * sides + nxt))
            tones.append(6)

    clusters = [point() for _ in range(max(20, count // 15))]
    rows, cols = 7, 4
    for _ in range(count):
        if rng.random() < .63:
            x, y = rng.choice(clusters)
            x += rng.gauss(0, margin * .125)
            y += rng.gauss(0, margin * .125)
        else:
            x, y = point()
        radius = max(math.hypot(x, y), .0001)
        scale = max(inner, min(outer, radius)) / radius
        x, y = x * scale, y * scale
        z = height + mound(x, y) + lift * rng.triangular(-.52, .44, .06)
        strip_length = length * rng.uniform(.60, 1.80)
        strip_width = width * rng.uniform(.27, 1.06)
        angle = rng.random() * math.tau
        dx, dy = math.cos(angle), math.sin(angle)
        ruffle = rng.uniform(.36, 1.12)
        phase = rng.random() * math.tau
        tone = rng.choices(range(6), [12, 18, 29, 21, 18, 9])[0]
        tex_x, tex_y = rng.random() * 11, rng.random() * 11
        start = len(vertices)
        for row in range(rows):
            t = row / (rows - 1)
            bend = .32 * math.sin(math.tau * t + phase)
            cut = .45 + .40 * math.sin(math.pi * t) + rng.uniform(-.13, .19)
            for col in range(cols):
                across = col / (cols - 1) * 2 - 1
                along = (t - .5) * strip_length
                wiggle = strip_width * (bend + across * cut * .55)
                nx, ny = x + dx * along - dy * wiggle, y + dy * along + dx * wiggle
                radius = max(math.hypot(nx, ny), .0001)
                fit = max(inner, min(outer + .033, radius)) / radius
                curl = .15 * math.sin(t * 4.2 + phase) * across + .13 * across ** 2
                fold = .28 * math.sin(t * 7.0 + phase) + .11 * math.cos(t * 15 + phase)
                vertices.append((nx * fit, ny * fit, z + strip_width * ruffle * (fold + curl)))
                uv.append((t + tex_x, across * .5 + tex_y))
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
