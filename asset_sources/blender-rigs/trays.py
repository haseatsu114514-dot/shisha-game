"""提供画面の拡大用トレー。正面32度俯瞰、24cm四方、皿の上7cmを中心に投影。
RIG_BLEND=1 RIG_SAMPLES=16 blender -b -t 2 -P asset_sources/blender-rigs/trays.py -- /tmp/trays [pro ...]
python3 asset_sources/blender-rigs/denoise.py /tmp/trays /tmp/clean
Encode the denoised tray_*.png in remake/img/ui/served/ (WebP quality 94, method 6).

docs/shisha_reference.md §4、実写 stand-russian-03、stand-stem-steel-01。
人物なし。完成した台の炭皿・受け座・軸上部だけ。ハガル、ヒーマネと炭は別の層。
ホースと吸い口は画角外。金属・七宝・皿の形は render.py の全身と共通。
"""
import os
import sys
from math import cos, pi, radians, sin, tan, tau
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render as rig

MODELS = [name for name in rig.DESIGNS if name in ("pro", "tabletop", "c_station") or name.startswith("stand_")]


def brushed(mat, z, *, polished=False):
    """Turned trays and hand-burnished fittings, sharing the same alloy."""
    tree = mat.node_tree
    bs = tree.nodes["Principled BSDF"]
    bs.inputs["Metallic"].default_value = .976
    bs.inputs["Coat Weight"].default_value = .035
    bs.inputs["Coat Roughness"].default_value = .42

    def node(kind, x, y, *args, **opts):
        ob = tree.nodes.new("ShaderNode" + kind)
        ob.location = x, y
        for k, v in opts.items():
            setattr(ob, k, v)
        for socket, value in zip(ob.inputs, args):
            if isinstance(value, bpy.types.NodeSocket):
                tree.links.new(value, socket)
            elif value is not None:
                socket.default_value = value
        return ob.outputs[0]

    # Concentric turning marks on the tray. On the vertical shaft the
    # brushed lines follow the same lathe around its axis, in horizontal bands.
    xyz = node("NewGeometry", -1850, 240)
    centred = node("VectorMath", -1640, 240, xyz, (0, 0, z), operation="SUBTRACT")
    rings = node("TexWave", -1430, 930, centred, 2.32, 2.2, 3., 3.4,
                 wave_type="RINGS", rings_direction="Z")
    bands = node("TexWave", -1430, 555, centred, 3.8, 2.1, 3., 4.,
                 wave_type="BANDS", bands_direction="Z")
    vertical = node("SeparateXYZ", -1420, 150, xyz.node.outputs["Normal"]).node.outputs["Z"]
    face = node("Math", -1170, 135, vertical, operation="ABSOLUTE")
    turn = node("MixRGB", -775, 590, face, bands, rings)
    clouds = node("TexNoise", -1430, -125, centred, None, .91, 4., .69)
    grain = node("TexNoise", -1430, -540, centred, None, 12., 3.)
    tint = tuple(bs.inputs["Base Color"].default_value)
    burnish = node("MixRGB", -530, 720, turn, tuple(v * .86 for v in tint[:3]) + (1,), tint)
    warmth = node("MapRange", -830, -80, clouds, .29, .66, .39, 0.)
    patina = tuple(c * k for c, k in zip(tint, (.69, .57, .46, 1.)))
    surface = node("MixRGB", -260, 740, warmth, burnish, patina)
    tree.links.new(surface, bs.inputs["Base Color"])
    variation = node("Math", -530, 220, turn, .33, clouds, operation="MULTIPLY_ADD")
    limits = (.119, .221) if polished else (.136, .289)
    rough = node("MapRange", -260, 335, variation, .34, .99, *limits)
    tree.links.new(rough, bs.inputs["Roughness"])
    pitting = node("Bump", -825, -455, .15, .020, grain)
    grooves = node("Bump", -505, -205, .16, .008, turn, pitting)
    roll = node("Bump", -265, -165, .21, .061, clouds, grooves)
    tree.links.new(roll, bs.inputs["Normal"])
    # Tangent to a circle centred on the stem. Direction rotates with the
    # surface, so a strip light fans out in the shallow turned dish.
    tangent = node("VectorMath", -510, -580, centred, (0, 0, 1), operation="CROSS_PRODUCT")
    tree.links.new(tangent, bs.inputs["Tangent"])
    bs.inputs["Anisotropic"].default_value = .29 if polished else .49
    bs.location = (50, 340)
    tree.nodes["Material Output"].location = (390, 340)


