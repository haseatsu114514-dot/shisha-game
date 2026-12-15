"""Blender 4.3 Cycles. One scene unit is a centimetre.
blender -b -t 4 --python-exit-code 1 -P asset_sources/flavor-5187/render_flavor.py -- /tmp/leaves [loose clay phunnel]
Set RIG_BLEND=1 to keep editable scenes, RIG_SIZE and RIG_SAMPLES for previews.

造形指示 docs/shisha_reference.md §4.2。実写は siryou の web-refs/images/ の
hand-holding-packedBowl-01（縮尺）、bowl-turkish-packed-01、bowl-egyptian-clay-01、
bowl-phunnel-packed-scale-01、bowl-phunnel-glazed-01（形のみ）、タッパーの
03-open-wet-leaves（葉の重なり）。写真は形状・色の参照のみ。外部テクスチャなし。
人物　なし
場面　詰める工程。葉単体、素焼きのストレート、釉薬のファンネル
台　　装着前。ハガルだけを作業台に置く
HMD　 なし、アルミを張る前
炭　　なし
ホース なし
吸い口 なし
構図　単体は斜め接写、素焼きとファンネルは口の内側が見える俯瞰
"""
from dataclasses import dataclass
import os
import sys
from math import cos, sin, tau
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "blender-rigs"))
from render import finish, lathe, mesh, rgb


def soaked(bench):
    mat = finish("Dark leaf · molasses", "761609")
    tree = mat.node_tree
    link = tree.links.new
    bs = tree.nodes["Principled BSDF"]
    bs.inputs["Specular Tint"].default_value = rgb("ffc9b9")
    bs.inputs["Specular IOR Level"].default_value = .36
    bs.inputs["Coat Weight"].default_value = .14
    bs.inputs["Coat Tint"].default_value = rgb("ffc1ac")
    bs.inputs["Coat Roughness"].default_value = .18

    def node(tag, x, y):
        n = tree.nodes.new("ShaderNode" + tag)
        n.location = (x, y)
        return n

    def attribute(name, y):
        attr = node("Attribute", -1140, y)
        attr.attribute_name = name
        return attr.outputs["Vector"]

    fibres = node("TexNoise", -890, 50)
    link(attribute("Fibre", 0), fibres.inputs["Vector"])
    fibres.inputs["Scale"].default_value = 10
    fibres.inputs["Detail"].default_value = 3
    fibres.inputs["Distortion"].default_value = .35
    stain = node("MixRGB", -400, 350)
    stain.blend_type = "MULTIPLY"
    stain.inputs[0].default_value = .78
    link(attribute("Stain", 330), stain.inputs[1])
    link(fibres.outputs[0], stain.inputs[2])
    link(stain.outputs[0], bs.inputs["Base Color"])
    moisture = node("TexNoise", -890, -300)
    moisture.inputs["Scale"].default_value = 5
    moisture.inputs["Detail"].default_value = 3
    link(node("TexCoord", -1140, -280).outputs["Object"], moisture.inputs["Vector"])
    rough = node("MapRange", -420, -100)
    for i, val in enumerate((.26, .72, .135, .34), 1):
        rough.inputs[i].default_value = val
    link(moisture.outputs[0], rough.inputs[0])
    link(rough.outputs[0], bs.inputs["Roughness"])
    grain = node("Bump", -620, -480)
    grain.inputs["Distance"].default_value = .019
    grain.inputs["Strength"].default_value = .75
    link(fibres.outputs[0], grain.inputs["Height"])
    film = node("Bump", -260, -480)
    film.inputs["Distance"].default_value = .047
    film.inputs["Strength"].default_value = .79
    link(moisture.outputs[0], film.inputs["Height"])
    link(grain.outputs[0], film.inputs["Normal"])
    link(film.outputs[0], bs.inputs["Normal"])
    if bench:
        # At 96–230 px the fibre normals break the highlights into grey dust.
        # Keep a rippled leaf under a smoother film that follows the broad folds.
        grain.inputs["Distance"].default_value = .004
        film.inputs["Distance"].default_value = .009
        for i, val in enumerate((.25, .74, .123, .228), 1):
            rough.inputs[i].default_value = val
        bs.inputs["Specular Tint"].default_value = rgb("fff2d9")
        bs.inputs["Specular IOR Level"].default_value = .48
        bs.inputs["Coat Weight"].default_value = .38
        bs.inputs["Coat Tint"].default_value = rgb("ffebdc")
        bs.inputs["Coat Roughness"].default_value = .11
    else:
        link(film.outputs[0], bs.inputs["Coat Normal"])
    return mat


