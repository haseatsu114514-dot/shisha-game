"""Build the chip bed and composite it over the original AXE RUSH plate in Blender 4.3."""
import argparse
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

W, H = 887, 1774
FOCAL, HORIZON = 980, 626
CAMERA_Z = 1.895
FRONT, BACK = 2.012, 6.05
rng = random.Random(2612)
rand = rng.uniform
pi = math.pi


def prop_object(name, data, collection):
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    return obj


def mesh_object(name, verts, faces, collection, material=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    if material:
        mesh.materials.append(material)
    return prop_object(name, mesh, collection)


def wood(name, colors, roughness=.81, across=500, board=False):
    # Local X follows the split fibre, even after scattering and twisting each chip.
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = roughness

    def add(kind, x, y):
        node = tree.nodes.new("ShaderNode" + kind)
        node.location = (x, y)
        return node

    link = tree.links.new
    coords = add("TexCoord", -1240, -40)
    scale = add("VectorMath", -1030, -40)
    scale.operation = 'MULTIPLY'
    scale.inputs[1].default_value = (3 if board else 18, across, across * .81)
    link(coords.outputs["Object"], scale.inputs[0])
    grain = add("TexNoise", -810, -40)
    grain.inputs['Scale'].default_value = 1
    grain.inputs['Detail'].default_value = 2.3
    grain.inputs['Roughness'].default_value = .58
    grain.inputs['Distortion'].default_value = .54 if board else .13
    link(scale.outputs[0], grain.inputs["Vector"])
    variation = add("ObjectInfo", -1070, 300)
    tint = add("ValToRGB", -810, 300)
    ramp = tint.color_ramp
    ramp.elements.remove(ramp.elements[1])
    for i, rgb in enumerate(colors):
        elem = ramp.elements.new(i / (len(colors) - 1)) if i else ramp.elements[0]
        elem.color = (*rgb, 1)
    link(grain.outputs["Fac"] if board else variation.outputs["Random"], tint.inputs[0])
    mix = add("MixRGB", -355, 305)
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = .85
    link(tint.outputs[0], mix.inputs[1])
    link(grain.outputs["Fac"], mix.inputs[2])
    link(mix.outputs[0], shader.inputs["Base Color"])
    bump = add("Bump", -355, -55)
    bump.inputs["Strength"].default_value = .29
    bump.inputs["Distance"].default_value = .0008
    link(grain.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs["Normal"], shader.inputs["Normal"])
    return material


def sliver(name, material, library, thin):
    # Both ends break independently along four grain lines. Top and underside
    # meet along a chipped rim, with a shallow twist and a bowed spine.
    n, m = (3, 2) if thin else (4, 4)
    verts, faces = [], []
    ends = [rand(-.16, .16) for _ in range(2)]
    taper = [rand(.14, 1.15) for _ in range(2)]
    curl = rand(-.003, .009)
    twist = rand(-.0034, .0034)
    for u in range(n + 1):
        t = u / n
        x = .106 * (t - .5)
        bend = .004 * math.sin(pi * t)
        width = rand(.82, 1.02)
        if u in (0, n):
            width *= taper[u == n]
        for v in range(m + 1):
            f = v / m - .5
            tip = u in (0, n)
            dx = (f * ends[u == n] + rand(-.09, .09)) * .106 if tip else rand(-.005, .005)
            y = .019 * width * f + bend
            z = curl * (2 * t - 1) ** 2 + twist * (2 * t - 1) * f + rand(-.00065, .00065)
            thick = (.00075 if tip else .00245) * (1 - .93 * abs(f))
            verts.extend([(x + dx, y, z + thick), (x + dx, y, z - thick)])
    step = 2 * (m + 1)
    for u in range(n):
        for v in range(m):
            a = step * u + v * 2
            b = a + step
            faces += [(a, b, b + 2, a + 2), (a + 1, a + 3, b + 3, b + 1)]
            for start, end, show in [(a, b, v == 0), (b, b + 2, u == n - 1),
                                     (b + 2, a + 2, v == m - 1), (a + 2, a, u == 0)]:
                if show:
                    faces.append((start, start + 1, end + 1, end))
    return mesh_object(name, verts, faces, library, material)


def scatter(collection, library, count, label, width, height):
    points, angles, scales = [], [], []
    for _ in range(count):
        y = rand(FRONT, BACK)
        x = rand(-1, 1) * half_width(y)
        az = rand(-pi, pi)
        length = rng.triangular(.45, 2.03, 1.15)
        if label == "Long shavings":
            length *= 1.44
        w = rand(*width)
        # A loose bed with small drifts at the skirting boards.
        bank = max(0, abs(x) - .85) * .07
        bank += max(0, y - 5.65) * .04
        bump = .005 * math.sin(y * 8 + 3 * math.sin(6 * x)) + .003 * math.sin(16 * x + y * 13)
        z = rand(*height) + bank + bump
        edge = min(.2, max(0, half_width(y) - abs(x)), y - FRONT, BACK - y)
        if edge < .046:
            # Settle along the fence and the sill, never through them.
            az = (pi / 2 if half_width(y) - abs(x) < min(y - FRONT, BACK - y) else 0) + rand(-.55, .55)
            az += rng.choice([0, pi])
        # Account for the chip's projected half-length as well as its centre.
        dx = abs(math.cos(az)) * length * .058 + .009 * w
        dy = abs(math.sin(az)) * length * .058 + .009 * w
        y = max(FRONT + dy, min(BACK - dy, y))
        limit = half_width(y) - dx
        x = max(-limit, min(limit, x))
        points.append((x, y, z))
        angles.append((rand(-.52, .52), rand(-.13, .13), az))
        scales.append((length, w, rand(.55, 1.22) * min(1, .38 + w)))
    obj = mesh_object(label, points, [], collection)
    group = bpy.data.node_groups.new(label, "GeometryNodeTree")
    obj.modifiers.new("Loose wood", 'NODES').node_group = group
    for direction in ('INPUT', 'OUTPUT'):
        group.interface.new_socket(name='Geometry', in_out=direction, socket_type='NodeSocketGeometry')

    def add(kind, x, y):
        node = group.nodes.new(kind)
        node.location = (x, y)
        return node

    link = group.links.new
    src = add("NodeGroupInput", -520, 420)
    dst = add("NodeGroupOutput", 230, 420)
    supply = add("GeometryNodeCollectionInfo", -520, 280)
    supply.inputs["Collection"].default_value = library
    supply.inputs["Separate Children"].default_value = True
    instance = add("GeometryNodeInstanceOnPoints", -50, 420)
    instance.inputs["Pick Instance"].default_value = True
    link(src.outputs[0], instance.inputs["Points"])
    link(supply.outputs[0], instance.inputs["Instance"])
    link(instance.outputs[0], dst.inputs[0])
    for kind, values, y in [('Rotation', angles, 40), ('Scale', scales, -145)]:
        attr = obj.data.attributes.new(kind, 'FLOAT_VECTOR', 'POINT')
        attr.data.foreach_set("vector", [v for row in values for v in row])
        read = add("GeometryNodeInputNamedAttribute", -370, y)
        read.data_type = "FLOAT_VECTOR"
        read.inputs["Name"].default_value = kind
        link(read.outputs["Attribute"], instance.inputs[kind])


def half_width(y):
    # Match the slight change in angle at the two foreground fence posts.
    return 1.05 + .034 * max(0, (3.85 - y) / 1.85)


def box(name, x, y, z, sx, sy, sz, material, collection, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    collection.objects.link(obj)
    bpy.context.scene.collection.objects.unlink(obj)
    if material:
        obj.data.materials.append(material)
    if bevel:
        mod = obj.modifiers.new("Worn edges", "BEVEL")
        mod.segments = 3
        mod.width = bevel
    return obj


def threshold(lane, split, bark):
    oak = wood("Worn oak", [(.12, .045, .019), (.29, .13, .044), (.43, .21, .089),
                             (.27, .12, .046), (.63, .39, .17)], across=82, board=True)
    box("Low oak stop", 0, FRONT - .034, .042, 2.18, .068, .084, oak, lane, .004)
    # A short falloff onto the existing boards, without relighting the plate.
    shadow = bpy.data.materials.new("Contact shadow")
    shadow.use_nodes = True
    tree = shadow.node_tree
    coords = tree.nodes.new('ShaderNodeTexCoord')
    coords.location = (-800, 0)
    split_xyz = tree.nodes.new('ShaderNodeSeparateXYZ')
    split_xyz.location = (-590, 0)
    gradient = tree.nodes.new('ShaderNodeValToRGB')
    gradient.location = (-405, 0)
    gradient.color_ramp.elements[0].color = (1, 1, 1, 1)
    gradient.color_ramp.elements[1].color = (.18, .13, .09, 1)
    blend = tree.nodes.new('ShaderNodeBsdfTransparent')
    blend.location = (0, 0)
    tree.nodes.remove(tree.nodes.get('Principled BSDF'))
    tree.links.new(coords.outputs['Generated'], split_xyz.inputs[0])
    tree.links.new(split_xyz.outputs[1], gradient.inputs[0])
    tree.links.new(gradient.outputs[0], blend.inputs[0])
    tree.links.new(blend.outputs[0], tree.nodes.get("Material Output").inputs[0])
    lip = FRONT - .068
    mesh_object("Shadow under oak", [(-1, lip-.038, 0), (1, lip-.038, 0), (1, lip, 0), (-1, lip, 0)],
                [(0, 1, 2, 3)], lane, shadow)
    iron = bpy.data.materials.new("Blackened iron")
    iron.use_nodes = True
    shader = iron.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Metallic"].default_value = .64
    shader.inputs["Base Color"].default_value = (.13, .082, .05, 1)
    for x in [-.75, -.24, .24, .75]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=.009, depth=.004,
                                            location=(x, FRONT - .039, .084))
        screw = bpy.context.object
        lane.objects.link(screw)
        scene = bpy.context.scene
        scene.collection.objects.unlink(screw)
        screw.name = "Screw"
        screw.data.materials.append(iron)
        mod = screw.modifiers.new("Rounded head", "BEVEL")
        mod.width = .0016
        mod.segments = 2
        slot = box("Slot", x, FRONT - .039, .086, .013, .002, .0006, bark, lane)
        slot.rotation_euler.z = rand(0, pi)
    for i in range(39):
        chip = sliver("Loose shavings", bark if i % 3 == 1 else split, lane, True)
        chip.location = (rand(-.91, .91), FRONT - rand(.001, .043), .085)
        chip.scale = (rng.triangular(.11, .78, .25), rand(.09, .46), .36)
        chip.rotation_euler.z = rand(-pi, pi)


def bed(scene):
    lane = bpy.data.collections.new("01 | Bed and retaining board")
    scene.collection.children.link(lane)
    pieces = bpy.data.collections.new("02 | Loose chips and straw")
    scene.collection.children.link(pieces)
    # Linear albedos. Keeping a variety of pale heartwood, honey and bark
    # prevents the warm lane lights from making the whole pile one colour.
    split = wood("Freshly split cedar", [(.20, .079, .025), (.47, .24, .094), (.60, .38, .20),
                                         (.73, .54, .32), (.83, .68, .49)])
    bark = wood("Cedar bark", [(.064, .022, .008), (.165, .062, .028), (.36, .17, .070)], across=310)
    straw = wood("Long fibres", [(.32, .15, .056), (.68, .44, .18), (.81, .68, .39)])
    base = wood("Packed wood dust", [(.16, .067, .03), (.22, .112, .055)], across=150)
    box("Packed lower layer", 0, (BACK + FRONT)/2, .015, 2.078, BACK - FRONT, .030, base, lane)
    for sign in [-1, 1]:
        wall = box("Fence | shadow only", 1.144 * sign, 4, .62, .08, 4.8, 1.24, bark, lane)
        wall.visible_camera = False
    wall = box("Backstop | shadow only", 0, 6.105, .6, 2.4, .09, 1.2, bark, lane)
    wall.visible_camera = False

    for label, count, width, height, palette in [
        ("Rough cut", 8900, (.8, 2.05), (.030, .042), [bark, split, bark, split, split]),
        ("Split chips", 7000, (.44, 1.30), (.043, .058), [split, split, split, bark]),
        ("Fine splinters", 3850, (.12, .49), (.055, .064), [straw, split, bark, split, straw]),
        ("Long shavings", 645, (.4, 1.38), (.057, .065), [split, bark, split, straw]),
    ]:
        library = bpy.data.collections.new("Profiles | " + label)
        for k in range(40):
            sliver(f"{label} {k:02d}", palette[k % len(palette)], library, label == "Fine splinters")
        scatter(pieces, library, count, label, width, height)
    threshold(lane, split, bark)


def studio(scene, source):
    rig = bpy.data.collections.new("03 | Matched camera and lamps")
    scene.collection.children.link(rig)
    camera = prop_object("Lane 02", bpy.data.cameras.new("Perspective"), rig)
    camera.location = (0, 0, CAMERA_Z)
    camera.rotation_euler = (pi/2, 0, 0)
    camera.data.sensor_fit = 'HORIZONTAL'
    camera.data.lens = camera.data.sensor_width * FOCAL / W
    camera.data.shift_y = (HORIZON - H/2) / W
    scene.camera = camera
    scene.world = bpy.data.worlds.new("Dim fill")
    scene.world.color = (.105, .085, .062)

    def lamp(name, position, target, size, energy, color, spread):
        data = bpy.data.lights.new(name, 'AREA')
        data.shape, data.size, data.energy, data.color = 'DISK', size, energy, color
        data.spread = math.radians(spread)
        light = prop_object(name, data, rig)
        light.location = position
        light.rotation_euler = (Vector(target) - Vector(position)).to_track_quat('-Z', 'Y').to_euler()

    lamp("Target pool", (.04, 5.35, 1.97), (0, 4.8, 0), .48, 16, (1, .62, .31), 65)
    lamp("Warm aisle", (-.55, 3.58, 2.40), (.04, 2.89, 0), .76, 34, (1, .65, .36), 77)
    lamp("Right bounce", (.82, 1.10, 1.1), (.12, 2.6, 0), .88, 15, (1, .58, .29), 132)
    plate = bpy.data.images.load(str(source))
    if plate.size[:] != (W, H):
        raise ValueError(f"Expected a {W} x {H} clean lane plate")
    plate.pack()
    plate.filepath = "//lane-clean.webp"
    plate.name = "Lane 02 | Clean plate"
    camera.data.show_background_images = True
    bg = camera.data.background_images.new()
    bg.image = plate
    bg.alpha = 1
    scene.use_nodes = True
    tree = scene.node_tree
    tree.nodes.clear()
    original = tree.nodes.new("CompositorNodeImage")
    original.image = plate
    original.location = (-560, 210)
    chips = tree.nodes.new("CompositorNodeRLayers")
    chips.location = (-560, -90)
    over = tree.nodes.new("CompositorNodeAlphaOver")
    over.location = (-150, 180)
    composite = tree.nodes.new("CompositorNodeComposite")
    composite.location = (95, 180)
    tree.links.new(original.outputs['Image'], over.inputs[1])
    # A small reconstruction filter matches the resolution of the painted plate.
    soften = tree.nodes.new('CompositorNodeBlur')
    soften.location = (-338, -85)
    soften.filter_type = 'GAUSS'
    soften.size_x = soften.size_y = 2
    tree.links.new(chips.outputs['Image'], soften.inputs[0])
    tree.links.new(soften.outputs[0], over.inputs[2])
    tree.links.new(over.outputs[0], composite.inputs['Image'])


def prepare_viewport(scene):
    # Keep the shadow casters out of the way when editing the pile in Solid view.
    for obj in scene.objects:
        if not obj.visible_camera or obj.name == "Shadow under oak":
            obj.display_type = 'WIRE'
    for mat in bpy.data.materials:
        if mat.use_nodes:
            ramp = next((n for n in mat.node_tree.nodes if n.type == 'VALTORGB'), None)
            if ramp:
                mat.diffuse_color = ramp.color_ramp.evaluate(.42)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                space = area.spaces.active
                space.region_3d.view_perspective = 'CAMERA'
                space.overlay.show_overlays = False
                space.shading.color_type = 'MATERIAL'
                space.shading.show_cavity = True


def main():
    args = argparse.ArgumentParser()
    args.add_argument('plate', type=Path)
    args.add_argument('output', type=Path)
    args.add_argument('--samples', type=int, default=64)
    args.add_argument('--blend', type=Path)
    opts = args.parse_args(sys.argv[sys.argv.index('--')+1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = opts.samples
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 1
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x, scene.render.resolution_y = W, H
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.quality = 94
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.dither_intensity = 0
    studio(scene, opts.plate.resolve())
    bed(scene)
    prepare_viewport(scene)
    if opts.blend:
        scene.render.filepath = '//lane.webp'
        bpy.ops.wm.save_as_mainfile(filepath=str(opts.blend.resolve()), compress=True)
    if opts.output.suffix == ".png":
        scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = str(opts.output.resolve())
    bpy.ops.render.render(write_still=True)
    if opts.output.suffix == ".png":
        scene.render.image_settings.file_format = 'WEBP'
        bpy.data.images['Render Result'].save_render(str(opts.output.resolve().with_suffix(".webp")), scene=scene)


if __name__ == "__main__":
    main()
