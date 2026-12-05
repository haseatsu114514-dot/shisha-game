"""Render the original camel rig for the Canvas race.

Run from the repository root with:
  blender -b -t 4 --python-exit-code 1 --python asset_sources/ch4-camel-race/render_blender_camel.py -- /tmp/camel
  magick montage /tmp/camel/frame-*.png -background none -geometry +0+0 -tile 4x4 -quality 88 remake/img/ui/camel_race/world/blender-camel.webp
The first two rows are idle and launch poses. The last two are the gallop loop.
"""

import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector


ANGLE = math.tau
SIDES = 16
FRAME_WIDTH = 320
FRAME_HEIGHT = 240


def surface(name, color, roughness=0.72):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    return mat


def make_mesh(name, vertices, faces, mat, subdivisions=0):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for polygon in data.polygons:
        polygon.use_smooth = True
    if subdivisions:
        subdivision = obj.modifiers.new("Smooth contours", "SUBSURF")
        subdivision.levels = subdivisions
        subdivision.render_levels = subdivisions
    return obj


def sphere(name, position, radii, material, parent=None, tilt=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, location=position)
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    obj.location = position
    obj.scale = radii
    obj.rotation_euler.y = tilt
    obj.data.materials.append(material)
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj


def rig_origin(name, parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    return obj


def sweep_vertices(controls):
    vertices = []
    for index, (x, y, z, width, depth) in enumerate(controls):
        position = Vector((x, y, z))
        tangent = Vector(controls[min(index + 1, len(controls) - 1)][:3]) - Vector(controls[max(0, index - 1)][:3])
        cross = tangent.normalized().cross(Vector((0, 1, 0)))
        for part in range(SIDES):
            angle = part * ANGLE / SIDES
            vertices.append(position + Vector((0, math.cos(angle) * width, 0)) + cross * (math.sin(angle) * depth))
    return vertices


def sweep(name, controls, material, parent, subdivisions=2):
    faces = [
        (ring * SIDES + side, ring * SIDES + (side + 1) % SIDES,
         (ring + 1) * SIDES + (side + 1) % SIDES, (ring + 1) * SIDES + side)
        for ring in range(len(controls) - 1) for side in range(SIDES)
    ]
    faces.extend([tuple(range(SIDES - 1, -1, -1)), tuple(range((len(controls) - 1) * SIDES, len(controls) * SIDES))])
    obj = make_mesh(name, sweep_vertices(controls), faces, material, subdivisions)
    obj.parent = parent
    return obj


def update_sweep(obj, controls):
    for vertex, coordinate in zip(obj.data.vertices, sweep_vertices(controls)):
        vertex.co = coordinate
    obj.data.update()


def light(name, position, target, power, color, size):
    data = bpy.data.lights.new(name, type="AREA")
    data.energy = power
    data.color = color
    data.shape = "DISK"
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = position
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def cloth_vertices(wave):
    vertices = []
    for row in range(9):
        depth = row / 8
        for col in range(13):
            along = col / 12
            x = -0.91 + along * 1.27
            y = -(0.28 + 0.23 * math.sin(depth * math.pi / 2))
            z = 2.02 + 0.20 * math.sin(along * math.pi * 0.85) - depth * (0.67 + along * 0.14)
            fanning = (1 - along) ** 2 * depth ** 2
            y -= (0.13 + 0.10 * math.sin(wave - along * 3)) * fanning
            z += (0.12 + 0.09 * math.cos(wave - along * 4)) * fanning
            y -= math.sin(along * math.tau * 1.6) * 0.018 * depth
            vertices.append((x, y, z))
    return vertices


def make_camel():
    fur = surface("Honey-brown short coat", (0.46, 0.161, 0.050))
    shadow_fur = surface("Coat on the far side", (0.30, 0.083, 0.024))
    light_fur = surface("Light muzzle and ears", (0.52, 0.219, 0.082))
    dark_fur = surface("Warm umber", (0.19, 0.060, 0.020))
    eye = surface("Eye and nostril", (0.032, 0.015, 0.010), 0.30)
    foot = surface("Broad padded feet", (0.22, 0.079, 0.033))
    cloth = surface("Racing cloth · color key", (0.012, 0.21, 0.90), 0.90)
    pale = surface("Sunlit edge of saddlecloth", (0.75, 0.55, 0.30), 0.95)

    shader = fur.node_tree.nodes.get("Principled BSDF")
    marbling = fur.node_tree.nodes.new("ShaderNodeTexNoise")
    marbling.inputs["Scale"].default_value = 4.5
    colors = fur.node_tree.nodes.new("ShaderNodeValToRGB")
    colors.color_ramp.elements[0].position = 0.24
    colors.color_ramp.elements[0].color = (0.22, 0.060, 0.016, 1)
    colors.color_ramp.elements[1].position = 0.78
    colors.color_ramp.elements[1].color = (0.54, 0.224, 0.077, 1)
    noise = fur.node_tree.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 51
    noise.inputs["Roughness"].default_value = 0.65
    bump = fur.node_tree.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.24
    bump.inputs["Distance"].default_value = 0.035
    fur.node_tree.links.new(marbling.outputs["Fac"], colors.inputs["Fac"])
    fur.node_tree.links.new(colors.outputs["Color"], shader.inputs["Base Color"])
    fur.node_tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    fur.node_tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])

    root = rig_origin("Upper body")
    sweep("Torso", [
        (-1.05, 0, 1.64, .09, .13), (-.91, 0, 1.67, .30, .30),
        (-.66, 0, 1.68, .38, .37), (-.22, 0, 1.70, .41, .40),
        (.20, 0, 1.71, .39, .39), (.56, 0, 1.74, .31, .34),
        (.74, 0, 1.76, .20, .23), (.80, 0, 1.76, .05, .06),
    ], fur, root)
    sphere("Single hump", (-.12, 0, 1.97), (.59, .33, .44), fur, root, tilt=-.16)
    neck = sweep("Curved neck", neck_controls(0, 0), fur, root)
    head = rig_origin("Head pivot", root)
    sphere("Crown", (.02, 0, .04), (.25, .142, .147), fur, head, tilt=.18)
    sphere("Jaw", (.10, 0, -.025), (.24, .121, .107), light_fur, head, tilt=.18)
    sphere("Long muzzle", (.235, 0, -.025), (.17, .119, .091), light_fur, head, tilt=.16)
    sphere("Velvet nose", (.350, -.018, -.027), (.068, .111, .064), dark_fur, head)
    sphere("Mouth line", (.280, -.111, -.075), (.112, .009, .010), dark_fur, head, tilt=.09)
    for side in [-1, 1]:
        sphere("Ear", (-.13, side * .103, .16), (.078, .055, .132), fur, head, tilt=-.31)
        sphere("Inner ear", (-.115, side * .134, .174), (.042, .015, .072), dark_fur, head, tilt=-.29)
        sphere("Eye rim", (.062, side * .122, .091), (.057, .023, .046), light_fur, head)
        sphere("Eye", (.076, side * .140, .095), (.030, .012, .025), eye, head)
        sphere("Nostril", (.337, side * .102, -.019), (.026, .009, .016), eye, head)
    tail = sweep("Flexible tail", tail_controls(0), fur, root, subdivisions=1)
    tassel = sphere("Tail tuft", (-1.40, 0, 1.23), (.10, .045, .052), dark_fur, root, tilt=-.50)

    verts = cloth_vertices(0)
    faces = [(r * 13 + c, (r + 1) * 13 + c, (r + 1) * 13 + c + 1, r * 13 + c + 1)
             for r in range(8) for c in range(12)]
    blanket = make_mesh("Wind in the embroidered saddlecloth", verts, faces, cloth, 1)
    blanket.parent = root
    blanket.data.materials.append(pale)
    for polygon in blanket.data.polygons:
        if polygon.index // 12 == 7 or polygon.index % 12 in [0, 11]:
            polygon.material_index = 1
    solid = blanket.modifiers.new("Fabric thickness", "SOLIDIFY")
    solid.thickness = 0.021

    legs = []
    for front, near, offset in [(True, False, .49), (False, False, .07), (True, True, .62), (False, True, .20)]:
        name = ("Fore" if front else "Hind") + (" near" if near else " far")
        controls, toe = leg_pose(front, near, offset, 0, 0, 0)
        shaft = sweep(name, controls, fur if near else shadow_fur, None, subdivisions=2)
        pad = sphere(name + " padded foot", toe, (.088, .064, .058), foot)
        legs.append((front, near, offset, shaft, pad))

    return root, neck, head, tail, tassel, blanket, legs


