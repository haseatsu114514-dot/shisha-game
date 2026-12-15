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


def brushed(mat, z, centre):
    """Turned grain interrupted by faint oxidised patches and a wipe of ash."""
    tree = mat.node_tree
    bs = tree.nodes["Principled BSDF"]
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

    xyz = node("NewGeometry", -1630, 120)
    centred = node("VectorMath", -1400, 120, xyz, (0, 0, z), operation="SUBTRACT")
    rings = node("TexWave", -1150, 840, centred, 4.8, 1.15, 1., wave_type="RINGS", rings_direction="Z")
    tint = tuple(bs.inputs["Base Color"].default_value)
    dull = tuple(v * .57 for v in tint[:3]) + (1,)
    grain = node("MixRGB", -815, 750, rings, dull, tint)
    clouds = node("TexNoise", -1150, 270, centred, None, 1.6, 4.)
    rough = node("MapRange", -820, 380, clouds, .24, .79, .315, .504)
    tree.links.new(rough, bs.inputs["Roughness"])
    pores = node("TexNoise", -1150, -100, centred, None, 12., 2.)
    bump = node("Bump", -550, -560, .16, .010, pores)
    tree.links.new(bump, bs.inputs["Normal"])

    # Residue left inside the flat annulus, strongest near the last wipe.
    radius = node("VectorMath", -1140, -530, centred, operation="LENGTH").node.outputs["Value"]
    ring = node("Math", -900, -540, radius, 4.18, operation="SUBTRACT")
    offset = node("Math", -690, -300, ring, operation="ABSOLUTE")
    fade = node("MapRange", -460, -230, offset, .02, 1.08, 1., 0.)
    distance = node("VectorMath", -1120, -825, centred, centre, operation="DISTANCE").node.outputs["Value"]
    arc = node("MapRange", -885, -810, distance, .2, 4.8, .97, 0.)
    area = node("Math", -225, -340, fade, arc, operation="MULTIPLY")
    dust = node("MapRange", -810, 100, pores, .22, .78, 0., .91)
    soot = node("Math", -232, 15, area, dust, operation="MULTIPLY")
    patina = node("MixRGB", 0, 600, soot, grain, rig.rgb("231f22"))
    bs.location = (270, 610)
    tree.nodes["Material Output"].location = (600, 610)
    tree.links.new(patina, bs.inputs["Base Color"])


def wear(z, name, metal, dark, accent):
    for mat in (dark, accent):
        bs = mat.node_tree.nodes["Principled BSDF"]
        bs.inputs["Coat Weight"].default_value = .07
        bs.inputs["Roughness"].default_value = .41
    rng = Random(name)
    angle = rng.choice((-2.47, -.66)) + rng.uniform(-.22, .22)
    brushed(metal, z, (4.18 * cos(angle), 4.18 * sin(angle), .03))
    # Pinches of ash, mostly gathered within the trace of the wipe.
    for color, count in [("353235", 158), ("857f7c", 78), ("c2bdb0", 25)]:
        ash = rig.finish("Flecks", color, .01, .91)
        ash.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0
        verts, faces = [], []
        for i in range(count):
            a = rng.gauss(angle, .42) if i % 3 else rng.random() * tau
            r = min(4.99, max(2.24, rng.gauss(4.14, .41))) if i % 3 else rng.uniform(2.1, 6.9)
            x, y, h = r * cos(a), r * sin(a), z + .014 * (r - 2.1) + .009
            size = .022 + rng.random() ** 3 * .091
            start = len(verts)
            for j in range(5):
                b = j * tau / 5
                d = size * rng.uniform(.68, 1.38)
                verts.append((x + d * cos(b), y + d * sin(b), h))
            verts.append((x, y, h + size * .65))
            faces.extend((start + j, start + (j + 1) % 5, start + 5) for j in range(5))
        rig.mesh("Ash dust", verts, faces, ash, smooth=False)

    # Tapered score marks, some polished bright and others darkened.
    for color in ("e1d8c8", "544a42"):
        mat = rig.finish("Scored metal", color, .76, .43)
        verts, faces = [], []
        for _ in range(55):
            a = rng.random() * tau
            length, r = rng.uniform(.06, .47), rng.uniform(2.4, 6.9)
            drift, width = rng.uniform(-.33, .33), rng.uniform(.011, .029)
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
    # Only the part below the bowl's foot can be seen in this layer.
    bpy.data.objects.remove(scene.objects["Grommet"], do_unlink=True)
    rig.lathe("Sleeve", [(z + 1, 1.31), (z + 1.3, 1.31), (z + 1.56, 1.23), (z + 1.6, .9),
                         (z + 1.6, .55), (z + 1, .55)], dark)
    rig.rim(z + .63, 1.377, .056, accent)
    rig.rim(z + .96, 1.377, .038, dark)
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
    # A grazing pair of studio strips reflected in the broad metal dish.
    for x, y, height, width, length, power, color in [
        (-12, 32, 19, 8, 27, 5600, "ffefda"), (10, 24, 12, 3, 13, 1900, "ccedff"),
    ]:
        bpy.ops.object.light_add(type="AREA", location=(x, y, z + height))
        strip = bpy.context.object
        strip.rotation_euler = (Vector((0, 0, z)) - strip.location).to_track_quat("-Z", "Y").to_euler()
        strip.data.shape, strip.data.size, strip.data.size_y = "RECTANGLE", width, length
        strip.data.energy, strip.data.color = power, rig.rgb(color)[:3]
    scene.render.filepath = str(folder / f"tray_{name}.png")
    for ob in scene.objects:
        if ob.type == "LIGHT":
            ob.data.energy *= .53
    if os.getenv("RIG_BLEND"):
        bpy.ops.wm.save_as_mainfile(filepath=str(folder / f"tray_{name}.blend"), compress=True)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    output, *models = sys.argv[sys.argv.index("--") + 1:]
    destination = Path(output).resolve()
    destination.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("RIG_HEIGHT", "960")
    for model in models or MODELS:
        render(model, destination)