def wear(z, name, metal, dark, accent):
    rng = Random(name)
    plain = rig.DESIGNS[name][-1] == "lotus"
    brushed(metal, z, polished=plain)
    if plain:
        return
    # A handful of tiny flecks, one per sector, with clean metal between them.
    ash = rig.finish("Flecks", "615d5a", .01, .91)
    ash.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0
    verts, faces = [], []
    count = 7
    for i in range(count):
        a = (i + rng.uniform(.15, .85)) * tau / count
        r = rng.uniform(2.5, 4.95)
        x, y, h = r * cos(a), r * sin(a), z + .014 * (r - 2.1) + .009
        size = rng.uniform(.046, .072)
        start = len(verts)
        for j in range(5):
            b = j * tau / 5
            d = size * rng.uniform(.75, 1.18)
            verts.append((x + d * cos(b), y + d * sin(b), h))
        verts.append((x, y, h + size * .45))
        faces.extend((start + j, start + (j + 1) % 5, start + 5) for j in range(5))
    rig.mesh("Ash dust", verts, faces, ash, smooth=False)

    # Short, pale marks from wiping the tray clean.
    for color in ("d1c7b8", "a19286"):
        mat = rig.finish("Scored metal", color, .79, .44)
        mat.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = .035
        verts, faces = [], []
        for _ in range(6):
            a = rng.random() * tau
            length, r = rng.uniform(.065, .26), rng.uniform(2.4, 6.9)
            drift, width = rng.uniform(-.18, .18), rng.uniform(.011, .020)
            for j in range(9):
                t = j / 8
                b = a + t * length
                for side in (-1, 1):
                    v = r + drift * t + side * width * sin(pi * t)
                    verts.append((v * cos(b), v * sin(b), z + .014 * (v - 2.1) + .003))
                if j:
                    n = len(verts)
                    faces.append((n - 4, n - 3, n - 1, n - 2))
        rig.mesh("Scuff marks", verts, faces, mat, smooth=False)


def render(name, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    z, neck, alloy, enamel, _, style = rig.DESIGNS[name]
    metal, dark, accent = rig.finishes(alloy, enamel, style)
    wear(z, name, metal, dark, accent)
    rig.stem(style, neck, z, metal, dark, accent)
    rig.tray(z, style, metal, dark, accent)
    prepare_closeup(scene, z, style, metal, dark, accent)
    scene.render.filepath = str(folder / f"tray_{name}.png")
    if os.getenv("RIG_BLEND"):
        bpy.ops.wm.save_as_mainfile(filepath=str(folder / f"tray_{name}.blend"), compress=True)
    bpy.ops.render.render(write_still=True)


def prepare_closeup(scene, z, style, metal, dark, accent):
    # Only the part below the bowl's foot can be seen in this layer.
    bpy.data.objects.remove(scene.objects["Grommet"], do_unlink=True)
    rig.lathe("Sleeve", [(z + 1, 1.31), (z + 1.3, 1.31), (z + 1.56, 1.23), (z + 1.6, .9),
                         (z + 1.6, .55), (z + 1, .55)], dark)
    rig.rim(z + .63, 1.377, .056, accent)
    rig.rim(z + .96, 1.377, .038, dark)
    if style != "lotus":
        rig.inlay(z, style, metal, accent)

    # Neutral proxy for the separate bowl's contact shadow and dark reflection in the metal.
    shade = rig.finish("Shade", "322733", .01, .53)
    proxy = rig.lathe("Shadow only", [(z + 1.44, .01), (z + 1.44, 1.72), (z + 1.75, 1.8),
                      (z + 5.4, 1.61), (z + 7.6, 4.01), (z + 9.13, 4.01), (z + 9.13, .01)], shade)
    proxy.visible_camera = False

    rig.studio(scene, 70.7, 70.7, 33)
    cam = scene.camera
    cam.location.z = z + 7 - cam.location.y * tan(radians(32))
    cam.rotation_euler.x = radians(58)
    cam.data.ortho_scale = 24
    for ob in scene.objects:
        if ob.type == "LIGHT":
            ob.location.z += z - 26
    # Tall soft panels form broken reflections on the back rim and adapter.
    from heads import reflections
    reflections(z, .69)
    # Break up the expanse of bright ceiling mirrored in the floor of the
    # dish. Only reflections see the window mullion and its skylight.
    for x, width, tint, gain in [
        (-5.2, 1.85, "ecf4ff", 2.35), (-3.70, 1.14, "17131a", .36),
        (3.4, 3.05, "1a1715", .58), (5.6, 1.22, "ffeacc", 1.25),
    ]:
        mat = bpy.data.materials.new("Tray · window")
        mat.use_nodes = True
        mat.cycles.emission_sampling = "NONE"
        tree = mat.node_tree
        emit = tree.nodes.new("ShaderNodeEmission")
        emit.inputs[0].default_value = rig.rgb(tint)
        emit.inputs[1].default_value = gain
        tree.links.new(emit.outputs[0], tree.nodes["Material Output"].inputs[0])
        panel = rig.mesh("Tray · window", [(x + dx * width, 16, z + h)
                         for dx, h in ((-.5, 3), (.5, 3), (.5, 18), (-.5, 18))], [(0, 1, 2, 3)], mat)
        panel.visible_camera = panel.visible_diffuse = panel.visible_shadow = False
        panel.visible_volume_scatter = panel.visible_transmission = False
        panel.display_type = "WIRE"
    # A grazing pair of studio strips reflected in the broad metal dish.
    for x, y, height, width, length, power, color in [
        (-12, 32, 19, 8, 27, 3750, "ffefda"), (10, 24, 12, 3, 13, 1510, "ccedff"),
    ]:
        bpy.ops.object.light_add(type="AREA", location=(x, y, z + height))
        strip = bpy.context.object
        strip.rotation_euler = (Vector((0, 0, z)) - strip.location).to_track_quat("-Z", "Y").to_euler()
        strip.data.shape, strip.data.size, strip.data.size_y = "RECTANGLE", width, length
        strip.data.energy, strip.data.color = power, rig.rgb(color)[:3]
    for ob in scene.objects:
        if ob.type == "LIGHT":
            ob.data.energy *= .53


if __name__ == "__main__":
    output, *models = sys.argv[sys.argv.index("--") + 1:]
    destination = Path(output).resolve()
    destination.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("RIG_HEIGHT", "960")
    for model in models or MODELS:
        render(model, destination)
