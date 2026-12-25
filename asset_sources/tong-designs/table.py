"""マイシーシャ用。台の撮影スタジオにトングを横置きし、接地影ごと透過で撮る。"""
from math import cos, pi, radians, sin, tan
import os
from pathlib import Path
import sys

import bpy
from mathutils import Matrix

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here))
from designs import DESIGNS
from forms import plate
sys.path.insert(0, str(here.parent / "blender-rigs"))
from coal_tongs import silver, point
from render import studio, studio_glints


def rotate(axis, angle):
    return Matrix.Rotation(radians(angle), 4, axis)


def meshes():
    bpy.ops.object.select_all(action="SELECT")
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.convert(target="MESH")
    return bpy.context.selected_objects


def assemble(name):
    # 手前の腕は模様をカメラ側に向ける。裏側は折り返しを挟んで線対称。
    DESIGNS[name]()
    arms = meshes()
    front = Matrix.Translation((0, -10, 0)) @ rotate("Z", -6.7) @ rotate("X", 74)
    for arm in arms:
        arm.matrix_world = front @ arm.matrix_world
        other = arm.copy()
        other.matrix_world = Matrix.Diagonal((1, -1, 1, 1)) @ arm.matrix_world
        bpy.context.collection.objects.link(other)
    # 板ばねの半円部分。腕の開きと同じ幅の曲げを付ける。
    points = [(r * cos(pi * i / 48), r * sin(pi * i / 48))
              for r, indexes in [(11.2, range(24, 73)), (8.8, range(72, 23, -1))] for i in indexes]
    blade = max(arms, key=lambda obj: obj.dimensions.x)
    plate(points, blade.data.materials[0], thick=14, bevel=.45)
    if name == "ruby":
        from ruby import strap
        before = set(bpy.context.scene.objects)
        strap()
        bpy.context.view_layer.update()
        for part in set(bpy.context.scene.objects) - before:
            part.matrix_world = Matrix.Translation((0, 9, 0)) @ rotate("X", 90) @ part.matrix_world
    return Matrix.Scale(.1, 4) @ Matrix.Translation((-96 if name == "ruby" else -108, 0, 0))


def standard():
    # 銀の原型は立ち絵のピクセル単位。柄の輪を支点に腕を起こして、長さ約24cmに合わせる。
    silver(False)
    origin = point(98, 998, 0)
    for arm in bpy.context.scene.objects:
        if arm.name == "Hanging loop":
            continue
        angle = 17 if arm.name == "Upper" else 6
        pose = rotate("Z", angle) @ rotate("X", 62) @ rotate("Z", -angle)
        arm.matrix_world = Matrix.Translation(origin) @ pose @ Matrix.Translation(-origin) @ arm.matrix_world
    return Matrix.Scale(100 * 259 / 412, 4) @ rotate("Z", -11.5) @ Matrix.Translation(-point(271, 954, 0))


def contact_shadow(plane):
    # 透過フィルムには卓上の遮蔽だけを残す。金属には落ち着いた暗い卓を映す。
    mat = bpy.data.materials.new("Contact")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    surface = nodes["Principled BSDF"]
    surface.inputs['Base Color'].default_value = (.11, .09, .105, 1)
    occlusion = nodes.new("ShaderNodeAmbientOcclusion")
    occlusion.inputs["Distance"].default_value = 4.2
    occlusion.samples = 3
    clear = nodes.new("ShaderNodeBsdfTransparent")
    links.new(occlusion.outputs["Color"], clear.inputs["Color"])
    camera = nodes.new("ShaderNodeLightPath")
    mix = nodes.new("ShaderNodeMixShader")
    links.new(camera.outputs["Is Camera Ray"], mix.inputs[0])
    links.new(surface.outputs[0], mix.inputs[1])
    links.new(clear.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], nodes["Material Output"].inputs[0])
    plane.data.materials.append(mat)


def rest_on_table(objects, pose):
    # 柄側と先端側でそれぞれ最も低い点が卓に接するまで、長さ方向の傾きを合わせる。
    bpy.context.view_layer.update()
    sections = []
    for obj in objects:
        transform = pose @ obj.matrix_world
        sections.extend((p.x, p.z) for p in (transform @ v.co for v in obj.data.vertices))
    lo, hi = -8, 8
    for _ in range(12):
        angle = (lo + hi) / 2
        a, b = cos(radians(angle)), sin(radians(angle))
        floor, x = min((a*z - b*x, x) for x, z in sections)
        if x < 0:
            lo = angle
        else:
            hi = angle
    place = Matrix.Translation((0, 0, .01 - floor)) @ rotate("Z", -26) @ rotate("Y", angle) @ pose
    for obj in objects:
        obj.matrix_world = place @ obj.matrix_world


def shoot(name, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    pose = standard() if name == "silver" else assemble(name)
    rest_on_table(meshes(), pose)
    studio(scene, 69.7, 44, 30.3)
    studio_glints(scene)
    scene.view_settings.exposure = -.68
    # 台と同じ10度の正射影で、幅32cm、卓の1cm上を狙う。
    scene.camera.location.z = 1 + 160 * tan(radians(10))
    scene.camera.data.ortho_scale = 32
    bpy.ops.mesh.primitive_plane_add(size=120)
    plane = bpy.context.object
    contact_shadow(plane)
    scene.cycles.samples = int(os.getenv("SAMPLES", "64"))
    render = scene.render
    render.resolution_x, render.resolution_y = 704, 198
    render.image_settings.file_format = "WEBP"
    render.image_settings.quality = 96
    render.filepath = str(folder / (name + ".webp"))
    bpy.ops.render.render(write_still=True)


target, *names = sys.argv[sys.argv.index("--") + 1:]
for name in names or ["silver", *DESIGNS]:
    shoot(name, Path(target).resolve())
