"""Render each packed scene from an empty directory and check the submitted WebP."""
import csv
import hashlib
import json
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy

HERE = Path(__file__).resolve().parent


def scenes():
    yield "tonari_inside_day", HERE / "render/tonari-day.blend", HERE / "render/tonari-day.webp"
    for part in sorted((HERE / "shops").glob("*/scene.json")):
        folder = part.parent
        yield folder.name, folder / "room.blend", folder / "portrait.webp"


def verify(key, blend, webp):
    with TemporaryDirectory() as work:
        copy = Path(work) / "scene.blend"
        shutil.copyfile(blend, copy)
        bpy.ops.wm.open_mainfile(filepath=str(copy), load_ui=False, use_scripts=False)
        scene = bpy.context.scene
        images = [i for i in bpy.data.images if i.type not in {"RENDER_RESULT", "COMPOSITING"}]
        if not images or not all(i.packed_file and i.packed_file.size for i in images):
            raise ValueError(f"{key}: missing texture")
        if scene.use_nodes or (scene.node_tree and any(n.type == "COMPOSITE" for n in scene.node_tree.nodes)):
            raise ValueError(f"{key}: compositor in use")
        candidate = Path(work) / "reopened.webp"
        scene.render.filepath = str(candidate)
        bpy.ops.render.render(write_still=True)
        data = candidate.read_bytes()
        if data != webp.read_bytes():
            raise ValueError(f"{key}: WebP differs")
        checksum = hashlib.sha256(data).hexdigest()
        if key != "tonari_inside_day":
            check = json.loads((blend.parent / "inspection.json").read_text())
            if check["webp_sha256"] != checksum or check["textures"] != len(images):
                raise ValueError(f"{key}: inspection differs")
        return key, len(images), len(data), checksum


if __name__ == "__main__":
    results = [verify(*entry) for entry in scenes()]
    with (HERE / "reopened.tsv").open("w", newline="", encoding="utf-8") as out:
        table = csv.writer(out, delimiter="\t", lineterminator="\n")
        table.writerow(("id", "packed_images", "webp_bytes", "reopened_sha256"))
        table.writerows(results)
    print(f"Verified {len(results)} scenes in Blender {bpy.app.version_string}.")
