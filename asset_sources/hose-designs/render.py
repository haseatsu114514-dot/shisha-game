"""持ち物用のホース。単位 mm、+X を両端の開口部から管へ向かう軸とする。"""
from math import cos, sin, tau, radians
import os
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tong-designs'))
from forms import circle, gem, line, metal, mount, path, plate, rgba
from foil import foil


# シリコン、口金の地色、縁取り、象眼
COLORS = {
    'lilac': ('#9155e4', '#39206d', '#d8dcff', '#ce8eff'),
    'azure': ('#2467dd', '#093674', '#e4f8ff', '#5aeaff'),
    'ruby': ('#cb1c3b', '#271120', '#ffd078', '#ff0941'),
    'aurora': ('#763ecc', '#222051', '#dcf7ff', '#50ffe8'),
    'cyan': ('#00aebe', '#024266', '#ffc65c', '#25fbec'),
    'standard': ('#24212b', '#b4b8c6', '#d3d7e3', '#34313d'),
    'peach': ('#ff92ae', '#a13665', '#f9bb7e', '#fff2ec'),
    'mint': ('#18c48d', '#117364', '#e5faf7', '#85f3bf'),
    'orange': ('#f36c19', '#333745', '#ededef', '#fd6a0e'),
    'lime': ('#acd934', '#20482a', '#e7d48e', '#aef46e'),
    'gold': ('#e99a23', '#221d30', '#ffd267', '#1388cf'),
    'koei': ('#20252f', '#14141d', '#d3935e', '#686e81'),
}


def lathe(profile, material, n=96):
    points = [(x, r*cos(tau*i/n), r*sin(tau*i/n)) for x, r in profile for i in range(n)]
    faces = []
    for j in range(len(profile)-1):
        for i in range(n):
            a, b = j*n+i, j*n+(i+1) % n
            faces.append((a, b, b+n, a+n))
    mesh = bpy.data.meshes.new('Turned metal')
    mesh.from_pydata(points, [], faces)
    for f in mesh.polygons:
        f.use_smooth = True
    return mount(mesh, material)


def band(x, width, r, mat):
    a, b = x-width/2, x+width/2
    bevel = min(width*.27, .55)
    lathe([(a, r-1), (a, r-bevel), (a+bevel, r), (b-bevel, r), (b, r-bevel), (b, r-1)], mat)


def place(before, origin, direction):
    # 装飾の表面 (+Z) がカメラを向くように軸を合わせる。
    x = Vector(direction).normalized()
    y = Vector((0, -.96, .3)).cross(x).normalized()
    m = Matrix.Translation(origin) @ Matrix((x, y, x.cross(y))).transposed().to_4x4()
    bpy.context.view_layer.update()
    for obj in set(bpy.context.scene.objects) - before:
        obj.matrix_world = m @ obj.matrix_world


def grip(steel, black):
    # 卓上と同じ長さ20 cm。中空の先端、銀のパイプ、黒い握り、外せる口金。
    lathe([(26, .01), (26, 3.4), (1.6, 3.4), (.4, 3.6), (0, 4), (0, 5.1),
           (.6, 5.7), (2, 5.95), (32.6, 7.4), (33.7, 7.3), (34.5, 6.45)], black)
    lathe([(33.8, 6.45), (34.3, 7.3), (35.1, 7.5), (72.7, 8.35), (73.6, 8)], steel)
    lathe([(73.3, 7.8), (73.8, 8.4), (74.7, 8.65), (80.5, 8.8), (178.7, 10),
           (181.8, 10), (183, 9.6), (184, 8.3)], black)
    band(74.9, 1.6, 8.85, steel)
    band(181, 4, 10.13, steel)
    for i in range(3):
        band(79+2.2*i, 1.4, 8.94, black)


