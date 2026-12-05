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


def sweep_faces(rings):
    faces = [
        (ring * SIDES + side, ring * SIDES + (side + 1) % SIDES,
         (ring + 1) * SIDES + (side + 1) % SIDES, (ring + 1) * SIDES + side)
        for ring in range(rings - 1) for side in range(SIDES)
    ]
    faces.extend([tuple(range(SIDES - 1, -1, -1)), tuple(range((rings - 1) * SIDES, rings * SIDES))])
    return faces


def sweep(name, controls, material, parent, subdivisions=2):
    obj = make_mesh(name, sweep_vertices(controls), sweep_faces(len(controls)), material, subdivisions)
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


def torso_vertices(sections):
    vertices = []
    for x, low, high, width, hump in sections:
        for side in range(SIDES):
            angle = side * ANGLE / SIDES
            arch = math.sin(angle)
            z = (low + high) / 2 + (high - low) / 2 * arch
            # The hump is part of the trunk and narrows up from the flanks.
            z += hump * max(arch, 0) ** 4
            vertices.append((x, math.cos(angle) * width, z))
    return vertices


def cloth_vertices(wave):
    vertices = []
    for row in range(9):
        depth = row / 8
        for col in range(13):
            along = col / 12
            x = -0.76 + along * .88 + depth * (.11 - .23 * along)
            y = -(.28 + .23 * math.sin(depth * math.pi / 2))
            z = 1.94 + .06 * along - depth * (.42 + .09 * along)
            fanning = (1 - along) ** 2 * depth ** 2
            y -= (.08 + .05 * math.sin(wave - along * 3)) * fanning
            z += (.06 + .06 * math.cos(wave - along * 4)) * fanning
            y -= math.sin(along * math.tau * 1.6) * 0.018 * depth
            vertices.append((x, y, z))
    return vertices


def make_head(parent, fur, umber, eye):
    head = rig_origin("Head pivot", parent)
    # A continuous cheek and jaw narrow toward a broad, convex bridge.
    # Each section gives its front position, lower/upper profile and width.
    sections = [
        (-.225, -.090, .115, .055), (-.180, -.162, .160, .109),
        (-.105, -.174, .182, .153), (-.025, -.163, .188, .170),
        (.067, -.141, .170, .159), (.139, -.117, .133, .138),
        (.213, -.113, .110, .127), (.271, -.127, .115, .130),
        (.323, -.143, .109, .126), (.369, -.147, .078, .110),
        (.394, -.137, .031, .076), (.399, -.112, -.013, .030),
    ]
    vertices = []
    for x, bottom, top, width in sections:
        for ring in range(SIDES):
            angle = ring * ANGLE / SIDES
            y = math.cos(angle)
            arch = math.sin(angle)
            z = (bottom + top) / 2 + (top - bottom) / 2 * arch
            # The upper lip separates at the midline. Its silhouette remains
            # blunt in profile and the cleft appears when the head turns.
            cleft = max(0, (x - .325) / .074) * max(-arch, 0) ** 3
            vertices.append((x - .031 * cleft, y * width, z + .028 * cleft))
    skull = make_mesh("Continuous brow, jaw and split upper lip", vertices, sweep_faces(len(sections)), fur, 2)
    skull.parent = head
    sweep("Centre cleft", [
        (.394, 0, -.058, .003, .004), (.393, 0, -.073, .005, .006),
        (.383, 0, -.092, .006, .006), (.375, 0, -.115, .003, .004),
    ], umber, head, subdivisions=1)

    glint = surface("Small warm eye catchlight", (.78, .57, .34), .40)
    shine = glint.node_tree.nodes.get("Principled BSDF")
    shine.inputs["Emission Color"].default_value = (.78, .57, .34, 1)
    shine.inputs["Emission Strength"].default_value = .10
    for side in [-1, 1]:
        sweep("Swept tapered ear", [
            (-.147, side * .099, .127, .034, .036),
            (-.164, side * .127, .165, .033, .042),
            (-.188, side * .148, .203, .021, .030),
            (-.206, side * .150, .231, .008, .008),
        ], fur, head, subdivisions=1)
        sphere("Ear interior", (-.169, side * .154, .178), (.020, .012, .040), umber, head, tilt=-.51)
        sphere("Soft eye ridge", (-.014, side * .131, .128), (.070, .017, .029), fur, head, tilt=.10)
        sphere("Warm dark almond eye", (-.021, side * .160, .086), (.060, .015, .038), eye, head, tilt=.08)
        sphere("Warm eye catchlight", (-.040, side * .173, .098), (.010, .004, .008), glint, head)
        sweep("Dark upper eyelid", [
            (-.082, side * .151, .089, .003, .006), (-.062, side * .159, .113, .005, .008),
            (-.025, side * .166, .122, .006, .009), (.012, side * .162, .112, .005, .008),
            (.038, side * .151, .088, .003, .006),
        ], umber, head, subdivisions=1)
        sweep("Dark oblique nostril", [
            (.272, side * .119, .048, .003, .005), (.293, side * .124, .048, .004, .010),
            (.321, side * .123, .035, .005, .012), (.339, side * .121, .018, .005, .010),
            (.350, side * .115, .003, .003, .005),
        ], eye, head, subdivisions=1)
        sweep("Mouth crease", [
            (.159, side * .100, -.083, .004, .005), (.213, side * .096, -.082, .005, .006),
            (.271, side * .100, -.094, .006, .006), (.323, side * .090, -.109, .006, .007),
            (.362, side * .069, -.120, .005, .006), (.379, side * .041, -.118, .003, .004),
        ], umber, head, subdivisions=1)
    return head, skull


