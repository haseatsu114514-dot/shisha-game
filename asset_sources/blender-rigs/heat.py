"""制作画面のヒーマネを提供用に組み直す。造形は hagal-bases と共通。
実写は docs/shisha_reference.md §4: hmd-turkishLid-bowlFit, hmd-lotus-kaloud-silver,
hmd-amaboost-onBowl, coal-inHmd-glow の各01。縮尺は stand-russian-03。
人物　なし
場面　提供直前の完成品
台　　render.py と同じ。ハガルの口は受け皿から標準9.16cm、80beatは10.46cm
HMD　 タヌキッシュ系はオーナー提供写真に合わせた深い筒と下向きの平たい把手。ロートスは鋳肌と羽根穴、アマバーストは炎形の通気口3つと炎形の取手2つ
炭　　各ヒーマネ内の灰をまとった炭3個（開いたリッドは4個置きも描く）。隙間だけ赤熱。煙・炎なし
ホース 本体の右ポートから奥を回り手前のハンドルへ（台の層）
吸い口 チップなし
構図　同じ位置から全体を10度、手元を32度の俯瞰。透過・正射影
"""

import sys
from importlib import import_module
from math import cos, pi, sin, tau
from pathlib import Path

import bpy
from burst import dome
from mathutils import Matrix
from render import band, cable, finish, mesh, mount, rgb, rim

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "hagal-bases"))
parts = import_module("build-heat-management")

# 材質ごとに地金、縁と取手を分ける。炭の色は全機材共通。
SLEEVES = {"tanukish_lid": "c6c7c4", "crown_lid": "d7923a", "winkwink_hagal": "b88345"}
LOTUS = {"lotos_hagal": "95938e", "lotos_plus": "345b97", "aurora_lotos": "3ca6ac", "dr_kemuri_proto_hmd": "c6d7ed"}
BURST = {"amaburst_hms": "c3c0ba", "amber_amaburst": "e08129", "flare_amaburst": "bd342b"}
HMS = {**SLEEVES, **LOTUS, **BURST}


