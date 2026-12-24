"""Denoise each Blender animation frame with OpenImageDenoise in the compositor.

Run with Blender 4.3 or Python 3.11 and the official bpy 4.3.0 wheel.
    python denoise.py -- /path/to/render-directory [clip names ...]
    blender -b -t 2 --python denoise.py -- /path/to/render-directory
Input is frames/<clip>/*.png, output is clean/frames/<clip>/*.png.
The original image contributes 7 percent to retain fine type and painted details.
"""

import sys
from pathlib import Path

import bpy


def process(root, clips):
    source_dir = root / "frames"
    clips = clips or sorted(p.name for p in source_dir.iterdir() if p.is_dir())
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 1
    scene.cycles.use_denoising = False
    scene.render.resolution_percentage = 100
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 2
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.compression = 18
    scene.render.dither_intensity = 0.0
    scene.view_settings.view_transform = "Standard"
    bpy.ops.object.camera_add(location=(0, 0, 4))
    scene.camera = bpy.context.object

    scene.use_nodes = True
    tree = scene.node_tree
    tree.nodes.clear()
    raw = tree.nodes.new("CompositorNodeImage")
    denoised = tree.nodes.new("CompositorNodeDenoise")
    mix = tree.nodes.new("CompositorNodeMixRGB")
    mix.inputs[0].default_value = 0.93
    out = tree.nodes.new("CompositorNodeComposite")
    tree.links.new(raw.outputs["Image"], denoised.inputs["Image"])
    tree.links.new(raw.outputs["Image"], mix.inputs[1])
    tree.links.new(denoised.outputs["Image"], mix.inputs[2])
    tree.links.new(mix.outputs["Image"], out.inputs["Image"])

    for clip in clips:
        if Path(clip).name != clip:
            raise ValueError(f"Invalid clip name {clip}")
        frames = sorted((source_dir / clip).glob("*.png"))
        if not frames:
            raise FileNotFoundError(source_dir / clip)
        destination = root / "clean" / "frames" / clip
        destination.mkdir(parents=True, exist_ok=True)
        for path in frames:
            img = bpy.data.images.load(str(path), check_existing=False)
            try:
                raw.image = img
                scene.render.resolution_x, scene.render.resolution_y = img.size
                scene.render.filepath = str(destination / path.name)
                bpy.ops.render.render(write_still=True)
            finally:
                raw.image = None
                bpy.data.images.remove(img)
        print(f"Finished {clip} ({len(frames)} frames)", flush=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    root = Path(args[0]).resolve() if args else Path(__file__).resolve().parent
    process(root, args[1:])
