"""Blender 4.3+ (Cycles, CPU). Run from repo root:
blender -b -t 4 -P asset_sources/blender-rigs/render.py -- /tmp/rigs [design ...]
Add RIG_BLEND=1 for individual files. Shisha-Collection.blend includes all
12 designs, 9 assembled examples and 25 interchangeable parts, plus 9 close-ups of the trays. For the assemblies
pass served_pro, served_tabletop, served_stand_custom etc. to this script.
Use held_ instead of served_ when Hajime holds the handle left of the rig.
RIG_LAYER=1 exports the base, hose and water with a bare bowl seat. The separately
rendered bowls and HMDs (heads.py) fit the seat at the same camera angle.
trays.py renders a matching 32 degree detail view of each serving tray.
Encode the denoised served_*.png and held_*.png at quality 92, method 6 in remake/img/ui/served/.
The lettering is Noto Serif CJK Bold (OFL),
converted to mesh. Set RIG_FONT to the local TTC path if needed.

Use denoise.py with --glass on all full rigs and open bottles.
After denoising, use shisha_home_<name>.png in assets/ui/scene_props,
except for c_station and hideaway (shisha_<name>.png). Copy pro.png also
to assets/ui/making/tournament_stand.png. Export with build_manifest.py
--scene-props-only and --making-only respectively. Update the alpha bounds
in scene-art.js and stand source hashes in premium-equipment-vol08/sources.json
before running tools/build_shop_equipment_art.py --stands-only.
The two finish samples stay here as seikan.png and suiha.png. Their WebPs
use Pillow quality=92, method=6 under shop/equipment-v2/home_rig_pro_<name>.

"""

import math
import os
import sys
from math import cos, pi, sin, tau
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

# 造形指示は docs/shisha_reference.md §4.2、実写は siryou の web-refs/images/
# stand-russian-03・stand-glassBase-smoke-01・stand-stem-steel-01（全体と接続）、
# hose-silicone-handle-01、bowl-silicone-black-01 と hmd-lotus-kaloud-silver-01（形のみ）。
# 人物　なし
# 場面　自宅・大会・展示は未装着。提供・c_station（練習）・hideaway（隠れ家）は完成品。
# 台　　各行のガラス、ステム、金具を使用。卓上台のみ小型。
# HMD　 完成品だけ。台ごとの組み合わせは下の SETS と heat.py を参照
# 炭　　完成品だけHMDの中に炭3個
# ホース 完成品だけ右ポートから奥を通り、左手前のハンドルへ（held_ は黒ホースで左の立ち絵の手元へ）
# 吸い口 チップなし
# 構図　正面から軽く俯瞰した全身。透過、影はゲーム側。
# name: tray elevation, neck, finish, enamel, crystal tint, stem finish
DESIGNS = {
    "pro": (52, 21.65, "silver", "e79c26", "dfebef", "classic"),
    "tabletop": (30, 11, "silver", "adb0b7", "1645ba", "lotus"),
    "stand_stainless": (56, 22, "steel", "225b7a", "9ce5f4", "cut"),
    "stand_walnut": (53, 21, "gold", "234e45", "d49f64", "wood"),
    "stand_custom": (51, 20, "gold", "126154", "15b69b", "silk"),
    "stand_custom_melty": (51, 20, "rose", "fb76a7", "ff74ad", "spots"),
    "stand_custom_tosu": (51, 20, "copper", "c54311", "ff6b0a", "silk"),
    "stand_custom_engraved": (51, 20, "gold", "201b39", "7955b4", "seal"),
    "seikan": (58, 23, "gold", "18295d", "254fa0", "stars"),
    "suiha": (58, 23, "steel", "037b80", "16c5b9", "surf"),
    "c_station": (60, 23, "steel", "264f9d", "8cc3ff", "club"),
    "hideaway": (55, 22, "copper", "741935", "ed832d", "club"),
}
ALLOYS = {"steel": "d9ebfa", "silver": "f4f5ff", "gold": "ffc265", "rose": "ffb19e", "copper": "ec8f54"}


def rgb(color):
    return [pow(int(color[i : i + 2], 16) / 255, 2.2) for i in (0, 2, 4)] + [1]


def finish(label, color, metal=0, rough=0.23):
    mat = bpy.data.materials.new(label)
    mat.use_nodes = True
    bs = mat.node_tree.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = rgb(color)
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Coat Weight"].default_value = 0.32
    bs.inputs["Coat Roughness"].default_value = 0.13
    mat.diffuse_color = rgb(color)
    return mat


