"""Author the three heat managers and their assembled set scenes."""
import math
import sys
from pathlib import Path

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
    """Cut elliptical ports. An optional sixth value gives a leaf its lateral lean."""
    vertices, faces = [], []
    sides = 64
    for center, axis, length, width, height, *leaf in holes:
        direction = Vector(axis).normalized()
        helper = Vector((0, 0, 1)) if abs(direction.z) < .88 else Vector((0, 1, 0))
        u = helper.cross(direction).normalized()
        v = direction.cross(u)
        start = len(vertices)
        for cap in (-1, 1):
            pivot = Vector(center) + direction * (cap * length / 2)
            for step in range(sides):
                angle = TAU * step / sides
                x, y = math.cos(angle), math.sin(angle)
                if leaf:
                    # Pinch the two ends of the vent and lean it around the drum.
                    x = x * (.38 + .62 * abs(x)) + leaf[0] * y
                vertices.append(pivot + u * (width * x) + v * (height * y))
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


TANUKI_FRONT = math.atan2(-19, 4.4)
TANUKI_GRIP_ANGLE = math.radians(32)

# The shop and serving drums carry the same crown in place of the tanuki.
CROWN_EMBLEM = (
    ([(-.87,.47),(-.38,.18),(0,.88),(.38,.18),(.87,.47),(.54,-.44),(-.54,-.44),(-.87,.47)], .058),
    ([(-.49,-.65),(.49,-.65)], .05),
    ([(0,.22),(.14,-.06),(0,-.29),(-.14,-.06),(0,.22)], .037),
)


def tanuki_mark(collection):
    ink = material("たぬき印｜白の焼付け", (.94,.94,.94), 0, .46, 0)
    # All contours are white. Bare steel shows through the ears, eyes and cheeks.
    def stroke(name, points, weight, closed=False):
        curve = bpy.data.curves.new(name, "CURVE")
        curve.dimensions = "3D"
        curve.resolution_u = 5
        curve.bevel_depth, curve.bevel_resolution = weight, 3
        spline = curve.splines.new("BEZIER")
        spline.bezier_points.add(len(points)-1)
        for point, (x, y) in zip(spline.bezier_points, points):
            a = TANUKI_FRONT + x / 3.81
            point.co = (3.83 * math.cos(a), 3.83 * math.sin(a), 3.29 + y)
            point.handle_left_type = point.handle_right_type = "AUTO"
        spline.use_cyclic_u = closed
        obj = bpy.data.objects.new("たぬき印｜" + name, curve)
        collection.objects.link(obj)
        curve.materials.append(ink)

    half = [(0,.40),(.29,.43),(.49,.68),(.67,.68),(.76,.54),(.70,.30),
            (.62,.20),(.76,-.04),(.85,-.18),(.61,-.20),(.38,-.36),(0,-.57)]
    stroke("顔の輪郭", half + [(-x,y) for x,y in half[-2:0:-1]], .044, True)
    for side in (-1, 1):
        stroke("耳", [(side*x, y) for x,y in ((.49,.43),(.61,.57),(.65,.45))], .035)
        stroke("目の縁", [(side*x, y) for x,y in ((.09,.05),(.27,.18),(.49,.19),(.55,.11),
               (.44,-.01),(.25,-.08),(.12,-.05))], .047, True)
        stroke("瞳", [(side*.34,.025),(side*.34,.091)], .047)
    stroke("鼻", [(-.13,-.21),(0,-.18),(.13,-.21),(.07,-.28),(0,-.31),(-.07,-.28)], .044, True)
    stroke("口", [(0,-.31),(0,-.39)], .031)


def tanukish_side_vents(radius, z, front, bracket=None):
    """One pierced band for both the shop model and the deeper serving sleeve."""
    scale = radius / 3.72
    for i in range(18):
        # Leave two pitches clear for the crest, and keep the handle rivets solid.
        a = front + (i + 1.5) * TAU / 20
        if bracket is not None and math.cos(a - bracket) > .94:
            continue
        x, y = math.cos(a), math.sin(a)
        yield ((radius*x, radius*y, z), (x, y, 0), .88, .205*scale, .64*scale, 1.45)
        for side in (-1, 1):
            b = a - side * .058
            u, v = math.cos(b), math.sin(b)
            yield ((radius*u, radius*v, z + side*.77*scale), (u, v, 0), .88, .13*scale, .13*scale)


