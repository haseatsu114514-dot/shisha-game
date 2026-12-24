"""着せ替えと炭焼きで同じトングを使用。Blender 4.3+、Cycles CPU。
リポジトリルートから
blender -b -t 4 --python-exit-code 1 -P asset_sources/tong-designs/render.py -- remake/img
末尾に aurora gold 等を付けると指定分のみ。環境変数 SAMPLES で試し刷りの品質を変更。
"""
from math import cos, pi, radians, sin
import os
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from designs import DESIGNS
from forms import metal


def fold(mat, spread, turn, bend):
    # 各アームの根元の姿勢に合わせて、曲げたばね板でつなぐ。
    vertices, faces = [], []
    for i in range(49):
        a = pi*i/48
        for y in (-7, 7):
            vertices.append((-11*sin(a) - y*sin(bend)*cos(turn)*cos(a),
                             y*cos(turn)*cos(bend) + spread*cos(a),
                             -10*cos(a) + y*sin(turn)))
        if i:
            j = 2*i
            faces.append((j-2,j,j+1,j-1))
    mesh = bpy.data.meshes.new("Fold")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(mat)
    for f in mesh.polygons:
        f.use_smooth = True
    obj = bpy.data.objects.new("Spring", mesh)
    bpy.context.collection.objects.link(obj)
    solid = obj.modifiers.new("Steel", "SOLIDIFY")
    solid.thickness = 2
    solid.offset = 0
    edge = obj.modifiers.new("Rim", "BEVEL")
    edge.width, edge.segments = .58, 3
    return obj


def assembly(arm, name, held):
    # アームの長さ方向を X とし、握る部分の裏に折り返しを配置。
    spread = 2.2 if held else 5.5
    turn = radians(38 if held else 29)
    bend = radians(5.85)
    pieces = [fold(arm[0].data.materials[0], spread, turn, bend)]
    for obj in arm:
        other = obj.copy()
        bpy.context.collection.objects.link(other)
        for item, sign in [(obj, -1), (other, 1)]:
            shift = Matrix.Translation((0, sign*spread, -10*sign))
            pose = Matrix.Rotation(sign*bend, 4, 'Z') @ Matrix.Rotation(turn, 4, 'X')
            item.matrix_world = shift @ pose @ Matrix.Diagonal((1, sign, 1, 1)) @ item.matrix_world
            pieces.append(item)
    if name == "ruby":
        from ruby import strap
        before = set(bpy.context.scene.objects)
        strap()
        pieces.extend(obj for obj in bpy.context.scene.objects if obj not in before)
    angle = radians(11.6 if held else 1.6)
    place = Matrix.Scale(.001, 4) @ Matrix.Rotation(angle, 4, "Z")
    place = place @ Matrix.Rotation(radians(14 if held else -8), 4, "Y")
    for obj in pieces:
        obj.matrix_world = place @ obj.matrix_world
    if held:
        # すぐ上に重なる指の影と映り込み。
        bpy.ops.mesh.primitive_cube_add(location=(.039,.013,.032),rotation=(0,0,.34))
        hand = bpy.context.object
        hand.dimensions = (.086,.054,.013)
        hand.visible_camera = False
        hand.data.materials.append(metal("Grip", "#33222b", .62, .04))


def studio(held, name):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = int(os.getenv("SAMPLES", "84"))
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("Charcoal studio")
    scene.world.color = (.18,.19,.21)
    render = scene.render
    render.film_transparent = True
    render.image_settings.file_format = "WEBP"
    render.image_settings.color_mode = "RGBA"
    render.image_settings.quality = 97
    render.resolution_percentage = 100
    if held:
        # 手元の原画と同寸。ばねの中央は (99, 997)。
        render.resolution_x, render.resolution_y = 800, 1200
        scale = 1.64
        cam = ((400-99)/scale, (997-600)/scale, 600)
        width = 1200/scale
        render.use_border = True
        render.border_min_x, render.border_max_x = .01, .68
        render.border_min_y, render.border_max_y = .11, .32
    else:
        render.resolution_x, render.resolution_y = 1280, 456
        cam = (97 if name == 'ruby' else 107, 5.5, 600)
        width = 290 if name == "ruby" else 259
    bpy.ops.object.camera_add(location=Vector(cam)*.001)
    scene.camera = bpy.context.object
    scene.camera.data.type = 'ORTHO'
    scene.camera.data.ortho_scale = width*.001

    def softbox(x, y, z, w, h, power, tint):
        bpy.ops.object.light_add(type='AREA',location=Vector((x,y,z))*.001)
        obj = bpy.context.object
        obj.rotation_euler = (Vector((.11, .01, 0)) - obj.location).to_track_quat('-Z','Y').to_euler()
        obj.data.shape = 'RECTANGLE'
        obj.data.size, obj.data.size_y = w*.001, h*.001
        obj.data.energy, obj.data.color = power, tint

    # 折り返した鋼板に沿って白い帯と暖かい縁を出す。
    softbox(120, -310, 180 if not held else 100, 390, 110, .125, (1,.97,.96))
    softbox(26, -235, 178 if not held else 105, 48, 220, .10, (.86,.93,1))
    softbox(174, -218, 175 if not held else 126, 48, 185, .106, (1,.98,.94))
    softbox(65, 115, 195, 310, 60, .44, (.82,.91,1))
    softbox(176, 155, -30, 280, 85, 1.35, (1,.79,.53))
    if held:
        softbox(276, -140, 82, 190, 35, .13, (1, .59, .28))
    return scene


def render(out, name, pose):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    held = pose == "held"
    scene = studio(held, name)
    bpy.ops.object.select_all(action='DESELECT')
    before = set(scene.objects)
    DESIGNS[name]()
    arm = [obj for obj in scene.objects if obj not in before]
    bpy.ops.object.select_all(action='DESELECT')
    for obj in arm:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = arm[0]
    bpy.ops.object.convert(target='MESH')
    parts = list(bpy.context.selected_objects)
    if pose == "jaw":
        # 炭の上で開閉する片腕。256 × 64 mm の枠を heat-tongs.js と共有。
        scene.render.resolution_x, scene.render.resolution_y = 512, 128
        scene.camera.location = (.115, 0, .60)
        scene.camera.data.ortho_scale = .256
        scene.cycles.samples = min(scene.cycles.samples, 36)
        place = Matrix.Scale(.001, 4) @ Matrix.Rotation(radians(29), 4, 'X')
        for obj in parts:
            obj.matrix_world = place @ obj.matrix_world
        target = f"tongs/jaws/{name}"
    else:
        assembly(parts, name, held)
        target = f"ui/vertical-craft/craft-coal-tongs-{name}" if held else f"tongs/{name}"
    if pose == "product" and os.getenv("BLEND_OUT"):
        source = Path(os.environ["BLEND_OUT"]).resolve()
        source.mkdir(parents=True, exist_ok=True)
        scene.render.filepath = f"//{name}.webp"
        bpy.ops.wm.save_as_mainfile(filepath=str(source / (name+".blend")), compress=True)
    scene.render.filepath = str(out / (target + ".webp"))
    bpy.ops.render.render(write_still=True)


folder, *selection = sys.argv[sys.argv.index("--") + 1:]
poses = ("product", "held", "jaw")
only = os.getenv("POSE")
if only and only not in poses:
    raise ValueError(f"Unknown pose: {only}")
for key in selection or DESIGNS:
    for pose in ([only] if only else poses):
        render(Path(folder).resolve(), key, pose)
