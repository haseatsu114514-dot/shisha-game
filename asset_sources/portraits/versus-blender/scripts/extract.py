"""Restore the verified PNGs packed in the Blender projects into a new directory."""
import bpy
import sys
import hashlib
import json
from pathlib import Path

base = Path.cwd()
dest = Path(sys.argv[sys.argv.index("--") + 1])
dest.mkdir(parents=True)
data = json.loads((base / "list.json").read_text())
for cid in sorted({d["id"] for d in data}):
    bpy.ops.wm.open_mainfile(
        filepath=str(base / "models" / (cid + ".blend")),
        load_ui=False,
        use_scripts=False,
    )
    for row in (d for d in data if d["id"] == cid):
        image = bpy.data.images[cid + " • " + row["face"]]
        raw = image.packed_file.data
        if hashlib.sha256(raw).hexdigest() != row["sha256"]:
            raise ValueError(f"Packed artwork has changed: {image.name}")
        out = dest / row["path"]
        out.parent.mkdir(exist_ok=True)
        out.write_bytes(raw)
        print("PNG", row["path"], flush=True)