def grain(mat, scale, strength, relief, *, stretch=(1, 1, 1)):
    """Subtle variation in real cm, continuous where several parts meet."""
    tree = mat.node_tree
    bs = tree.nodes["Principled BSDF"]
    coords = tree.nodes.new("ShaderNodeTexCoord")
    coords.location = (-1120, -385)
    mapping = tree.nodes.new("ShaderNodeVectorMath")
    mapping.operation = "MULTIPLY"
    mapping.inputs[1].default_value = stretch
    mapping.location = (-920, -385)
    tree.links.new(coords.outputs["Object"], mapping.inputs[0])
    tex = tree.nodes.new("ShaderNodeTexNoise")
    tex.location = (-680, -370)
    tree.links.new(mapping.outputs[0], tex.inputs["Vector"])
    tex.inputs["Scale"].default_value = scale
    tex.inputs["Roughness"].default_value = .58
    tex.inputs["Detail"].default_value = 3
    bump = tree.nodes.new("ShaderNodeBump")
    bump.location = (-350, -425)
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = relief
    tree.links.new(tex.outputs["Fac"], bump.inputs["Height"])
    tree.links.new(bump.outputs[0], bs.inputs["Normal"])
    tree.links.new(bump.outputs[0], bs.inputs["Coat Normal"])


def glass(color, opacity, *, liquid=False):
    # Use the same falloff on both sides of the transparent glass so that
    # the stem and the animated water behind it remain visible through the PNG.
    mat = finish("Water" if liquid else "Crystal", color, .025 if liquid else .12, .05 if liquid else .045)
    tree = mat.node_tree
    bs = tree.nodes["Principled BSDF"]
    bs.inputs["Transmission Weight"].default_value = .82 if liquid else .77
    bs.inputs["IOR"].default_value = 1.333 if liquid else 1.47
    bs.inputs["Coat Weight"].default_value = .82
    bs.inputs["Coat Roughness"].default_value = .04
    facing = tree.nodes.new("ShaderNodeLayerWeight")
    facing.inputs["Blend"].default_value = .41
    facing.location = (-680, 300)
    ramp = tree.nodes.new("ShaderNodeMapRange")
    ramp.location = (-395, 280)
    ramp.inputs["From Max"].default_value = .89
    ramp.inputs["To Min"].default_value = opacity
    ramp.inputs["To Max"].default_value = .94 if liquid else .90
    tree.links.new(facing.outputs["Facing"], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], bs.inputs["Alpha"])
    if not liquid:
        grain(mat, .92, .25, .075, stretch=(1.3, 1.3, .52))
    return mat


def patterned(wood):
    mat = finish("Walnut" if wood else "Leopard", "ffc982", 0.07, 0.32)
    tree = mat.node_tree

    def create(kind, x):
        n = tree.nodes.new("ShaderNode" + kind)
        n.location = x, 120
        return n

    uv = create("TexCoord", -1230)
    scale = create("VectorMath", -1020)
    scale.operation = "MULTIPLY"
    scale.inputs[1].default_value = (4, 4, 0.55) if wood else (1, 1, 3.6)
    tree.links.new(uv.outputs["Generated"], scale.inputs[0])
    tex = create("TexNoise" if wood else "TexVoronoi", -790)
    tree.links.new(scale.outputs[0], tex.inputs[0])
    tex.inputs["Scale"].default_value = 5.4 if wood else 2.85
    if not wood:
        noise = create("TexNoise", -1110)
        noise.location.y = -290
        noise.inputs["Scale"].default_value = 8.0
        tree.links.new(scale.outputs[0], noise.inputs["Vector"])
        mix = create("MixRGB", -955)
        mix.location.y = -160
        mix.blend_type = "ADD"
        mix.inputs[0].default_value = 0.23
        tree.links.new(scale.outputs[0], mix.inputs[1])
        tree.links.new(noise.outputs["Color"], mix.inputs[2])
        tree.links.new(mix.outputs[0], tex.inputs["Vector"])
    if wood:
        tex.inputs["Distortion"].default_value = 1.9
        tex.inputs["Detail"].default_value = 6
    else:
        tex.inputs["Randomness"].default_value = 0.81
    ramp = create("ValToRGB", -535)
    colors = (
        [(0.26, "32150e"), (0.42, "733318"), (0.50, "c16a31"), (0.56, "6b2918"), (0.69, "d69456")]
        if wood
        else [(0.19, "cf3962"), (0.23, "32122b"), (0.365, "290924"), (0.40, "f44285"), (0.74, "ffa6c8")]
    )
    stops = ramp.color_ramp.elements
    stops.remove(stops[1])
    for i, (p, color) in enumerate(colors):
        s = stops.new(p) if i else stops[0]
        s.position, s.color = p, rgb(color)
    tree.links.new(tex.outputs[0], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], tree.nodes["Principled BSDF"].inputs["Base Color"])
    return mat