def tail_grip(name, collection, grip, *, root, length, z, span, depth):
    """Flattened tail with a pair of finger grooves and a turned-up tip."""
    profile = [
        (0,.64,.72,0),(.07,.86,.93,0),(.19,.93,1,-.06),(.44,.78,.75,-.34),
        (.57,.84,.76,-.43),(.63,.90,.82,-.42),(.65,.81,.73,-.41),(.67,.94,.86,-.39),
        (.72,.98,.91,-.32),(.74,.87,.80,-.28),(.76,1,.94,-.22),(.82,1,1,-.04),
        (.90,.89,.96,.33),(.96,.61,.75,.63),(.99,.29,.41,.76),(1,.09,.13,.78),
    ]
    verts, faces = [], []
    sides = 32
    for fraction, width, thickness, rise in profile:
        x = root + length * fraction
        for j in range(sides):
            angle = TAU * j / sides
            verts.append((x, span * width * math.cos(angle),
                          z + depth * (rise + thickness * math.sin(angle))))
    for row in range(len(profile)-1):
        for j in range(sides):
            i = row*sides+j
            k = row*sides+(j+1)%sides
            faces.append((i,k,k+sides,i+sides))
    faces.extend([tuple(reversed(range(sides))),tuple(range(len(verts)-sides,len(verts)))])
    handle = mesh_object(name, verts, faces, collection, grip)
    for poly in handle.data.polygons:
        poly.use_smooth = True
    return handle


def position_tanukish_grip(body, mount, handle):
    # The grip emerges from the outside of the high rim, at the right rear.
    angle = TANUKI_GRIP_ANGLE
    body.rotation_euler.z = angle
    mount.location = (4.04 * math.cos(angle), 4.04 * math.sin(angle), 6.04)
    mount.rotation_euler.z = angle
    handle.location.z = 3.04
    handle.rotation_euler.z = angle


def tanukish(collection, steel, grip):
    # The domed base rests on the foil while its step encloses the bowl rim.
    body = turn("タヌキッシュ｜ハガルにかぶさる円筒", [
        (.002,.12),(2.48,.12),(2.94,.09),(3.26,.035),(3.47,.0),(3.56,-.035),
        (3.59,-.15),(3.60,-.57),(3.64,-.66),(3.73,-.70),(3.84,-.68),
        (3.92,-.59),(3.91,-.38),(3.86,-.20),(3.82,.05),(3.81,.29),
        (3.81,1.05),(3.76,1.10),(3.76,1.17),(3.81,1.22),
        (3.81,3.69),(3.81,3.93),(3.93,4.01),(3.96,4.10),(3.91,4.19),
        (3.82,4.22),(3.63,4.21),
        (3.58,4.15),(3.57,4.05),(3.59,3.69),(3.60,.50),(3.54,.36),
        (3.29,.25),(2.96,.23),(2.50,.26),(.002,.27),
    ], collection, steel)
    for vertex in body.data.vertices:
        x, _, z = vertex.co
        rim_weight = max(0, min(1, (z - 3.30) / .74))
        vertex.co.z += (1.91 + .86 * x / 3.80) * rim_weight
    holes = [*tanukish_side_vents(3.72, 2.81, TANUKI_FRONT - TANUKI_GRIP_ANGLE),
             *flat_holes(1.12, .18, 8, .078, .60),
             *flat_holes(2.32, .18, 12, .078, .65, .015),
             *flat_holes(0, .18, 1, .27, .60)]
    perforate(body, collection, holes)
    darken_inner_wall(body)
    turn("タヌキッシュ｜中央の筒", [
        (.40,.24),(.48,.33),(.45,1.72),(.43,3.29),(.39,3.46),
        (.30,3.46),(.28,3.29),(.30,1.70),(.32,.24),
    ], collection, steel)
    mount = rounded_block("取っ手の金具", (4.04,0,3.0), (.76,.55,.27), .12, collection, steel)
    handle = tail_grip("タヌキッシュ｜シリコンの持ち手", collection, grip,
                       root=3.99, length=3.38, z=3.03, span=.54, depth=.29)
    position_tanukish_grip(body, mount, handle)
    tanuki_mark(collection)


def darken_inner_wall(body):
    lining = material("タヌキッシュ｜熱でくすんだ内壁", (.16,.165,.17), .81,.38,.001)
    if lining.name not in body.data.materials:
        body.data.materials.append(lining)
    slot = body.data.materials.find(lining.name)
    for face in body.data.polygons:
        pos, normal = face.center, face.normal
        radial = math.hypot(pos.x,pos.y)
        if pos.z > .20 and (radial < 3.47 or pos.x*normal.x + pos.y*normal.y < -.55*radial):
            face.material_index = slot


