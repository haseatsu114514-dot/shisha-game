"""Bake the #5187 wet cut into the existing bench sprites with Blender 4.3.
blender -b -t 4 --factory-startup --python-exit-code 1 -P asset_sources/flavor-5187/render_packs.py -- /tmp/packs [silicone clay phunnel rokuro]
Copy bowl_packed*.png into assets/ui/making, then run build_manifest.py --making-only with those basenames.

造形と参照写真は render_flavor.py と同じ（docs/shisha_reference.md §4.2）。
人物・台・ホース・吸い口なし。詰める工程でアルミ・HMD・炭はまだない。
既存の空ハガルの構図と口に合わせた正投影。ろくろだけは器ごとに縁を切り抜く。
"""
import os
import sys
from math import asin, cos, sin
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from render_flavor import Packing, lathe, leaves, studio

# Inner lip on the original 768px canvas (centre y, radii), then spout y and radius.
MOUTHS = {
    "silicone": (157, 204, 99, 167, 53),
    "clay": (138, 221, 107, 0, 0),
    "phunnel": (196, 232, 112, 195, 59),
}
PACKS = {
    "airy": Packing(232, 8.91, 1.12, 9.13, 1.31),
    "normal": Packing(315, 8.32, .78, 8.86, 1.06),
    "firm": Packing(405, 7.94, .34, 8.20, .81),
}
RIM = 9.16
RADIUS = 3.45


def opening(scene, kind):
    y, rx, ry, spout_y, neck = MOUTHS[kind]
    camera = scene.camera
    angle = asin(ry / rx)
    pixel = RADIUS / rx
    camera.data.ortho_scale = 768 * pixel
    camera.data.shift_y = (y - 384) / 768
    camera.location = Vector((0, 0, RIM)) + 30 * Vector((0, -cos(angle), sin(angle)))
    camera.rotation_euler = (Vector((0, 0, RIM)) - camera.location).to_track_quat("-Z", "Y").to_euler()

    # Geometry hidden by the front rim or the chimney must not cover either
    # when the wet leaves are composited back onto the empty bowl.
    matte = bpy.data.materials.new("Holdout")
    matte.use_nodes = True
    tree = matte.node_tree
    holdout = tree.nodes.new("ShaderNodeHoldout")
    tree.links.new(holdout.outputs[0], tree.nodes["Material Output"].inputs["Surface"])
    lathe("Inner wall", [(RIM, RADIUS), (7.2, RADIUS)], matte, 192)
    if neck:
        z = RIM + (y - spout_y) * pixel / cos(angle)
        r = neck * pixel
        lathe("Open spout", [(7.4, r + .67), (z - .55, r + .20), (z, r), (z, .01)], matte, 192)


def composite(scene, folder, kind, name):
    scene.use_nodes = True
    tree = scene.node_tree
    tree.nodes.clear()
    background = tree.nodes.new("CompositorNodeImage")
    source = HERE.parents[1] / "assets" / "ui" / "making" / f"bowl_empty_{kind}.png"
    background.image = bpy.data.images.load(str(source))
    leaf = tree.nodes.new("CompositorNodeRLayers").outputs["Image"]
    over = tree.nodes.new("CompositorNodeAlphaOver")
    tree.links.new(background.outputs["Image"], over.inputs[1])
    tree.links.new(leaf, over.inputs[2])
    tree.links.new(over.outputs[0], tree.nodes.new("CompositorNodeComposite").inputs[0])
    # Finished editions tint the vessel only. Keep a registered clean leaf pass.
    clean = tree.nodes.new("CompositorNodeOutputFile")
    clean.base_path = str(folder)
    clean.file_slots[0].path = name + "_leaves"
    tree.links.new(leaf, clean.inputs[0])


def render(folder, kind, density):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = studio("clay", backdrop=False)
    scene.cycles.samples = int(os.getenv("RIG_SAMPLES", 32))
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.camera.data.type = "ORTHO"
    # Move the back strip out of the shallow camera's mirror direction.
    for light in (ob for ob in scene.objects if ob.type == "LIGHT"):
        if light.location.y > 4:
            light.data.energy *= .24
        else:
            light.data.size *= 1.45
            light.data.size_y *= 1.5
    if kind == "rokuro":
        # Full face for all six hand-thrown mouths; let the game mask the spout.
        name = f"bowl_packed_clay_{density}_top"
        scene.render.resolution_x = scene.render.resolution_y = 448
        scene.camera.location = (0, 0, 35)
        scene.camera.rotation_euler = (0, 0, 0)
        scene.camera.data.ortho_scale = 6.72
    else:
        prefix = "" if kind == "silicone" else kind + "_"
        name = f"bowl_packed_{prefix}{density}"
        scene.render.resolution_x = scene.render.resolution_y = 768
        opening(scene, kind)
        composite(scene, folder, kind, name)
    leaves("phunnel" if kind in ("phunnel", "silicone") else "clay", PACKS[density])
    scene.render.dither_intensity = 0
    scene.render.filepath = str(folder / f"{name}.png")
    bpy.ops.render.render(write_still=True)
    if kind != "rokuro":
        (folder / f"{name}_leaves0001.png").replace(folder / f"{name}_leaves.png")


if __name__ == "__main__":
    output, *models = sys.argv[sys.argv.index("--") + 1:]
    target = Path(output).resolve()
    target.mkdir(parents=True, exist_ok=True)
    for model in models or [*MOUTHS, "rokuro"]:
        for pack in PACKS:
            render(target, model, pack)