# Closed, softly rounded cuts. Each top grid has a matching underside.
def topology(rows, cols):
    grid = np.arange(rows * cols).reshape(rows, cols)
    rim = np.concatenate((grid[0, :-1], grid[:-1, -1], grid[-1, :0:-1], grid[:0:-1, 0]))
    edges = np.stack((np.roll(rim, -1), rim), axis=1)
    side = np.hstack((edges, edges[:, ::-1] + grid.size))
    top = grid[:-1, :-1].reshape(-1, 1) + [0, 1, cols + 1, cols]
    return np.vstack((top, top[:, ::-1] + grid.size, side))


def build_leaf_mesh(name, pieces, mat):
    points = np.array(pieces, dtype=np.float32)
    n, _, rows, cols, _ = points.shape
    quads = topology(rows, cols) + (np.arange(n) * 2 * rows * cols)[:, None, None]
    flat = points.reshape(-1, 9)
    data = bpy.data.meshes.new(name)
    data.vertices.add(len(flat))
    data.vertices.foreach_set("co", flat[:, :3].ravel())
    data.loops.add(quads.size)
    data.loops.foreach_set("vertex_index", quads.astype(np.int32).ravel())
    data.polygons.add(quads.size // 4)
    data.polygons.foreach_set("loop_start", np.arange(0, quads.size, 4, dtype=np.int32))
    data.polygons.foreach_set("use_smooth", np.ones(quads.size // 4, dtype=bool))
    data.update()
    for key, offset in (("Stain", 3), ("Fibre", 6)):
        attribute = data.attributes.new(key, "FLOAT_VECTOR", "POINT")
        attribute.data.foreach_set("vector", flat[:, offset:offset + 3].ravel())
    data.materials.append(mat)
    ob = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(ob)
    return ob


def syrup(source, bench):
    """A smoothed inward offset only shows in narrow seams between sheets."""
    liquid = source.copy()
    liquid.data = source.data.copy()
    liquid.name = "Menisci"
    bpy.context.collection.objects.link(liquid)
    bpy.context.view_layer.objects.active = liquid
    liquid.data.remesh_voxel_size = .034 if bench else .028
    liquid.data.use_remesh_preserve_volume = False
    liquid.data.use_remesh_preserve_attributes = False
    bpy.ops.object.voxel_remesh()
    liquid.data.polygons.foreach_set("use_smooth", np.ones(len(liquid.data.polygons), dtype=bool))
    smooth = liquid.modifiers.new("Surface tension", "SMOOTH")
    smooth.iterations = 12
    smooth.factor = .95
    offset = liquid.modifiers.new("Wick into creases", "DISPLACE")
    offset.strength = -.008 if bench else -.014
    offset.mid_level = 0
    mat = finish("Amber syrup", "780706" if bench else "660f04", rough=.148 if bench else .16)
    bs = mat.node_tree.nodes["Principled BSDF"]
    bs.inputs["Specular Tint"].default_value = rgb("fff3ce" if bench else "ffb788")
    bs.inputs["Coat Weight"].default_value = .39 if bench else 0
    liquid.data.materials.clear()
    liquid.data.materials.append(mat)


def cut(rng, centre, angle, size, slope, stem, bench):
    """Torn boundaries, one broad bend, and finer ridges running with the fibres."""
    rand = rng.uniform
    length = size * rand(.54, 1.24)
    width = rand(.046, .092) if stem else length * rand(.26, .84)
    rows, cols = (5, 18) if stem else (14, 20)
    u, v = np.meshgrid(np.linspace(-1, 1, cols), np.linspace(-1, 1, rows))

    def tear(n):
        coarse = np.interp(np.linspace(0, 4, n), np.arange(5), rand(-.22, .22, 5))
        fine = rand(-.085, .085, n)
        fine[rng.integers(n)] -= rand(.04, .37)
        return coarse + fine

    x, y = u.copy(), v.copy()
    if not stem:
        x += .5 * ((1 + u) * tear(rows)[:, None] - (1 - u) * tear(rows)[:, None])
        y += .5 * ((1 + v) * tear(cols) - (1 - v) * tear(cols))
        y += u * rand(-.33, .33) * v
        y *= 1 - .14 * u**6
        x *= 1 - (.12 + .10 * cos(length * 16)) * v**6
        x += v * rand(-.22, .22)
    else:
        # A frayed, slant cut and a thin tail on a few pieces of rib.
        phase = length * 21
        y *= .86 + .25 * u * sin(phase)
        y += .24 * np.sin(3 * u + phase)
        x += .06 * v * cos(phase) + .025 * np.sin(6 * v + phase) * u**6
    x *= length / 2
    y *= width / 2
    phase = rand(0, tau)
    # A displaced central rib and oblique veins split off the midline.
    midline = v + .14 * np.sin(3 * u + phase) + rand(-1.16, 1.16)
    ribs = np.sin(6 * u - 2.65 * np.abs(midline) + phase)
    vein = np.exp(-(midline / .11) ** 2) + .55 * np.exp(-(ribs / .26) ** 2)
    bend = rand(-.12, .09) * u**2 + rand(-.12, .11) * u * v
    if stem:
        height = .39 * length * bend
        thickness = width * (.39 - .21 * v**2) * (1 + .25 * u * cos(phase))
    else:
        bend += rand(-.17, .17) * (np.sqrt(v * v + .045) - .28)
        bend += .029 * np.sin(4 * u + phase + 2 * v) + .016 * np.sin(8 * v - u + phase)
        if bench:
            height = length * bend + .008 * vein + rand(-.002, .002, u.shape)
            thickness = rand(.025, .042)
        else:
            height = length * bend + .014 * vein + rand(-.008, .008, u.shape)
            thickness = rand(.016, .030)
        thickness *= 1 - .23 * (u**8 + v**8)
    a, b = cos(angle), sin(angle)
    dx, dy = a * x - b * y, b * x + a * y
    z = centre[2] + height + slope[0] * dx + slope[1] * dy
    edge = u**8 + v**8
    if bench:
        shades = ["a9170f", "650606", "8c0908", "951909", "570605", "820a08", "762008", "b32f0a"]
    else:
        shades = ["8a1b13", "701209", "83180f", "951e0b", "68110b", "801410", "742313"]
    color = rng.choice(["ce702e", "ad4e1f", "b35e21"] if stem else shades)
    if bench:
        value = rand(.59, 1.05) * (1 + .36 * vein + .39 * edge)
        rib = .70 * edge + .24 * vein
    else:
        value = rand(.55, 1.04) * (1 + .78 * vein + .94 * edge)
        rib = 1.5 * edge + .43 * vein
    stain = value[:, :, None] * rgb(color)[:3]
    stain[..., 1] *= 1 + rib * (.35 if stem else 1)
    fibre = np.stack((x * .51, y * 3.3, height + phase), axis=-1)
    sides = []
    for surface in (z + thickness, z - thickness):
        pos = np.stack((centre[0] + dx, centre[1] + dy, surface), axis=-1)
        sides.append(np.concatenate((pos, stain, fibre), axis=-1))
    return np.array(sides)


def residue(pieces):
    """Wick a fraction of a millimetre out from contact with the work surface."""
    bottom = np.array(pieces, dtype=np.float32)[:, 1, ..., :3].reshape(-1, 3)
    grid = np.linspace(-3, 3, 481)
    contact, _, _ = np.histogram2d(*bottom[bottom[:, 2] < .035, :2].T, bins=grid)
    coat = np.minimum(contact, 1)
    kernel = np.exp(-.5 * (np.arange(-9, 10) / 1.35) ** 2)
    for axis in (0, 1):
        coat = np.apply_along_axis(np.convolve, axis, coat, kernel / kernel.sum(), "same")
    z = .013 * np.tanh(5 * coat) - .007
    x, y = np.meshgrid((grid[1:] + grid[:-1]) / 2, (grid[1:] + grid[:-1]) / 2)
    pts = np.stack((x, y, z.T), axis=-1).reshape(-1, 3)
    i = np.arange(len(pts)).reshape(z.shape)[:-1, :-1].reshape(-1, 1)
    faces = i + [0, 1, z.shape[0] + 1, z.shape[0]]
    faces = faces[pts[faces, 2].max(axis=1) > 0]
    mat = finish("Residue", "822507", rough=.17)
    bs = mat.node_tree.nodes["Principled BSDF"]
    bs.inputs["Transmission Weight"].default_value = .68
    bs.inputs["Coat Weight"].default_value = 0
    used, remap = np.unique(faces.ravel(), return_inverse=True)
    mesh("Contact with stone", pts[used].tolist(), remap.reshape(-1, 4).tolist(), mat)


@dataclass(frozen=True)
class Packing:
    # Compress the same wet cut into layers, keeping a darker bed underneath.
    clusters: int = 306
    height: float = 8.44
    relief: float = 1.
    ceiling: float = 9.02
    tint: float = 1.
    bed: float = 8.40
    bed_clusters: int = 94


def leaves(style, packing=None):
    bench = packing is not None
    packing = packing or Packing(bed=7.91)
    rng = np.random.default_rng(5187)
    rand = rng.uniform
    loose = style == "loose"
    phunnel = style == "phunnel"
    straight = style == "straight"
    radius = 2.1 if loose else (3.25 if bench else 3.19)
    inside = 1.05 if phunnel else .18
    pieces, stems = [], []
    top_count, base_count = (165, 60) if loose else (packing.clusters, packing.bed_clusters)
    for i in range(top_count + base_count):
        base = i >= top_count
        theta = rand(0, tau)
        r = np.sqrt(rand(0 if loose else inside**2, radius**2))
        if straight:
            # Push the middle clusters aside, leaving the rest of the pack in place.
            r += .78 * max(0, (1.50 - r) / (1.50 - inside))
        x, y = r * cos(theta), r * sin(theta)
        size = rand(.33, .91) if bench else rand(.27, .83)
        angle = rand(0, tau)
        slope = rand(-.43, .43, 2)
        z = rand(-.48, .10)
        if loose:
            z += 1.20 - .255 * r**2 + .10 * sin(x * 4 + y * 3)
            slope -= .27 * np.array([x, y])
        else:
            z = packing.height + packing.relief * (z + .11 * sin(4 * x + y) * cos(3 * y))
            slope *= packing.relief
        if base:
            # A darker bottom layer; keep a few torn ends outside the pile.
            if loose:
                x, y = x * 1.04, y * 1.04
                z = -.055
                slope *= .29
            else:
                z = packing.bed
                slope *= .46
            size *= .7 if loose else 1.2
        for layer in range(rng.integers(3, 7)):
            stem = rng.random() < .052
            centre = (x + rand(-.18, .18), y + rand(-.18, .18), z + layer * .058)
            piece = cut(rng, centre, angle + rand(-1.1, 1.1), size, slope + rand(-.19, .19, 2), stem, bench)
            pos = piece[..., :3]
            d = np.linalg.norm(pos[..., :2], axis=-1)
            if loose:
                # Lower the free ends to the stone without flattening the top.
                h = pos[..., 2] - .51 * np.maximum(d - 1.75, 0)
                pos[..., 2] = .10 * np.logaddexp(0, h / .10) + .001
            elif bench:
                if d.min() < (.32 if straight else inside * .56):
                    continue
                edge = inside
                if straight:
                    # A hand-cleared passage. Let torn tips curl down its uneven sides.
                    a = np.arctan2(pos[..., 1], pos[..., 0])
                    edge = .79 + .055 * np.sin(5 * a) + .045 * np.cos(3 * a) + .035 * np.sin(9 * a + 1.2)
                    fold = np.clip(1 - (d - edge) / .39, 0, 1)
                    pos[..., 2] -= .24 * fold**2
                    piece[..., 3:6] *= (1 - .76 * fold)[..., None]
                pos[..., :2] *= (np.clip(d, edge, 3.40) / d)[..., None]
                # Even a pressed surface keeps folds and pockets of syrup.
                high = packing.ceiling + .026 * np.cos(6 * pos[..., 0]) * np.sin(4 * pos[..., 1])
                pos[..., 2] -= .62 * .074 * np.logaddexp(0, (pos[..., 2] - high) / .074)
                pos[..., 2] -= .23 * np.clip((d - 2.92) / .48, 0, 1)**2
                if phunnel:
                    pos[..., 2] -= .18 * np.clip((1.49 - d) / .46, 0, 1)**2
                piece[..., 3:6] *= packing.tint
            else:
                if d.min() < inside:
                    continue
                pos[..., :2] *= (np.minimum(d, 3.34) / d)[..., None]
                # Compress high spots gently just below the 9.16 cm rim.
                high = packing.ceiling
                pos[..., 2] = high - .05 * np.logaddexp(0, (high - pos[..., 2]) / .05)
                piece[..., 3:6] *= packing.tint
            if base:
                piece[..., 3:6] *= .62
            (stems if stem else pieces).append(piece)
    if loose:
        residue(pieces)
    mat = soaked(bench)
    syrup(build_leaf_mesh("Lamina", pieces, mat), bench)
    build_leaf_mesh("Midribs", stems, mat)


def vessel(phunnel):
    from bowls import CLAY, PHUNNEL, surface
    shape = PHUNNEL if phunnel else CLAY
    mat = surface("obsidian_straight" if phunnel else "suyaki_hagal")
    outer = [(1.4, 1.74), *shape, (8.92, 4.11), (9.1, 4.02), (9.16, 3.87)]
    inner = [(9.16, 3.62), (9.08, 3.49), (8.9, 3.43), (8.02, 3.25), (7.6, 2.85)]
    if phunnel:
        inner += [(7.51, 1.54), (7.62, 1.22), (8.89, .95), (8.98, .83), (8.94, .65)]
    else:
        inner += [(7.48, .43), (7.42, .38)]
    lathe("Thrown bowl", outer + inner + [(6.9, .62), (3.88, .87), (1.4, 1.32), outer[0]], mat, 192)


def studio(style, *, backdrop=True):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = int(os.getenv("RIG_SAMPLES", 80))
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.cycles.sample_clamp_indirect = 2
    scene.render.image_settings.color_mode = "RGB"
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = int(os.getenv("RIG_SIZE", 1200))
    scene.render.resolution_y = scene.render.resolution_x * 4 // 5
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("Daylight")
    scene.world.color = (.30, .29, .305)
    loose = style == "loose"
    focus = Vector((0, -.31 if loose else -.11, .41 if loose else 8.12))
    if backdrop:
        bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0 if loose else 1.39))
        floor = finish("Warm stone", "968e87", rough=.77)
        floor.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0
        bpy.context.object.data.materials.append(floor)
    bpy.ops.object.camera_add(location=focus + Vector((1.3, -8.7, 9.3) if loose else (0, -14, 29)))
    cam = scene.camera = bpy.context.object
    cam.rotation_euler = (focus - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 70 if loose else 98
    for x, y, z, w, h, power, color in [
        (-6, 3, 8, 4.5, 2.4, 895, "fff3e5"),
        (6, -3, 6, 4, 6, 390, "e3ecff"),
        (1, 6, 3, 4, 1, 170, "ffe8c5"),
    ]:
        bpy.ops.object.light_add(type="AREA", location=focus + Vector((x, y, z)))
        light = bpy.context.object
        light.rotation_euler = (focus - light.location).to_track_quat("-Z", "Y").to_euler()
        light.data.shape = "RECTANGLE"
        light.data.size, light.data.size_y = w, h
        light.data.energy, light.data.color = power, rgb(color)[:3]
    return scene


if __name__ == "__main__":
    output, *styles = sys.argv[sys.argv.index("--") + 1:]
    folder = Path(output).resolve()
    folder.mkdir(parents=True, exist_ok=True)
    views = ("loose", "clay", "phunnel")
    for style in styles or views:
        if style not in views:
            raise ValueError(f"Unknown view {style!r}, choose from {views}")
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = studio(style)
        if style != "loose":
            vessel(style == "phunnel")
        leaves(style)
        scene.render.filepath = str(folder / f"{style}.png")
        if os.getenv("RIG_BLEND"):
            for area in bpy.context.screen.areas:
                if area.type == "VIEW_3D":
                    area.spaces.active.region_3d.view_perspective = "CAMERA"
            bpy.ops.wm.save_as_mainfile(filepath=str(folder / f"{style}.blend"), compress=True)
        bpy.ops.render.render(write_still=True)
