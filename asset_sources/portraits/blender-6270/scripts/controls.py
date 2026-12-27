"""Install native material controls on a copy of the front-view Blender study."""

import bpy
import json, sys, os
from pathlib import Path

COLORS = {
    "hair": "髪・毛並み",
    "skin": "肌",
    "iris": "瞳",
    "clothes": "服・外装",
    "ornament": "装飾",
}
FEATURES = {
    "eyeL": "左目",
    "eyeR": "右目",
    "browL": "左眉",
    "browR": "右眉",
    "mouth": "口",
}
base = Path.cwd()


def node(tree, kind, x, y, name=None):
    n = tree.nodes.new("ShaderNode" + kind)
    n.location = (x, y)
    if name:
        n.name = n.label = name
    return n


def put(t, s, value):
    if isinstance(value, bpy.types.NodeSocket):
        t.links.new(value, s)
    else:
        s.default_value = value


def calc(t, op, a, b, x, y, c=None, vector=False):
    n = node(t, "VectorMath" if vector else "Math", x, y)
    n.operation = op
    put(t, n.inputs[0], a)
    put(t, n.inputs[3 if op == "SCALE" else 1], b)
    if c is not None:
        put(t, n.inputs[2], c)
    return n.outputs[0]


def group(name, sockets, out, type_):
    t = bpy.data.node_groups.new(name, "ShaderNodeTree")
    for label, kind in sockets:
        t.interface.new_socket(
            name=label, in_out="INPUT", socket_type="NodeSocket" + kind
        )
    t.interface.new_socket(name=out, in_out="OUTPUT", socket_type="NodeSocket" + type_)
    src = t.nodes.new("NodeGroupInput")
    src.location = (-800, 200)
    dst = t.nodes.new("NodeGroupOutput")
    dst.location = (2300, 100)
    return t, src.outputs, dst.inputs[0]


def palette(cid):
    t, start, end = group(
        "COLORS · " + cid, [("Paint", "Color"), ("Region", "Float")], "Tinted", "Color"
    )
    lum = node(t, "RGBToBW", -560, 250)
    put(t, lum.inputs[0], start[0])
    tone = calc(t, "MULTIPLY_ADD", lum.outputs[0], 0.78, -345, 250, 0.12)
    prev = start[0]
    for i, (key, desc) in enumerate(COLORS.items(), 1):
        x = 425 * (i - 1)
        choose = calc(t, "COMPARE", start[1], i / 255, x, -625, 0.001)
        rgb = node(t, "RGB", x, 800, key)
        rgb.label = desc + " ｜ 色"
        rgb.outputs[0].default_value = (0.24, 0.54, 0.86, 1)
        amt = node(t, "Value", x, 520, key + "_mix")
        amt.label = desc + " ｜ 強さ 0〜1"
        amt.outputs[0].default_value = 0
        factor = calc(t, "MULTIPLY", choose, amt.outputs[0], x + 180, -400)
        tint = calc(t, "SCALE", rgb.outputs[0], tone, x, 240, vector=True)
        mix = node(t, "MixRGB", x + 195, 70)
        put(t, mix.inputs[0], factor)
        put(t, mix.inputs[1], prev)
        put(t, mix.inputs[2], tint)
        prev = mix.outputs[0]
    put(t, end, prev)
    return t


def warp(scene, marks):
    # dx and dy are screen pixels, positive downward. The third component controls opening.
    controls = [(k, v) for k, v in FEATURES.items() if k in marks]
    sockets = [("UV", "Vector"), ("Part", "Float"), ("Weight", "Float")] + [
        (k, "Vector") for k, v in controls
    ]
    t, start, end = group("FACE · " + scene.name, sockets, "UV", "Vector")
    split = node(t, "SeparateXYZ", -565, -350)
    put(t, split.inputs[0], start[0])
    delta = None
    for j, (key, desc) in enumerate(controls):
        code = list(FEATURES).index(key) + 1
        x = 400 * j
        sel = calc(t, "COMPARE", start[1], code / 255, x, -540, 0.001)
        val = node(t, "SeparateXYZ", x, 630)
        put(t, val.inputs[0], start[key])
        norm = calc(
            t, "SUBTRACT", split.outputs[1], 1 - (marks[key][1] + 0.5) / 1200, x, 320
        )
        scale = calc(t, "MULTIPLY", norm, val.outputs[2], x + 170, 250)
        dy = calc(t, "DIVIDE", val.outputs[1], 1200, x, 75)
        dy = calc(t, "SUBTRACT", dy, scale, x + 170, 55)
        dx = calc(t, "DIVIDE", val.outputs[0], -896, x, -95)
        pair = node(t, "CombineXYZ", x + 175, -100)
        put(t, pair.inputs[0], dx)
        put(t, pair.inputs[1], dy)
        v = calc(t, "SCALE", pair.outputs[0], sel, x + 170, -335, vector=True)
        delta = (
            v if delta is None else calc(t, "ADD", v, delta, x + 185, -705, vector=True)
        )
    if delta is None:
        put(t, end, start[0])
    else:
        scaled = calc(t, "SCALE", delta, start[2], 1850, -470, vector=True)
        put(t, end, calc(t, "ADD", start[0], scaled, 2060, -130, vector=True))
    return t


