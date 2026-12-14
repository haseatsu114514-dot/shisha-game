"""提供画面の拡大用トレー。正面32度俯瞰、24cm四方、皿の上7cmを中心に投影。
RIG_SAMPLES=32 blender -b -t 2 -P asset_sources/blender-rigs/trays.py -- /tmp/trays [pro ...]
python3 asset_sources/blender-rigs/denoise.py /tmp/trays /tmp/clean
Encode the denoised tray_*.png in remake/img/ui/served/ (WebP quality 94, method 6).

docs/shisha_reference.md §4、実写 stand-russian-03、stand-stem-steel-01。
人物なし。完成した台の炭皿・受け座・軸上部だけ。ハガル、ヒーマネと炭は別の層。
ホースと吸い口は画角外。金属・七宝・皿の形は render.py の全身と共通。
"""
import os
import sys
from math import radians, tan
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render as rig

MODELS = [name for name in rig.DESIGNS if name in ("pro", "tabletop", "c_station") or name.startswith("stand_")]


def render(name, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    z, neck, alloy, enamel, _, style = rig.DESIGNS[name]
    metal = rig.finish(alloy, rig.ALLOYS[alloy], .93, .20)
    dark = rig.finish("Graphite", "191c2a", .26, .42)
    accent = rig.finish("Brass", enamel, .86, .23) if style == "classic" else rig.finish("Enamel", enamel, .3, .19)
    rig.stem(style, neck, z, metal, dark, accent)
    rig.tray(z, style, metal, dark, accent)
    # Only the part below the bowl's foot can be seen in this layer.
    bpy.data.objects.remove(scene.objects["Grommet"], do_unlink=True)
    rig.lathe("Sleeve", [(z + 1, 1.31), (z + 1.3, 1.31), (z + 1.56, 1.23), (z + 1.6, .9),
                         (z + 1.6, .55), (z + 1, .55)], dark)
    rig.rim(z + .63, 1.377, .056, accent)
    rig.rim(z + .96, 1.377, .038, dark)
    rig.inlay(z, style, metal, accent)

    # Neutral proxy for the separate bowl's contact shadow and dark reflection in the metal.
    shade = rig.finish("Shade", "322733", .01, .53)
    proxy = rig.lathe("Shadow only", [(z + 1.44, .01), (z + 1.44, 1.72), (z + 1.75, 1.8),
                      (z + 5.4, 1.61), (z + 7.6, 4.01), (z + 9.13, 4.01), (z + 9.13, .01)], shade)
    proxy.visible_camera = False

    rig.studio(scene, 70.7, 70.7, 33)
    cam = scene.camera
    cam.location.z = z + 7 - cam.location.y * tan(radians(32))
    cam.rotation_euler.x = radians(58)
    cam.data.ortho_scale = 24
    for ob in scene.objects:
        if ob.type == "LIGHT":
            ob.location.z += z - 26
    # A grazing pair of studio strips reflected in the broad metal dish.
    for x, y, height, width, length, power, color in [
        (-12, 32, 19, 8, 27, 5600, "ffefda"), (10, 24, 12, 3, 13, 1900, "ccedff"),
    ]:
        bpy.ops.object.light_add(type="AREA", location=(x, y, z + height))
        strip = bpy.context.object
        strip.rotation_euler = (Vector((0, 0, z)) - strip.location).to_track_quat("-Z", "Y").to_euler()
        strip.data.shape, strip.data.size, strip.data.size_y = "RECTANGLE", width, length
        strip.data.energy, strip.data.color = power, rig.rgb(color)[:3]
    scene.render.filepath = str(folder / f"tray_{name}.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    output, *models = sys.argv[sys.argv.index("--") + 1:]
    destination = Path(output).resolve()
    destination.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("RIG_HEIGHT", "960")
    for model in models or MODELS:
        render(model, destination)
