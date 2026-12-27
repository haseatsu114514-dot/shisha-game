"""Blender 4.3.2: read a saved preset, save a separate .blend and render its scenes."""

from pathlib import Path
import bpy, sys, json, math, re


def linear(byte):
    v = byte / 255
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def run(src, output):
    base = Path(__file__).resolve().parents[1]
    preset = json.loads(src.read_text(encoding="utf-8"))
    cid = preset["id"]
    if cid not in {r["id"] for r in json.loads((base / "list.json").read_text())}:
        raise ValueError(cid)
    path = base / "models" / (cid + ".blend")
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    pal = bpy.data.node_groups["COLORS · " + cid]
    enabled = []
    for key in ["hair", "skin", "iris", "clothes", "ornament"]:
        hexcode, strength = preset["colors"][key]
        if not re.fullmatch("#[0-9A-Fa-f]{6}", hexcode) or not 0 <= strength <= 100:
            raise ValueError(key)
        pal.nodes[key].outputs[0].default_value = (
            *[linear(b) for b in bytes.fromhex(hexcode[1:])],
            1.0,
        )
        pal.nodes[key + "_mix"].outputs[0].default_value = strength / 100
        if strength:
            enabled.append(key)
    jobs = {}
    if set(preset["poses"]) - set(bpy.data.scenes.keys()):
        raise ValueError("Unknown scene")
    for s in bpy.data.scenes:
        ctrl = (
            next(o for o in s.objects if o.type == "MESH")
            .data.materials[0]
            .node_tree.nodes["FACE"]
        )
        local = []
        for name, vector in preset["poses"].get(s.name, {}).items():
            if (
                name not in ["eyeL", "eyeR", "browL", "browR", "mouth"]
                or name not in ctrl.inputs
                or len(vector) != 3
                or any(
                    not math.isfinite(n) or abs(n) > limit
                    for n, limit in zip(vector, [3, 3, 0.35])
                )
            ):
                raise ValueError((s.name, name))
            ctrl.inputs[name].default_value = vector
            if any(vector):
                local.append(name)
        k = cid + "/" + s.name
        jobs[k] = {"key": k, "colors": enabled, "features": local}
        s.render.filepath = "//" + k + ".png"
    output.mkdir(parents=True, exist_ok=False)
    bpy.ops.wm.save_as_mainfile(
        filepath=str(output / (cid + ".blend")), compress=True, relative_remap=False
    )
    for s in bpy.data.scenes:
        bpy.ops.render.render(write_still=True, scene=s.name)
    (output / "passes.json").write_text(json.dumps(jobs, indent=2))
    (output / "settings.json").write_text(json.dumps(preset, indent=2))


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :]
    run(*[Path(arg).resolve() for arg in args])