def metal_render(scene):
    scene.cycles.samples = 88
    scene.cycles.sample_clamp_indirect = 2.5
    scene.use_nodes = True
    nodes, links = scene.node_tree.nodes, scene.node_tree.links
    layers = next(n for n in nodes if n.type == "R_LAYERS")
    layers.scene = scene
    output = next(n for n in nodes if n.type == "COMPOSITE")
    smoothing = nodes.get("反射の微小ノイズを整える") or nodes.new("CompositorNodeBilateralblur")
    smoothing.name = "反射の微小ノイズを整える"
    smoothing.sigma_space, smoothing.sigma_color = 2, .13
    links.new(layers.outputs["Image"],smoothing.inputs["Image"])
    links.new(layers.outputs["Image"],smoothing.inputs["Determinator"])
    links.new(smoothing.outputs["Image"],output.inputs["Image"])


def flame_grip(name, center, rotation, collection, mat, accent):
    outline = [(-.24, -.18), (.02, -.27), (.30, -.41), (.62, -.45), (.93, -.36),
               (1.21, -.13), (1.49, .02), (1.69, .08), (1.51, .20), (1.29, .16),
               (1.45, .46), (1.20, .43), (1.03, .29), (1.12, .64), (.85, .50),
               (.61, .34), (.40, .29), (.15, .33), (-.24, .20)]
    vertices, faces = extrude_outline(outline, -.13, .13)
    grip = mesh_object(name, vertices, faces, collection, mat)
    grip.location = center
    grip.rotation_euler.z = rotation
    grip.scale = (1.59, 1.9, 1.22)
    round_edges(grip, .06)
    inset = [(x * .56 + .26, y * .58 - .03) for x, y in outline]
    inset_vertices, inset_faces = extrude_outline(inset, .116, .15)
    detail = mesh_object(name + "の色差し", inset_vertices, inset_faces, collection, accent)
    detail.parent = grip
    round_edges(detail, .014)
    return grip


def amaburst(collection, steel, red, accent):
    tray = turn("アマバースト｜薄い受け皿", [
        (.002,.025),(3.31,.025),(3.45,.08),(3.51,.23),(3.50,.60),
        (3.45,.71),(3.31,.70),(3.27,.18),(.002,.15),
    ], collection, steel)
    perforate(tray, collection, [*flat_holes(2.45, .10, 16, .095, .45), *flat_holes(1.63, .10, 9, .11, .45, .07),
                                 *flat_holes(.79, .10, 5, .115, .45)])
    amaburst_lid(collection, steel)
    turn("アマバースト｜つまみ", [(.002,2.48),(.17,2.48),(.24,2.60),(.21,2.72),(.12,2.77),(.002,2.77)], collection, steel)
    flame_grip("受け皿の炎形グリップ", (3.46,-.65,.47), -.40, collection, red, accent)
    flame_grip("蓋の炎形グリップ", (3.43,.59,1.10), .42, collection, red, accent)


def amaburst_lid(collection, steel):
    lid = turn("アマバースト｜炎形3穴の蓋", [
        (3.34,.65),(3.49,.69),(3.54,.82),(3.51,1.07),(3.34,1.50),(3.02,1.92),
        (2.83,2.23),(2.69,2.43),(2.56,2.50),(2.36,2.51),(.002,2.51),(.002,2.36),
        (2.38,2.36),(2.54,2.34),(2.67,2.26),(2.92,1.80),(3.22,1.40),(3.34,.90),
    ], collection, steel)
    flame_vents(lid, collection)
    return lid


