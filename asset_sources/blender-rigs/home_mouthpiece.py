"""RIG_HEIGHT=1500 RIG_SAMPLES=48 blender -b -P asset_sources/blender-rigs/home_mouthpiece.py -- <raw>
denoise.py <raw> <clean> の後、Lanczos で長辺1000pxのWebP（品質94、method 6）にして ui/served/ へ。

docs/shisha_reference.md §4。hose.py と同じハンドルを一人称用に撮る。
人物　なし。はじめの視点
場面　寝る前の家シーシャ
台　　選択中の台を held_ の層に表示
HMD　 装備中のヒーマネを別の層に表示
炭　　ヒーマネの中
ホース 黒いホースの先。手前の銀の継ぎから硬いグリップに続く
吸い口 銀の筒の先に黒い吸い口。チップなし
構図　穴が手前を向き、グリップの根元が下へ抜ける縦位置
"""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hose import handle
from render import rgb, studio, studio_glints
from tabletop import window_light


def render(folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    handle((0, 0, 0), (0, 0, 1), detail=True)
    studio(scene, 48, 5.76, 11.65)
    studio_glints(scene)
    window_light(scene)
    # At this distance the lip catches both the desk lamp and the blue window.
    for x, y, z, tone, energy in [
        (-8, 2, 23, "ffaf54", 1600), (8, -3, 20, "68baff", 950),
        (-8, -2, 8, "ffae63", 740), (9, -7, 2, "75b9ff", 560),
    ]:
        bpy.ops.object.light_add(type="AREA", location=(x, y, z))
        light = bpy.context.object
        light.rotation_euler = (Vector((0, 0, 15)) - light.location).to_track_quat("-Z", "Y").to_euler()
        light.data.shape, light.data.size, light.data.size_y = "RECTANGLE", 1.4, 9
        light.data.energy, light.data.color = energy, rgb(tone)[:3]
    camera = scene.camera
    camera.location = (0, -26, 34)
    camera.rotation_euler = (Vector((0, 0, 11.65)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "PERSP"
    camera.data.sensor_fit = "VERTICAL"
    camera.data.lens = 51.5
    scene.render.filepath = str(folder / "home_mouthpiece.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    render(Path(sys.argv[sys.argv.index("--") + 1]).resolve())