def fuse_head_and_throat(neck, skull):
    # Both surfaces keep their pose controls, while the rendered skin follows
    # their union. This removes the seam when the head nods or turns.
    depsgraph = bpy.context.evaluated_depsgraph_get()
    vertices, faces = [], []
    for source in (neck, skull):
        evaluated = source.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh()
        offset = len(vertices)
        vertices.extend(evaluated.matrix_world @ vertex.co for vertex in mesh.vertices)
        faces.extend(tuple(index + offset for index in polygon.vertices) for polygon in mesh.polygons)
        evaluated.to_mesh_clear()
    skin = make_mesh("Continuous dromedary head and throat", vertices, faces, neck.data.materials[0])
    remesh = skin.modifiers.new("Blend head into throat", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = .007
    remesh.use_smooth_shade = True
    smooth = skin.modifiers.new("Smooth skin junction", "SMOOTH")
    smooth.factor = .8
    smooth.iterations = 4
    neck.hide_render = skull.hide_render = True
    return skin


def make_camel():
    fur = surface("Honey-brown short coat", (0.46, 0.161, 0.050))
    shadow_fur = surface("Coat on the far side", (0.30, 0.083, 0.024))
    dark_fur = surface("Warm umber", (0.19, 0.060, 0.020))
    eye = surface("Eye and nostril", (0.039, 0.018, 0.009), 0.46)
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
    sections = [
        (-1.15, 1.56, 1.73, .07, 0), (-1.03, 1.38, 1.88, .25, 0),
        (-.86, 1.27, 2.00, .33, .01), (-.66, 1.23, 2.02, .39, .09),
        (-.49, 1.22, 2.02, .42, .21), (-.33, 1.20, 2.03, .43, .39),
        (-.20, 1.18, 2.05, .43, .42), (-.07, 1.17, 2.04, .43, .38),
        (.12, 1.19, 2.02, .41, .23), (.28, 1.22, 1.99, .39, .07),
        (.47, 1.24, 1.96, .35, .01), (.68, 1.31, 1.90, .29, 0),
        (.82, 1.43, 1.81, .20, 0), (.90, 1.55, 1.71, .08, 0),
    ]
    trunk = make_mesh("Trunk and single hump", torso_vertices(sections), sweep_faces(len(sections)), fur, 2)
    trunk.parent = root
    neck = sweep("Curved neck", neck_controls(0, 0), fur, root)
    head, skull = make_head(root, fur, dark_fur, eye)
    tail = sweep("Long flexible tail", tail_controls(0, 0), fur, root, subdivisions=1)
    tassel = sphere("Dark tail tuft", (-1.47, 0, 1.12), (.131, .050, .043), dark_fur, root, tilt=-.92)

    leather = surface("Saddle leather", (.13, .052, .025), .88)
    sphere("Small saddle behind the hump", (-.59, -.012, 2.045), (.21, .29, .075), leather, root, tilt=-.04)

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
        pad = sphere(name + " padded foot", toe, (.109, .079, .053), foot)
        legs.append((front, near, offset, shaft, pad))

    return root, neck, head, skull, tail, tassel, blanket, legs


def neck_controls(reach, rise):
    return [
        (.43, 0, 1.68, .23, .263), (.66, 0, 1.60, .232, .27),
        (.84, 0, 1.62 + rise * .10, .205, .230),
        (1.02 + reach * .26, 0, 1.71 + rise * .30, .170, .189),
        (1.14 + reach * .50, 0, 1.88 + rise * .45, .135, .154),
        (1.16 + reach * .68, 0, 2.09 + rise * .70, .112, .126),
        (1.21 + reach * .89, 0, 2.26 + rise, .105, .130),
        (1.33 + reach, 0, 2.34 + rise, .093, .102),
    ]


def tail_controls(wave, drive):
    return [
        (-1.02, 0, 1.73, .081, .067), (-1.15, .015, 1.71, .060, .059),
        (-1.29 - drive * .09, .035, 1.54 + wave * .5, .042, .049),
        (-1.39 - drive * .18, .015, 1.35 + wave, .028, .030),
        (-1.47 - drive * .24, .06, 1.18 + wave, .018, .021),
    ]


def leg_pose(front, near, offset, phase, bounce, drive):
    d = (phase + offset) % 1
    hip_x = .54 if front else -.77
    y = -.22 if near else .22
    center = hip_x + (.08 if front else -.07) + (.106 if near else -.106)
    # During the stance phase the pad scrapes backwards at ground level. In
    # swing it lifts and reaches forward while the upper leg folds underneath.
    stance = .42 if front else .50
    if d < stance:
        foot_x, lift = center + .64 - d / stance * 1.28, 0
    else:
        swing = (d - stance) / (1 - stance)
        foot_x = center - .64 + swing * 1.28
        lift = math.sin(swing * math.pi) ** 1.45 * (.50 if front else .67)
    foot_x = center + (foot_x - center) * drive
    lift *= drive
    stride = foot_x - center
    upper_x = hip_x + (-.075 if front else .15) + stride * .22
    knee_x = hip_x + (.07 if front else -.12) + stride * .57 + lift * (.34 if front else -.40)
    return [
        (hip_x, y * .76, 1.78 + bounce, .16, .238),
        (hip_x + stride * .12, y, 1.52 + bounce, .154, .19 if front else .224),
        (upper_x, y, 1.22 + lift * .20 + bounce, .100, .133),
        (knee_x, y, .83 + lift * .57, .078, .087),
        (knee_x + (foot_x - knee_x) * .33, y, .56 + lift * .75, .048, .055),
        (foot_x - .038 + lift * .12, y, .205 + lift, .041, .048),
        (foot_x - .035, y, .066 + lift, .046, .052),
    ], (foot_x, y, .054 + lift)


def pose(camel, phase, drive):
    root, neck, head, skull, tail, tassel, blanket, legs = camel
    wave = phase * ANGLE
    bounce = drive * (.06 * math.sin(2 * wave) + .038)
    reach = drive * (.10 * math.cos(wave + .35) + .105)
    rise = math.sin(wave - .4) * (.038 + .045 * drive) - drive * .075
    root.location.z = bounce
    update_sweep(neck, neck_controls(reach, rise))
    head.location = (1.32 + reach, 0, 2.34 + rise)
    head.rotation_euler.y = -.045 + math.sin(wave + .6) * (.055 + .060 * drive)
    head.rotation_euler.z = math.sin(wave) * (.15 - .11 * drive)
    tail_wave = .065 * math.sin(wave + .7) + .23 * drive
    update_sweep(tail, tail_controls(tail_wave, drive))
    tassel.location = (-1.47 - drive * .24, .060, 1.17 + tail_wave)
    tassel.rotation_euler.y = -.92 + drive * .42
    for vertex, coordinate in zip(blanket.data.vertices, cloth_vertices(wave)):
        vertex.co = coordinate
    blanket.data.update()
    for front, near, offset, shaft, pad in legs:
        controls, toe = leg_pose(front, near, offset, phase, bounce, drive)
        update_sweep(shaft, controls)
        pad.location = toe
        pad.rotation_euler.y = -0.17 * toe[2]
    return fuse_head_and_throat(neck, skull)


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
        skin = pose(camel, phase, drive)
        scene.render.filepath = str(out / f"frame-{index:02}.png")
        bpy.ops.render.render(write_still=True)
        mesh = skin.data
        bpy.data.objects.remove(skin, do_unlink=True)
        bpy.data.meshes.remove(mesh)


if __name__ == "__main__":
    main()
