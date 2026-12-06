"""Render the camel race's side-on hoof dust atlas in Blender 4.3+.

From the repository root, using Blender's Python with Pillow available:
  blender -b --factory-startup -t 4 --python \
    asset_sources/ch4-camel-race/render_blender_dust.py
The six straight-alpha cells run left to right, with the hoof at (0.90, 0.72).
"""
import argparse
import math
from pathlib import Path
import random
import sys
import tempfile

import bpy
from mathutils import Vector
from PIL import Image


TILE_SIZE = 192
AGES = (0.10, 0.21, 0.34, 0.48, 0.65, 0.82)
OUTPUT = "remake/img/ui/camel_race/world/blender-dust.webp"


def math_node(nodes, links, operation, a, b):
    node = nodes.new("ShaderNodeMath")
    node.operation = operation
    for inlet, value in zip(node.inputs, (a, b)):
        if isinstance(value, bpy.types.NodeSocket):
            links.new(value, inlet)
        else:
            inlet.default_value = value
    return node.outputs[0]


def ellipsoid(nodes, links, position, center, radius, density):
    offset = nodes.new("ShaderNodeVectorMath")
    offset.operation = "SUBTRACT"
    links.new(position, offset.inputs[0])
    offset.inputs[1].default_value = center
    scale = nodes.new("ShaderNodeVectorMath")
    scale.operation = "DIVIDE"
    links.new(offset.outputs[0], scale.inputs[0])
    scale.inputs[1].default_value = radius
    length = nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    links.new(scale.outputs[0], length.inputs[0])
    edge = math_node(nodes, links, "SUBTRACT", 1, length.outputs["Value"])
    clipped = math_node(nodes, links, "MAXIMUM", edge, 0)
    falloff = math_node(nodes, links, "POWER", clipped, 1.25)
    return math_node(nodes, links, "MULTIPLY", falloff, density)


def make_plume(age):
    material = bpy.data.materials.new("Backlit sand in suspension")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    position = nodes.new("ShaderNodeNewGeometry").outputs["Position"]
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 18
    noise.inputs["Detail"].default_value = 3
    links.new(position, noise.inputs["Vector"])
    variation = math_node(nodes, links, "MULTIPLY", noise.outputs["Fac"], 1.8)
    variation = math_node(nodes, links, "ADD", 0.12, variation)

    spread = 0.78 + age * 0.25
    density = 10.0 * (1.06 - age) ** 1.35
    # The impact starts at the right; overlapping turbulent lobes trail to
    # the left and settle towards the ground as the cloud expands.
    lobes = (
        (0.61, 0.02, -0.30, 0.22, 0.17, 0.19, 1.10),
        (0.44, -0.04, -0.20, 0.28, 0.20, 0.28, 1.24),
        (0.18, 0.06, -0.08, 0.32, 0.25, 0.27, 1.20),
        (-0.06, 0.00, -0.06, 0.31, 0.17, 0.21, 1.00),
        (-0.33, 0.06, -0.14, 0.38, 0.24, 0.24, 0.77),
        (-0.54, -0.02, -0.21, 0.30, 0.18, 0.16, 0.48),
        (-0.07, 0.00, -0.31, 0.55, 0.23, 0.14, 0.64),
    )
    field = 0
    for i, (x, y, z, rx, ry, rz, strength) in enumerate(lobes):
        offset = (0.80 - x) * (1 - spread) - age * (0.05 + i * 0.017)
        lift = math.sin(age * math.pi) * (0.20 - i * 0.012) - age * 0.12
        center = (x + offset, y, z + lift)
        radius = (rx * spread, ry * (0.88 + age * 0.28), rz * (0.92 + age * 0.12))
        blob = ellipsoid(nodes, links, position, center, radius, density * strength)
        field = math_node(nodes, links, "ADD", field, blob)

    below = math_node(nodes, links, "MULTIPLY", field, variation)
    volume = nodes.new("ShaderNodeVolumePrincipled")
    volume.inputs["Color"].default_value = (0.71, 0.48, 0.28, 1)
    volume.inputs["Anisotropy"].default_value = 0.38
    # A low warm fill keeps the dust readable over both lit and shaded sand.
    volume.inputs["Emission Color"].default_value = (1.0, 0.62, 0.34, 1)
    strength = math_node(nodes, links, "MULTIPLY", below, 0.048)
    links.new(strength, volume.inputs["Emission Strength"])
    links.new(below, volume.inputs["Density"])
    output = nodes.new("ShaderNodeOutputMaterial")
    links.new(volume.outputs[0], output.inputs["Volume"])

    bpy.ops.mesh.primitive_cube_add(size=2.18)
    box = bpy.context.object
    box.name = "Turbulent hoof plume"
    box.scale.y = 0.45
    box.data.materials.append(material)
    return box, material


