"""Blender 4.3 + ImageMagick. From the repository root:
blender -b -t 4 -P asset_sources/blender-rigs/hose_masks.py -- remake/img/ui/served

docs/shisha_reference.md §4。造形・照合写真は render.py と hose.py を継承。
人物　なし
場面　提供・家シーシャ。シリコン部分の陰影だけを色替えに使う
台　　既存の正面図の5形状。特注台は限定3色と共通
HMD　 既存の装備品の層をそのまま使う
炭　　同上。HMDの中
ホース 右ポートから奥を回って手前の硬いハンドルに続く1本。手持ち版のみ左端へ
吸い口 チップなし。継ぎ金具・ハンドル・吸い口の色は元の絵を保つ
構図　正面10度俯瞰。served_ と held_ と同じ正射影。透明背景
"""
import os
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hose import hose_and_handle
from render import DESIGNS, bottle, finishes, heart, studio
from tabletop import coupling


def material(name, shader):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    node = tree.nodes.new(shader)
    tree.links.new(node.outputs[0], tree.nodes.new("ShaderNodeOutputMaterial").inputs[0])
    return mat, node


def silicone():
    """Map the surface normal to dark/base/light, with a narrow highlight at grazing angles."""
    mat, emission = material("Silicone", "ShaderNodeEmission")
    tree = mat.node_tree

    def math_node(operation, left, right):
        node = tree.nodes.new("ShaderNodeMath")
        node.operation = operation
        for index, value in enumerate((left, right)):
            if isinstance(value, (float, int)):
                node.inputs[index].default_value = value
            else:
                tree.links.new(value, node.inputs[index])
        return node.outputs[0]

    normal = tree.nodes.new("ShaderNodeNewGeometry").outputs["Normal"]
    dot = tree.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    tree.links.new(normal, dot.inputs[0])
    dot.inputs[1].default_value = (-.23, .09, .967)
    tone = math_node("ADD", .47, math_node("MULTIPLY", .408, dot.outputs["Value"]))
    facing = tree.nodes.new("ShaderNodeLayerWeight").outputs["Facing"]
    rim = math_node("POWER", facing, 2.5)
    shade = math_node("ADD", tone, math_node("MULTIPLY", .42, rim))
    tree.links.new(math_node("POWER", shade, 2.2), emission.inputs[0])
    return mat


def render(model, held, destination):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    # Only the port, handle and bottle can obscure the hose in the original projection.
    tray, neck, alloy, enamel, tint, style = DESIGNS[model]
    metal, dark, accent = finishes(alloy, enamel, style)
    bottle(style, neck, tint, metal, dark, accent)
    heart(neck, metal, dark, metal if style == "lotus" else accent, style == "classic")
    if style == "lotus":
        coupling(neck, metal)
    hose_and_handle(neck, classic=style == "classic", held=held)
    height = tray + 12.7
    studio(scene, height + 6, max(42, (height + 6) * .632), height / 2 - 1.55)
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.dither_intensity = 0
    holdout, _ = material("Holdout", "ShaderNodeHoldout")
    rubber = silicone()
    hose = scene.objects["Hose"]
    for obj in scene.objects:
        if obj.type in {"MESH", "CURVE"}:
            obj.data.materials.clear()
            obj.data.materials.append(rubber if obj == hose else holdout)

    with TemporaryDirectory() as folder:
        scene.render.filepath = str(Path(folder) / "mask.png")
        bpy.ops.render.render(write_still=True)
        width = 862 if model == "tabletop" else 632
        kind = "held" if held else "served"
        subprocess.run([
            "convert", scene.render.filepath, "-alpha", "set", "-filter", "Lanczos",
            "-resize", f"{width}x1000!", "-quality", "93", "-define", "webp:method=6",
            destination / f"hose_{kind}_{model}.webp",
        ], check=True)


if __name__ == "__main__":
    os.environ.update(RIG_HEIGHT="2000", RIG_SAMPLES="8")
    output = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
    output.mkdir(parents=True, exist_ok=True)
    for name in ("pro", "tabletop", "stand_stainless", "stand_walnut", "stand_custom"):
        for in_hand in (False, True):
            render(name, in_hand, output)