def flame_vents(lid, collection, *, phase=.075, width=1, depth=1):
    """Shared flame silhouette for the studio lid and both layers of the serving dome."""
    vertices, faces = [], []
    for index in range(3):
        angle = TAU * (index / 3 + phase)
        radial = Vector((math.cos(angle), math.sin(angle)))
        tangent = Vector((-radial.y, radial.x))
        # Each vent has a rounded heel, a curled tip and two shorter tongues.
        outline = []
        point = Vector((-.98, -.04))
        curves = [
            ((-.97,-.37),(-.64,-.57),(-.28,-.46)),
            ((.02,-.38),(.16,-.16),(.44,-.15)),
            ((.77,-.14),(.88,.12),(1.15,.37)),
            ((.84,.29),(.54,.11),(.27,.17)),
            ((.47,.27),(.56,.46),(.61,.68)),
            ((.38,.51),(.10,.52),(-.21,.26)),
            ((-.13,.39),(-.14,.50),(-.12,.58)),
            ((-.49,.42),(-.96,.42),(-.98,-.04)),
        ]
        for first, second, end in curves:
            a, b, c = Vector(first), Vector(second), Vector(end)
            for step in range(12):
                t = step / 12
                p = (1-t)**3 * point + 3*(1-t)**2*t*a + 3*(1-t)*t**2*b + t**3*c
                outline.append((1.56 + depth * p.y) * radial + width * p.x * tangent)
            point = c
        cut_verts, cut_faces = extrude_outline(outline[::-1], 1.8, 3.10)
        start = len(vertices)
        vertices.extend(cut_verts)
        faces.extend(tuple(start + point for point in face) for face in cut_faces)
    cut_vents(lid, mesh_object("アマバースト用の炎形カッター", vertices, faces, collection))


# Keep the ports, cast shoulder and centre plate aligned around the handle.
LOTOS_PHASE = .21


def petal_vents(lid, collection):
    vertices, faces = [], []
    for index in range(6):
        angle = LOTOS_PHASE + index * TAU / 6
        radial = Vector((math.cos(angle), math.sin(angle)))
        tangent = Vector((-radial.y, radial.x))
        inner, outer, width = (1.34, 2.43, .32) if index % 2 else (.96, 2.67, .53)
        left_edge, right_edge = [], []
        for step in range(29):
            ratio = step / 28
            radius = inner + (outer - inner) * ratio
            center = radius * radial + .14 * math.sin(math.pi * ratio) * tangent
            half_width = .024 + width * math.sin(math.pi * ratio) ** .69 * (1.19 - .46 * ratio)
            left_edge.append(center + half_width * tangent)
            right_edge.append(center - half_width * tangent)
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
    holes = [*rim_slots(3.65, .38, 6, .36, .13, .031),
             *rim_slots(3.65, .38, 6, .16, .13, .062)]
    perforate(belly, collection, holes)
    lid = turn("ロートス｜羽根形の通気口と円形の蓋", [
        (3.36,1.79),(3.55,1.86),(3.63,1.97),(3.63,2.20),(3.58,2.38),
        (3.41,2.56),(3.25,2.74),(3.11,2.83),(2.96,2.86),(2.90,2.91),
        (2.85,2.99),(2.72,3.04),(2.37,3.10),(1.68,3.16),(1.02,3.17),
        (.002,3.17),(.002,2.97),(1.03,2.97),(1.68,2.96),(2.34,2.90),
        (2.70,2.83),(3.03,2.65),(3.26,2.42),(3.36,2.18),
    ], collection, alloy)
    # Flute only the shoulder. The sliding joint and the seat of the trim
    # must remain circular when the lid is removed for the coal change.
    for vertex in lid.data.vertices:
        x, y, z = vertex.co
        if 2.2 < z < 2.86 and math.hypot(x, y) > 3:
            weight = math.sin(math.pi * (z - 2.2) / .66)
            lobe = math.cos(6 * (math.atan2(y, x) - LOTOS_PHASE))
            vertex.co.xy *= 1 + .057 * weight * lobe
            vertex.co.z += .092 * weight * lobe
    petal_vents(lid, collection)
    cap = turn("ロートス｜中央の調整プレート", [
        (.002,3.14),(.65,3.14),(.77,3.19),(.77,3.27),(.68,3.36),
        (.40,3.36),(.33,3.29),(.002,3.29),
    ], collection, alloy)
    for vertex in cap.data.vertices:
        x, y, _ = vertex.co
        vertex.co.xy *= 1 + .075 * math.cos(6 * (math.atan2(y, x) - LOTOS_PHASE))
    rounded_block("調整ハンドルの芯", (3.48,.21,2.29), (.92,.47,.27), .12, collection, alloy)
    rounded_block("調整ハンドル", (4.39,.29,2.30), (1.80,.63,.35), .17, collection, grip, .13)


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


