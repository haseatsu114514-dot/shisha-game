"""交換式のハガルとヒーマネ。皿の7cm上を中心に正射影の2方向を描く。
RIG_BLEND=1 blender -b -P asset_sources/blender-rigs/heads.py -- /tmp/heads [model ...]
denoise.py で仕上げて remake/img/ui/served/ に保存 (WebP 94, method 6)。
"""
import os
import sys
from math import radians, tan
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from heat import HMS, SLEEVES, shield
from render import studio


def view(scene, zoom):
    angle = radians(32 if zoom else 10)
    cam = scene.camera
    cam.location.z = 7 + 160 * tan(angle)
    cam.rotation_euler.x = radians(90) - angle
    cam.data.ortho_scale = 20
    size = os.getenv("RIG_HEIGHT", "864") if zoom else os.getenv("RIG_SMALL", "280")
    scene.render.resolution_x = scene.render.resolution_y = int(size)


def render(name, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    key = name.split("-")[0]
    if key in HMS:
        shield(key, 4 if name.endswith("4") else 3, "-cube" in name)
    else:
        from bowls import bowl
        bowl(key)
    studio(scene, 70.7, 70.7, 33)
    for ob in scene.objects:
        if ob.type == "LIGHT" and ob.data.type == "AREA":
            ob.location.z -= 26
            ob.data.energy *= .65
    if key in HMS:
        scene.world.color = (.093, .093, .108)
    for zoom in (True, False):
        view(scene, zoom)
        prefix = "detail_" if zoom else ""
        scene.render.filepath = str(folder / f"{prefix}{name}.png")
        if zoom and os.getenv("RIG_BLEND"):
            bpy.ops.wm.save_as_mainfile(filepath=str(folder / f"{name}.blend"), compress=True)
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    output, *models = sys.argv[sys.argv.index("--") + 1:]
    target = Path(output).resolve()
    target.mkdir(parents=True, exist_ok=True)
    if not models:
        from bowls import BOWLS
        models = [*BOWLS, *HMS]
        models.extend(f"{key}-{layout}" for key in SLEEVES for layout in ("flat4", "cube3", "cube4"))
    for model in models:
        render(model, target)
