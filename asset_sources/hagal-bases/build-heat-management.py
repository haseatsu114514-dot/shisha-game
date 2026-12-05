"""Author the three heat managers and their assembled set scenes."""
import math
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Vector

TAU = math.tau
SETUPS = {
    "tanukish_lid": ("08 タヌキッシュ｜単体", "11 ファンネル｜アルミ＋タヌキッシュ",
                      "01 ファンネル", "04 詰め方｜ファンネル", 3.45, 6.87, 1.42, True),
    "amaburst_hms": ("09 アマバースト｜単体", "12 ストレート｜アルミ＋アマバースト",
                    "02 ストレート", "05 詰め方｜ストレート", 3.48, 7.76, 1.42, True),
    "lotos_hagal": ("10 ロートス｜単体", "13 シリコン｜ロートス直載せ",
                    "03 シリコン", "06 詰め方｜シリコン", 3.86, 9.02, 1.55, False),
}


def mesh_object(name, vertices, faces, collection, material=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    if material:
        obj.data.materials.append(material)
    return obj


def material(name, color, metal, roughness, bump_depth):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = (*color, 1)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = roughness
    if bump_depth:
        texture = nodes.new("ShaderNodeTexNoise")
        texture.inputs["Scale"].default_value = 38
        texture.inputs["Detail"].default_value = 2
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = .23
        bump.inputs["Distance"].default_value = bump_depth
        links.new(texture.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs[0], bsdf.inputs["Normal"])
    return mat


def turn(name, profile, collection, mat):
    sides = 144
    vertices, faces = [], []
    for radius, z in profile:
        for step in range(sides):
            angle = TAU * step / sides
            vertices.append((radius * math.cos(angle), radius * math.sin(angle), z))
    for row in range(len(profile)):
        after = (row + 1) % len(profile)
        for step in range(sides):
            nxt = (step + 1) % sides
            faces.append((row * sides + step, row * sides + nxt,
                          after * sides + nxt, after * sides + step))
    result = mesh_object(name, vertices, faces, collection, mat)
    for poly in result.data.polygons:
        poly.use_smooth = True
    return result


def rounded_block(name, center, dims, bevel, collection, mat, rotation=0):
    hx, hy, hz = (value / 2 for value in dims)
    vertices = [(x, y, z) for z in (-hz, hz)
                for x, y in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy))]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4),
             (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    item = mesh_object(name, vertices, faces, collection, mat)
    item.location = center
    item.rotation_euler.z = rotation
    round_edges(item, bevel)
    return item


def round_edges(item, bevel):
    rounding = item.modifiers.new("縁の丸み", "BEVEL")
    rounding.width = bevel
    rounding.segments = 4
    normal = item.modifiers.new("面の法線", "WEIGHTED_NORMAL")
    normal.keep_sharp = True


def extrude_outline(outline, bottom, top):
    sides = len(outline)
    vertices = [(x, y, z) for z in (bottom, top) for x, y in outline]
    faces = [tuple(reversed(range(sides))), tuple(range(sides, 2 * sides))]
    for index in range(sides):
        nxt = (index + 1) % sides
        faces.append((index, nxt, nxt + sides, index + sides))
    return vertices, faces


def perforate(part, collection, holes):
    vertices, faces = [], []
    sides = 24
    for center, axis, length, width, height in holes:
        direction = Vector(axis).normalized()
        helper = Vector((0, 0, 1)) if abs(direction.z) < .88 else Vector((0, 1, 0))
        u = helper.cross(direction).normalized()
        v = direction.cross(u)
        start = len(vertices)
        for cap in (-1, 1):
            pivot = Vector(center) + direction * (cap * length / 2)
            for step in range(sides):
                angle = TAU * step / sides
                vertices.append(pivot + u * (width * math.cos(angle)) + v * (height * math.sin(angle)))
        faces.append(tuple(start + i for i in reversed(range(sides))))
        faces.append(tuple(start + sides + i for i in range(sides)))
        for i in range(sides):
            nxt = (i + 1) % sides
            faces.append((start+i, start+nxt, start+sides+nxt, start+sides+i))
    cut_vents(part, mesh_object("通気穴カッター", vertices, faces, collection))


def cut_vents(part, cutter):
    bpy.context.view_layer.objects.active = part
    modifier = part.modifiers.new("通気穴", "BOOLEAN")
    modifier.object = cutter
    modifier.operation = "DIFFERENCE"
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    bpy.data.objects.remove(cutter, do_unlink=True)
    if part.name.startswith("アルミ｜"):
        return
    surface = bmesh.new()
    surface.from_mesh(part.data)
    for edge in surface.edges:
        if edge.is_manifold and edge.calc_face_angle(0.0) > .78:
            edge.smooth = False
    surface.to_mesh(part.data)
    surface.free()
    bevel = part.modifiers.new("通気口の縁を丸める", "BEVEL")
    bevel.width = .018
    bevel.segments = 2
    bevel.limit_method = "ANGLE"
    norm = part.modifiers.new("板金の面の法線", "WEIGHTED_NORMAL")
    norm.keep_sharp = True


def rim_slots(radius, z, count, width, height, offset=0):
    for k in range(count):
        t = (k / count + offset) * TAU
        x, y = math.cos(t), math.sin(t)
        yield ((radius * x, radius * y, z), (x, y, 0), .88, width, height)


def flat_holes(radius, z, count, width, depth, offset=0):
    for k in range(count):
        t = (k / count + offset) * TAU
        yield ((radius * math.cos(t), radius * math.sin(t), z), (0, 0, 1), depth, width, width)


def tanukish(collection, steel, grip):
    # The domed base rests on the foil while its step encloses the bowl rim.
    body = turn("タヌキッシュ｜ハガルにかぶさる円筒", [
        (.002,.12),(2.48,.12),(2.94,.09),(3.26,.035),(3.47,.0),(3.56,-.035),
        (3.59,-.15),(3.60,-.57),(3.64,-.66),(3.73,-.70),(3.84,-.68),
        (3.92,-.59),(3.91,-.38),(3.86,-.20),(3.82,.05),(3.81,.29),
        (3.81,3.69),(3.80,4.04),(3.76,4.18),(3.70,4.22),(3.63,4.21),
        (3.58,4.15),(3.57,4.05),(3.59,3.69),(3.60,.50),(3.54,.36),
        (3.29,.25),(2.96,.23),(2.50,.26),(.002,.27),
    ], collection, steel)
    for vertex in body.data.vertices:
        x, _, z = vertex.co
        rim_weight = max(0, min(1, (z - 3.30) / .74))
        vertex.co.z += .24 * x / 3.80 * rim_weight
    holes = [*rim_slots(3.72, .87, 22, .112, .098),
             *rim_slots(3.72, 1.29, 22, .101, .086, .022),
             *flat_holes(1.12, .18, 8, .078, .60),
             *flat_holes(2.32, .18, 12, .078, .65, .015),
             *flat_holes(0, .18, 1, .27, .60)]
    perforate(body, collection, holes)
    turn("タヌキッシュ｜中央の筒", [
        (.40,.24),(.48,.33),(.45,1.72),(.43,2.46),(.39,2.62),
        (.30,2.62),(.28,2.46),(.30,1.70),(.32,.24),
    ], collection, steel)
    rounded_block("取っ手の金具", (3.96,0,2.28), (.76,.55,.27), .12, collection, steel)
    rounded_block("取っ手", (4.96,0,2.30), (1.87,.61,.36), .16, collection, grip, .035)


def flame_grip(name, center, rotation, collection, mat, accent):
    outline = [(-.24, -.18), (.02, -.27), (.30, -.41), (.62, -.45), (.93, -.36),
               (1.21, -.13), (1.49, .02), (1.69, .08), (1.51, .20), (1.29, .16),
               (1.45, .46), (1.20, .43), (1.03, .29), (1.12, .64), (.85, .50),
               (.61, .34), (.40, .29), (.15, .33), (-.24, .20)]
    vertices, faces = extrude_outline(outline, -.13, .13)
    grip = mesh_object(name, vertices, faces, collection, mat)
    grip.location = center
    grip.rotation_euler.z = rotation
    round_edges(grip, .06)
    inset = [(x * .56 + .26, y * .58 - .03) for x, y in outline]
    inset_vertices, inset_faces = extrude_outline(inset, .116, .15)
    detail = mesh_object(name + "の色差し", inset_vertices, inset_faces, collection, accent)
    detail.parent = grip
    round_edges(detail, .014)


def amaburst(collection, steel, orange, accent):
    tray = turn("アマバースト｜薄い受け皿", [
        (.002,.025),(3.31,.025),(3.45,.08),(3.51,.23),(3.50,.60),
        (3.45,.71),(3.31,.70),(3.27,.18),(.002,.15),
    ], collection, steel)
    perforate(tray, collection, [*flat_holes(2.45, .10, 16, .095, .45), *flat_holes(1.63, .10, 9, .11, .45, .07),
                                 *flat_holes(.79, .10, 5, .115, .45)])
    lid = turn("アマバースト｜3穴の丸い蓋", [
        (3.34,.65),(3.49,.69),(3.54,.82),(3.51,1.07),(3.34,1.50),(3.02,1.92),
        (2.58,2.23),(1.96,2.48),(1.16,2.58),(.002,2.60),(.002,2.45),
        (1.18,2.43),(1.96,2.32),(2.56,2.08),(2.92,1.80),(3.22,1.40),(3.34,.90),
    ], collection, steel)
    perforate(lid, collection, list(flat_holes(1.90, 2.37, 3, .64, 2.1, .075)))
    turn("アマバースト｜つまみ", [(.002,2.51),(.17,2.51),(.24,2.60),(.21,2.72),(.12,2.77),(.002,2.77)], collection, steel)
    flame_grip("受け皿の炎形グリップ", (3.46,-.63,.47), -.28, collection, orange, accent)
    flame_grip("蓋の炎形グリップ", (3.43,.53,1.10), .32, collection, orange, accent)


def curved_lid_vents(lid, collection):
    vertices, faces = [], []
    for index in range(3):
        start_angle = .40 + index * TAU / 3
        left_edge, right_edge = [], []
        for step in range(29):
            ratio = step / 28
            radius = 1.22 + 1.31 * ratio
            angle = start_angle + .99 * ratio
            radial = Vector((math.cos(angle), math.sin(angle)))
            tangent = Vector((-radial.y, radial.x))
            normal = (radius * .99 * radial - 1.31 * tangent).normalized()
            center = radius * radial
            half_width = .035 + .34 * math.sin(math.pi * ratio) ** .72
            left_edge.append(center - half_width * normal)
            right_edge.append(center + half_width * normal)
        outline = right_edge + left_edge[::-1]
        cut_vertices, cut_faces = extrude_outline(outline, 2.25, 3.60)
        faces.extend(tuple(len(vertices) + point for point in face) for face in cut_faces)
        vertices.extend(cut_vertices)
    cut_vents(lid, mesh_object("ロートス用の通気口カッター", vertices, faces, collection))


def lotos(collection, alloy, grip):
    belly = turn("ロートス｜鋳造アルミの受け皿", [
        (.002,.035),(3.55,.035),(3.70,.09),(3.77,.19),(3.75,.37),(3.70,.56),
        (3.65,1.07),(3.58,1.86),(3.53,1.94),(3.43,1.94),(3.38,1.86),
        (3.42,.51),(3.36,.37),(.002,.30),
    ], collection, alloy)
    perforate(belly, collection, list(rim_slots(3.65, .38, 6, .48, .115, .04)))
    lid = turn("ロートス｜羽根形の通気口と円形の蓋", [
        (3.36,1.79),(3.55,1.86),(3.63,1.97),(3.63,2.20),(3.58,2.38),
        (3.41,2.56),(3.25,2.74),(3.11,2.83),(2.96,2.86),(2.90,2.91),
        (2.85,2.99),(2.72,3.04),(2.37,3.10),(1.68,3.16),(1.02,3.17),
        (.002,3.17),(.002,2.97),(1.03,2.97),(1.68,2.96),(2.34,2.90),
        (2.70,2.83),(3.03,2.65),(3.26,2.42),(3.36,2.18),
    ], collection, alloy)
    curved_lid_vents(lid, collection)
    turn("ロートス｜中央の調整プレート", [
        (.002,3.14),(.62,3.14),(.71,3.19),(.72,3.26),(.68,3.32),
        (.51,3.35),(.18,3.35),(.002,3.35),
    ], collection, alloy)
    rounded_block("調整ハンドルの芯", (3.48,.21,2.29), (.92,.47,.27), .12, collection, alloy)
    rounded_block("調整ハンドル", (4.13,.26,2.30), (1.28,.63,.35), .17, collection, grip, .13)


def foil(radius, top, collection, mat, extended_wrap=False):
    sides = 156
    vertices, faces = [], []
    # A smooth lid of foil wraps tightly past the rim. Fine creases are concentrated on the skirt.
    sections = [(.002, .016), (.30, .013), (.62, .013), (.87, .008), (.96, -.008),
                (.997, -.055), (1, -.14), (.991, -.34)]
    if extended_wrap:
        sections.extend([(.984, -.55), (.971, -.68), (.944, -.82), (.929, -.94)])
    else:
        sections.append((.956, -.58))
    for ring, (scale, offset) in enumerate(sections):
        for step in range(sides):
            angle = TAU * step / sides
            crease = .65 * math.cos(47 * angle + .8 * math.sin(angle * 9))
            crease += .29 * math.sin(72 * angle) + .18 * math.cos(11 * angle)
            width = radius * scale + (.033 if ring > 5 else .012) * crease
            z = top + offset + (.085 if ring > 5 else .005 * ring) * crease
            vertices.append((width * math.cos(angle), width * math.sin(angle), z))
    for ring in range(len(sections) - 1):
        for step in range(sides):
            nxt = (step + 1) % sides
            faces.append((ring*sides+step, (ring+1)*sides+step, (ring+1)*sides+nxt, ring*sides+nxt))
    wrapped = mesh_object("アルミ｜穴の開いた平面と折り返し", vertices, faces, collection, mat)
    thickness = wrapped.modifiers.new("箔の厚み", "SOLIDIFY")
    thickness.thickness = .012
    bpy.context.view_layer.objects.active = wrapped
    bpy.ops.object.modifier_apply(modifier=thickness.name)
    holes = [*flat_holes(radius*.77, top+.014, 12, .047, .32),
             *flat_holes(radius*.55, top+.014, 8, .047, .32, .035),
             *flat_holes(radius*.32, top+.014, 4, .05, .32, .02)]
    perforate(wrapped, collection, holes)


def setup_camera(scene, base, target, scale, elevation=11.2):
    for original in base.objects:
        if original.type == "LIGHT" and original.name not in scene.objects:
            scene.collection.objects.link(original)
    data = bpy.data.cameras.new("HMDの比較用")
    data.type = "ORTHO"
    data.ortho_scale = scale
    camera = bpy.data.objects.new("HMDの比較用", data)
    camera.location = Vector(target) + Vector((4.4, -19, elevation))
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.world = base.world
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 40
    scene.cycles.use_denoising = False
    scene.render.resolution_x = scene.render.resolution_y = 768
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = base.view_settings.view_transform


def build_project(out):
    steel = material("ヘアラインのステンレス", (.40, .38, .35), .92, .32, .007)
    alloy = material("落ち着いた鋳造アルミ", (.47, .44, .42), .87, .37, .009)
    grip = material("耐熱グリップ｜墨黒", (.035, .027, .026), 0, .57, .017)
    orange = material("耐熱グリップ｜赤銅色", (.51, .081, .014), 0, .48, .018)
    accent = material("耐熱グリップ｜炎の差し色", (.85, .24, .027), 0, .52, .007)
    foil_mat = material("アルミホイル", (.53, .50, .46), .98, .37, .025)
    coal = material("炭｜灰の表面", (.058, .053, .049), 0, .87, .13)
    coal_color = coal.node_tree.nodes.get("Principled BSDF").inputs["Base Color"]
    if not coal_color.is_linked:
        ash_texture = next(node for node in coal.node_tree.nodes if node.type == "TEX_NOISE")
        ash_texture.inputs["Scale"].default_value = 11
        ash_tone = coal.node_tree.nodes.new("ShaderNodeValToRGB")
        ash_tone.color_ramp.elements[0].position = .17
        ash_tone.color_ramp.elements[0].color = (.023, .020, .019, 1)
        ash_tone.color_ramp.elements[1].position = .80
        ash_tone.color_ramp.elements[1].color = (.114, .103, .092, 1)
        coal.node_tree.links.new(ash_texture.outputs["Fac"], ash_tone.inputs["Fac"])
        coal.node_tree.links.new(ash_tone.outputs["Color"], coal_color)
    builders = (tanukish, amaburst, lotos)
    setups = []
    for (key, setup), builder in zip(SETUPS.items(), builders):
        part_name, set_name, base_name, pack_name, radius, z, coal_gap, with_foil = setup
        if part_name in bpy.data.scenes and set_name in bpy.data.scenes:
            setups.append((key, bpy.data.scenes[part_name], bpy.data.scenes[set_name]))
            continue
        base = bpy.data.scenes[base_name]
        part_scene = bpy.data.scenes.new(part_name)
        bpy.context.window.scene = part_scene
        parts = bpy.data.collections.new(part_name + "・部品")
        part_scene.collection.children.link(parts)
        if key == "amaburst_hms":
            builder(parts, steel, orange, accent)
        else:
            builder(parts, steel if key == "tanukish_lid" else alloy, grip)
        if key == "tanukish_lid":
            setup_camera(part_scene, base, (.92, 0, 1.81), 11.65, 13.3)
        elif key == "lotos_hagal":
            setup_camera(part_scene, base, (.68, 0, 1.49), 10.55, 15)
        else:
            setup_camera(part_scene, base, (.83, 0, 1.20), 10.55, 15)
        part_scene.render.resolution_x = part_scene.render.resolution_y = 512

        bpy.context.window.scene = base
        bpy.ops.scene.new(type="LINK_COPY")
        set_scene = bpy.context.scene
        set_scene.name = set_name
        if with_foil:
            wrap = bpy.data.collections.new(set_name + "・アルミ")
            set_scene.collection.children.link(wrap)
            foil(radius + .03, z, wrap, foil_mat, extended_wrap=key == "tanukish_lid")
        else:
            pack = bpy.data.scenes[pack_name]
            leaves = next(c for c in pack.collection.children if c.name.endswith("・ノーマル"))
            set_scene.collection.children.link(leaves)

        stack = bpy.data.collections.new(set_name + "・熱管理器と炭")
        set_scene.collection.children.link(stack)
        hmd = bpy.data.objects.new(part_name.split("｜")[0][3:] + "｜装着", None)
        hmd.instance_type = "COLLECTION"
        hmd.instance_collection = parts
        hmd.location.z = z - .04 if key == "tanukish_lid" else z + .025
        stack.objects.link(hmd)
        for index in range(3):
            angle = (index / 3 + .07) * TAU
            center = (math.cos(angle) * coal_gap, math.sin(angle) * coal_gap, z + .95)
            rounded_block(f"炭 {index + 1}", center, (1.76, 1.76, 1.50), .125, stack, coal, angle)
        if key == "tanukish_lid":
            setup_camera(set_scene, base, (.75, 0, 5.42), 14.75, 12)
        elif key == "lotos_hagal":
            setup_camera(set_scene, base, (.55, 0, z * .60 + .57), z + 6.2, 14)
        else:
            setup_camera(set_scene, base, (.55, 0, z * .60 + .32), z + 6.2, 14)
        setups.append((key, part_scene, set_scene))

    bpy.context.window.scene = setups[0][2]
    bpy.context.preferences.filepaths.save_version = 0
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                area.spaces.active.region_3d.view_perspective = "CAMERA"
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "シーシャ作り_HMD3種.blend"), compress=True)
    for key, part_scene, set_scene in setups:
        for scene, suffix in ((part_scene, ""), (set_scene, "-set")):
            bpy.context.window.scene = scene
            scene.render.filepath = str(out / f"{key}{suffix}.png")
            bpy.ops.render.render(write_still=True, scene=scene.name)


if __name__ == "__main__":
    path = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
    path.mkdir(parents=True, exist_ok=True)
    build_project(path)