def make_grains(age, materials):
    rng = random.Random(208)
    vertices, faces, color_indices = [], [], []
    for _ in range(94):
        speed = rng.uniform(0.48, 2.03)
        lift = rng.uniform(0.18, 2.74)
        grain_depth = rng.uniform(-0.39, 0.29)
        initial = rng.uniform(0.04, 0.30)
        size = rng.uniform(0.0043, 0.0119)
        shade = rng.randrange(len(materials))
        x = 0.79 - initial - speed * age
        z = -0.42 + lift * age - 1.70 * age * age
        if z < -0.45 or x < -0.97:
            continue
        y = grain_depth * (0.55 + 0.45 * age)
        length = size * (1.4 + 0.54 * speed)
        tilt = (lift - 3.40 * age) * 0.48
        dx, dz = length * math.cos(tilt), -length * math.sin(tilt)
        px, pz = size * math.sin(tilt), size * math.cos(tilt)
        base = len(vertices)
        vertices.extend((
            (x - dx, y, z - dz), (x + dx, y, z + dz),
            (x + px, y, z + pz), (x, y + size, z),
            (x - px, y, z - pz), (x, y - size, z),
        ))
        for side in range(4):
            first = base + 2 + side
            second = base + 2 + (side + 1) % 4
            faces.extend(((base, first, second), (base + 1, second, first)))
            color_indices.extend((shade, shade))
    mesh = bpy.data.meshes.new("Ejected sand grains")
    mesh.from_pydata(vertices, [], faces)
    obj = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.collection.objects.link(obj)
    for material in materials:
        mesh.materials.append(material)
    for polygon, shade in zip(mesh.polygons, color_indices):
        polygon.material_index = shade
    return obj, mesh


def area_light(name, energy, color, location, size):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = color
    data.shape = "DISK"
    data.size = size
    light = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(light)
    light.location = location
    light.rotation_euler = (-Vector(location)).to_track_quat("-Z", "Y").to_euler()


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    camera = bpy.data.objects.new("Track-level orthographic camera", bpy.data.cameras.new("Dust camera"))
    bpy.context.collection.objects.link(camera)
    camera.location = (0, -6, 0)
    camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 2
    scene.camera = camera
    scene.world = bpy.data.worlds.new("Desert sky fill")
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get("Background")
    background.inputs["Color"].default_value = (0.8, 0.64, 0.44, 1)
    background.inputs["Strength"].default_value = 0.5
    area_light("Low amber sun", 290, (1.0, 0.62, 0.34), (1.6, 2.8, 1.0), 1.7)
    area_light("Warm bounce from the course", 65, (1.0, 0.80, 0.54), (0.4, -2.2, 3.0), 2.6)

    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = False
    scene.cycles.adaptive_threshold = 0.025
    scene.render.film_transparent = True
    scene.render.resolution_x = 256
    scene.render.resolution_y = 256
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    return scene


def grain_materials():
    materials = []
    for i, color in enumerate(((0.64, 0.37, 0.17), (0.92, 0.61, 0.31), (1.0, 0.81, 0.52))):
        material = bpy.data.materials.new(f"Sand grain mineral {i + 1}")
        material.use_nodes = True
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = (*color, 1)
        shader.inputs["Roughness"].default_value = 0.77
        shader.inputs["Emission Color"].default_value = (*color, 1)
        shader.inputs["Emission Strength"].default_value = 0.16
        materials.append(material)
    return materials


def bake(output):
    scene = setup()
    materials = grain_materials()
    atlas = Image.new("RGBA", (TILE_SIZE * len(AGES), TILE_SIZE))
    with tempfile.TemporaryDirectory(prefix="camel-dust-") as temp:
        for i, age in enumerate(AGES):
            box, material = make_plume(age)
            grains, grain_mesh = make_grains(age, materials)
            file = Path(temp) / f"dust-{i}.png"
            scene.render.filepath = str(file)
            bpy.ops.render.render(write_still=True)
            with Image.open(file) as rendered:
                frame = rendered.convert("RGBA").resize((TILE_SIZE, TILE_SIZE), Image.Resampling.LANCZOS)
                atlas.paste(frame, (i * TILE_SIZE, 0))
            box_mesh = box.data
            bpy.data.objects.remove(box, do_unlink=True)
            bpy.data.objects.remove(grains, do_unlink=True)
            bpy.data.meshes.remove(box_mesh)
            bpy.data.meshes.remove(grain_mesh)
            bpy.data.materials.remove(material)
    output.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(output, "WEBP", quality=84, method=6)


if __name__ == "__main__":
    arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path(OUTPUT))
    bake(parser.parse_args(arguments).output)