def equipment_world():
    name = "機材の撮影室｜窓からの反射"
    existing = bpy.data.worlds.get(name)
    if existing:
        return existing
    world = bpy.data.worlds.new(name)
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    env = nodes.new("ShaderNodeTexEnvironment")
    light = bpy.context.preferences.studio_lights["interior.exr"]
    env.image = bpy.data.images.load(light.path, check_existing=True)
    env.image.pack()
    rotation = nodes.new("ShaderNodeVectorRotate")
    rotation.rotation_type = "Z_AXIS"
    rotation.inputs["Angle"].default_value = 1.15
    texcoord = nodes.new("ShaderNodeTexCoord")
    links.new(texcoord.outputs["Generated"], rotation.inputs["Vector"])
    links.new(rotation.outputs["Vector"], env.inputs["Vector"])
    background = nodes.get("Background")
    links.new(env.outputs["Color"], background.inputs["Color"])
    background.inputs["Strength"].default_value = .82
    return world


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
    scene.world = equipment_world()
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 40
    scene.cycles.use_denoising = False
    scene.render.resolution_x = scene.render.resolution_y = 768
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = base.view_settings.view_transform
    metal_render(scene)


def surface_finish(mat, tones, roughness, stretch):
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    if bsdf.inputs["Roughness"].is_linked:
        return
    coords = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeVectorMath")
    mapping.operation = "MULTIPLY"
    mapping.inputs[1].default_value = stretch
    links.new(coords.outputs["Generated"], mapping.inputs[0])
    grain = nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 5
    grain.inputs["Detail"].default_value = 4
    links.new(mapping.outputs[0], grain.inputs["Vector"])
    for input_name, values in (("Base Color", tones), ("Roughness", [(r, r, r) for r in roughness])):
        ramp = nodes.new("ShaderNodeValToRGB")
        for stop, value, pos in zip(ramp.color_ramp.elements, values, (.30, .70)):
            stop.color = (*value, 1)
            stop.position = pos
        links.new(grain.outputs["Fac"], ramp.inputs[0])
        links.new(ramp.outputs[0], bsdf.inputs[input_name])


def strip_light(scene, name, position, target, width, height, power):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.size, data.size_y, data.energy = width, height, power
    light = bpy.data.objects.new(name, data)
    scene.collection.objects.link(light)
    light.location = position
    light.rotation_euler = (Vector(target) - light.location).to_track_quat("-Z", "Y").to_euler()
    return light


def build_project(out):
    steel = material("ヘアラインのステンレス", (.40, .38, .35), .92, .32, .007)
    alloy = material("落ち着いた鋳造アルミ", (.47, .44, .42), .87, .37, .009)
    brushed = material("タヌキッシュ｜研磨ステンレス", (.55,.57,.58), .96, .22, .0012)
    surface_finish(brushed, [(.50,.52,.53),(.60,.62,.63)], [.22,.295], (1.3,1.3,110))
    surface_finish(alloy, [(.31,.295,.27),(.47,.465,.45)], [.45,.35], (1.3,1.3,2.1))
    grip = material("耐熱グリップ｜墨黒", (.035, .027, .026), 0, .57, .017)
    red = material("耐熱グリップ｜深紅", (.17, .0007, .0020), 0, .53, .018)
    accent = material("耐熱グリップ｜炎の差し色", (.43, .0012, .0035), 0, .51, .007)
    for pigment in (red, accent):
        pigment.node_tree.nodes.get("Principled BSDF").inputs["Specular IOR Level"].default_value = .15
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
            builder(parts, steel, red, accent)
        else:
            builder(parts, brushed if key == "tanukish_lid" else alloy, grip)
        if key == "tanukish_lid":
            setup_camera(part_scene, base, (1.64, 0, 2.83), 13.45, 11.0)
        elif key == "lotos_hagal":
            setup_camera(part_scene, base, (.68, 0, 1.49), 10.55, 15)
        else:
            setup_camera(part_scene, base, (1.26, 0, 1.15), 11.3, 42)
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
            setup_camera(set_scene, base, (1.05, 0, 6.62), 16.9, 10.8)
        elif key == "lotos_hagal":
            setup_camera(set_scene, base, (.55, 0, z * .60 + .57), z + 6.2, 14)
        else:
            setup_camera(set_scene, base, (.55, 0, z * .60 + .32), z + 7.6, 21)
        if key == "tanukish_lid":
            for scene, offset in ((part_scene, 0), (set_scene, z)):
                strip_light(scene, "銀面の縦映り", (-7,-8,offset+6), (0,0,offset+3), 3.3, 15, 1140)
                strip_light(scene, "リムの反射", (8,4,offset+7), (0,0,offset+3), 4.0, 13, 960)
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
