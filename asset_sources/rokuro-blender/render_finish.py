"""Render the three thermochromic hagal turntables and the kiln background.

From the repository root:
    blender -b -t 3 --python asset_sources/rokuro-blender/render_finish.py
"""
from math import cos, pi, sin, tau
from pathlib import Path
import random
import sys
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector
from PIL import Image


ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "remake/img/ui/rokuro"
TILE = 288
VIEWS = 12
COLS = 4
# Same height/foot/shoulder/rim proportions as HAGAL in render.mjs.
FORMS = {
    "tsutsu": (2.05, 0.42, 0.50, 0.30, 0.56, 0.68, 0.64),
    "wan": (1.85, 0.42, 0.52, 0.30, 0.52, 0.90, 0.86),
    "hira": (1.60, 0.50, 0.54, 0.31, 0.58, 1.04, 1.14),
}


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
    mat, bsdf = material("朱の示温釉" if warm else "藍の示温釉", (0.2, 0.2, 0.2), 0.28)
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    uv = nodes.new("ShaderNodeTexCoord").outputs["Object"]
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.1
    noise.inputs["Detail"].default_value = 4.0
    link(uv, noise.inputs["Vector"])
    palette = (
        [(0.25, (0.05, 0.009, 0.011, 1)), (0.42, (0.22, 0.024, 0.019, 1)),
         (0.58, (0.55, 0.061, 0.024, 1)), (0.73, (0.91, 0.21, 0.06, 1))]
        if warm else
        [(0.25, (0.002, 0.012, 0.031, 1)), (0.43, (0.008, 0.037, 0.087, 1)),
         (0.58, (0.015, 0.11, 0.21, 1)), (0.74, (0.037, 0.29, 0.38, 1))]
    )
    colors = ramp(nodes, palette)
    link(noise.outputs["Fac"], colors.inputs[0])
    flecks = nodes.new("ShaderNodeTexNoise")
    flecks.inputs["Scale"].default_value = 94
    link(uv, flecks.inputs["Vector"])
    pinholes = ramp(nodes, [(0.58, (0, 0, 0, 1)), (0.73, (0.84, 0.84, 0.84, 1))])
    link(flecks.outputs["Fac"], pinholes.inputs[0])
    iron = nodes.new("ShaderNodeMixRGB")
    link(pinholes.outputs[0], iron.inputs[0])
    link(colors.outputs[0], iron.inputs[1])
    iron.inputs[2].default_value = (0.033, 0.016, 0.008, 1)
    link(iron.outputs[0], bsdf.inputs["Base Color"])
    rough = ramp(nodes, [(0.26, (0.22, 0.22, 0.22, 1)), (0.77, (0.38, 0.38, 0.38, 1))])
    link(noise.outputs["Fac"], rough.inputs[0])
    link(rough.outputs[0], bsdf.inputs["Roughness"])
    wave = nodes.new("ShaderNodeTexWave")
    wave.bands_direction = "Z"
    wave.inputs["Scale"].default_value = 15
    wave.inputs["Distortion"].default_value = 1.15
    wave.inputs["Detail Scale"].default_value = 1.6
    link(uv, wave.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.055
    link(wave.outputs["Fac"], bump.inputs["Height"])
    micro = nodes.new("ShaderNodeBump")
    micro.inputs["Strength"].default_value = 0.2
    micro.inputs["Distance"].default_value = 0.021
    link(bump.outputs[0], micro.inputs["Normal"])
    link(flecks.outputs["Fac"], micro.inputs["Height"])
    link(micro.outputs[0], bsdf.inputs["Normal"])
    bsdf.inputs["Coat Weight"].default_value = 0.23
    bsdf.inputs["Coat Roughness"].default_value = 0.31
    return mat


def outline(shape):
    height, stem, foot, waist, join, body, rim = shape
    shoulder = height * stem
    floor = shoulder + 0.12

    def radius(z):
        if z >= shoulder:
            g = (z - shoulder) / (height - shoulder)
            return ((1 - g) * join + g * rim + (body - (join + rim) / 2) * sin(pi * g)
                    + (body - join) * 0.35 * sin(pi * min(1, g * 2)) * (1 - g))
        g = 2 * z / shoulder
        return waist + ((foot - waist) * (1 - g)**1.8 if g < 1 else (join - waist) * (g - 1)**1.7)

    outer = [(foot * 0.84, 0.025, 1), (foot * 0.94, 0.03, 1)]
    for i in range(1, 93):
        z = 0.024 + (height - 0.024) * i / 93
        outer.append((radius(z), z, int(z < 0.092)))
    lip = [(rim + 0.004, height, 0), (rim - 0.018, height + 0.026, 0),
           (rim - 0.05, height + 0.035, 0), (rim - 0.086, height + 0.023, 0),
           (rim - 0.111, height - 0.012, 0)]
    inner = []
    depth = height - floor
    for i in range(1, 66):
        t = i / 66
        z = height - 0.035 - (depth - 0.035) * t
        r = (radius(z) - 0.113) * (1 - 0.20 * t**6)
        inner.append((r, z, 0))
    return outer + lip + inner + [
        (max(0.33, join * 0.63), floor + 0.01, 0), (0.28, floor, 0), (0, floor, 0),
        (0, floor - 0.13, 1), (0.16, floor - 0.13, 1), (0.185, floor - 0.21, 1),
        (0.19, 0.11, 1), (0.218, 0.036, 1), (0.245, 0.02, 1), (foot * 0.77, 0.019, 1),
    ], floor


def ring_mesh(name, profile, height, materials):
    vertices, faces, shades, rings = [], [], [], []
    segments = 104
    for radius, z, shade in profile:
        indices = []
        for n in range(segments if radius else 1):
            angle = tau * n / segments
            r = radius * (1 + 0.009 * sin(angle * 3 + z) + 0.004 * cos(angle * 7 + z * 5))
            raised = min(1, radius / 0.2) * (z / height)**5 * 0.007 * sin(4 * angle + 0.2)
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


def punch_five_holes(piece, floor):
    bpy.context.view_layer.objects.active = piece
    for x, y in [(0, 0), (-0.085, -0.085), (0.085, -0.085), (-0.085, 0.085), (0.085, 0.085)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.030, depth=0.29, location=(x, y, floor - 0.04))
        cut = bpy.context.object
        hole = piece.modifiers.new("通気穴", "BOOLEAN")
        hole.operation, hole.object = "DIFFERENCE", cut
        bpy.context.view_layer.objects.active = piece
        bpy.ops.object.modifier_apply(modifier=hole.name)
        bpy.data.objects.remove(cut, do_unlink=True)


def render_image(scene, path):
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    with Image.open(path) as rendered:
        return rendered.convert("RGBA")


def save_webp(image, path, quality):
    temporary = path.with_suffix(".webp.partial")
    image.save(temporary, "WEBP", quality=quality, method=6)
    temporary.replace(path)


def render_hagal(name, shape, scratch):
    scene, cam = reset_scene((TILE, TILE), True)
    cam.data.type, cam.data.ortho_scale = "ORTHO", 2.71
    area("高窓", (-3.4, -3.8, 5.1), (0, 0, 1), 740, (1, 0.85, 0.68), 2.7, 3.8)
    area("北側の面光", (3.7, -2.5, 3.6), (0, 0, 1), 320, (0.65, 0.8, 1), 3.2)
    area("縁の反射", (1.1, 3.4, 4.7), (0, 0, 1), 930, (0.84, 0.92, 1), 2.4, 1.5)
    earth, _ = material("素地", (0.2, 0.106, 0.058), 0.69)
    cold, hot = glaze(False), glaze(True)
    profile, floor = outline(shape)
    piece = ring_mesh(name, profile, shape[0], (cold, earth))
    punch_five_holes(piece, floor)
    atlas = Image.new("RGBA", (TILE * COLS, TILE * VIEWS * 2 // COLS))
    for heat, mat in enumerate((cold, hot)):
        piece.data.materials[0] = mat
        for view in range(VIEWS):
            angle = view * tau / VIEWS
            distance = 5.4
            # The orbit lifts over the lip so that the five holes can be inspected.
            lift = {2: 0.47, 3: 1.91, 4: 0.49}.get(view, 0)
            z = shape[0] * 0.52 + (0.70 + 0.20 * sin(angle + 0.55) + lift) * distance
            cam.location = (distance * sin(angle), -distance * cos(angle), z)
            look_at(cam, (0, 0, shape[0] * 0.52))
            frame = render_image(scene, scratch / "hagal.png")
            n = view + heat * VIEWS
            atlas.paste(frame, ((n % COLS) * TILE, (n // COLS) * TILE))
    save_webp(atlas, OUTPUT / f"blender-hagal-{name}.webp", 84)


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
    names = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [*FORMS, "kiln"]
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix="rokuro-render-") as directory:
        scratch = Path(directory)
        for name in names:
            if name == "kiln":
                render_kiln(scratch)
            else:
                render_hagal(name, FORMS[name], scratch)


if __name__ == "__main__":
    main()