def attach(scene, mask, pal, marks):
    mat = next(o for o in scene.objects if o.type == "MESH").data.materials[0]
    t = mat.node_tree
    paint = t.nodes["Paint → vertex colors"]
    ink = t.nodes["Packed artwork"]
    uv = node(t, "TexCoord", -2380, 800)
    ids = node(t, "TexImage", -2130, 635, "Edit regions")
    ids.image = mask
    ids.interpolation = "Closest"
    ids.extension = "CLIP"
    put(t, ids.inputs[0], uv.outputs["UV"])
    split = node(t, "SeparateXYZ", -1800, 630)
    put(t, split.inputs[0], ids.outputs[0])
    local = node(t, "Group", -1530, 930, "FACE")
    local.width = 230
    local.label = "表情 ｜ X・Y移動 / Z開き"
    local.node_tree = warp(scene, marks)
    for i, src in enumerate([uv.outputs["UV"], split.outputs[1], split.outputs[2]]):
        put(t, local.inputs[i], src)
    for k, v in FEATURES.items():
        if k in local.inputs:
            local.node_tree.interface.items_tree[k].description = (
                v + "  XとYは移動量(px)、Zは縦方向の伸縮"
            )
    detail = node(t, "TexImage", -1225, 950, "Face sampling")
    detail.image = ink.image
    detail.interpolation = "Closest"
    detail.extension = "CLIP"
    put(t, detail.inputs[0], local.outputs[0])
    # Alpha continues to use the original, unshifted texture.
    color = node(t, "Group", -810, 915, "COLORS")
    color.label = "共通色 ｜ Tabで編集"
    color.width = 195
    color.node_tree = pal
    protected = node(t, "MixRGB", -995, 1335, "Protect unedited pixels")
    dist = node(t, "VectorMath", -1560, 1450)
    dist.operation = "DISTANCE"
    put(t, dist.inputs[0], local.outputs[0])
    put(t, dist.inputs[1], uv.outputs["UV"])
    shifted = calc(t, "GREATER_THAN", dist.outputs[1], 1e-7, -1380, 1460)
    valid = calc(t, "GREATER_THAN", detail.outputs[1], 0.96, -1380, 1680)
    inside = calc(t, "MULTIPLY", shifted, valid, -1190, 1370)
    put(t, protected.inputs[0], inside)
    put(t, protected.inputs[1], ink.outputs[0])
    put(t, protected.inputs[2], detail.outputs[0])
    put(t, color.inputs[0], protected.outputs[0])
    put(t, color.inputs[1], split.outputs[0])
    put(t, paint.inputs[1], color.outputs[0])
    for n in t.nodes:
        n.select = False
    t.nodes.active = ink
    scene["Editable parts"] = ", ".join(k for k in FEATURES if k in marks)
    scene["Palette"] = pal.name


def install(cid, folder, output, faces):
    bpy.ops.wm.open_mainfile(
        filepath=str(folder / (cid + ".blend")), load_ui=False, use_scripts=False
    )
    bpy.context.preferences.filepaths.save_version = 0
    if "COLORS · " + cid in bpy.data.node_groups:
        raise ValueError("Controls already installed. Use freshly built base meshes.")
    pal = palette(cid)
    for s in bpy.data.scenes:
        key = cid + "/" + s.name
        mask = bpy.data.images.load(str(base / "masks" / (key + ".png")))
        mask.colorspace_settings.name = "Non-Color"
        mask.name = "Regions · " + key
        mask.pack()
        mask.filepath = "//masks/" + key + ".png"
        attach(s, mask, pal, faces[key])
    note = bpy.data.texts.get("README")
    if note:
        note.write(
            "編集版 ｜ 正面のメッシュを選択し、Portrait 材質のシェーダーエディターを開きます。\nCOLORS を選び Tab で共通色の設定へ。色と強さ 0～1 を指定します。\nFACE の eyeL/R、browL/R、mouth は画面上の左右。X 右、Y 下に移動（±2px目安）。Z は開き（±0.2目安）。\nF12 で表示を確認してください。ソリッド表示は編集前のテクスチャです。\n"
        )
    bpy.ops.wm.save_as_mainfile(
        filepath=str(output / (cid + ".blend")), compress=True, relative_remap=False
    )


if __name__ == "__main__":
    faces = {}
    for f in (base / "maps").glob("face*.json"):
        faces.update(json.loads(f.read_text()))
    folder = Path(os.environ.get("MODELS", "models")).resolve()
    output = base / "editable"
    output.mkdir(exist_ok=True)
    for cid in sys.argv[sys.argv.index("--") + 1 :] or sorted(
        {r["id"] for r in json.load(open("list.json"))}
    ):
        install(cid, folder, output, faces)
