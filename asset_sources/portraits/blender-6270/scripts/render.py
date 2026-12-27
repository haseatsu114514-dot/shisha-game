"""Open saved projects, verify data after deserializing, render all frontal scenes."""

import bpy as B
from pathlib import Path
import sys, json

base = Path.cwd()
data = json.load(open("list.json"))
for cid in sys.argv[sys.argv.index("--") + 1 :] or sorted(set(d["id"] for d in data)):
    B.ops.wm.open_mainfile(
        filepath=str(base / "models" / (cid + ".blend")),
        load_ui=False,
        use_scripts=False,
    )
    assert {s.name for s in B.data.scenes} == {
        r["face"] for r in data if r["id"] == cid
    }, cid
    assert all(i.packed_file for i in B.data.images if i.source == "FILE")
    out = base / "renders" / cid
    out.mkdir(exist_ok=True)
    report = {}
    for s in B.data.scenes:
        meshes = [o for o in s.objects if o.type == "MESH"]
        for ob in meshes:
            m = ob.data
            assert (
                m.uv_layers.active
                and m.color_attributes.get("Palette235")
                and ob.dimensions.y > 0
                and len(m.materials) == 2
            ), ob.name
            assert 2 * len(m.edges) == 3 * len(m.polygons), ob.name
        report[s.name] = {
            "parts": [o["Part"] for o in meshes],
            "vertices": sum(len(o.data.vertices) for o in meshes),
            "triangles": sum(len(o.data.polygons) for o in meshes),
            "source": s["Source"],
            "sha256": s["SHA256"],
        }
        s.render.filepath = str(out / (s.name + ".png"))
        B.ops.render.render(write_still=True, scene=s.name)
        print("RENDERED", cid, s.name, flush=True)
    (base / "qa" / (cid + ".json")).write_text(json.dumps(report, indent=2))
