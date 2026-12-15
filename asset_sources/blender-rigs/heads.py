"""交換式のハガルとヒーマネ。皿の7cm上を中心に正射影の2方向を描く。
RIG_BLEND=1 blender -b -P asset_sources/blender-rigs/heads.py -- /tmp/heads [model ...]
完成品用の器は通常の折り返しと、深いリッド用（-deep）の2種。シリコンには巻かない。
denoise.py で仕上げて remake/img/ui/served/ に保存 (WebP 94, method 6)。
"""
import os
import sys
from math import cos, radians, sin, tan
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from heat import HMS, SLEEVES, shield
from render import mesh, rgb, studio


def reflections(height=0, gain=1):
    """Reflect the room in the metal and glassy glaze, even below the tray.
    Keep the main strip lights for diffuse illumination and edge highlights.
    """
    for angle, width, bottom, top, tone, strength in [
        (-111, 10, -29, 22, "b5c9dd", .75),
        (-75, 19, -34, 29, "f6e7ca", 2.4),
        (-51, 3, -25, 17, "fff8ed", 4.5),
        (-40, 10, -30, 29, "261911", .4),
        (-18, 11, -17,  7, "be9167", .45),
        (  6,  5, -27, 32, "0d0c11", .5),
        ( 23,  3, -20, 20, "fff9ee", 2.1),
        ( 34,  7, -23, 21, "9eb5cc", 1.35),
        ( 57, 11, -20, 24, "1d1413", .5),
        ( 84, 15, -19, 37, "f9f2d7", .82),
        (126,  5, -23, 18, "bcd6ff", 3.0),
        (166, 19,  10, 41, "fff3d7", 1.25),
    ]:
        a = radians(angle)
        mat = bpy.data.materials.new("映り込み")
        mat.use_nodes = True
        mat.cycles.emission_sampling = "NONE"
        tree = mat.node_tree
        emit = tree.nodes.new("ShaderNodeEmission")
        emit.inputs[0].default_value = rgb(tone)
        emit.inputs[1].default_value = strength * gain
        tree.links.new(emit.outputs[0], tree.nodes["Material Output"].inputs[0])
        points = [(23*sin(a) + w*cos(a), -23*cos(a) + w*sin(a), z)
                  for w, z in [(-width/2, bottom), (width/2, bottom), (width/2, top + height), (-width/2, top + height)]]
        flag = mesh("窓と壁の映り込み", points, [(0, 1, 2, 3)], mat, False)
        flag.visible_camera = flag.visible_shadow = flag.visible_diffuse = False
        flag.visible_volume_scatter = flag.visible_transmission = False
        flag.display_type = "WIRE"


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
        from foil import wrap
        bowl(key)
        wrap(key, deep=name.endswith("-deep"))
    studio(scene, 70.7, 70.7, 33)
    for ob in scene.objects:
        if ob.type == "LIGHT" and ob.data.type == "AREA":
            ob.location.z -= 26
            ob.data.energy *= .54 if key in HMS else .65
            ob.data.color = tuple(.66 * c + .34 for c in ob.data.color)
    reflections()
    if key in HMS:
        scene.world.color = (.045, .039, .039)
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
        from foil import needs_foil
        models = [*BOWLS, *HMS]
        models.extend(f"{key}-deep" for key in BOWLS if needs_foil(key))
        models.extend(f"{key}-{layout}" for key in SLEEVES for layout in ("flat4", "cube3", "cube4"))
    for model in models:
        render(model, target)
