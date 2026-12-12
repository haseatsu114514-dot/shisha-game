"""Render equipment icons and turntables from kumogama.blend, plus the kiln.

From the repository root:
    blender -b -t 3 --python asset_sources/rokuro-blender/render_finish.py

Pass -- tsutsu_phunnel to render only one piece. Only -- model replaces the
editable Blender file with a newly built studio (see README for details).
"""
from math import cos, pi, sin, tau
from pathlib import Path
import random
import sys
from tempfile import TemporaryDirectory

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image


ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "remake/img/ui/rokuro"
STUDIO = Path(__file__).with_name("kumogama.blend")
TILE = 320
PORTRAIT = 1254
VIEWS = 12
COLS = 4
GROUP_LIGHT_SCALE = 4
# As in HAGAL in render.mjs. Height, socket fraction, base, waist,
# shoulder, bowl and rim radii.
FORMS = {
    "tsutsu": (2.00, .64, .64, .65, .68, .84, .86),
    "wan": (2.05, .56, .54, .49, .545, .865, .81),
    "hira": (1.84, .58, .58, .54, .58, .91, .94),
}
PITCH = {"tsutsu": 1.14, "wan": 1.16, "hira": .88}
PHUNNEL = "_phunnel"
MODELS = (*FORMS, *(shape + PHUNNEL for shape in FORMS))


