"""Bake the rokuro shader's tileable tint, moisture and height channels.

From the repo root, run blender -b -t 4 -P asset_sources/rokuro-blender/bake_clay_material.py.
The RGB output contains linear material data and is packed losslessly with ffmpeg.
"""

from math import tau
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import bpy


SIZE = 512
OUTPUT = Path(__file__).resolve().parents[2] / "remake/img/ui/rokuro/clay-material.webp"


def connect(tree, value, socket):
    if isinstance(value, bpy.types.NodeSocket):
        tree.links.new(value, socket)
    else:
        socket.default_value = value


def math_node(tree, operation, a, b=0):
    node = tree.nodes.new("ShaderNodeMath")
    node.operation = operation
    node.label = operation.title()
    connect(tree, a, node.inputs[0])
    connect(tree, b, node.inputs[1])
    return node.outputs[0]


def coordinates(tree, u, v):
    # A 4D torus lets the noise cross both texture seams without a hard edge.
    vector = tree.nodes.new("ShaderNodeCombineXYZ")
    for index, (wave, angle) in enumerate((("COSINE", u), ("SINE", u), ("COSINE", v))):
        connect(tree, math_node(tree, wave, angle), vector.inputs[index])
    return vector.outputs[0], math_node(tree, "SINE", v)


def noise(tree, vector, w, scale, detail, label):
    node = tree.nodes.new("ShaderNodeTexNoise")
    node.label = label
    node.noise_dimensions = "4D"
    connect(tree, vector, node.inputs["Vector"])
    connect(tree, w, node.inputs["W"])
    node.inputs["Scale"].default_value = scale
    node.inputs["Detail"].default_value = detail
    return node.outputs["Fac"]


def clay_channels(tree):
    uv = tree.nodes.new("ShaderNodeTexCoord").outputs["UV"]
    split = tree.nodes.new("ShaderNodeSeparateXYZ")
    connect(tree, uv, split.inputs[0])
    u = math_node(tree, "MULTIPLY", split.outputs["X"], tau)
    v = math_node(tree, "MULTIPLY", split.outputs["Y"], tau)
    vector, w = coordinates(tree, u, v)
    clouds = noise(tree, vector, w, 2.3, 3, "Clay tint mottling")
    grit = noise(tree, vector, w, 23, 2, "Fine inclusions")
    slip = noise(tree, vector, w, 3.4, 2, "Wet slip pools")

    def blend(a, b, weight):
        return math_node(tree, "ADD", math_node(tree, "MULTIPLY", a, 1 - weight),
                         math_node(tree, "MULTIPLY", b, weight))

    tint = blend(clouds, grit, 0.34)
    wander = math_node(tree, "ADD", math_node(tree, "MULTIPLY", clouds, 2.8),
                       math_node(tree, "SINE", u))
    # The throwing lines mostly run around the pot with slowly varying pitch and depth.
    grooves = math_node(tree, "SINE", math_node(tree, "ADD", math_node(tree, "MULTIPLY", v, 19), wander))
    grooves = math_node(tree, "ADD", math_node(tree, "MULTIPLY", grooves, 0.5), 0.5)
    moisture = blend(slip, grooves, 0.28)
    height = blend(grooves, grit, 0.53)
    packed = tree.nodes.new("ShaderNodeCombineColor")
    packed.label = "R tint • G wet slip • B relief"
    for index, channel in enumerate((tint, moisture, height)):
        connect(tree, channel, packed.inputs[index])
    return packed.outputs[0]


def bake(output):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 8
    scene.cycles.use_denoising = False
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.view_settings.view_transform = "Raw"

    bpy.ops.mesh.primitive_plane_add(size=2)
    material = bpy.data.materials.new("Thrown clay material channels")
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    emitter = tree.nodes.new("ShaderNodeEmission")
    connect(tree, clay_channels(tree), emitter.inputs["Color"])
    surface = tree.nodes.new("ShaderNodeOutputMaterial")
    connect(tree, emitter.outputs["Emission"], surface.inputs["Surface"])
    bpy.context.object.data.materials.append(material)

    bpy.ops.object.camera_add(location=(0, 0, 2), rotation=(0, 0, 0))
    scene.camera = bpy.context.object
    scene.camera.data.type = "ORTHO"
    scene.camera.data.ortho_scale = 2
    scene.render.filepath = str(output)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as folder:
        png = Path(folder) / "clay-material.png"
        bake(png)
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(png),
                        "-c:v", "libwebp", "-lossless", "1", str(OUTPUT)], check=True)
