"""Blender 4.3.2 --background --factory-startup --python scripts/build.py -- [character ids]"""

import bpy as B, numpy as np, os, sys, json, pickle, hashlib
from mathutils import Vector
from pathlib import Path

base = Path.cwd()
(base / "models").mkdir(exist_ok=True)
art = Path(os.getenv("ART", "source")).resolve()


def surface(im, side=False):
    mat = B.data.materials.new(("Return • " if side else "Portrait • ") + im.name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    nodes = mat.node_tree.nodes
    nodes.clear()

    def new(t, x, y, name=""):
        n = nodes.new("ShaderNode" + t)
        n.location = (x, y)
        if name:
            n.name = n.label = name
        return n

    def link(a, b, out=0, i=0):
        mat.node_tree.links.new(a.outputs[out], b.inputs[i])

    geom = new("NewGeometry", -1020, -300)
    pal = new("VertexColor", -740, 620, "Ink colours")
    pal.layer_name = "Ink"
    ink = new("TexImage", -800, 270, "Packed artwork")
    ink.image = im
    ink.interpolation = "Closest"
    ink.extension = "CLIP"
    paint = new("MixRGB", -370, 440, "Paint → vertex colors")
    paint.inputs[0].default_value = 1 if side else 0
    link(ink, paint, 0, 1)
    link(pal, paint, 0, 2)
    dot = new("VectorMath", -740, -200, "Key • upper left")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = (-0.39, -0.78, 0.49)
    link(geom, dot)
    tone = new("ValToRGB", -460, -180, "Toon light")
    tone.color_ramp.interpolation = "CONSTANT"
    ramp = tone.color_ramp
    a, b = ramp.elements
    a.position = 0
    b.position = 0.63
    a.color = (0.32, 0.31, 0.42, 1) if side else (0.963, 0.955, 0.976, 1)
    b.color = (0.85, 0.80, 0.81, 1) if side else (1, 1, 1, 1)
    ramp.elements.new(0.25).color = (
        (0.55, 0.53, 0.61, 1) if side else (0.986, 0.981, 0.996, 1)
    )
    link(dot, tone, 1)
    shade = new("MixRGB", -40, 340, "Cel shading")
    shade.blend_type = "MULTIPLY"
    shade.inputs[0].default_value = 1 if side else .10
    link(paint, shade, 0, 1)
    link(tone, shade, 0, 2)
    color = new("Emission", 195, 350)
    link(shade, color)
    alpha = new("Math", -30, -100)
    alpha.operation = "SUBTRACT"
    alpha.use_clamp = True
    link(ink, alpha, 1)
    link(geom, alpha, "Backfacing", 1)
    trans = new("BsdfTransparent", 195, 120)
    final = new("MixShader", 420, 200)
    link(alpha, final)
    link(trans, final, 0, 1)
    link(color, final, 0, 2)
    link(final, new("OutputMaterial", 670, 200))
    nodes.active = ink
    return mat


def setup(s, width, height):
    s.render.engine = "CYCLES"
    s.cycles.samples = 1
    s.cycles.use_denoising = False
    s.cycles.use_adaptive_sampling = False
    s.cycles.max_bounces = 0
    s.cycles.transparent_max_bounces = 12
    s.cycles.pixel_filter_type = "GAUSSIAN"
    s.cycles.filter_width = 0.01
    s.render.resolution_x = width
    s.render.resolution_y = height
    s.render.resolution_percentage = 100
    s.render.film_transparent = True
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.render.dither_intensity = 0
    s.view_settings.view_transform = "Standard"
    s.view_settings.look = "None"
    s.display.shading.color_type = "TEXTURE"
    cam = B.data.cameras.new(s.name)
    cam.type = "ORTHO"
    cam.ortho_scale = 2 * height / width
    cam.passepartout_alpha = 1
    obj = B.data.objects.new("FRONT • " + s.name, cam)
    obj.location = (s.get("Pixel phase", 0) * 2 / width, -6, height / width)
    obj.rotation_euler = (np.pi / 2, 0, 0)
    s.collection.objects.link(obj)
    s.camera = obj


def meshpart(collection, root, materials, part, ratio):
    name, V, F, front, colors, path = part
    pivot = Vector(
        ((path[0][0] - 150) / 150, float(np.median(V[:, 1])), (300 * ratio - path[0][1]) / 150)
    )
    m = B.data.meshes.new(name)
    m.vertices.add(len(V))
    m.vertices.foreach_set("co", (V - np.array(pivot, dtype="f")).ravel())
    m.loops.add(F.size)
    m.loops.foreach_set("vertex_index", F.ravel())
    m.polygons.add(len(F))
    m.polygons.foreach_set("loop_start", np.arange(0, F.size, 3, dtype="i"))
    for mat in materials:
        m.materials.append(mat)
    m.polygons.foreach_set("material_index", (np.arange(len(F)) >= front).astype("i"))
    m.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    m.update(calc_edges=True)
    if m.validate(verbose=False):
        raise ValueError("Invalid topology: " + name)
    uv = m.uv_layers.new(name="Front UV")
    tex = V[F.ravel()][:, [0, 2]]
    tex[:, 0] = tex[:, 0] * 0.5 + 0.5
    tex[:, 1] *= 0.5 / ratio
    uv.data.foreach_set("uv", tex.ravel())
    attr = m.color_attributes.new(name="Ink", type="BYTE_COLOR", domain="POINT")
    col = np.ones((len(V), 4), dtype="f")
    col[: len(colors), :3] = colors / 255
    col[len(colors) :] = col[: len(colors)]
    attr.data.foreach_set("color_srgb", col.ravel())
    ob = B.data.objects.new(name, m)
    collection.objects.link(ob)
    ob.parent = root
    ob.location = pivot
    ob["Part"] = name
    return ob


def animate(s, group):
    # Rib cage, clavicle and head move together. Use the same smooth weights for the grip and the hand.
    s.render.fps = 30
    s.frame_start = 1
    s.frame_end = 126
    h = s.camera.data.ortho_scale
    for ob in group.objects:
        if ob.type != "MESH":
            continue
        ob.shape_key_add(name="Basis")
        inhale = ob.shape_key_add(name="Breath")
        v = np.empty(len(ob.data.vertices) * 3, dtype="f")
        ob.data.vertices.foreach_get("co", v)
        x, y, z = (v.reshape(-1, 3) + np.array(ob.location)).T
        # Weight by rest height so adjacent edges stay coincident.
        u = np.clip(z / h / .61, 0, 1)
        smooth = u*u*(3-2*u)
        chest = np.exp(-((z/h-.48)/.21)**2)
        v[2::3] += .018 * smooth
        v[1::3] -= .026 * chest + .007 * smooth
        inhale.data.foreach_set("co", v)
        for f, value in [(1,0), (54,1), (127,0)]:
            inhale.value = value
            inhale.keyframe_insert("value", frame=f)
        for curve in ob.data.shape_keys.animation_data.action.fcurves:
            curve.modifiers.new("CYCLES")
    s.frame_set(1)


def build(cid, rows):
    B.ops.wm.read_factory_settings(use_empty=True)
    pref = B.context.preferences
    pref.filepaths.save_version = 0
    for i, d in enumerate(rows):
        key = cid + "/" + d["face"]
        p = art / d["path"]
        with open("geo/" + key + ".pkl", "rb") as f:
            digest, parts = pickle.load(f)
        assert hashlib.sha256(p.read_bytes()).hexdigest() == digest
        s = B.data.scenes.new(d["face"]) if i else B.context.scene
        s.name = d["face"]
        s["Pixel phase"] = 0.174
        im = B.data.images.load(str(p))
        setup(s, *im.size)
        s["Source"] = d["path"]
        s["SHA256"] = digest
        s["Study"] = "Frontal portrait / estimated hidden surfaces / VS"
        im.name = cid + " • " + s.name
        im.pack()
        im.filepath = "//../source/" + d["path"]
        materials = [surface(im), surface(im, True)]
        group = B.data.collections.new(cid + " / " + s.name)
        s.collection.children.link(group)
        root = B.data.objects.new("POSE • " + s.name, None)
        group.objects.link(root)
        root.empty_display_size = 0.08
        root["Character"] = cid
        root["Pose"] = s.name
        root["Parts"] = len(parts)
        for j, part in enumerate(parts):
            meshpart(group, root, materials, part, im.size[1] / im.size[0])
        animate(s, group)
        s.render.filepath = "//../renders/" + cid + "/" + s.name + ".png"
        print("SCENE", key, len(parts), flush=True)
    for screen in B.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                sp = area.spaces.active
                sp.overlay.show_overlays = False
                sp.region_3d.view_perspective = "CAMERA"
                sp.region_3d.view_camera_zoom = 10
                sp.shading.type = "SOLID"
                sp.shading.light = "FLAT"
                sp.shading.color_type = "TEXTURE"
                sp.shading.show_backface_culling = True
                sp.clip_start = 0.001
    note = B.data.texts.new("README")
    note.write(
        "水煙VS　シーシャ作り  |  "
        + cid
        + "\n右上のシーン名でポーズを切り替え、F12 で透過PNGをレンダー。\n各部位の原点はガイドの始点。POSE を親として一緒に移動できます。\nFront UV と Ink を収録。Portrait 材質の Paint → vertex colors の係数を1にすると頂点色になります。\n正面用のレリーフです。側面と背面は推定で、1フレーム目が基準、再生で呼吸。\n原画は各シーンのカスタムプロパティ Source / SHA256 参照。\n"
    )
    B.ops.wm.save_as_mainfile(
        filepath=str(base / "models" / (cid + ".blend")),
        compress=True,
        relative_remap=False,
    )


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :]
    data = json.load(open("list.json"))
    for cid in args or sorted(set(x["id"] for x in data)):
        rows = [d for d in data if d["id"] == cid]
        build(cid, sorted(rows, key=lambda d: d["face"]))
