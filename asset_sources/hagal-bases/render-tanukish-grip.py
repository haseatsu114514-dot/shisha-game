"""Render and composite grip C onto the unmodified, registered lid images.

Run from Blender with tanukish-grip.blend. See README.md for the source tree.
"""
import math
from pathlib import Path
import subprocess
import sys

import bpy
from mathutils import Vector


BASE, OUT = (Path(arg).resolve() for arg in sys.argv[sys.argv.index("--") + 1:])
LAYERS = OUT / "grips"
SHOP = Path("remake/img/shop/equipment-v2")
SERVED = Path("remake/img/ui/served")
SCENE = bpy.context.scene
CAMERA = SCENE.camera
GRIP = next(o for o in SCENE.objects if o.type == "MESH")
UNIT = 13.45 / 512
BIG = .937 / .897  # Same XY scale ratio as shield() in blender-rigs/heat.py.
PALETTES = {
    "tanukish_lid": None,  # Original colour ramps in the .blend.
    "winkwink_hagal": (("673214", "bb6c24", "f2b453"), ("341e1b", "592e1f", "80442a")),
    "crown_lid": (("151a30", "293669", "49689e"), ("0b0d1c", "161a32", "232a4a")),
}


def linear(hex_rgb):
    def channel(byte):
        c = byte / 255
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return (*map(channel, bytes.fromhex(hex_rgb)), 1.0)


def render(name, size, box):
    left, top, right, bottom = box
    r = SCENE.render
    r.resolution_x = r.resolution_y = size
    r.border_min_x, r.border_max_x = left / size, right / size
    r.border_min_y, r.border_max_y = 1 - bottom / size, 1 - top / size
    r.filepath = str(LAYERS / (name + ".png"))
    bpy.ops.render.render(write_still=True)
    return r.filepath


def composite(path, layer, cut):
    # Clear only the overhanging tab. Over the shell the new root covers the old
    # rubber, leaving the mounting plate, rivets, rim and body in the source.
    dest = OUT / path
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        "magick", BASE / path, "-alpha", "set", "-region", cut, "-channel", "A",
        "-evaluate", "set", "0", "+channel", "+region", layer, "-compose", "over",
        "-composite", "-depth", "8", "-define", "webp:lossless=true",
        "-define", "webp:method=5", "-strip", dest,
    ], check=True)


def camera(target, view, scale):
    CAMERA.location = Vector(target) + Vector(view)
    CAMERA.rotation_euler = (-Vector(view)).to_track_quat('-Z', 'Y').to_euler()
    CAMERA.data.ortho_scale = scale


def service_view(points, lid, detail):
    # The served camera sees the opposite face of the joint. Rotate the same
    # artwork in camera space, seating its first section in the visible socket.
    size, scale, angle = (864, 1.70, 20) if detail else (280, .534, 7)
    tx, ty = (567, 346.5) if detail else (183.5, 90.4)
    big = lid == "winkwink_hagal"
    a = math.radians(12.7 + angle)
    cs, sn = math.cos(a), math.sin(a)
    CAMERA.location = (0, 0, 25)
    CAMERA.rotation_euler = (0, 0, 0)
    CAMERA.data.ortho_scale = size * UNIT
    for vert, (u, v, depth) in zip(GRIP.data.vertices, points):
        x = tx + scale * (u * cs - v * sn)
        y = ty + scale * (u * sn + v * cs)
        if u < 47:
            # Normalised height of the neck in the 512 px equipment view.
            t = (v + .39 * (u + 1.35)) / (11.64 + .13 * (u + 1.35))
            dx = scale * (u + 1.35)
            if detail:
                neck = 560 + dx
                upper = max(336.3 - .65 * dx, 321.1 + .265 * (dx - 23))
                lower = min(357 + .58 * dx, 370.3 + .38 * (dx - 23))
            else:
                neck = 182 + dx
                upper = 86 + .092 * dx
                lower = 94.9 + .16 * dx
            w = max(0, (u - 24) / 23)
            blend = 1 - w * w * (3 - 2 * w)
            x += blend * (neck - x)
            y += blend * ((upper + lower + t * (lower - upper)) * .5 - y)
        if big:
            x = size / 2 + (x - size / 2) * BIG
            y += (x - size / 2) * (1 - 1 / BIG) * (.395 if detail else .129)
        vert.co = UNIT * Vector((x - size / 2, size / 2 - y, depth * scale))
    GRIP.data.update()
    prefix = "detail_" if detail else ""
    layer = render(prefix + lid, size, (560, 290, 800, 490) if detail else (182, 70, 265, 130))
    if detail:
        cut = "176x117+618+322" if big else "164x115+610+321"
    else:
        cut = "62x28+201+81" if big else "60x28+198+81"
    for suffix in ("", "-cube3", "-cube4", "-flat4", "-open"):
        if detail or suffix != "-open":
            composite(SERVED / (prefix + lid + suffix + ".webp"), layer, cut)


def main():
    if BASE == OUT:
        raise ValueError("Use a separate output directory to keep the original art intact")
    LAYERS.mkdir(parents=True, exist_ok=True)
    original = GRIP.data
    origin = GRIP.location.copy()
    axes = CAMERA.matrix_world.to_3x3().inverted()
    model = GRIP.evaluated_get(bpy.context.evaluated_depsgraph_get())
    points = [(p.x, -p.y, p.z) for p in (axes @ v.co / UNIT for v in model.data.vertices)]
    for lid, ramps in PALETTES.items():
        GRIP.data = original.copy()
        GRIP.location = origin
        GRIP.modifiers[0].show_render = True
        if ramps:
            mat = GRIP.active_material = original.materials[0].copy()
            for label, colours in zip(("地色", "先端"), ramps):
                ramp = next(n for n in mat.node_tree.nodes if n.name.startswith(label + " ")).color_ramp
                for stop, colour in zip(ramp.elements, colours):
                    stop.color = linear(colour)
        if lid == "tanukish_lid":
            layer = render("shop_" + lid, 512, (345, 50, 462, 144))
            # Match the fitted assembly, including its original 656 px right bound.
            camera((1.05, 0, 6.62 - 6.83), (4.4, -19, 10.8), 16.9)
            GRIP.scale.x = 1.012
            fitted = render("making", 768, (516, 21, 670, 135))
            GRIP.scale.x = 1
            composite(Path("assets/ui/making/tanukish_lid_set.png"), fitted, "159x82+516+45")
            composite(Path("remake/img/ui/making/tanukish_lid_set.webp"), fitted, "159x82+516+45")
        else:
            camera((1.64, 0, 2.83), (.22, -1, .57), 13.45)
            layer = render("shop_" + lid, 512, (345, 50, 465, 144))
        composite(SHOP / (lid + ".webp"), layer, "136x57+345+75")
        GRIP.modifiers[0].show_render = False
        GRIP.location = (0, 0, 0)
        service_view(points, lid, True)
        service_view(points, lid, False)


main()
