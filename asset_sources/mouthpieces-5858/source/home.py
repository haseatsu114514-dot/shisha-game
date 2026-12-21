"""First-person rig for the night at home, using the assembled Blender collection.

From asset_sources/mouthpieces-5858/ after mounted.py:
blender -b Mounted.blend -t 4 --python-exit-code 1 -P source/home.py
TARGET=home-clean bash source/polish.sh home-raw/*.png
mkdir -p ../../remake/img/mouthpieces/home
mogrify -path ../../remake/img/mouthpieces/home -format webp -quality 94 -define webp:method=6 home-clean/*.png

docs/shisha_reference.md §4 and the approved #5858 references and models.
人物　なし、はじめの一人称
場面　寝る前の家シーシャ
台　　held_ の層にプレイヤーが選んだ台
HMD　 同じく選択したボウルとヒーマネ
炭　　そのヒーマネの中
ホース 画面下の銀の継ぎから黒いグリップへ
吸い口 全案とも銀の軸に黒いゴムをかぶせたマイチップ
構図　標準の home_mouthpiece.py と同じ俯角。手前を向く吸い口からグリップの根元まで
"""
from pathlib import Path

import bpy
from mathutils import Vector


out = Path.cwd() / "home-raw"
out.mkdir(exist_ok=True)
models = sorted((s for s in bpy.data.scenes if not s.name.startswith("00")), key=lambda s: s.name)
assert len(models) in (20, 38)
camera = models[0].camera
camera.data.type = "PERSP"
camera.data.sensor_fit = "VERTICAL"
camera.data.lens = 49.5
camera.location = (0, -26, 17.5)
camera.rotation_euler = Vector((0, 26, -22.35)).to_track_quat("-Z", "Y").to_euler()

# Put the studio highlights on the grip and sleeve. The warm side faces the lamp.
for light in bpy.data.collections["Studio"].objects:
    if light.type == "LIGHT":
        light.location.z += 6
        if light.location.x < 0:
            light.data.color = (1, .66, .35)

for scene in models:
    root = next(o for o in scene.objects if "skin_id" in o)
    slug = root["skin_id"].split("-", 2)[-1]
    for part in root.children:
        if "Flexible hose" in part.name:
            part.hide_render = True
    # The vertical film fit keeps the grip centered at the same scale.
    # Leave room on both sides for the lantern handles, leaves and wings.
    scene.render.resolution_x = 216
    scene.render.resolution_y = 1000
    scene.cycles.samples = 18
    scene.render.filepath = str(out / (slug + ".png"))
    bpy.ops.render.render(write_still=True, scene=scene.name)
