"""Write the nine transparent pack sprites from the editable Blender scenes."""
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from packed_leaves import BOWLS, PACKS, leaf_materials, make_pack


def render_all(out):
    out.mkdir(parents=True, exist_ok=True)
    materials = leaf_materials()
    for bowl, (base_name, studio_name, *_dimensions) in BOWLS.items():
        studio = bpy.data.scenes.get(studio_name)
        scene = studio or bpy.data.scenes[base_name]
        bpy.context.window.scene = scene
        scene.cycles.samples = 28
        for pack, (label, *_geometry) in PACKS.items():
            scene.render.filepath = str(out / f"{bowl}-{pack}.png")
            if studio:
                enabled = [layer.use for layer in scene.view_layers]
                try:
                    for layer in scene.view_layers:
                        layer.use = layer.name == label
                    bpy.ops.render.render(write_still=True, scene=scene.name)
                finally:
                    for layer, use in zip(scene.view_layers, enabled):
                        layer.use = use
            else:
                leaf = make_pack(scene.collection, bowl, pack, materials)
                try:
                    bpy.ops.render.render(write_still=True, scene=scene.name)
                finally:
                    bpy.data.objects.remove(leaf, do_unlink=True)


if __name__ == "__main__":
    render_all(Path(sys.argv[sys.argv.index("--") + 1]))
