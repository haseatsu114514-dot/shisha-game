"""交換式の提供用ハガルとヒーマネ。皿の中心を原点に、render.py と同じ正射影で描く。
blender -b -P asset_sources/blender-rigs/heads.py -- /tmp/heads
denoise.py で仕上げて remake/img/ui/served/ に保存 (WebP 92, method 6)。
実写は docs/shisha_reference.md §4、日本の店の参考写真 bowl-phunnel-glazed,
bowl-solaris-suyaki, bowl-silicone-black, hmd-turkishLid-bowlFit,
hmd-lotus-kaloud-silver, hmd-amaboost-onBowl, coal-inHmd-glow の各 01。
人物なし、提供の一台の上部。角炭は中に隠れ、ホース・ステムは台の層。
"""
import os
import sys
from math import cos, sin, tau
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from render import band, cable, finish, lathe, mount, rim, studio

# 色は通常の道具絵を基準にし、ゲーム側で装備と同じ仕上げを適用する。
BOWLS = {
    "silicone_bowl": ("282330", [(1.46, 1.69), (1.76, 1.83), (4.92, 1.48),
                                 (5.95, 1.77), (7.42, 3.63), (8.51, 4.04)]),
    "suyaki_hagal": ("cb7040", [(1.48, 1.72), (1.74, 2.28), (2.07, 2.34),
                                (4.86, 2.01), (5.76, 2.3), (6.95, 3.77), (7.46, 3.98)]),
    "hagal_80beat": ("62416e", [(1.45, 1.98), (1.69, 2.16), (2.07, 2.1),
                                (4.86, 1.49), (5.61, 1.57), (6.43, 2.27), (7.5, 4.26), (8, 4.32)]),
}
SHAPES = {"tsutsu": [(4.5, 2), (5.1, 3.28), (5.76, 3.65), (8, 3.94)],
          "wan": [(4.83, 1.67), (5.25, 2.32), (5.91, 3.32), (7, 3.97), (8.1, 4.18)],
          "hira": [(5.32, 1.52), (6.39, 2.38), (7.44, 4.4), (8.31, 4.43)]}
for key, wall in SHAPES.items():
    for kind in ("", "_phunnel"):
        BOWLS[f"rokuro_{key}{kind}"] = ("126087", [(1.43, 1.68), (1.55, 1.94), (2, 1.82), *wall])


def bowl(name):
    color, profile = BOWLS[name]
    clay = name == "suyaki_hagal"
    body = finish("Bowl", color, 0, .46 if clay or name == "silicone_bowl" else .21)
    width = profile[-1][1]
    lathe("Hagal", [(1.43, .01), *profile, (8.81, width), (9.09, width - .09),
                    (9.16, width - .24), (9.16, .01)], body)
    rim(8.76, width, .099, body)
    if name == "hagal_80beat" or name.endswith("_phunnel"):
        glaze = finish("Lip", "a6dfee" if name.startswith("rokuro") else "aa86ab", .24)
        rim(8.33, width, .129, glaze)
        rim(1.73, 1.94 if name.startswith("rokuro") else 2.13, .104, glaze)
    if clay:
        for z in (7.94, 8.21):
            rim(z, width, .078, body)


def shield(name):
    silver = finish("Brushed aluminium", "eee6e1", .76, .35)
    dark = finish("Aperture", "251818", .05, .57)
    if name == "tanukish_lid":
        # The rolled rim of this open sleeve slopes down towards the handle.
        shell = lathe("Sloping wind cover", [(8.18, 4.3), (8.19, 4.48), (8.53, 4.55),
                      (14.19, 4.49), (14.27, 4.42), (14.26, 4.24), (8.31, 4.23)], silver)
        for v in shell.data.vertices:
            if v.co.z > 14:
                v.co.z -= v.co.x * .29
        rim(8.46, 4.49, .109, silver)
        for j in range(19):
            a = j * tau / 19
            for z in (9.54, 10.49, 11.44):
                mount(band(4.49, .244, .07, dark, "Perforation"), (0, 0, z), (sin(a), cos(a), 0))
        cable("Tab", [(4.34, 0, 11.8), (7.66, 0, 11.64), (8.94, 0, 12.16)], .23, silver, True)
    else:
        lotus = name == "lotos_hagal"
        base = 9.04 if lotus else 8.74
        lathe("Closed heat manager", [(base, .01), (base, 3.62), (base + .23, 4),
              (10.38, 4.08), (11.56, 3.95), (12.2, 3.53), (12.53, 2.96), (12.81, .31)], silver)
        rim(10.48, 4.07, .106, dark)
        rim(10.69, 4.05, .143, silver)
        for j in range(3):
            cable("Swirl vent", [((3.12 - u * .8) * cos(j * tau / 3 + u),
                  (3.12 - u * .8) * sin(j * tau / 3 + u), 12.51 + .19 * u)
                  for u in [k / 18 for k in range(16)]], .197, dark)
        if lotus:
            mount(band(3.57, .37, 3.71, dark, "Handle"), (0, 0, 10.59), (1, 0, .04))
            for i in range(5):
                mount(band(5.67 + i * .29, .418, .095, dark), (0, 0, 10.59), (1, 0, .04))
        else:
            grip = finish("Copper tabs", "d73513", .44, .23)
            band(12.61, .85, .42, silver)
            for side in (1, -1):
                for k in (0, 1, 2):
                    cable("Leaf grip", [(3.81, .1, 10.36), (5.12, -.04, 10.39 + .62 * side),
                          (6.77 - k * .36, -.12 * k, 10.44 + side * (1.05 + k * .46))], .285, grip, True)
    # Two dark cubes just below the lip, also present under the lid in the editable scene.
    ash = finish("Ash", "5c4945", 0, .94)
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cube_add(size=2.36, location=(side * 1.3, .12, 10.75))
        coal = bpy.context.object
        coal.name = "Charcoal"
        coal.data.materials.append(ash)
        bevel = coal.modifiers.new("Ash edge", "BEVEL")
        bevel.width, bevel.segments = .14, 3


def render(name, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    (bowl if name in BOWLS else shield)(name)
    # 20 cm square centred 7 cm above the tray. Same studio as a 52 cm stem.
    studio(scene, 70.7, 70.7, 33)
    scene.camera.location.z -= 26
    scene.camera.data.ortho_scale = 20
    for ob in scene.objects:
        if ob.type == "LIGHT":
            ob.location.z -= 26
    scene.render.filepath = str(folder / f"{name}.png")
    if os.getenv("RIG_BLEND"):
        bpy.ops.wm.save_as_mainfile(filepath=str(folder / f"{name}.blend"), compress=True)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    target = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
    target.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("RIG_HEIGHT", "640")
    for model in [*BOWLS, "tanukish_lid", "lotos_hagal", "amaburst_hms"]:
        render(model, target)