def look_at(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def reset_scene(size, transparent):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 28
    scene.cycles.use_denoising = False
    scene.render.use_persistent_data = True
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "AgX"
    scene.world = bpy.data.worlds.new("Workshop ambient")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.22, 0.27, 0.35, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.28 if transparent else 0.035
    camera_data = bpy.data.cameras.new("Workshop lens")
    camera = bpy.data.objects.new("Workshop lens", camera_data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    return scene, camera


def area(name, location, target, energy, color, size, height=None):
    data = bpy.data.lights.new(name, "AREA")
    data.energy, data.color = energy, color
    data.shape = "RECTANGLE" if height else "DISK"
    data.size = size
    if height:
        data.size_y = height
    light = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(light)
    light.location = location
    look_at(light, target)


def material(name, color, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat, bsdf


def ramp(nodes, stops):
    node = nodes.new("ShaderNodeValToRGB")
    entries = node.color_ramp.elements
    entries[0].position, entries[0].color = stops[0]
    entries[1].position, entries[1].color = stops[-1]
    for position, color in stops[1:-1]:
        entries.new(position).color = color
    return node


def glaze(warm):
    """Overlapping stains run down from the rim in object space, even as the piece turns."""
    mat, bsdf = material("朱の示温釉" if warm else "藍の示温釉", (0.2, 0.2, 0.2), 0.365)
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    bsdf.location = (780, 260)
    nodes.get("Material Output").location = (1090, 260)

    def node(kind, x, y, label):
        n = nodes.new("ShaderNode" + kind)
        n.label, n.location = label, (x, y)
        return n

    uv = node("TexCoord", -1280, 240, "器全体").outputs["Generated"]
    stretch = node("VectorMath", -1050, 280, "縦に流れる釉")
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = (1, 1, .8)
    link(uv, stretch.inputs[0])
    stream = node("TexNoise", -810, 300, "流れ")
    stream.inputs["Scale"].default_value = 12.2
    stream.inputs["Detail"].default_value = 3
    stream.inputs["Distortion"].default_value = 0.24
    link(stretch.outputs[0], stream.inputs["Vector"])
    height = node("SeparateXYZ", -810, 500, "口からの距離")
    link(uv, height.inputs[0])
    depth = node("Math", -600, 320, "釉だまり")
    depth.operation = "MULTIPLY_ADD"
    link(stream.outputs["Fac"], depth.inputs[0])
    depth.inputs[1].default_value = .45
    link(height.outputs["Z"], depth.inputs[2])
    # The upper glaze is brighter. The lower half shows more of the iron body.
    palette = (
        [(0., (.085, .007, .011, 1)), (.36, (.21, .017, .012, 1)),
         (.65, (.28, .026, .016, 1)), (.755, (.54, .063, .032, 1)),
         (.83, (.90, .17, .02, 1)), (.94, (1, .53, .13, 1))]
        if warm else
        [(0., (.008, .032, .061, 1)), (.36, (.013, .059, .117, 1)),
         (.65, (.009, .082, .172, 1)), (.755, (.039, .195, .305, 1)),
         (.83, (.016, .32, .51, 1)), (.94, (.40, .80, .84, 1))]
    )
    level = node("Math", -410, 330, "釉の重なり")
    level.operation = "SUBTRACT"
    link(depth.outputs[0], level.inputs[0])
    level.inputs[1].default_value = .550
    colors = ramp(nodes, palette)
    colors.location = (-210, 330)
    link(level.outputs[0], colors.inputs[0])

    grain = node("TexNoise", -600, -50, "窯変")
    grain.inputs["Scale"].default_value = 40
    grain.inputs["Detail"].default_value = 3.0
    link(uv, grain.inputs[0])
    ash = ramp(nodes, [(.36, (.025, .006, .003, 1)), (.59, (1, 1, 1, 1))])
    ash.location = (-250, -70)
    link(grain.outputs["Fac"], ash.inputs[0])
    mottling = node("MixRGB", 90, 310, "斑")
    mottling.blend_type = "MULTIPLY"
    mottling.inputs[0].default_value = .57
    link(colors.outputs[0], mottling.inputs[1])
    link(ash.outputs[0], mottling.inputs[2])

    flecks = node("TexNoise", -600, -430, "鉄粉")
    flecks.inputs["Scale"].default_value = 65
    flecks.inputs["Detail"].default_value = 2
    link(uv, flecks.inputs[0])
    iron = ramp(nodes, [(.29, (1, 1, 1, 1)), (.38, (0, 0, 0, 1)), (.70, (0, 0, 0, 1)), (.786, (.8, .8, .8, 1))])
    iron.location = (-275, -400)
    link(flecks.outputs["Fac"], iron.inputs[0])
    effect = node("MixRGB", 330, 250, "釉中の金茶")
    link(iron.outputs[0], effect.inputs[0])
    link(mottling.outputs[0], effect.inputs[1])
    effect.inputs[2].default_value = (.009, .003, .001, 1)

    micro = node("Bump", 330, -250, "釉肌")
    micro.inputs["Strength"].default_value = .31
    micro.inputs["Distance"].default_value = .025
    link(grain.outputs["Fac"], micro.inputs["Height"])
    rings = node("TexWave", -250, -765, "挽き目")
    rings.bands_direction = "Z"
    rings.inputs["Scale"].default_value = 16
    rings.inputs["Distortion"].default_value = 2.5
    rings.inputs["Detail Scale"].default_value = 2.8
    link(uv, rings.inputs["Vector"])
    ridges = node("Bump", 565, -400, "指の跡")
    ridges.inputs["Strength"].default_value = .34
    ridges.inputs["Distance"].default_value = .005
    link(rings.outputs[0], ridges.inputs["Height"])
    link(micro.outputs[0], ridges.inputs["Normal"])
    throwing = node("MixRGB", 570, 265, "挽き筋の濃淡")
    throwing.blend_type = "MULTIPLY"
    throwing.inputs[0].default_value = .375
    link(effect.outputs[0], throwing.inputs[1])
    link(rings.outputs[0], throwing.inputs[2])
    link(throwing.outputs[0], bsdf.inputs["Base Color"])
    link(ridges.outputs[0], bsdf.inputs["Normal"])
    bsdf.inputs["Specular IOR Level"].default_value = .285
    bsdf.inputs["Coat Weight"].default_value = .072
    bsdf.inputs["Coat Roughness"].default_value = .32
    return mat


def biscuit(inside=False):
    mat, bsdf = material("土見せ", (.21, .078, .035), .72)
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    grain = nodes.new("ShaderNodeTexNoise")
    grain.location = (-690, 330)
    grain.inputs["Scale"].default_value = 93
    colors = ramp(nodes, [(.28, (.018, .005, .002, 1)), (.72, (.16, .05, .018, 1))])
    if inside:
        colors.color_ramp.elements[0].color = (.011, .002, .001, 1)
        colors.color_ramp.elements[1].color = (.16, .046, .017, 1)
        bsdf.inputs["Roughness"].default_value = .63
        mat.name = "焼締の見込み"
    colors.location = (-435, 300)
    link(grain.outputs["Fac"], colors.inputs[0])
    bsdf.inputs["Specular IOR Level"].default_value = .14
    if inside:
        rings = nodes.new("ShaderNodeTexWave")
        rings.wave_type, rings.rings_direction = "RINGS", "Z"
        rings.location = (-660, -160)
        rings.inputs["Scale"].default_value = 10
        rings.inputs["Distortion"].default_value = 2.1
        rings.inputs["Detail Scale"].default_value = 1.3
        coord = nodes.new("ShaderNodeTexCoord")
        coord.location = (-900, -155)
        link(coord.outputs["Object"], rings.inputs["Vector"])
        streak = nodes.new("ShaderNodeMixRGB")
        streak.blend_type = "MULTIPLY"
        streak.location = (-160, -20)
        streak.inputs[0].default_value = .4
        link(colors.outputs[0], streak.inputs[1])
        link(rings.outputs[0], streak.inputs[2])
        link(streak.outputs[0], bsdf.inputs["Base Color"])
    else:
        link(colors.outputs[0], bsdf.inputs["Base Color"])
    return mat


def outline(model):
    name = model.removesuffix(PHUNNEL)
    h, stem, foot, waist, join, body, rim = FORMS[name]
    shoulder = h * stem
    floor = h - {"tsutsu": .34, "wan": .32, "hira": .26}[name]
    # A straight socket ends in a soft bevel. Its wall continues directly to
    # the bowl's shoulder, without a pedestal or an added foot.
    profile = [(foot - .14, .01, 1), (foot - .09, .01, 1),
               (foot - .071, .027, 1), (foot - .035, .063, 1),
               (foot - .025, .083, 1), (foot - .021, .1, 0)]
    if name == "tsutsu":
        outer = [(foot, .15), (foot + .012, .20), (foot + .012, .275),
                 (waist, shoulder * .65), (waist, shoulder - .14),
                 (waist + .007, shoulder - .05), (join, shoulder),
                 (body - .02, shoulder + .18), (body, shoulder + .215), (body, shoulder + .24),
                 (rim - .01, h - .26), (rim, h - .1)]
    elif name == "wan":
        outer = [(foot, .19), (foot + .009, .32), (foot, .49),
                 (waist, shoulder * .69), (waist, shoulder - .13),
                 (waist + .015, shoulder - .059), (join, shoulder),
                 (join + .025, shoulder + .035), (body - .10, h - .54),
                 (body - .013, h - .365), (body, h - .265),
                 (body - .006, h - .152), (rim + .007, h - .069)]
    else:
        outer = [(foot, .175), (foot, .34), (waist, shoulder * .67),
                 (waist, shoulder - .07), (join, shoulder),
                 (body - .20, shoulder + .125), (body - .05, h - .44),
                 (body, h - .315), (rim - .004, h - .22), (rim, h - .088)]
    profile.extend((r, z, 0) for r, z in outer)
    # A substantial rim bears on the heat manager. Return along the inner
    # wall, across the tray, then back down the hollow mortise to the sole.
    profile.extend([
        (rim, h - .052, 0), (rim - .01, h - .018, 0), (rim - .027, h - .003, 0),
        (rim - .049, h, 0), (rim - .108, h, 0), (rim - .126, h - .004, 0),
        (rim - .143, h - .021, 0), (rim - .145, h - .042, 2),
        (rim - .145, h - .109, 2), (rim - .171, floor + .076, 2),
        (rim - .206, floor + .016, 2), (rim - .245, floor, 2),
        (rim - .29, floor, 2),
    ])
    if model.endswith(PHUNNEL):
        # Turn a trough and a raised, glazed chimney. The inside of the
        # chimney opens directly into the socket below the tray.
        profile.extend([
            (.392, floor, 2), (.346, floor + .007, 2),
            (.309, floor + .032, 2), (.284, floor + .076, 0),
            (.254, h - .099, 0), (.239, h - .068, 0), (.225, h - .058, 0),
            (.183, h - .058, 0), (.163, h - .062, 0),
            (.15, h - .081, 3), (.15, h - .13, 3),
            (.165, floor - .044, 3), (.182, floor - .118, 1),
            (.20, floor - .129, 1), (.258, floor - .129, 1),
        ])
    else:
        profile.extend([(0, floor, 2), (0, floor - .129, 1)])
    profile.extend([
        (rim - .29, floor - .129, 1),
        (rim - .228, floor - .142, 1), (rim - .229, floor - .165, 1),
        (join - .157, shoulder + .101, 1), (waist - .164, shoulder, 1),
        (.27, shoulder - .19, 1), (.263, .7, 1), (.303, .16, 1),
        (.325, .063, 1), (.335, .027, 1), (.359, .01, 1),
    ])
    return profile, floor


def ring_mesh(name, profile, height, materials):
    vertices, faces, shades, rings = [], [], [], []
    segments = 92
    for radius, z, shade in profile:
        indices = []
        for n in range(segments if radius else 1):
            angle = tau * n / segments
            r = radius * (1 + 0.005 * sin(angle * 3 + z) + 0.002 * cos(angle * 7 + z * 5))
            raised = max(0, min(1, (radius - .35) / .23)) * (z / height)**5 * 0.007 * sin(4 * angle + 0.2)
            indices.append(len(vertices))
            vertices.append((r * cos(angle), r * sin(angle), z + raised))
        rings.append((indices, shade))
    for (a, shade), (b, _) in zip(rings, rings[1:] + rings[:1]):
        if len(a) == len(b) == 1:
            continue
        for i in range(segments):
            j = (i + 1) % segments
            if len(a) == 1:
                face = (a[0], b[j], b[i])
            elif len(b) == 1:
                face = (a[i], a[j], b[0])
            else:
                face = (a[i], a[j], b[j], b[i])
            faces.append(face)
            shades.append(shade)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    for mat in materials:
        mesh.materials.append(mat)
    for poly, shade in zip(mesh.polygons, shades):
        poly.material_index, poly.use_smooth = shade, True
    return obj


def vent_centres(name):
    if name.endswith(PHUNNEL):
        return [(0, 0)]
    d = {"tsutsu": .246, "wan": .235, "hira": .306}[name]
    return [(0, 0), (-d, -d), (d, -d), (-d, d), (d, d)]


def punch_five_holes(piece, floor):
    # Five holes into a shared hollow socket. Rotate the cutters together
    # to keep their edges clean where they cross the radial mesh.
    radius = {"tsutsu": .101, "wan": .099, "hira": .111}[piece.name]
    cutters = []
    for x, y in vent_centres(piece.name):
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=32, radius=radius, depth=.33, rotation=(0, 0, .049),
            location=(x, y, floor - .047)
        )
        cutters.append(bpy.context.object)
    for obj in cutters:
        obj.select_set(True)
    bpy.ops.object.join()
    cut = bpy.context.object
    cut.data.materials.append(piece.data.materials[3])
    hole = piece.modifiers.new("通気穴", "BOOLEAN")
    hole.material_mode = "TRANSFER"
    hole.operation, hole.object = "DIFFERENCE", cut
    bpy.context.view_layer.objects.active = piece
    bpy.ops.object.modifier_apply(modifier=hole.name)
    bpy.data.objects.remove(cut, do_unlink=True)


def verify_vents(name, mesh, floor):
    # Each vent returns to the same socket, adding one handle.
    vents = vent_centres(name)
    euler = len(mesh.verts) - len(mesh.edges) + len(mesh.faces)
    if euler != 2 - 2 * len(vents) or any(not e.is_manifold or not e.is_contiguous for e in mesh.edges):
        raise ValueError(f"{name}: invalid vents or shell")
    tree = BVHTree.FromBMesh(mesh)
    if tree.overlap(tree):
        raise ValueError(f"{name}: intersecting walls")
    # Follow a clear path through each hole. The outer four passages
    # turn inwards below the tray to join the central shaft.
    for x, y in vents:
        if tree.ray_cast((x, y, 4), (0, 0, -1), 4 - floor + .16)[0] is not None:
            raise ValueError(f"{name}: obstructed vent at {x}, {y}")
        if x and tree.ray_cast((x, y, floor - .16), (-x, -y, 0), (x**2 + y**2)**.5)[0] is not None:
            raise ValueError(f"{name}: isolated vent at {x}, {y}")
    if tree.ray_cast((0, 0, 4), (0, 0, -1))[0] is not None:
        raise ValueError(f"{name}: blocked socket")
    if name.endswith(PHUNNEL):
        crown = tree.ray_cast((.21, 0, 4), (0, 0, -1))[0]
        trough = tree.ray_cast((.425, 0, 4), (0, 0, -1))[0]
        if not crown or not trough or crown.z < trough.z + .18 or abs(trough.z - floor) > .01:
            raise ValueError(f"{name}: expected a raised chimney and closed trough")
    print(f"{name}: {len(vents)} clear passage(s)")


def render_image(scene, path):
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    with Image.open(path) as rendered:
        return rendered.convert("RGBA")


def save_webp(image, path, quality):
    temporary = path.with_suffix(".webp.partial")
    image.save(temporary, "WEBP", quality=quality, method=6)
    temporary.replace(path)


def studio():
    scene, cam = reset_scene((TILE, TILE), True)
    scene.cycles.samples = 14
    scene.use_nodes = True
    tree = scene.node_tree
    # Denoise the highlights, retaining the original silhouette for the
    # cold/hot crossfade on a transparent canvas.
    blur = tree.nodes.new("CompositorNodeBilateralblur")
    blur.location = (70, 240)
    blur.iterations = 1
    blur.sigma_color = .43
    blur.sigma_space = 1.9
    img = tree.nodes.get("Render Layers").outputs["Image"]
    tree.links.new(img, blur.inputs[0])
    tree.links.new(img, blur.inputs[1])
    alpha = tree.nodes.new("CompositorNodeSetAlpha")
    alpha.mode = "REPLACE_ALPHA"
    alpha.location = (290, 240)
    tree.nodes.get("Composite").location = (510, 240)
    tree.links.new(blur.outputs[0], alpha.inputs["Image"])
    tree.links.new(tree.nodes.get("Render Layers").outputs["Alpha"], alpha.inputs["Alpha"])
    tree.links.new(alpha.outputs[0], tree.nodes.get("Composite").inputs[0])
    scene.cycles.max_bounces = 3
    scene.cycles.sample_clamp_indirect = 1.2
    scene.view_settings.look = "AgX - Medium High Contrast"
    cam.data.type, cam.data.ortho_scale = "ORTHO", 2.71
    area("高窓", (-3.4, -3.8, 4.1), (0, 0, 1), 639, (1, .85, .7), 1.9, 3.8)
    area("北側の面光", (3.7, -2.5, 3.6), (0, 0, 1), 295, (.64, .78, 1), 3.2)
    area("縁の反射", (1.1, 3.4, 4.7), (0, 0, 1), 825, (.84, .92, 1), 2.4, 1.5)
    area("横窓", (3.1, 1.2, 2.4), (0, 0, 1), 225, (1, .69, .45), .49, 2.9)
    area("卓の反射", (-1.7, -3.8, .47), (0, 0, .8), 95, (.77, .87, 1), 3.1, .65)
    cold, hot = glaze(False), glaze(True)
    shadow, _ = material("煙道の素地", (.065, .018, .005), .81)
    hot.use_fake_user = True
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = .039
    scene.unit_settings.length_unit = "CENTIMETERS"
    return scene, cam, (cold, biscuit(), biscuit(True), shadow)


def vessel(name, materials):
    shape = FORMS[name.removesuffix(PHUNNEL)]
    profile, floor = outline(name)
    piece = ring_mesh(name, profile, shape[0], materials)
    subdivide = piece.modifiers.new("丸み", "SUBSURF")
    subdivide.levels = 1
    bpy.context.view_layer.objects.active = piece
    bpy.ops.object.modifier_apply(modifier=subdivide.name)
    if not name.endswith(PHUNNEL):
        punch_five_holes(piece, floor)
    # Remove coincident vertices where the radial floor meets a vent cutter.
    mesh = bmesh.new()
    mesh.from_mesh(piece.data)
    bmesh.ops.remove_doubles(mesh, verts=list(mesh.verts), dist=.0001)
    bmesh.ops.triangulate(mesh, faces=[face for face in mesh.faces if len(face.verts) > 4])
    verify_vents(name, mesh, floor)
    mesh.to_mesh(piece.data)
    mesh.free()
    piece.data.update()
    for poly in piece.data.polygons:
        if abs(poly.center.z - floor) < .01 and poly.material_index == 2:
            poly.use_smooth = False
    return piece


def frame_piece(cam, piece, profile, pitch, angle):
    # Frame the silhouette even at steep angles. Use the same lens for both glazes.
    piece.rotation_euler.z = -angle
    top = max(z + r * pitch for r, z, _ in profile)
    bottom = min(z - r * pitch for r, z, _ in profile)
    target = (top + bottom) * .5
    rim = FORMS[piece.name.removesuffix(PHUNNEL)][-1]
    cam.data.ortho_scale = max((top - bottom) / (1 + pitch**2)**.5, 2 * rim) * 1.10
    cam.location = (0, -5.4, target + pitch * 5.4)
    look_at(cam, (0, 0, target))


def render_icons(scene, cam, piece, profile, glazes, scratch):
    # The main game packs these PNGs with build_manifest.py --making-only.
    scene.render.resolution_x = scene.render.resolution_y = PORTRAIT
    scene.cycles.samples = 14
    pitch = PITCH[piece.name.removesuffix(PHUNNEL)]
    frame_piece(cam, piece, profile, pitch, 0)
    for heat, mat in enumerate(glazes):
        piece.data.materials[0] = mat
        frame = render_image(scene, scratch / "icon.png")
        stem = "bowl_empty_rokuro_" + piece.name + ("_hot" if heat else "")
        frame.save(ROOT / "assets/ui/making" / f"{stem}.png")


def render_atlas(scene, cam, piece, profile, glazes, scratch):
    scene.render.resolution_x = scene.render.resolution_y = TILE
    scene.cycles.samples = 14
    atlas = Image.new("RGBA", (TILE * COLS, TILE * VIEWS * 2 // COLS))
    for heat, mat in enumerate(glazes):
        piece.data.materials[0] = mat
        for view in range(VIEWS):
            angle = view * tau / VIEWS
            # Keep the light fixed as the player turns the bowl. At 90° look
            # into the vents, at 270° see the thrown profile and unglazed foot.
            lift = max(0, sin(angle))
            pitch = .40 + .20 * sin(angle) + .91 * lift**4 + 2.19 * lift**14
            frame_piece(cam, piece, profile, pitch, angle)
            frame = render_image(scene, scratch / "hagal.png")
            n = view + heat * VIEWS
            atlas.paste(frame, ((n % COLS) * TILE, (n // COLS) * TILE))
    save_webp(atlas, OUTPUT / f"blender-hagal-{piece.name}.webp", 89)


def scale_lights(scene, factor):
    # Light both rows evenly for the group portrait. Restore the original
    # distances and panel sizes for close-ups of a single piece.
    for obj in scene.objects:
        if obj.type == "LIGHT":
            obj.location *= factor
            obj.data.size *= factor
            obj.data.size_y *= factor
            obj.data.energy *= factor**2


def build_model():
    scene, cam, materials = studio()
    scene.name = "雲窯 ｜ 示温釉ハガル"
    for suffix, row in (("", 1), (PHUNNEL, -1)):
        for shape, x in zip(FORMS, (-1.99, -.04, 1.96)):
            piece = vessel(shape + suffix, materials)
            piece.location = (x, row * 1.05, row * 1.15)
            piece.select_set(True)
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.overlay.show_overlays = False
            view.shading.color_type = "MATERIAL"
            view.region_3d.view_perspective = "CAMERA"
            view.region_3d.view_camera_zoom = 8
    for mat, color in zip(materials, ((.008, .06, .22), (.12, .05, .018),
                                      (.125, .047, .023), (.065, .018, .005))):
        mat.diffuse_color = (*color, 1)
    bpy.data.materials["朱の示温釉"].diffuse_color = (.6, .055, .01, 1)
    cam.data.ortho_scale = 6.7
    scale_lights(scene, GROUP_LIGHT_SCALE)
    cam.location = (0, -7.5, 9.5)
    look_at(cam, (0, 0, .95))
    scene.render.resolution_x = scene.render.resolution_y = 1680
    scene.render.filepath = "//kumogama.png"
    bpy.ops.wm.save_as_mainfile(filepath=str(STUDIO), compress=True)


def render_set(names, scratch):
    bpy.ops.wm.open_mainfile(filepath=str(STUDIO))
    scene = bpy.context.scene
    scale_lights(scene, 1 / GROUP_LIGHT_SCALE)
    glazes = (bpy.data.materials["藍の示温釉"], bpy.data.materials["朱の示温釉"])
    for name in MODELS:
        piece = scene.objects[name]
        piece.location = (0, 0, 0)
        piece.hide_render = True
    for render in (render_icons, render_atlas):
        for name in names:
            piece = scene.objects[name]
            profile, _ = outline(name)
            piece.hide_render = False
            render(scene, scene.camera, piece, profile, glazes, scratch)
            piece.hide_render = True


def softened(obj, width):
    bevel = obj.modifiers.new("摩耗した角", "BEVEL")
    bevel.width, bevel.segments = width, 2
    obj.modifiers.new("面法線", "WEIGHTED_NORMAL")


def solid(name, location, dimensions, mat, rounding=0.025):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name, obj.dimensions = name, dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    softened(obj, rounding)
    obj.data.materials.append(mat)
    return obj


def arch_brick(angle, r, y, mat):
    # A wedge of the vaulted firebrick opening, with real depth and joints.
    vertices = [(rad * cos(a), yy, 1.0 + rad * sin(a))
                for yy in (y, y + 0.56)
                for a, rad in ((angle - 0.105, r), (angle - 0.105, r + 0.38),
                               (angle + 0.105, r + 0.38), (angle + 0.105, r))]
    mesh = bpy.data.meshes.new("窯の迫石")
    mesh.from_pydata(vertices, [], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
                                   (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    mesh.update()
    obj = bpy.data.objects.new("窯の迫石", mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    softened(obj, 0.019)


def render_kiln(scratch):
    scene, cam = reset_scene((864, 600), False)
    cam.location, cam.data.lens = (0.04, -6.7, 2.0), 39
    look_at(cam, (0, 0.3, 1.36))
    rng = random.Random(419)
    bricks = []
    for i in range(7):
        base = (0.13 + i * 0.018, 0.051 + i * 0.008, 0.031 + i * 0.003)
        brick, surface = material(f"耐火れんが {i}", base, 0.82)
        nodes, link = brick.node_tree.nodes, brick.node_tree.links.new
        coord = nodes.new("ShaderNodeTexCoord")
        pores = nodes.new("ShaderNodeTexNoise")
        pores.inputs["Scale"].default_value = 31
        stains = nodes.new("ShaderNodeTexNoise")
        stains.inputs["Scale"].default_value = 5
        link(coord.outputs["Generated"], pores.inputs["Vector"])
        link(coord.outputs["Generated"], stains.inputs["Vector"])
        colors = ramp(nodes, [(0.23, (*[x * 0.43 for x in base], 1)), (0.76, (*base, 1))])
        link(stains.outputs["Fac"], colors.inputs[0])
        link(colors.outputs[0], surface.inputs["Base Color"])
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.39
        bump.inputs["Distance"].default_value = 0.026
        link(pores.outputs["Fac"], bump.inputs["Height"])
        link(bump.outputs[0], surface.inputs["Normal"])
        bricks.append(brick)
    charcoal, _ = material("焼けた炭", (0.035, 0.019, 0.018), 0.86)
    ember, emitter = material("炭の熾火", (0.27, 0.058, 0.01), 0.78)
    emitter.inputs["Emission Color"].default_value = (1, 0.14, 0.009, 1)
    emitter.inputs["Emission Strength"].default_value = 3.8
    for z in range(7):
        for x in range(-4, 5):
            solid("奥の耐火れんが", (x * 0.7 + (z % 2) * .33, 2.05, .27 + z * .43),
                  (.68, .28, .41), rng.choice(bricks))
    for side in (-1, 1):
        for z in range(3):
            for y in range(-1, 5):
                solid("側壁", (side * 1.73, y * 0.64, 0.19 + z * .36),
                      (.39, .62, .34), rng.choice(bricks))
    for ring in (-0.96, -0.36, 0.24, 0.84, 1.44):
        for sector in range(15):
            arch_brick((sector + 0.5) * pi / 15, 1.54, ring, rng.choice(bricks))
    solid("焼成棚", (0, .06, -.08), (3.34, 4.0, .21), bricks[3])
    for i in range(75):
        x, y = rng.uniform(-1.59, 1.59), rng.uniform(-0.92, 1.65)
        if abs(x) < 0.64 and y < 0.77:
            continue
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.018, 0.12),
                                             location=(x, y, rng.uniform(.025, .10)))
        obj = bpy.context.object
        obj.scale = (1, rng.uniform(.65, 1.35), rng.uniform(.45, .95))
        obj.rotation_euler.z = rng.uniform(0, tau)
        obj.data.materials.append(ember if i % 3 == 1 else charcoal)
    area("熾火", (0, .97, .13), (0, 1.1, 1.0), 575, (1, .21, .032), 2.2, .78)
    area("開口部", (-.7, -3, 3.1), (0, 0, .77), 170, (.85, .36, .13), 3.0)
    area("床の反射", (1.1, -.18, .2), (-1, .8, .5), 120, (1, .33, .07), 1.0)
    kiln = render_image(scene, scratch / "kiln.png").convert("RGB")
    save_webp(kiln, OUTPUT / "blender-kiln.webp", 85)


def main():
    names = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [*MODELS, "kiln"]
    if names == ["model"]:
        build_model()
        return
    if names == ["verify"]:
        bpy.ops.wm.open_mainfile(filepath=str(STUDIO))
        for name in MODELS:
            mesh = bmesh.new()
            mesh.from_mesh(bpy.context.scene.objects[name].data)
            verify_vents(name, mesh, outline(name)[1])
            mesh.free()
        return
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix="rokuro-render-") as directory:
        scratch = Path(directory)
        shapes = [name for name in names if name != "kiln"]
        if shapes:
            render_set(shapes, scratch)
        if "kiln" in names:
            render_kiln(scratch)


if __name__ == "__main__":
    main()
