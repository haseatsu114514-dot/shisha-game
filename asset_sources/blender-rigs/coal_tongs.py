"""炭焼き立ち絵用。リポジトリのルートで Blender 4.3+ と Node を使用。
blender -b -t 4 --python-exit-code 1 -P asset_sources/blender-rigs/coal_tongs.py -- remake/img/ui/vertical-craft
末尾に silver mint 等を付けると指定色のみ。個別形状の5本は ../tong-designs/render.py を使う。
元絵 craft-coal-hajime.webp の
左上が (0,0)。1px = 1mm とし、指と重なる柄も含めて透過 WebP に描画する。
"""

import json
import subprocess
import sys
from math import pi, sin
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tong-designs"))
from designs import DESIGNS


def palettes():
    script = """import { paletteSkinsFor } from './remake/js/core/tool-skins.js';
                console.log(JSON.stringify(paletteSkinsFor('tongs')));"""
    skins = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", script]))
    silver = dict(base="#bab2b0", light="#fff5ed", dark="#5a484a")
    return {"silver": silver, **{skin["id"]: skin for skin in skins if skin["id"] not in DESIGNS}}


def point(x, y, z):
    return Vector(((x - 400) * .001, (600 - y) * .001, z * .001))


def studio():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("Room")
    scene.world.color = (.32, .28, .31)
    render = scene.render
    render.film_transparent = True
    render.resolution_x, render.resolution_y, render.resolution_percentage = 800, 1200, 100
    render.image_settings.file_format = "WEBP"
    render.image_settings.color_mode = "RGBA"
    render.image_settings.quality = 100
    # 余白を切り捨てず、サンプリングだけ手元に限定。
    render.use_border = True
    render.border_min_x, render.border_max_x = .08, .6
    render.border_min_y, render.border_max_y = .14, .29
    bpy.ops.object.camera_add(location=point(400, 600, 1000))
    scene.camera = bpy.context.object
    scene.camera.data.type = "ORTHO"
    scene.camera.data.ortho_scale = 1.2

    def strip(x, y, z, width, height, power, tint):
        bpy.ops.object.light_add(type="AREA", location=point(x, y, z))
        obj = bpy.context.object
        obj.rotation_euler = (point(300, 940, 0) - obj.location).to_track_quat("-Z", "Y").to_euler()
        obj.data.shape = "RECTANGLE"
        obj.data.size, obj.data.size_y = width, height
        obj.data.energy, obj.data.color = power, tint

    strip(280, 705, 275, .62, .095, .66, (1, .97, .94))
    strip(350, 960, 320, .075, .44, .235, (.96, .94, 1))
    strip(435, 1170, 170, .55, .075, .41, (1, .56, .32))
    return scene


def metal(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = .86
    bsdf.inputs["Roughness"].default_value = .29
    return mat


def paint(mat, color):
    # スキンの sRGB を Blender の線形 RGB へ。
    def linear(c):
        return c / 12.92 if c < .04045 else ((c + .055) / 1.055) ** 2.4
    rgb = [linear(int(color[i:i + 2], 16) / 255) for i in (1, 3, 5)]
    mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*rgb, 1)


# 各断面の x、上端、下端。先端は左右の縁に丸い山を打ち出したスプーン形。
UPPER = [
    (99, 990, 1003), (155, 970, 985), (215, 951, 966), (280, 929, 943),
    (350, 905, 918), (377, 896, 908), (383, 892, 909), (389, 889, 910),
    (394, 889, 909), (399, 886, 907), (402, 885, 900), (408, 885, 903),
    (413, 883, 902), (417, 883, 900), (419, 882, 895), (424, 882, 899),
    (430, 883, 898), (434, 882, 892), (440, 883, 896), (445, 885, 896),
    (448, 886, 893), (451, 887, 894), (453, 889, 892), (453.4, 890, 891),
]
LOWER = [
    (99, 987, 1002), (160, 980, 996), (225, 972, 987), (280, 967, 981),
    (350, 960, 973), (384, 957, 970), (391, 953, 972), (398, 953, 974),
    (403, 954, 975), (407, 960, 975), (410, 955, 974), (415, 953, 975),
    (420, 954, 975), (423, 959, 973), (428, 953, 973), (433, 953, 972),
    (439, 959, 970), (444, 953, 969), (449, 952, 967), (454, 954, 963),
    (457, 952, 960), (459, 953, 957), (459.5, 954, 955),
]


def arm(profile, side, materials):
    # 平たい帯の両縁に面取り。先端に向けてひねり、幅の広い部分を湾曲させる。
    section = [(0, -2), (.055, -.6), (.16, 0), (.44, .22), (.77, .05),
               (.86, -.22), (.94, -.65), (1, -1.8), (.95, -3), (.08, -3)]
    faces, verts = [], []
    n = len(section)
    for i, (x, top, bottom) in enumerate(profile):
        cup = sin(pi * (x - 375) / 86) if x > 375 else 0
        twist = (.24 - (x - 220) / 470) * side
        for f, bevel in section:
            dy = (f - .5) * (bottom - top)
            depth = 4 * side + bevel + twist * dy - side * cup * sin(pi * f) * 2.6
            verts.append(point(x, (top + bottom) / 2 + dy, depth))
        if i:
            for j in range(n):
                a, b = (i - 1) * n + j, (i - 1) * n + (j + 1) % n
                faces.append((a, b, b + n, a + n))
    end = len(verts) - n
    faces.extend([tuple(reversed(range(n))), tuple(range(end, end + n))])
    mesh = bpy.data.meshes.new("Pressed steel")
    mesh.from_pydata(verts, [], faces)
    for mat in materials:
        mesh.materials.append(mat)
    for i, face in enumerate(mesh.polygons):
        face.material_index = (2, 1, 0, 0, 0, 2, 2, 2, 2, 2)[i % n]
        face.use_smooth = True
    obj = bpy.data.objects.new("Upper" if side > 0 else "Lower", mesh)
    bpy.context.collection.objects.link(obj)
    obj.modifiers.new("Round scallops", "SUBSURF").render_levels = 2


def model(materials):
    arm(UPPER, 1, materials)
    arm(LOWER, -1, materials)
    bpy.ops.mesh.primitive_torus_add(location=point(98, 998, 0), major_radius=.011,
                                    minor_radius=.0037, rotation=(.36, .26, 0))
    ring = bpy.context.object
    ring.name = "Hanging loop"
    ring.data.materials.append(materials[0])
    bpy.ops.object.shade_smooth()
    # 指のすぐ下に落ちる影だけを焼き込む。指そのものは元の立ち絵の別レイヤー。
    bpy.ops.mesh.primitive_cube_add(location=point(160, 974, 22), rotation=(0, 0, .34))
    hand = bpy.context.object
    hand.name = "Grip shadow"
    hand.dimensions = (.135, .082, .012)
    hand.visible_camera = False
    hand.data.materials.append(metal("Shadow"))
    paint(hand.active_material, "#271812")


scene = studio()
materials = [metal(name) for name in ("base", "light", "dark")]
model(materials)
out, *selected = sys.argv[sys.argv.index("--") + 1:]
colors = palettes()
if DESIGNS.keys() & set(selected):
    raise SystemExit("個別形状は asset_sources/tong-designs/render.py で生成してください")
for key in selected or colors:
    for mat in materials:
        paint(mat, colors[key][mat.name])
    scene.render.filepath = str(Path(out).resolve() / f"craft-coal-tongs-{key}.webp")
    bpy.ops.render.render(write_still=True)
