"""Bake the #5187 wet cut into the existing bench sprites with Blender 4.3.
blender -b -t 4 --factory-startup --python-exit-code 1 -P asset_sources/flavor-5187/render_packs.py -- /tmp/packs [silicone clay phunnel rokuro rokuro_straight]
Copy bowl_packed*.png into assets/ui/making, then run build_manifest.py --making-only with those basenames.

造形と参照写真は render_flavor.py と同じ（docs/shisha_reference.md §4.2）。
さらにオーナー提示の手持ち2点・秤の上・白い器を、濡れた折り目と縁からの高さの参考にした。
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
    "airy": Packing(160, 9.11, 1.38, 9.46, 1.23),
    "normal": Packing(208, 8.96, .94, 9.19, 1.13),
    "firm": Packing(290, 8.94, .50, 9.035, .98),
}
# The scale builds up the entire surface, respecting front lip and spout
# occlusion at each height. Only the transparent leaf passes are needed.
FILL = {
    "low": Packing(59, 7.68, .56, 7.91, .88, bed=7.45, bed_clusters=18),
    "mid": Packing(145, 8.29, .78, 8.57, 1.02, bed=7.83, bed_clusters=73),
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
    # Extend below even the lowest torn edges in the first gram.
    lathe("Inner wall", [(RIM, RADIUS), (5.4, RADIUS)], matte, 192)
    if neck:
        z = RIM + (y - spout_y) * pixel / cos(angle)
        r = neck * pixel
        lathe("Open spout", [(7.4, r + .67), (z - .55, r + .20), (z, r), (z, .01)], matte, 192)


def passage_shadow(packing, density):
    """Shade the exposed floor below the opening, keeping the bowl's own drain visible."""
    shade = bpy.data.materials.new("Shadow under the cut")
    shade.use_nodes = True
    tree = shade.node_tree
    # A thin bed still lets light reach the floor. Fade the shade into the leaves.
    coord = tree.nodes.new("ShaderNodeTexCoord")
    length = tree.nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    tree.links.new(coord.outputs["Object"], length.inputs[0])
    fade = tree.nodes.new("ShaderNodeMapRange")
    fade.interpolation_type = "SMOOTHSTEP"
    fade.inputs["From Min"].default_value = 1.21
    fade.inputs["From Max"].default_value = 1.95
    fade.inputs["To Min"].default_value = {"low": .83, "mid": .34}.get(density, .026)
    tree.links.new(length.outputs["Value"], fade.inputs["Value"])
    tint = tree.nodes.new("ShaderNodeBsdfTransparent")
    tree.links.new(fade.outputs["Result"], tint.inputs["Color"])
    tree.links.new(tint.outputs[0], tree.nodes["Material Output"].inputs["Surface"])
    disk = lathe("Bed shadow", [(0, 1.96), (0, .001)], shade)
    disk.location.z = packing.bed - .10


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
    # A compact key produces a few readable glints on the folds. Keep the
    # back strip dim so the level, dense pack doesn't mirror a white band.
    scene.world.color = (.185, .12, .09)
    for light in (ob for ob in scene.objects if ob.type == "LIGHT"):
        light.data.energy *= .95
        if light.location.y > 4:
            light.data.energy *= .054
        else:
            if light.location.x < 0:
                light.location.y = 3.69
                light.rotation_euler = (Vector((0, -.11, 8.12)) - light.location).to_track_quat("-Z", "Y").to_euler()
            light.data.size *= .86
            light.data.size_y *= .86
    top = kind in ("rokuro", "rokuro_straight")
    straight = kind in ("clay", "rokuro_straight")
    if top:
        # Only the hand-thrown phunnels need a full face for the game's spout mask.
        suffix = "straight_top" if straight else "top"
        name = f"bowl_packed_clay_{density}_{suffix}"
        scene.render.resolution_x = scene.render.resolution_y = 448
        scene.camera.location = (0, 0, 35)
        scene.camera.rotation_euler = (0, 0, 0)
        scene.camera.data.ortho_scale = 6.72
    else:
        prefix = "" if kind == "silicone" else kind + "_"
        name = f"bowl_packed_{prefix}{density}"
        scene.render.resolution_x = scene.render.resolution_y = 768
        opening(scene, kind)
        if density in FILL:
            name += "_leaves"
        else:
            composite(scene, folder, kind, name)
    packing = FILL[density] if density in FILL else PACKS[density]
    if straight:
        passage_shadow(packing, density)
    leaves("straight" if straight else "clay" if top else "phunnel", packing)
    scene.render.dither_intensity = 0
    scene.render.filepath = str(folder / f"{name}.png")
    bpy.ops.render.render(write_still=True)
    if not top and density in PACKS:
        (folder / f"{name}_leaves0001.png").replace(folder / f"{name}_leaves.png")


if __name__ == "__main__":
    output, *models = sys.argv[sys.argv.index("--") + 1:]
    target = Path(output).resolve()
    target.mkdir(parents=True, exist_ok=True)
    for model in models or [*MOUTHS, "rokuro", "rokuro_straight"]:
        for pack in (*FILL, *PACKS):
            render(target, model, pack)
