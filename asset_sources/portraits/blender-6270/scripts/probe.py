"""Render a neutral pass and isolated changes without saving the test settings."""

import bpy
from pathlib import Path
import os, sys, json

base = Path.cwd()
folder = Path(os.environ.get("EDITABLE", "models")).resolve()
slots = ["hair", "skin", "iris", "clothes", "ornament"]
records = {}
for cid in sys.argv[sys.argv.index("--") + 1 :] or sorted(
    {d["id"] for d in json.load(open("list.json"))}
):
    bpy.ops.wm.open_mainfile(
        filepath=str(folder / (cid + ".blend")), load_ui=False, use_scripts=False
    )
    shared = None
    scenes = list(bpy.data.scenes)
    for i, scene in enumerate(scenes):
        key = cid + "/" + scene.name
        nt = (
            next(o for o in scene.objects if o.type == "MESH")
            .data.materials[0]
            .node_tree
        )
        palette = nt.nodes["COLORS"].node_tree
        if shared is None:
            shared = palette
        assert shared == palette and nt.nodes["Edit regions"].image.packed_file
        target = base / "verify" / cid
        target.mkdir(exist_ok=True, parents=True)

        def render(tag, colors, features):
            name = scene.name + "-" + tag
            scene.render.filepath = str(target / (name + ".png"))
            bpy.ops.render.render(scene=scene.name, write_still=True)
            records[cid + "/" + name] = {
                "key": key,
                "colors": colors,
                "features": features,
            }

        render("neutral", [], [])
        masks = json.loads((base / "areas.json").read_text())[key]
        available = masks["colors"]
        local = masks["parts"]
        # Rotate through shared colors per scene. Also verify the separate controls on one normal pose.
        tests = [
            (
                "edit",
                [available[i % len(available)]],
                [local[i % len(local)]] if local else [],
            )
        ]
        if key == "samechan/normal":
            tests += [(k, [k], []) for k in available] + [(k, [], [k]) for k in local]
        for tag, colors, parts in tests:
            for k in colors:
                palette.nodes[k + "_mix"].outputs[0].default_value = 0.75
            for k in parts:
                nt.nodes["FACE"].inputs[k].default_value = (1, 2, 0.12)
            render(tag, colors, parts)
            for k in colors:
                palette.nodes[k + "_mix"].outputs[0].default_value = 0
            for k in parts:
                nt.nodes["FACE"].inputs[k].default_value = (0, 0, 0)
        print("CHECKED", key, flush=True)
    (base / "verify" / "passes.json").write_text(json.dumps(records))