def connector(steel, base, trim, inlay):
    lathe([(32, .01), (32, 4.6), (1, 4.6), (0, 5), (0, 5.9), (.8, 6.4),
           (26, 8.6), (27, 8.7), (28, 8.2), (47, 8)], steel)
    band(38, 22, 9.8, base)
    for x, w, mat in [(28, 3, trim), (32, 1.5, trim), (41.5, 4, inlay), (48, 3, trim)]:
        band(x, w, 10.25, mat)


def tube(name, colour, base, trim, inlay):
    mat = metal('Satin silicone', colour, .37, .11)
    if name == 'aurora':
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        xyz = nodes.new('ShaderNodeSeparateXYZ')
        links.new(nodes.new('ShaderNodeTexCoord').outputs['Generated'], xyz.inputs[0])
        ramp = nodes.new('ShaderNodeValToRGB')
        steps = ramp.color_ramp.elements
        steps.remove(steps[1])
        for i, c in enumerate(['#e84aa6', '#883be2', '#364aec', '#1cd2da', '#5beabb', '#f7b967']):
            s = steps.new(i/5) if i else steps[0]
            s.color = rgba(c)
        links.new(xyz.outputs['X'], ramp.inputs[0])
        links.new(ramp.outputs[0], nodes['Principled BSDF'].inputs['Base Color'])
    curve = bpy.data.curves.new('Single hose', 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth, curve.bevel_resolution = 8.3, 8
    curve.resolution_u = 32
    points = [(-17, 3, 10), (-89, 20, 9), (-87, 69, 9), (-6, 94, 9), (91, 60, 9),
              (109, -16, 9), (28, -62, 9), (-99, -51, 9), (-136, 14, 9),
              (-77, 105, 9), (28, 124, 9), (122, 81, 9), (139, -14, 9), (88, -87, 13)]
    sp = curve.splines.new('BEZIER')
    sp.bezier_points.add(len(points)-1)
    for b, v in zip(sp.bezier_points, points):
        b.co = v
        b.handle_left_type = b.handle_right_type = 'AUTO'
    left = Vector((-1, .35, 0)).normalized()
    right = Vector((1, .45, .018)).normalized()
    sp.bezier_points[0].handle_right_type = sp.bezier_points[-1].handle_left_type = 'FREE'
    sp.bezier_points[0].handle_right = Vector(points[0]) + 28*left
    sp.bezier_points[-1].handle_left = Vector(points[-1]) + 29*right
    mount(curve, mat)
    bpy.context.view_layer.update()
    foil(name, sp, base, trim, inlay)
    return (Vector(points[0])-47*left, left), (Vector(points[-1])-223*right, right)


def sleeve(name, base, trim, inlay):
    if name == 'standard':
        band(193, 21, 9.6, trim)
        return
    band(204, 44, 10.75, base)
    for mirror in [-1, 1]:
        for offset, width, radius, material in [(20, 3.6, 11.7, trim), (16.4, 2, 11, inlay), (13.5, 1.3, 11.1, trim)]:
            band(204+offset*mirror, width, radius, material)
    if name == 'lilac':
        moon = path((204, 9), (190, 12, 187, -9, 201, -10), (206, -10, 208, -7, 209, -5),
                    (197, -9, 194, 5, 204, 9))
        plate(moon, trim, z=10.7, thick=2.6, bevel=.68)
        for x, y, size in [(206, 1, 6.3), (213, 5.7, 2.4), (211, -5, 2.2)]:
            star = [(x+r*cos(i*tau/8), y+r*sin(i*tau/8)) for i in range(8)
                    for r in [size if not i%2 else .32*size]]
            plate(star, trim, z=11, thick=1.9, bevel=.33)
        gem(206, 1, 2.1, 2.1, inlay, base, z=11.6, n=4)

    elif name == 'azure':
        sea = path((191, -6), (199, -4, 198, 10, 208, 9), (213, 9, 216, 5, 214, 2),
                   (209, 7, 207, 4, 206, 1), (205, -5, 202, -8, 191, -6))
        plate(sea, inlay, z=10.5, thick=2, bevel=.6)
        line(sea, trim, z=11.35, r=.65, loop=True)
        line(path((195, -8), (205, -9, 207, -2, 209, 1)), trim, z=10.5, r=.71)
        for x, y, r in [(193, 1, 1.6), (196, 6, 2.8), (202, 10, 1.3), (213, -5, 2.9)]:
            plate(circle(x, y, r), trim, z=10.4, thick=3.1, bevel=min(r*.8, 1.3))
    elif name == 'ruby':
        gem(204, 0, 11.8, 9.7, inlay, trim, z=10, n=6)
        for dx in (-8, 8):
            for dy in (-6.4, 6.4):
                plate(circle(204+dx, dy, 1.9, 6), base, z=11, thick=2, bevel=.59)
    elif name == 'aurora':
        for i, colour in enumerate(['#cb69ff', '#5d64f7', '#2fe9ff', '#a7fada']):
            x = 189+i*6
            wing = path((x, -8), (x+7, 1, x+3, 7, x+11, 11-i*1.2), (x+8, 0, x+10, -3, x, -8))
            plate(wing, metal('Quill', colour, .19, .51), z=10.5, thick=2, bevel=.52)
            line(wing, trim, z=11.3, r=.37, loop=True)
    elif name == 'cyan':
        iris = metal('Sapphire', '#114ecc', .2, .56)
        for i in (-1, 0, 1):
            a = .77*i
            def fan(x, y):
                return (204+x*cos(a)+y*sin(a), -9-x*sin(a)+y*cos(a))
            plume = [fan(x, y) for x, y in [(0, 0), (-5.2, 14), (-4.6, 18), (0, 22), (4.6, 18), (5.2, 14)]]
            height = 11 if i else 12
            plate(plume, base, z=height-1, thick=1.8, bevel=.42)
            line(plume, trim, z=height, r=.64, loop=True)
            x, y = fan(0, 15)
            plate(circle(x, y, 3.3), inlay, z=height, thick=1.7, bevel=.36)
            gem(x, y, 1.9, 1.9, iris, trim, z=height+.65)
        gem(204, -6, 6.7, 5, inlay, trim, z=12, n=4)
    elif name == 'peach':
        # 金の縁で囲んだ白蝶。下翅の先を丸め、中心に花芯のような石を留める。
        rose = metal('Rose', '#fe6b9e', .23, .42)
        for side in (-1, 1):
            for y, mat in [(1, inlay), (-.78, rose)]:
                wing = path((0, 0), (2, 7, 8, 11, 12, 10), (12, 3, 9, -1, 0, 0))
                pts = [(204+side*x, y*v) for x, v in wing]
                plate(pts, mat, z=10.6, thick=2, bevel=.44)
                line(pts, trim, z=11.6, r=.52, loop=True)
            plate(circle(204+side*8, 5, 1.8), rose, z=11.8, thick=1, bevel=.4)
        gem(204, 0, 2.4, 5.8, rose, trim, z=11.7, n=6)
    elif name == 'lime':
        for dx in (-11, 11):
            band(204+dx, 2.5, 11.68, trim)
        line(path((193, -8), (198, -1, 205, 3, 213, 5)), trim, z=11.3, r=.74)
        for x, y, dx, dy in [(198, -3, 1, 12), (202, 0, 12, -7), (205, 2, 8, 9)]:
            leaf = path((x, y), (x+dx*.5-dy*.4, y+dy*.5+dx*.4, x+dx, y+dy, x+dx, y+dy),
                        (x+dx*.48+dy*.4, y+dy*.48-dx*.4, x, y, x, y))
            plate(leaf, inlay, z=11.25, thick=1.5, bevel=.36)
            line([(x, y), (x+dx*.8, y+dy*.8)], trim, z=12.1, r=.29)
    elif name == 'gold':
        # 砂金トングと同じ青い軸に、日食をかたどった黒い文字盤を重ねる。
        gear = [(204+r*cos(tau*i/48), r*sin(tau*i/48))
                for i in range(48) for r in [11.8 if i % 4 in (1, 2) else 9.1]]
        plate(gear, trim, z=10.75, thick=2.3, bevel=.36)
        plate(circle(204, 0, 7.35), base, z=11.85, thick=1.8, bevel=.51)
        gem(204, 0, 4.1, 4.1, inlay, trim, z=12.8)
    elif name == 'orange':
        for dx in (-8, 0, 8):
            band(204+dx, 5, 11.65, inlay)
    elif name == 'mint':
        for i in range(-2, 3):
            band(204+4.6*i, 4.4, 11.3+.16*abs(i), inlay if i else trim)
    elif name == 'koei':
        for dx in (-6, 6):
            band(204+dx, 6, 11.5, base)
        band(204, 4.5, 11.95, trim)
        gem(204, 0, 5.5, 5.5, base, trim, z=11.65, n=6)


def studio(scene):
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = int(os.getenv('SAMPLES', '44'))
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    scene.view_settings.view_transform = 'Standard'
    scene.world = bpy.data.worlds.new('Studio')
    scene.world.color = (.21, .22, .26)
    render = scene.render
    render.film_transparent = True
    render.image_settings.file_format = 'WEBP'
    render.image_settings.color_mode = 'RGBA'
    render.image_settings.quality = 97
    render.resolution_percentage = 100
    render.resolution_x, render.resolution_y = 1050, 420

    bpy.ops.object.camera_add(location=(.002, -.96, .305))
    scene.camera = bpy.context.object
    scene.camera.rotation_euler = (radians(72.5), 0, 0)
    scene.camera.data.type = 'ORTHO'
    scene.camera.data.ortho_scale = .328

    def softbox(x, y, z, w, h, power, tint=(1, 1, 1)):
        bpy.ops.object.light_add(type='AREA', location=Vector((x, y, z))*.001)
        obj = bpy.context.object
        obj.rotation_euler = (-obj.location).to_track_quat('-Z', 'Y').to_euler()
        obj.data.shape = 'RECTANGLE'
        obj.data.size, obj.data.size_y = w*.001, h*.001
        obj.data.energy, obj.data.color = power, tint

    softbox(-50, -310, 370, 560, 110, .92, (.94, .97, 1))
    softbox(-300, -120, 175, 105, 240, .28, (.93, .90, 1))
    softbox(5, 260, 115, 450, 55, .77, (.84, .92, 1))
    softbox(290, -175, 225, 60, 170, .5, (1, .94, .84))
    softbox(0, -260, -115, 500, 27, .17, (1, .84, .72))


def render(output, name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    studio(scene)
    props = set(scene.objects)
    silicone, colour, rim, accent = COLORS[name]
    steel = metal('Stainless', '#d7daeb', .23)
    black = metal('Anodised grip', '#25212c', .34, .42)
    base = metal('Enamel', colour, .26, .62)
    trim = metal('Trim', rim, .24)
    inlay = metal('Inlay', accent, .22, .4)
    adapter, handle = tube(name, silicone, base, trim, inlay)
    if name == 'standard':
        # 標準は短い銀の口金だけ。
        origin, direction = handle
        handle = (origin + 23*direction, direction)
    before = set(scene.objects)
    connector(steel, base, trim, inlay)
    place(before, *adapter)
    before = set(scene.objects)
    grip(steel, black)
    sleeve(name, base, trim, inlay)
    place(before, *handle)
    for obj in set(scene.objects)-props:
        obj.matrix_world = Matrix.Scale(.001, 4) @ obj.matrix_world
    scene.render.filepath = str(output / (name + '.webp'))
    bpy.ops.render.render(write_still=True)


args = sys.argv[sys.argv.index('--')+1:]
for key in args[1:] or COLORS:
    render(Path(args[0]).resolve(), key)