def neck_controls(reach, rise):
    return [
        (.46, 0, 1.80, .246, .31), (.64, 0, 1.81, .235, .27),
        (.86, 0, 1.94 + rise * .3, .168, .205),
        (1.02 + reach * .5, 0, 2.19 + rise * .8, .118, .143),
        (1.17 + reach, 0, 2.40 + rise, .094, .125),
        (1.32 + reach, 0, 2.45 + rise, .095, .102),
    ]


def tail_controls(wave):
    return [
        (-.92, 0, 1.80, .09, .075), (-1.04, .015, 1.76, .061, .065),
        (-1.16, .035, 1.63, .043, .054),
        (-1.27, .015, 1.47 + wave, .029, .033),
        (-1.39, .06, 1.32 + wave, .019, .024),
    ]


def leg_pose(front, near, offset, phase, bounce, drive):
    d = (phase + offset) % 1
    hip_x = .50 if front else -.72
    y = -.22 if near else .22
    center = hip_x + (.08 if front else -.07) + (.085 if near else -.065)
    # During the stance phase the pad scrapes backwards at ground level. In
    # swing it lifts and reaches forward while the upper leg folds underneath.
    stance = .42 if front else .50
    if d < stance:
        foot_x, lift = center + .51 - d / stance * 1.02, 0
    else:
        swing = (d - stance) / (1 - stance)
        foot_x = center - .51 + swing * 1.02
        lift = math.sin(swing * math.pi) ** 1.45 * (.50 if front else .67)
    foot_x = center + (foot_x - center) * drive
    lift *= drive
    ankle_x = foot_x - .045 + lift * .12
    knee_x = (hip_x + foot_x) * .5 + (lift * .55 if front else -lift * .55)
    hock_x = hip_x + (.25 if front else -.23) + (foot_x - center) * .26
    return [
        (hip_x, y * .76, 1.82 + bounce, .15, .22),
        (hip_x - (.05 if front else .02), y, 1.53 + bounce, .14, .16),
        (hock_x, y, 1.22 + bounce, .094, .103),
        (knee_x, y, .80 + lift * .53, .066, .075),
        (ankle_x, y, .23 + lift, .041, .045),
        (foot_x - .035, y, .07 + lift, .044, .045),
    ], (foot_x, y, .059 + lift)