def mesh(name, verts, faces, mat, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.materials.append(mat)
    for poly in data.polygons:
        poly.use_smooth = smooth
    ob = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(ob)
    return ob


def lathe(name, profile, mat, n=96, flutes=0, depth=0, twist=0, smooth=True):
    verts, faces = [], []
    for i, (z, r) in enumerate(profile):
        for j in range(n):
            a = tau * j / n
            radius = r * (1 + depth * cos(flutes * a + z * twist))
            verts.append((radius * cos(a), radius * sin(a), z))
            if i:
                p, q = (i - 1) * n + j, (i - 1) * n + (j + 1) % n
                faces.append((p, q, q + n, p + n))
    return mesh(name, verts, faces, mat, smooth)


def band(z, r, h, mat, label="Ferrule", **shape):
    d = min(0.105, h * 0.22, r * 0.08)
    return lathe(
        label,
        [(z, 0.01), (z, r - d), (z + d, r), (z + h - d, r), (z + h, r - d), (z + h, 0.01)],
        mat,
        **shape,
    )


def rim(z, r, size, mat):
    return lathe(
        "Beading", [(z + size * sin(i * tau / 12), r + size * cos(i * tau / 12)) for i in range(13)], mat
    )


def cable(label, points, size, mat, bezier=False, loop=False):
    data = bpy.data.curves.new(label, "CURVE")
    data.dimensions = "3D"
    data.resolution_u = 16
    data.bevel_depth = size
    data.bevel_resolution = 3
    line = data.splines.new("BEZIER" if bezier else "POLY")
    nodes = line.bezier_points if bezier else line.points
    nodes.add(len(points) - 1)
    for node, xyz in zip(nodes, points):
        if bezier:
            node.co = xyz
            node.handle_left_type = node.handle_right_type = "AUTO"
        else:
            node.co = (*xyz, 1)
    line.use_cyclic_u = loop
    data.materials.append(mat)
    ob = bpy.data.objects.new(label, data)
    bpy.context.collection.objects.link(ob)
    return ob


def mount(obj, origin, axis):
    obj.location = origin
    obj.rotation_euler = Vector(axis).to_track_quat("Z", "Y").to_euler()
    return obj


def crystal_cut(h, crystal):
    # Offset tiers of planar kites cut into the same continuous glass surface.
    rings = [
        (0, 0.1),
        (0.02, 6),
        (0.4, 7.7),
        (0.75, 8),
        (1.1, 7.8),
        (1.4, 7),
        (2, 7.1),
        (3, 8.7),
        (5.2, 9.9),
        (7.4, 10.2),
        (9.6, 9.8),
        (11.8, 8.65),
        (14, 6.55),
        (16.2, 4.6),
        (18.4, 3.6),
        (20.6, 3.4),
        (h, 3.45),
    ]
    verts, faces = [], []
    n = 16
    for i, (z, r) in enumerate(rings):
        for j in range(n):
            a = tau * (j + 0.5 * (i % 2)) / n
            verts.append((r * cos(a), r * sin(a), z))
            if i:
                b, c = n * (i - 1), n * i
                faces.extend(
                    [
                        (b + j, b + (j + 1) % n, c + (j + i % 2) % n),
                        (c + j, b + (j + i % 2) % n, c + (j + 1) % n),
                    ]
                )
    mesh("Brilliant cut", verts, faces, crystal, False)


def bottle(style, h, tint, metal, dark, accent, *, open_mouth=False):
    clear = style in ("classic", "club", "cut", "wood")
    crystal = glass(tint, .092 if clear else .215)
    foot = glass(tint, .73)
    if style == "classic":
        from classic import collar, glasswork
        glasswork(crystal, foot, accent)
        collar(h, accent, open_mouth=open_mouth)
    elif style == "cut":
        crystal_cut(h, crystal)
        rim(0.55, 7.8, 0.28, foot)
        rim(1.3, 7.16, 0.16, metal)
    elif style == "lotus":
        from tabletop import bottle as fluted_base
        fluted_base(h, crystal, foot)
    else:
        if style == "club":
            shoulder = [
                (2.1, 9.75),
                (3, 9.6),
                (5, 9.15),
                (8, 8.1),
                (11, 6.75),
                (14, 5.25),
                (16.5, 4.3),
                (18.3, 3.9),
                (20, 3.7),
                (h, 3.7),
            ]
        elif style == "wood":
            shoulder = [
                (2.05, 9.4),
                (2.55, 10),
                (3.4, 10.36),
                (4.2, 10.3),
                (5.4, 9.85),
                (7, 8.9),
                (9, 7),
                (11, 5.4),
                (13, 4.4),
                (15, 3.92),
                (17, 3.66),
                (h, 3.66),
            ]
        else:
            shoulder = [
                (2.15, 8.6),
                (2.6, 9.45),
                (3.45, 10.2),
                (4.45, 10.67),
                (5.8, 10.82),
                (7, 10.6),
                (8.4, 9.9),
                (9.6, 8.75),
                (11, 6.8),
                (12.8, 5.13),
                (14.5, 4.2),
                (16.5, 3.68),
                (18.3, 3.55),
                (h, 3.55),
            ]
        profile = [(0, 0.01), (0, 8.1), (0.3, 8.85), (0.66, 9.08), (1.15, 9.1), (1.6, 9)] + shoulder
        lathe(
            "Hand blown body",
            profile,
            crystal,
            **({} if clear else {"n": 192, "flutes": 16, "depth": 0.018, "twist": -1.22}),
        )
        rim(0.75, 8.93, 0.32, foot)
        rim(1.55, 8.95, 0.125, metal)
        if style == "wood":
            for z, r in [(2.6, 10), (3.3, 10.3), (4.12, 10.32)]:
                rim(z, r, 0.16, foot)
        if not clear:
            # Twisted gold threads follow the ribs from the heel to the neck.
            for j in range(8):
                a = tau * j / 8
                cable(
                    "Filigrana",
                    [(r * 1.02 * cos(a + 0.076 * z), r * 1.02 * sin(a + 0.076 * z), z) for z, r in shoulder],
                    0.058,
                    metal,
                    True,
                )
            rim(4.45, 10.68, 0.103, metal)
        if style == "stars":
            for j in range(16):
                a = j * tau / 16
                z = 7.6 if j % 2 else 6
                R = 10.38 if j % 2 else 10.86
                pts = []
                for k in range(8):
                    t = k * pi / 4
                    size = 0.33 if k % 2 else 1.38
                    angle = a + 0.058 * size * cos(t)
                    r = R + 0.15 - (0.41 if j % 2 else 0.12) * size * sin(t)
                    pts.append((r * cos(angle), r * sin(angle), z + size * sin(t)))
                mesh("North star", pts, [tuple(range(8))], metal, False)
            for i in range(8):
                a = i * tau / 8
                cable(
                    "Crown",
                    [
                        (r * cos(a + w), r * sin(a + w), z)
                        for w, r, z in [
                            (-0.393, 10.84, 4.6),
                            (-0.22, 10.55, 7.6),
                            (0, 9.02, 9.6),
                            (0.22, 10.55, 7.6),
                            (0.393, 10.84, 4.6),
                        ]
                    ],
                    0.103,
                    metal,
                    True,
                )
        if style == "surf":
            for z in (5.3, 6.25, 7.2):
                cable(
                    "Wave",
                    [
                        (R * cos(a), R * sin(a), zz)
                        for a in [tau * k / 160 for k in range(160)]
                        for zz in [z + 0.65 * sin(6 * a)]
                        for R in [11.03 - 0.11 * (zz - 5.75) ** 2]
                    ],
                    0.092,
                    metal,
                    loop=True,
                )
    # Back edge of the blown wall under the collar, and a thick glass heel.
    # The outer profile stays fixed for the water mask and shop crops.
    shell = next(o for o in bpy.context.scene.objects
                 if o.type == "MESH" and o.active_material == crystal)
    wall = shell.modifiers.new("内壁", "SOLIDIFY")
    wall.thickness = .19 if clear else .17
    wall.offset = -1
    wall.use_rim = True
    if open_mouth:
        return
    # The tip hangs just below the middle of the glass. Measure from
    # the bottom of each vessel so the compact tabletop scales with it.
    tip = h * .44
    tube = finish("Drawn stainless steel", "9d9fa2", .95, .18)
    tube.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0
    radius = .54 if style == "lotus" else .62
    band(tip, radius, h + .63 - tip, tube, "Downstem")
    rim(tip + .055, radius, .055, tube)
    if style == "classic":
        for z in (h - 3.61, h - 3.37):
            rim(z, radius, .052, accent)
        return
    if style != "lotus":
        band(tip, .735, 1.06, tube, "Diffuser")
        for dz in (.2, .52, .84):
            rim(tip + dz, .728, .041, dark)
    band(h - 0.55, 3.76, 0.64, foot, "Glass mouth")
    band(h, 3.47, 0.52, dark, "Gasket")


def heart(h, metal, dark, accent, classic=False):
    if classic:
        from classic import hub
        hub(h, accent, dark)
        return
    lathe(
        "Hub",
        [
            (h + 0.36, 2.75),
            (h + 0.39, 3.72),
            (h + 0.62, 3.87),
            (h + 1.5, 3.86),
            (h + 1.82, 3.66),
            (h + 3.65, 3.48),
            (h + 4.55, 2.97),
            (h + 5, 1.96),
            (h + 5, 0.01),
        ],
        metal,
    )
    band(h + 0.82, 3.92, 0.7, accent)
    rim(h + 1.68, 3.72, 0.095, dark)
    rim(h + 4.55, 2.9, 0.12, metal)
    for side in (-1, 1):
        p = (side * 2.66, -0.77, h + 3.16)
        axis = (side * 0.81, -0.31, 0.54)

        def socket(ob, at=p, direction=axis):
            return mount(ob, at, direction)

        socket(band(0, 1.16, 2.6, metal, "Port" if side > 0 else "Purge valve"))
        socket(band(1.5, 1.19, 0.45, dark))
        if side > 0:
            socket(
                lathe(
                    "Socket",
                    [(2.3, 1.14), (2.7, 1.25), (3.4, 1.19), (3.5, 1.1), (3.5, 0.84), (2.5, 0.84)],
                    metal,
                )
            )
            socket(band(2.6, 0.86, 0.16, dark, "Port interior"))
        else:
            socket(band(2.55, 0.89, 0.8, dark, "Vent"))
            socket(
                lathe(
                    "Valve cap",
                    [(2.96, 0.3), (3, 1.1), (3.34, 1.1), (3.72, 0.72), (3.88, 0.26), (3.9, 0.01)],
                    metal,
                )
            )


def inscription(z):
    # A two-character maker's seal on the presentation model only.
    font = bpy.data.fonts.load(os.getenv("RIG_FONT", "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"))
    for i, char in enumerate("逢縁"):
        data = bpy.data.curves.new("Inscription", "FONT")
        data.font, data.body, data.size = font, char, 5.1
        data.align_x, data.align_y = "CENTER", "CENTER"
        data.extrude = 0.013
        data.materials.append(finish("Patina", "33172b", 0.28))
        ob = bpy.data.objects.new(char, data)
        bpy.context.collection.objects.link(ob)
        ob.rotation_euler.x = pi / 2
        ob.location = (0, -1.98, z + 1.55 - i * 3.1)
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.convert(target="MESH")
    bpy.data.fonts.remove(font)


def stem(style, h, t, metal, dark, accent):
    if style == "lotus":
        from tabletop import stem as short_stem
        return short_stem(h, t, metal, dark, accent)
    bottom, top = h + 4.82, t - 1.25
    span = top - bottom
    mid = (top + bottom) / 2
    if style == "classic":
        from classic import column
        column(accent, dark)
        return
    band(bottom, 1.05, span + 1.6, metal, "Bore")
    if style == "cut":
        band(bottom + 1, 1.37, span - 2, metal, "Machined sleeve", n=12, smooth=False)
        for offset in (-5, 5):
            for dz in (-0.65, 0, 0.65):
                band(mid + offset + dz, 1.405, 0.22, dark, "Groove")
        for z in (bottom + 0.62, top - 1.05):
            band(z, 2.01, 0.87, dark)
            rim(z + 0.88, 1.95, 0.08, metal)
    elif style in ("wood", "club"):
        mat = patterned(True) if style == "wood" else accent
        lathe(
            "Grip",
            [
                (bottom, 1.95),
                (bottom + 1, 2.2),
                (bottom + 1.6, 2.44),
                (bottom + 2.3, 2.45),
                (mid, 1.53),
                (top - 3, 2.07),
                (top - 1, 2.25),
                (top, 1.9),
            ],
            mat,
        )
        for z in (bottom + 0.85, top - 1.65):
            band(z, 2.38, 0.76, metal)
            band(z - 0.22, 2.36, 0.27, dark)
        if style == "club":
            for i in range(3):
                rim(mid - 1 + i, 1.67, 0.09, metal)
    elif style in ("stars", "surf"):
        for direction in (-1, 1):
            start = mid + direction * span * 0.19
            end = mid + direction * span * 0.43
            lathe(
                "Taper",
                sorted(
                    [
                        (start, 2.1),
                        (start + (end - start) * 0.49, 1.42),
                        (end, 1.91),
                        (end + direction * 0.52, 2.15),
                    ]
                ),
                metal,
            )
            band(start - 0.21, 2.23, 0.42, accent)
        lathe(
            "Jewel",
            [
                (mid - span * 0.19, 1.6),
                (mid - 1.1, 2.62),
                (mid, 2.89),
                (mid + 1.1, 2.62),
                (mid + span * 0.19, 1.6),
            ],
            accent,
            n=10,
            smooth=False,
        )
        rim(mid, 2.85, 0.14, metal)
        for a in [i * tau / 10 for i in range(10)]:
            cable(
                "Cage",
                [
                    (r * cos(a), r * sin(a), mid + z)
                    for z, r in [
                        (-span * 0.19, 1.75),
                        (-1.1, 2.64),
                        (0, 2.96),
                        (1.1, 2.64),
                        (span * 0.19, 1.75),
                    ]
                ],
                0.105,
                metal,
            )
    else:
        lathe(
            "Turned brass",
            [
                (bottom, 2.2),
                (bottom + 0.44, 2.33),
                (bottom + 1, 2.23),
                (bottom + 3, 1.81),
                (bottom + 5, 1.27),
                (mid, 1.31),
                (top - 5, 1.22),
                (top - 2, 1.68),
                (top - 0.9, 2.17),
                (top, 2.17),
            ],
            metal,
        )
        cladding = patterned(False) if style == "spots" else metal if style == "seal" else accent
        band(mid - 5, 1.96, 10, cladding, "Inlaid sleeve")
        for end in (mid - 5.28, mid + 4.86):
            band(end, 2.13, 0.45, metal)
            rim(end + 0.48, 2.01, 0.1, dark)
        if style == "seal":
            inscription(mid)
            for z in (mid - 3.81, mid + 3.81):
                rim(z, 1.967, 0.088, dark)
        if style == "silk":
            for a in [i * tau / 8 for i in range(8)]:
                cable(
                    "Flame",
                    [
                        (1.98 * cos(a + j * 0.045), 1.98 * sin(a + j * 0.045), mid - 4.95 + j * 0.33)
                        for j in range(31)
                    ],
                    0.083,
                    metal,
                )
    band(bottom, 2.08, 0.56, metal)
    band(top - 0.35, 2.2, 1.38, metal)
    rim(top + 0.48, 2.21, 0.12, dark)


def tray(z, style, metal, dark, accent, *, bare=False):
    if style == "lotus":
        from tabletop import tray as plain_tray
        return plain_tray(z, metal, dark, accent, bare=bare)
    if style == "classic":
        from classic import saucer
        saucer(z, metal, accent)
    else:
        r = 10.45
        lathe(
            "Ash tray",
            [
                (z - 0.4, 0.05),
                (z - 0.4, 2),
                (z - 0.25, 7.1),
                (z + 0.26, r - 0.68),
                (z + 0.57, r - 0.12),
                (z + 0.72, r),
                (z + 0.86, r - 0.03),
                (z + 0.91, r - 0.2),
                (z + 0.81, r - 0.4),
                (z + 0.61, r - 0.75),
                (z + 0.07, 7.1),
                (z, 2.1),
                (z, 0.05),
            ],
            metal,
        )
    rim(z + 0.05, 6.36, 0.065, accent)
    rim(z + 0.09, 6.77, 0.055, metal)
    band(z, 1.9, 0.42, metal, "Bowl seat")
    if style == "classic" and bare:
        from classic import nozzle
        nozzle(z, accent)
        return
    band(z + 0.36, 1.38, 0.9, metal, "Adapter")
    lathe(
        "Grommet",
        [(z + 1, 1.31), (z + 1.3, 1.31), (z + 3.77, 0.91), (z + 3.83, 0.8), (z + 3.83, 0.55), (z + 1, 0.55)],
        dark,
    )


def inlay(z, style, metal, accent):
    if style == "lotus":
        return
    # A flush ribbon between two turned edges. The little lozenges are faceted on top.
    lathe("Enamel fillet", [(z + .085, 6.18), (z + .085, 6.34)], accent, n=192)
    rim(z + .063, 6.17, .033, metal)
    rim(z + .042, 5.06, .035, metal)
    count = 24
    for i in range(count):
        a = tau * i / count
        c, s = cos(a), sin(a)
        length = .48 if i % 2 == 0 else .24
        verts = [(u * c - v * s, u * s + v * c, z + h) for u, v, h in [
            (5.63 - length, 0, .055), (5.63, -.19, .065), (5.63 + length, 0, .074),
            (5.63, .19, .065), (5.63, 0, .123),
        ]]
        mesh("Inlay", verts, [(j, (j + 1) % 4, 4) for j in range(4)], accent, smooth=False)


# 編集用の完成見本。ゲームでは上の機材だけ差し替える。
SETS = {
    "stand_stainless": ("frost_silicone", "lotos_plus"),
    "stand_walnut": ("suyaki_hagal", "amber_amaburst"),
    "stand_custom": ("celestial_phunnel", "tanukish_lid"),
    "stand_custom_melty": ("moon_phunnel", "crown_lid"),
    "stand_custom_tosu": ("obsidian_straight", "flare_amaburst"),
    "stand_custom_engraved": ("nightside_premier_hagal", "winkwink_hagal"),
    "tabletop": ("frost_silicone", "aurora_lotos"),
    "hideaway": ("suyaki_hagal", "amaburst_hms"),
}


def assemble_head(name, t):
    from bowls import SLIM_RISE, SLIM_SCALE, bowl
    from foil import wrap
    from heat import SLEEVES, shield

    bowl_id, hms_id = SETS.get(name, ("silicone_bowl", "lotos_hagal"))
    shield(hms_id)
    # Scale around the seating plane, including the coals and their light.
    if bowl_id == "hagal_80beat":
        fit = (Matrix.Translation((0, 0, 9.145 + SLIM_RISE)) @ Matrix.Scale(SLIM_SCALE, 4)
               @ Matrix.Translation((0, 0, -9.145)))
        for obj in bpy.context.scene.objects:
            if not obj.parent:
                obj.matrix_world = fit @ obj.matrix_world
    bowl(bowl_id)
    wrap(bowl_id, deep=hms_id in SLEEVES)
    objects = set(bpy.context.scene.objects)
    for obj in objects:
        if not obj.parent:
            obj.location.z += t
    return objects


def hose_and_handle(name, h, metal, accent, held=False):
    # One continuous line to the rigid handle lying in front of the glass, or held behind the actor.
    hose_color = "14141a" if held else {"pro": "241d2c", "hideaway": "992239", "c_station": "223d91"}.get(name, DESIGNS[name][3])
    hose = finish("Hose", hose_color, .02, .59)
    hose.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = .022
    grain(hose, 12, .29, .028)
    cable(
        "Hose",
        [
            (4.31, -1.71, h + 9.35) if name == "pro" else (4.77, -1.58, h + 4.56),
            (8.3, -3, h + 12.4) if name == "pro" else (8.7, -3, h + 7),
            (14.2, -2, h + 10.7) if name == "pro" else (13.4, -2, h + 7.4),
            (17.1, 1, h + 3),
            (15, 5, min(h / 2, 10)),
            (8, 11, 2),
            (-9, 11, 1),
            (-16, 4, 1),
            (-18, -8, 1),
            *([(-22, -12, 1), (-27, -16, 1)] if held else [(-14, -13, 1), (-9, -14, 1)]),
        ],
        0.87,
        hose,
        True,
    )
    if held:
        return
    at = (-9.18, -14, 1)
    axis = (1, -0.06, 0)
    mount(
        lathe(
            "Mouthpiece",
            [(0, 0.75), (0.3, 1), (2, 1), (2.3, 0.88), (15, 0.74), (20, 0.56), (20, 0.32), (18, 0.31)],
            metal,
        ),
        at,
        axis,
    )
    mount(band(2.5, 0.97, 9, accent, "Grip"), at, axis)
    for x in (1.5, 3, 10.97):
        mount(band(x, 1, 0.23, metal), at, axis)


def studio(scene, height, width, target):
    scene.render.engine = "CYCLES"
    scene.render.film_transparent = True
    scene.cycles.samples = int(os.getenv("RIG_SAMPLES", "36"))
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    scene.cycles.transparent_max_bounces = 10
    scene.cycles.sample_clamp_indirect = 4
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_y = int(os.getenv("RIG_HEIGHT", "1120"))
    scene.render.resolution_x = round(scene.render.resolution_y * width / height)
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.world = bpy.data.worlds.new("Ink")
    scene.world.color = (0.042, 0.053, 0.091)
    bpy.ops.object.camera_add(location=(0, -160, target + 160 * math.tan(math.radians(10))))
    cam = bpy.context.object
    cam.data.type, cam.data.ortho_scale = "ORTHO", height
    cam.data.clip_end = 500
    cam.rotation_euler.x = math.radians(80)
    scene.camera = cam
    # Strip lights: long reflections help the silhouette survive downsampling.
    for x, y, z, w, length, p, color in [
        (-37, -35, 0.71, 17, 82, 55000, "fff0d8"),
        (28, -38, 0.52, 6, 78, 23000, "cee6ff"),
        (20, 22, 0.53, 14, 78, 64000, "a1d6ff"),
        (-30, 13, 0.37, 9, 70, 41000, "ffbb78"),
        (0, -3, 1.47, 33, 22, 28000, "ffffff"),
        (0, 20, 0.09, 26, 7, 8500, "fbebda"),
    ]:
        bpy.ops.object.light_add(type="AREA", location=(x, y, z * height))
        ob = bpy.context.object
        ob.rotation_euler = (Vector((0, 0, target)) - ob.location).to_track_quat("-Z", "Y").to_euler()
        ob.data.shape, ob.data.size, ob.data.size_y = "RECTANGLE", w, length
        ob.data.energy, ob.data.color = p * 0.64, rgb(color)[:3]


def studio_glints(scene, t):
    """Window light and indoor reflections, with a transparent film for the game."""
    # Blender ships interior.exr with the viewport studio lights. Pack the
    # HDR environment into each collection so the .blend stays portable.
    world = scene.world
    world.use_nodes = True
    world.cycles.sampling_method = "NONE"
    nodes, links = world.node_tree.nodes, world.node_tree.links
    hdri = nodes.new("ShaderNodeTexEnvironment")
    hdri.location = (-710, 180)
    path = Path(bpy.utils.system_resource("DATAFILES")) / "studiolights/world/interior.exr"
    hdri.image = bpy.data.images.load(str(path), check_existing=True)
    hdri.image.pack()
    bg = nodes["Background"]
    bg.inputs["Strength"].default_value = 1.2
    links.new(hdri.outputs[0], bg.inputs[0])
    for ob in scene.objects:
        if ob.type == "LIGHT" and ob.data.type == "AREA":
            ob.data.energy *= .56
            ob.data.color = tuple(.68 * c + .32 for c in ob.data.color)


def finishes(alloy, enamel, style):
    metal = finish(alloy, ALLOYS[alloy], 0.93, 0.20)
    dark = finish("Graphite", "191c2a", 0.26, 0.42)
    accent = finish("Brass", enamel, .86, .23) if style == "classic" else finish("Enamel", enamel, 0.3, 0.19)
    if style == "classic":
        for mat, rough in [(metal, .33), (accent, .31)]:
            bs = mat.node_tree.nodes["Principled BSDF"]
            bs.inputs["Roughness"].default_value = rough
            bs.inputs["Coat Weight"].default_value = .045
    else:
        bs = accent.node_tree.nodes["Principled BSDF"]
        bs.inputs["Coat Weight"].default_value = .21
        bs.inputs["Roughness"].default_value = .29
    dark.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = .055
    grain(accent, 1.48, .18, .048)
    grain(dark, 13, .17, .026)
    return metal, dark, accent


def fill(style, h):
    """Fit the water to the tapered interior. All coordinates in cm."""
    if style == "classic":
        from classic import radius
        lower = [(z, radius(z) - .31) for z in (2.3, 2.85, 3.6, 4.86, 6.3, 9.2, 10.18, 11.03)]
        level, r = 11.4, radius(11.4) - .31
    elif style == "lotus":
        lower = [(.86, 5.1), (1.46, 5.95), (2.82, 6.91), (3.59, 7), (5.08, 6.72), (5.84, 6.35)]
        level, r = 6.6, 5.82
    elif style == "cut":
        lower = [(1.3, 6.52), (2, 6.55), (3, 8), (5.2, 9.24), (7.4, 9.5), (9.6, 9.13)]
        level, r = 11.6, 8.1
    elif style == "wood":
        lower = [(1.3, 8.4), (2.55, 9.55), (3.4, 9.9), (5.4, 9.4), (7, 8.5), (9, 6.55)]
        level, r = 11.1, 4.94
    elif style == "club":
        lower = [(1.3, 8.5), (2.2, 9.3), (5, 8.7), (8, 7.69), (11, 6.32)]
        level = h * .53
        r = 6.32 - (level - 11) * .5
    else:
        lower = [(1.3, 8.39), (2.6, 8.85), (3.45, 9.63), (5.8, 10.31), (7, 10.1),
                 (8.4, 9.4), (9.6, 8.21)]
        level = h * .53
        r = 8.21 - (level - 9.6) * 1.39 if level < 11 else 6.29 - (level - 11) * .98
        if level > 11:
            lower.append((11, 6.29))
    water = glass("79949c", .13, liquid=True)
    lathe("Water", [(lower[0][0], .01), *lower, (level - .08, r), (level + .08, r - .03),
                    (level, r - .18), (level, .01)], water, n=160)
    surface = glass("b5c9d4", .48, liquid=True)
    rim(level + .049, r - .06, .051, surface)
    rim(level + .028, .62 if style == "lotus" else .703, .045, surface)


def render(name, destination):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    held = name.startswith("held_")
    model = name.removeprefix("served_").removeprefix("held_")
    t, h, alloy, enamel, tint, style = DESIGNS[model]
    assembled = style == "club" or name != model
    if assembled:
        head = assemble_head(model, t)
    metal, dark, accent = finishes(alloy, enamel, style)
    if assembled:
        from trays import wear
        wear(t, model, metal, dark, accent)
    else:
        from trays import brushed
        brushed(metal, t)
    bottle(style, h, tint, metal, dark, accent)
    heart(h, metal, dark, metal if style == "lotus" else accent, style == "classic")
    stem(style, h, t, metal, dark, accent)
    tray(t, style, metal, dark, accent, bare=not assembled)
    if assembled:
        inlay(t, style, metal, accent)
        hose_and_handle(model, h, metal, accent, held=held)
        fill(style, h)
    height = t + (12.7 if assembled else 3.85)
    if name != model:
        # Leave clearance below the forward end of the hose in the portrait render.
        studio(scene, height + 6, max(42, (height + 6) * .632), height / 2 - 1.55)
    else:
        studio(scene, height + 4, (height + 4) * .632 if assembled else 24, height / 2 - 1.02)
    if style == "classic":
        for ob in scene.objects:
            if ob.type == "LIGHT" and ob.data.type == "AREA":
                ob.data.energy *= .58 if ob.location.z < 80 else .27
        if not assembled:
            # The original catalogue illustration looks almost straight on.
            scene.camera.rotation_euler.x = math.radians(84)
            scene.camera.location.z = height / 2 - 1.02 + 160 * math.tan(math.radians(6))
    studio_glints(scene, t)
    # Frame the tall cuff in complete examples. The game's body layer always
    # uses the original projection shared with prepareServing() in serve.js.
    extra = 0
    if name != model:
        from heat import SLEEVES
        if model in SETS and SETS[model][1] in SLEEVES:
            extra = 3
            scene.camera.data.ortho_scale += extra
            scene.camera.location.z += extra / 2
    if os.getenv("RIG_BLEND"):
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(destination / (name + ".blend")), compress=True)
    if name != model and os.getenv("RIG_LAYER"):
        scene.camera.data.ortho_scale -= extra
        scene.camera.location.z -= extra / 2
        # Save the complete .blend above. Keep the contact shadow in the WebP layer.
        for part in head:
            if part.type == "LIGHT":
                part.hide_render = True
            else:
                part.visible_camera = False
    scene.render.filepath = str(destination / (name + ".png"))
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    folder, *models = sys.argv[sys.argv.index("--") + 1 :]
    output = Path(folder).resolve()
    output.mkdir(parents=True, exist_ok=True)
    for design in models or DESIGNS:
        render(design, output)
