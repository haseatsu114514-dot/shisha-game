"""Blender 4.3 with OpenImageDenoise • optional finishing pass for the raw WebP
renders. Run from bpy with "python finish.py -- [scene ids]"."""

import os
import sys
from pathlib import Path

import bpy

P = Path(os.environ.get("ART_OUT", Path(__file__).parent))
(P / "finished").mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = 1
s.cycles.use_denoising = False
s.render.resolution_percentage = 100
s.render.threads_mode = "FIXED"
s.render.threads = 2
s.render.image_settings.file_format = "WEBP"
s.render.image_settings.quality = 82
s.view_settings.view_transform = "Standard"
bpy.ops.object.camera_add(location=(0, 0, 4))
s.camera = bpy.context.object
s.use_nodes = True
t = s.node_tree
t.nodes.clear()
source = t.nodes.new("CompositorNodeImage")
clean = t.nodes.new("CompositorNodeDenoise")
mix = t.nodes.new("CompositorNodeMixRGB")
mix.inputs[0].default_value = 0.84
out = t.nodes.new("CompositorNodeComposite")
t.links.new(source.outputs["Image"], clean.inputs["Image"])
t.links.new(source.outputs["Image"], mix.inputs[1])
t.links.new(clean.outputs[0], mix.inputs[2])
t.links.new(mix.outputs[0], out.inputs[0])
for k in sys.argv[sys.argv.index("--") + 1 :] or [f.stem for f in (P / "web").glob("*.webp")]:
    file = P / "web" / (k + ".webp")
    img = bpy.data.images.load(str(file))
    source.image = img
    s.render.resolution_x = img.size[0]
    s.render.resolution_y = img.size[1]
    s.render.filepath = str(P / "finished" / file.name)
    bpy.ops.render.render(write_still=True)
    bpy.data.images.remove(img)