def pose(camel, phase, drive):
    root, neck, head, tail, tassel, blanket, legs = camel
    wave = phase * ANGLE
    bounce = drive * (.06 * math.sin(2 * wave) + .038)
    reach = drive * (.16 * math.cos(wave + .35) + .13)
    rise = math.sin(wave - .4) * (.07 + .055 * drive) - drive * .16
    root.location.z = bounce
    update_sweep(neck, neck_controls(reach, rise))
    head.location = (1.315 + reach, 0, 2.45 + rise)
    head.rotation_euler.y = .08 + math.sin(wave + .6) * (.10 + .10 * drive)
    head.rotation_euler.z = math.sin(wave) * (.15 - .11 * drive)
    tail_wave = .115 * math.sin(wave + .7) + .25 * drive
    update_sweep(tail, tail_controls(tail_wave))
    tassel.location = (-1.39, .060, 1.32 + tail_wave)
    for vertex, coordinate in zip(blanket.data.vertices, cloth_vertices(wave)):
        vertex.co = coordinate
    blanket.data.update()
    for front, near, offset, shaft, pad in legs:
        controls, toe = leg_pose(front, near, offset, phase, bounce, drive)
        update_sweep(shaft, controls)
        pad.location = toe
        pad.rotation_euler.y = -0.17 * toe[2]


def main():
    out = Path(sys.argv[sys.argv.index("--") + 1])
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("Warm arena ambient")
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get("Background")
    background.inputs["Color"].default_value = (.49, .57, .71, 1)
    background.inputs["Strength"].default_value = .45
    cam = bpy.data.cameras.new("Track-level side camera")
    cam.type = "ORTHO"
    cam.ortho_scale = 4.25
    cam_obj = bpy.data.objects.new("Track-level side camera", cam)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0, -10, 1.32)
    cam_obj.rotation_euler = (Vector((0, 0, 1.244)) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj
    light("Low desert sun", (-4, 3, 4.2), (0, 0, 1.5), 1350, (1, .68, .36), 3.2)
    light("Sky key", (-2, -4, 6), (0, 0, 1.3), 650, (1, .87, .70), 4.0)
    light("Track bounce", (4, -2, 3), (0, 0, 1.65), 320, (.77, .86, 1), 4.2)

    scene.render.engine = "CYCLES"
    scene.cycles.samples = 56
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.resolution_x = FRAME_WIDTH
    scene.render.resolution_y = FRAME_HEIGHT
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    camel = make_camel()
    views = ([(index / 4, 0) for index in range(4)]
             + [(index / 4, .54) for index in range(4)]
             + [(index / 8, 1) for index in range(8)])
    for index, (phase, drive) in enumerate(views):
        pose(camel, phase, drive)
        scene.render.filepath = str(out / f"frame-{index:02}.png")
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
