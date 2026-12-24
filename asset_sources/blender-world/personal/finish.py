"""Verify Cycles outputs or render from edited .blend sources with official bpy 4.3."""

import argparse

import bpy

from keepsakes import SCENES, P


def check(key, render):
    path = (P / "source" / (key + ".blend")).resolve()
    output = (P / "web" / (key + ".webp")).resolve()
    bpy.ops.wm.open_mainfile(filepath=str(path))
    scene = bpy.context.scene
    options = scene.render
    if not scene.camera or options.engine != "CYCLES":
        raise ValueError(f"{key} needs a Cycles camera")
    if any(obj.type == "FONT" for obj in scene.objects):
        raise ValueError(f"{key} has labels still dependent on font files")
    if key in {"equipment", "mouthpieces"} and scene.camera.data.type != "ORTHO":
        raise ValueError(f"{key} needs a straight-on view")
    size = (options.resolution_x, options.resolution_y)
    if size[0] * 5 != size[1] * 4 or options.resolution_percentage != 100:
        raise ValueError(f"{key} should be rendered at full size with a 4:5 aspect")
    if render:
        options.threads_mode = "FIXED"
        options.threads = 2
        options.image_settings.file_format = "WEBP"
        options.filepath = str(output)
        bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(str(output))
    if tuple(img.size) != size or img.file_format != "WEBP":
        raise ValueError(f"Bad image or size mismatch for {output}")
    bpy.data.images.remove(img)
    print(f"{key} checked at {size[0]} x {size[1]}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--render", action="store_true", help="Render edited .blend sources, replacing the WebP files"
    )
    parser.add_argument("scenes", nargs="*", help="Any scene names, or omit to process all")
    args = parser.parse_args()
    for name in args.scenes or SCENES:
        if name not in SCENES:
            parser.error("Unknown scene " + name)
        check(name, args.render)
