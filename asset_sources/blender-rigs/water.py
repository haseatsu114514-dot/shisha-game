"""Open glass bases for the water step. From the repository root:
RIG_SAMPLES=32 blender -b -t 4 --python-exit-code 1 -P asset_sources/blender-rigs/water.py -- /tmp/glass [pro tabletop ...]
python3 asset_sources/blender-rigs/denoise.py /tmp/glass /tmp/glass-clean --glass
Encode the denoised PNGs to remake/img/ui/served/water_<name>.webp (Pillow quality 94, method 6).
When a model changes, check its water-bottle.js profile against the new 540×800 projection.
"""

import sys
from math import cos, radians
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).parent))
import render as rig

# docs/shisha_reference.md §4、実写は siryou の web-refs/images/stand-glassBase-smoke-01 と stand-russian-03。
# 人物なし。水入れ。装備した台のベース単体。ステム・パッキン・水中管を外した短くまっすぐな受け口。
# ハガル・HMD・炭・ホース・吸い口なし。正面から10度俯瞰。水と蛇口はゲームで合成する。
MODELS = [name for name in rig.DESIGNS if name in ("pro", "tabletop") or name.startswith("stand_")]


def open_bottle(name, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    _, h, alloy, enamel, tint, style = rig.DESIGNS[name]
    metal, dark, accent = rig.finishes(alloy, enamel, style)
    from trays import brushed
    brushed(metal, h, polished=style == "lotus")
    rig.bottle(style, h, tint, metal, dark, accent, open_mouth=True)

    prepare_opening(scene, style, h, tint, metal, dark, accent)
    scene.render.filepath = str(folder / (name + ".png"))
    bpy.ops.render.render(write_still=True)


def prepare_opening(scene, style, h, tint, metal, dark, accent):
    # Keep the centre transparent enough to read the waterline through coloured glass.
    tree = bpy.data.materials["Crystal"].node_tree
    facing = next(n for n in tree.nodes if n.type == "LAYER_WEIGHT")
    facing.inputs["Blend"].default_value = .36
    ramp = next(n for n in tree.nodes if n.type == "MAP_RANGE")
    ramp.inputs["From Max"].default_value = .86
    ramp.inputs["To Min"].default_value = .1 if style in ("classic", "cut", "wood") else .18
    ramp.inputs["To Max"].default_value = .76
    bs = tree.nodes["Principled BSDF"]
    bs.inputs["Transmission Weight"].default_value = .47
    bs.inputs["Roughness"].default_value = .052

    # The classic collar is integral to the bell, including its recessed opening.
    if style != "classic":
        def ring(label, profile, material):
            rig.lathe(label, [(h + z, r) for z, r in profile], material)

        ring("Glass rim", [(-.52, 3.43), (-.32, 3.77), (.32, 3.82), (.65, 3.71), (.73, 3.54),
                           (.73, 2.64), (.67, 2.49), (.42, 2.38), (-.82, 2.38)], rig.glass(tint, .48, open_mouth=True))
        ring("Fitting", [(-.18, 3.81), (.28, 3.9), (1.34, 3.88), (1.48, 3.77), (1.56, 3.68),
                         (1.56, 2.7), (1.46, 2.49), (1.28, 2.42), (.12, 2.42)], metal)
        ring("Interior", [(1.35, 2.43), (1.17, 2.37), (-.85, 2.37), (-.92, 2.42)], dark)
        ring("Inlay", [(.26, 3.91), (1.27, 3.91)], metal if style == "lotus" else accent)
        for z, radius, width in [(1.53, 2.68, .11), (1.33, 3.82, .14), (.2, 3.87, .14)]:
            rig.rim(h + z, radius, width, metal)

    # Leave the front edge of the sink clear. All bottles share one floor in the SVG.
    px = {"classic": 24.6, "cut": 25, "wood": 24.5, "lotus": 24}.get(style, 23)
    target = (655 - 400) / px / cos(radians(10))
    rig.studio(scene, 800 / px, 540 / px, target)
    scene.render.resolution_y = 800
    scene.render.resolution_x = 540
    for ob in scene.objects:
        if ob.type == "LIGHT":
            ob.data.energy *= .66 if style == "classic" else .84
    rig.studio_glints(scene)
    if style == "lotus":
        from tabletop import window_light
        window_light(scene)


if __name__ == "__main__":
    output, *models = sys.argv[sys.argv.index("--") + 1:]
    destination = Path(output).resolve()
    destination.mkdir(parents=True, exist_ok=True)
    for model in models or MODELS:
        open_bottle(model, destination)
