"""Add an editable leaf pile and packing layers to the shared bowl project."""
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from packed_leaves import BOWLS, PACKS, leaf_bed, leaf_materials, make_pack


def select_material_object(scene, layer, obj):
    bpy.context.window.scene = scene
    bpy.context.window.view_layer = layer
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    layer.objects.active = obj


def prepare_pack_studio(bowl, base_name, studio_name, materials):
    if studio_name in bpy.data.scenes:
        return bpy.data.scenes[studio_name]
    base = bpy.data.scenes[base_name]
    bpy.context.window.scene = base
    bpy.ops.scene.new(type="LINK_COPY")
    scene = bpy.context.scene
    scene.name = studio_name
    leaves = {}
    for pack, (label, *_geometry) in PACKS.items():
        group = bpy.data.collections.new(f"{studio_name}・{label}")
        scene.collection.children.link(group)
        leaves[label] = (group, make_pack(group, bowl, pack, materials))
    scene.view_layers[0].name = "ノーマル"
    for label in ("ふんわり", "デンスパック", "空"):
        scene.view_layers.new(label)
    for layer in scene.view_layers:
        for label, (group, _) in leaves.items():
            layer.layer_collection.children[group.name].exclude = label != layer.name
    select_material_object(scene, scene.view_layers["ノーマル"], leaves["ノーマル"][1])
    return scene


def prepare_leaf_studio(materials):
    name = "07 刻み葉｜素材"
    existing = bpy.data.scenes.get(name)
    if existing:
        return existing
    source = bpy.data.scenes["01 ファンネル"]
    bpy.context.window.scene = source
    bpy.ops.scene.new(type="EMPTY")
    scene = bpy.context.scene
    scene.name = name
    scene.world = source.world
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 36
    scene.render.resolution_x = scene.render.resolution_y = 768
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = source.view_settings.view_transform
    for original in source.objects:
        if original.type not in {"CAMERA", "LIGHT"}:
            continue
        item = original.copy()
        item.data = original.data.copy()
        scene.collection.objects.link(item)
        if original.type == "CAMERA":
            item.location = (0, -14, 13.7)
            item.rotation_euler = (Vector((0, 0, .65)) - item.location).to_track_quat("-Z", "Y").to_euler()
            item.data.ortho_scale = 7.15
            scene.camera = item
        else:
            item.location.z -= 3.95
            item.rotation_euler = (Vector((0, 0, .4)) - item.location).to_track_quat("-Z", "Y").to_euler()
    mound = leaf_bed(scene.collection, "刻み葉｜単体", .002, 2.57, .16, .27,
                     980, .26, .47, materials)
    for vertex in mound.data.vertices:
        x, y, _ = vertex.co
        radius = math.hypot(x, y)
        angle = math.atan2(y, x)
        drift = 1 + .05 * math.sin(5 * angle) + .026 * math.cos(7 * angle)
        vertex.co.x *= drift
        vertex.co.y *= drift
        vertex.co.z += .81 * (1 - min(radius / 2.7, 1) ** 2)
    select_material_object(scene, scene.view_layers[0], mound)
    return scene


def build(out):
    materials = leaf_materials()
    prepare_leaf_studio(materials)
    scenes = {key: prepare_pack_studio(key, base, studio, materials)
              for key, (base, studio, *_dimensions) in BOWLS.items()}
    default = scenes["silicone"]
    bpy.context.window.scene = default
    bpy.context.window.view_layer = default.view_layers["ノーマル"]
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                area.spaces.active.region_3d.view_perspective = "CAMERA"
                area.spaces.active.shading.type = "SOLID"
                area.spaces.active.shading.color_type = "MATERIAL"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)


if __name__ == "__main__":
    build(Path(sys.argv[sys.argv.index("--") + 1]).resolve())
