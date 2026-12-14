"""制作画面のヒーマネを提供用に組み直す。造形は hagal-bases と共通。
実写は docs/shisha_reference.md §4: hmd-turkishLid-bowlFit, hmd-lotus-kaloud-silver,
hmd-amaboost-onBowl, coal-inHmd-glow の各01。縮尺は stand-russian-03。
人物　なし
場面　提供直前の完成品
台　　render.py と同じ。受け皿から測ってハガルの口は9.16cm
HMD　 種類ごとに元のリッド、羽根穴、炎形穴の部品を使い分ける
炭　　各ヒーマネ内の灰をまとった炭3個（開いたリッドは4個置きも描く）。隙間だけ赤熱。煙・炎なし
ホース 本体の右ポートから奥を回り手前のハンドルへ（台の層）
吸い口 チップなし
構図　同じ位置から全体を10度、手元を32度の俯瞰。透過・正射影
"""

import sys
from importlib import import_module
from math import cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Matrix
from render import band, cable, finish, rgb, rim

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "hagal-bases"))
parts = import_module("build-heat-management")

# 材質ごとに地金、縁と取手を分ける。炭の色は全機材共通。
SLEEVES = {"tanukish_lid": "bec4cb", "crown_lid": "d7923a", "winkwink_hagal": "b88345"}
LOTUS = {"lotos_hagal": "bec5c7", "lotos_plus": "345b97", "aurora_lotos": "3ca6ac", "dr_kemuri_proto_hmd": "c6d7ed"}
BURST = {"amaburst_hms": "c2baba", "amber_amaburst": "e08129", "flare_amaburst": "bd342b"}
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


def charcoal(base, radius, depth, count=3):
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
    light.energy = 90
    light.color = (1, .061, .009)


def plating(name):
    color = rgb(HMS[name])[:3]
    mat = parts.material("地金", color, .93, .29, .004)
    parts.surface_finish(mat, [[c * k for c in color] for k in (.77, 1.12)], [.24, .34], (1.5, 1.5, 104))
    return mat


def sleeve(name, metal, trim):
    crown = name == "crown_lid"
    dark = finish("黒檀の持ち手", "281623", .15, .38)
    parts.tanukish(bpy.context.collection, metal, dark)
    for ob in list(bpy.context.scene.objects):
        if ob.name.startswith("たぬき印") and crown:
            bpy.data.objects.remove(ob, do_unlink=True)
            continue
        if ob.name.startswith("タヌキッシュ｜ハガル"):
            # 手前を低くして、口の内側を見せる。背面と把手側に風よけを残す。
            for v in ob.data.vertices:
                front = (ob.rotation_euler.to_matrix() @ v.co).y
                v.co.z += .275 * front * min(1, max(0, (v.co.z - 3.62) / 1.54))
        if ob.name.startswith("タヌキッシュ｜中央"):
            ob.scale.z *= .69
        if ob.name.startswith("たぬき印") and name != "tanukish_lid":
            ob.data.materials[0] = trim
        ob.matrix_world = Matrix.Rotation(-.228, 4, 'Z') @ ob.matrix_basis
    band(-.36, 3.875, .34, dark, "焼き付けの黒帯")
    rim(-.36, 3.885, .045, trim)
    rim(.01, 3.833, .053, trim)
    if crown:
        def emblem(points, width):
            cable("月桂の冠", [(3.835 * sin(x/3.81), -3.835 * cos(x/3.81), 3.26 + z) for x, z in points], width, trim)
        emblem([(-.87,.47),(-.38,.18),(0,.88),(.38,.18),(.87,.47),(.54,-.44),(-.54,-.44),(-.87,.47)], .073)
        emblem([(-.49,-.65),(.49,-.65)], .062)
        emblem([(0,.22),(.14,-.06),(0,-.29),(-.14,-.06),(0,.22)], .044)
    if name != "tanukish_lid":
        rim(4.44, 3.811, .048, trim)
        rim(4.64, 3.807, .037, trim)


def shield(name, count=3, cube=False):
    metal = plating(name)
    gold = name in {"crown_lid", "winkwink_hagal", "lotos_plus", "amber_amaburst", "flare_amaburst"}
    trim = finish("磨き縁", "ffcf78" if gold else "d3e9fa", .93, .17)
    if name in SLEEVES:
        sleeve(name, metal, trim)
        width, height = (1.14 if name == "winkwink_hagal" else 1.092), .74
    elif name in LOTUS:
        grip = finish("調整ハンドル", "282433", .12, .42)
        parts.lotos(bpy.context.collection, metal, grip)
        rim(1.897, 3.542, .052, trim)
        rim(.67, 3.691, .044, trim)
        if name != "lotos_hagal":
            rim(2.876, 2.936, .062, trim)
            rim(1.57, 3.608, .035, trim)
            for ob in bpy.context.scene.objects:
                if "調整プレート" in ob.name:
                    ob.data.materials[0] = trim
        width, height = 1.048, 1.12
    else:
        grip = finish("炎の取っ手", "9f1821", .06, .52)
        accent = finish("炎の象嵌", "ef3823" if name != "amber_amaburst" else "ffa21d", .19, .34)
        parts.amaburst(bpy.context.collection, metal, grip, accent)
        rim(.48, 3.50, .043, trim)
        rim(2.484, 2.536, .042, trim)
        for ob in bpy.context.scene.objects:
            if "つまみ" in ob.name:
                ob.data.materials[0] = trim
        width, height = 1.13, 1.24
    bpy.context.view_layer.update()
    for ob in bpy.context.scene.objects:
        if not ob.parent:
            ob.matrix_world = Matrix.Translation((0, 0, 9.145)) @ Matrix.Diagonal((width, width, height, 1)) @ ob.matrix_world
    if name in SLEEVES:
        charcoal(9.37, 2.19 if count == 4 else 2.09, 2.4 if cube else 1.88, count)
    else:
        charcoal(9.49, 1.61 if name in BURST else 1.75, 1.82 if name in BURST else 2.36)