def ash(edge=False):
    mat = finish("灰を吹いた炭", "31211d", 0, .93)
    tree = mat.node_tree
    shader = tree.nodes["Principled BSDF"]
    shader.inputs["Coat Weight"].default_value = 0
    noise = tree.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 9
    noise.inputs["Detail"].default_value = 6
    noise.inputs["Roughness"].default_value = .76
    texture = tree.nodes.new("ShaderNodeValToRGB")
    ramp = texture.color_ramp
    ramp.elements[0].position, ramp.elements[0].color = .34, rgb("221c1a")
    ramp.elements[1].position, ramp.elements[1].color = .69, rgb("b6aaa1")
    ramp.elements.new(.49).color = rgb("554e4d")
    tree.links.new(noise.outputs["Fac"], texture.inputs[0])
    tree.links.new(texture.outputs[0], shader.inputs["Base Color"])
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .48
    bump.inputs["Distance"].default_value = .085
    tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    # 僅かな赤熱を残した割れ目と、明るい稜線。
    red = tree.nodes.new("ShaderNodeValToRGB")
    red.color_ramp.elements[0].position = .39 if edge else .29
    red.color_ramp.elements[0].color = (4.6, .36, .005, 1)
    red.color_ramp.elements[1].position = .58 if edge else .45
    red.color_ramp.elements.new(.49 if edge else .38).color = (1.15, .028, .002, 1)
    red.color_ramp.elements[-1].color = (.08, .003, 0, 1)
    tree.links.new(noise.outputs["Fac"], red.inputs[0])
    tree.links.new(red.outputs[0], shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value = 1
    return mat


def charcoal(base, radius, depth, count=3, power=90):
    crust = ash()
    edge = ash(edge=True)
    for j in range(count):
        a = tau * j / count + .27
        size = min(radius * 1.14, 2.36 if count == 3 else 2.14)
        pos = (radius * cos(a), radius * sin(a), base + depth / 2)
        block = parts.rounded_block(f"炭 {j+1}", pos, (size, size, depth), .132, bpy.context.collection, crust, a + .09)
        block.data.materials.append(edge)
        block.modifiers[0].material = 1
    bpy.ops.object.light_add(type="POINT", location=(0, 0, base + depth * .71))
    light = bpy.context.object.data
    light.shadow_soft_size = 1.05
    light.energy = power
    light.color = (1, .061, .009)


def plating(name):
    """Rolled steel, cast aluminium and spun lids respond differently to the same lights."""
    color = rgb(HMS[name])[:3]
    cast = name in LOTUS
    rolled = name in SLEEVES
    mat = parts.material("使い込んだ地金", color, .72 if cast else .96, .42, 0)
    tree = mat.node_tree
    bs = tree.nodes["Principled BSDF"]
    bs.inputs["Specular IOR Level"].default_value = .32

    def node(label, x, y):
        n = tree.nodes.new("ShaderNode" + label)
        n.location = (x, y)
        return n

    def link(source, target):
        tree.links.new(source, target)

    coords = node("TexCoord", -1500, 210).outputs["Generated"]

    def noise(scale, y, stretch=None):
        vector = coords
        if stretch:
            mapping = node("VectorMath", -1300, y)
            mapping.operation = "MULTIPLY"
            mapping.inputs[1].default_value = stretch
            link(vector, mapping.inputs[0])
            vector = mapping.outputs[0]
        tex = node("TexNoise", -1080, y)
        tex.inputs["Scale"].default_value = scale
        tex.inputs["Roughness"].default_value = .68
        tex.inputs["Detail"].default_value = 5
        link(vector, tex.inputs["Vector"])
        return tex.outputs["Fac"]

    def ramp(fac, x, y, stops):
        n = node("ValToRGB", x, y)
        link(fac, n.inputs[0])
        elements = n.color_ramp.elements
        elements.remove(elements[1])
        for i, (pos, tone) in enumerate(stops):
            stop = elements.new(pos) if i else elements[0]
            stop.position = pos
            stop.color = (*tone, 1)
        return n.outputs[0]

    def product(a, b, x, y):
        n = node("Math", x, y)
        n.operation = "MULTIPLY"
        link(a, n.inputs[0])
        link(b, n.inputs[1])
        return n.outputs[0]

    if name in BURST:
        # The lid is turned on a lathe. Its fine tool marks follow the
        # circumference even on the almost horizontal top of the dome.
        wave = node("TexWave", -1080, -500)
        wave.wave_type = "RINGS"
        wave.rings_direction = "Z"
        wave.inputs["Scale"].default_value = 37
        wave.inputs["Distortion"].default_value = 2.6
        wave.inputs["Detail Scale"].default_value = 9
        wave.inputs["Detail"].default_value = 3
        centre = node("VectorMath", -1300, -500)
        centre.operation = "SUBTRACT"
        centre.inputs[1].default_value = (.5, .5, 0)
        link(coords, centre.inputs[0])
        link(centre.outputs[0], wave.inputs[0])
        grain = wave.outputs["Fac"]
    else:
        grain = noise(7, -500, (1.3, 1.3, 23 if rolled else 2))
    patina = noise(5.6, 490, (1.4, 1.4, 2.2))
    specks = noise(55 if cast else 41, -120)
    height = node("SeparateXYZ", -1150, 900)
    link(coords, height.inputs[0])
    # The seam, hot vent band and base darken unevenly. Keep the outer lip legible.
    marks = [(0,.67),(.04,.79),(.18,1),(.29,.85),(.40,.93),(.56,.95),(.73,1),(.88,.96),(1,.79)]
    if name not in SLEEVES:
        marks = [(0,.69),(.2,.92),(.53,1),(.89,.93),(1,.86)]
    rub = ramp(height.outputs["Z"], -900, 960, [(p, (v,)*3) for p, v in marks])
    oxide = product(rub, patina, -610, 590)
    residue = ramp(specks, -840, 120, [(.27,(.21,)*3),(.33,(.54,)*3),(.415,(.93,)*3),(.7,(1.11,)*3)])
    brushed = ramp(grain, -845, -290, [(.245,(.83,)*3),(.46,(.96,)*3),(.69,(1.05,)*3)])
    wear = product(oxide, product(residue, brushed, -532, 12), -332, 235)

    def tint(factor):
        return tuple(c * k for c, k in zip(color, factor))

    # Keep the base alloy readable even at the darkest point of a scuff.
    tones = [
        (.12, tint((.48, .38, .31))), (.22, tint((.68, .59, .51))),
        (.30, tint((.79, .74, .68))), (.38, tint((.86, .84, .80))),
        (.46, tint((.92, .92, .91))), (.61, tint((.99, .99, 1))),
    ]
    link(ramp(wear, -120, 570, tones), bs.inputs["Base Color"])
    # Darker patches scatter a little more light. A tiny waviness in the
    # sheet bends long reflections, while cast metal has fine pitting.
    values = (.63, .52, .44, .365) if cast else (
        (.42, .28, .18, .15) if rolled else (.44, .34, .275, .236))
    rough = [(pos, (r,) * 3) for pos, r in zip((.19, .32, .46, .65), values)]
    link(ramp(wear, -162, -50, rough), bs.inputs["Roughness"])
    bump = node("Bump", -92, -395)
    bump.inputs["Strength"].default_value = .48 if cast else .19
    bump.inputs["Distance"].default_value = .082 if cast else .013 if rolled else .008
    link(specks if cast else grain, bump.inputs["Height"])
    broad = node("Bump", -400, -610)
    broad.inputs["Strength"].default_value = .26
    broad.inputs["Distance"].default_value = .102 if rolled else .052
    link(noise(3.8, -850, (2, 2, .55)), broad.inputs["Height"])
    if not cast:
        scuff = node("Bump", -370, -352)
        scuff.inputs["Strength"].default_value = .12 if rolled else .19
        scuff.inputs["Distance"].default_value = .027
        link(residue, scuff.inputs["Height"])
        link(broad.outputs[0], scuff.inputs["Normal"])
        link(scuff.outputs[0], bump.inputs["Normal"])
    else:
        link(broad.outputs[0], bump.inputs["Normal"])
    link(bump.outputs[0], bs.inputs["Normal"])
    bs.location = (230, 180)
    tree.nodes["Material Output"].location = (540, 180)
    return mat


def handle(metal, dark):
    """A flattened, swept rubber tab on the side bracket, angled towards the viewer."""
    a = -.64
    def at(r, across, z):
        return r*cos(a) - across*sin(a), r*sin(a) + across*cos(a), z

    parts.rounded_block("把手の受け金具", at(4.57, 0, 2.03), (.40, 1.82, 1.48),
                        .095, bpy.context.collection, metal, a)
    for side in (-1, 1):
        mount(band(0, .115, .08, metal, "鋲"), at(4.75, .749*side, 1.68), (cos(a), sin(a), 0))
    profile = [(4.55,.56,.28,2.05),(4.84,.69,.33,2.05),(5.21,.76,.37,2.04),(6.06,.79,.37,1.97),
               (7.2,.71,.29,1.89),(8.47,.59,.20,1.86),(9.19,.51,.18,1.91),(9.64,.46,.19,2.05),
               (9.97,.41,.17,2.17),(10.18,.36,.12,2.18),(10.26,.30,.05,2.13)]
    verts, faces = [], []
    n = 32
    for i, (r, w, thickness, z) in enumerate(profile):
        for j in range(n):
            angle = tau * j / n
            verts.append(at(r, 1.21*w*cos(angle), z + thickness*sin(angle)))
            if i:
                p = (i - 1)*n + j
                q = (i - 1)*n + (j + 1) % n
                faces.append((p, q, q+n, p+n))
    faces.extend([tuple(reversed(range(n))), tuple(range(len(verts)-n, len(verts)))])
    mesh("耐熱ゴムの平たい持ち手", verts, faces, dark)


def sleeve(name, metal, trim):
    # Model the skirt and the slanted top as one shell. After scaling, the
    # inside clears the raised lip of the widest wheel-thrown bowl.
    shell = parts.turn("タヌキッシュ｜深いかぶせ", [
        (.01,.04),(4.35,.04),(4.40,-.04),(4.40,-2.87),(4.42,-3.01),(4.49,-3.08),
        (4.57,-3.08),(4.635,-3.02),(4.64,-2.94),(4.59,-2.86),(4.56,-2.78),
        (4.56,-2.46),(4.53,-2.39),(4.53,-2.29),(4.56,-2.25),
        (4.56,3.61),(4.56,5.65),(4.55,5.73),(4.50,5.79),(4.42,5.79),(4.37,5.75),
        (4.36,5.66),(4.36,3.61),(4.36,.38),(4.30,.26),(.01,.26),
    ], bpy.context.collection, metal)
    for v in shell.data.vertices:
        x, y, z = v.co
        if z > 5:
            v.co.z += -.236*x + .072*y
    holes = []
    for row, z in enumerate((.58, 1.53, 2.48)):
        for j in range(25):
            a = (j + .5 * (row % 2)) * tau/25 - pi/2
            if row and (abs(cos(a)) < .24 and sin(a) < 0 or cos(a + .64) > .968):
                continue
            holes.append(((4.46*cos(a), 4.46*sin(a), z), (cos(a), sin(a), 0), .86, .155, .155))
    parts.perforate(shell, bpy.context.collection, holes)
    parts.darken_inner_wall(shell)
    rim(-2.35, 4.526, .045, trim)
    rim(-2.96, 4.58, .06, trim)
    parts.turn("中央の空気筒", [(.40,.23),(.40,2.51),(.33,2.56),(.29,2.50),(.28,.23)],
               bpy.context.collection, metal)
    rubber = parts.material("使い込んだゴム", (.016,.015,.02), .025, .69, .054)
    handle(metal, rubber)
    if name == "crown_lid":
        def emblem(points, width):
            cable("冠の刻印", [(4.573*sin(x/4.56), -4.573*cos(x/4.56), 1.93+z) for x, z in points], width, trim)
        emblem([(-.87,.47),(-.38,.18),(0,.88),(.38,.18),(.87,.47),(.54,-.44),(-.54,-.44),(-.87,.47)], .058)
        emblem([(-.49,-.65),(.49,-.65)], .05)
        emblem([(0,.22),(.14,-.06),(0,-.29),(-.14,-.06),(0,.22)], .037)
    else:
        parts.tanuki_mark(bpy.context.collection)
        for ob in bpy.context.scene.objects:
            if ob.name.startswith("たぬき印"):
                ob.data.materials[0] = trim
                ob.rotation_euler.z = -.228
                ob.location.z = -1.31
                ob.scale = (1.193, 1.193, 1)
    if name != "tanukish_lid":
        rim(-1.96, 4.558, .033, trim)
        rim(-1.81, 4.56, .027, trim)


def shield(name, count=3, cube=False):
    metal = plating(name)
    gold = name in {"crown_lid", "winkwink_hagal", "lotos_plus", "amber_amaburst", "flare_amaburst"}
    trim = parts.material("擦れた縁", rgb("dfb875" if gold else "a5a5a0")[:3], .92, .27, .012)
    if name in SLEEVES:
        sleeve(name, metal, trim)
        width, height = (.937 if name == "winkwink_hagal" else .897), .915
    elif name in LOTUS:
        grip = parts.material("調整ハンドル", rgb("1c1b19")[:3], .01, .64, .018)
        parts.lotos(bpy.context.collection, metal, grip)
        # The cast lid overlaps a dark joint, with a broad ridged rubber tab.
        joint = parts.material("蓋の合わせ目", rgb("201c1b")[:3], .32, .64, 0)
        rim(1.897, 3.567, .052, joint)
        tab = bpy.context.scene.objects["調整ハンドル"]
        tab.location.x = 5.05
        tab.scale = (1.6, 1.93, 1.31)
        tab.location.y = .43
        for j in range(5):
            parts.rounded_block("滑り止め", (5.04 + .27*j, .43 + .035*j, 2.5),
                                (.115, 1.07, .12), .052, bpy.context.collection, grip, .25)
        if name != "lotos_hagal":
            rim(2.876, 2.936, .062, trim)
            rim(1.57, 3.608, .035, trim)
            for ob in bpy.context.scene.objects:
                if "調整プレート" in ob.name:
                    ob.data.materials[0] = trim
        width, height = .92, 1.03
    else:
        dome(parts, name, metal, trim)
        width, height = 1.13, 1.24
    bpy.context.view_layer.update()
    for ob in bpy.context.scene.objects:
        if not ob.parent:
            ob.matrix_world = Matrix.Translation((0, 0, 9.145)) @ Matrix.Diagonal((width, width, height, 1)) @ ob.matrix_world
    if name in SLEEVES:
        charcoal(9.145 + .26 * height, 2.31 if count == 4 else 2.27, 2.4 if cube else 1.88, count)
    else:
        charcoal(9.49, 1.61 if name in BURST else 1.75, 1.82 if name in BURST else 2.28, power=16 if name in BURST else 27)
