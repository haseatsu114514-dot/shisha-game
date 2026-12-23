"""調整の炭（care-coals）。実寸の炭を、置く器に合わせた置き方のまま1個ずつ描く。
キューブ＝25mm角、フラット＝25×25×15mm。フラットは薄い面を下にして立て、壁に沿って並べる。
壺の炭は、剛体の落下で転がして止まった姿を使う（sim_pot が決め、poses.json に残す）。
カメラと明かりは炭壺（pot.py）・台の俯瞰（asset_sources/blender-rigs/heat.py）と同じ、水平から32度の正射影。
使い方: python coals.py <組> [サンプル数]（組＝LAYOUTS の名前。OUT=出力フォルダ PX=1個の絵の大きさ T=スレッド）
  python coals.py sim <cube3|cube4|flat4> <種の始め> <数> で壺の中の姿を決め直す（いちばん良い poses-*.json を poses.json へ写す）
"""
import sys, math, random, os, json
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from common import *  # noqa: E402,F403
from mathutils import Euler, Matrix, Quaternion

CELL = 4.6                      # 1個の絵が写す幅（cm）
SIZE = {'cube': (2.5, 2.5, 2.5), 'flat': (2.5, 1.5, 2.5)}   # 立てたフラットは奥行き1.5cm
ROUND = .22                     # 焼けて丸くなった角
rad = math.radians

def ring(n, d, turn, wob):      # 中心から d に、広い面を壁へ向けて並べる
    out = []
    for i in range(n):
        a = rad(turn+360*i/n); out.append((d*math.cos(a), d*math.sin(a), math.degrees(a)-90+wob[i]))
    return out
def snug(s, turn, wob):         # 3個の四角がいちばん小さい円に収まる並び: 2個を並べ、1個を向かいの真ん中へ
    out = []
    for i, (x, y) in enumerate(((-.5*s, .3125*s), (.5*s, .3125*s), (0, -.6875*s))):
        a = rad(turn); out.append((x*math.cos(a)-y*math.sin(a), x*math.sin(a)+y*math.cos(a), turn+wob[i]))
    return out
# (x, y, 向き)。ゲーム側（care-coals.js）の並びと同じ値
LAYOUTS = {
    'cube-snug3': ('cube', snug(2.53, 17, (1.5, -2, 2.5))),
    'cube-ring3': ('cube', ring(3, 2.35, 31, (4, -5, 3))),
    'cube-ring4': ('cube', ring(4, 2.38, 37, (3, -4, 5, -2))),
    'flat-ring3': ('flat', ring(3, 2.02, 25, (3, -4, 2))),
    'flat-ring4': ('flat', ring(4, 2.08, 33, (2, -3, 3, -2))),
}

def coal_mesh(kind, m, shrink=1, seed=0):
    x, y, z = (q*shrink for q in SIZE[kind])
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (x, y, z); bpy.ops.object.transform_apply(scale=True)
    b = o.modifiers.new('角', 'BEVEL'); b.width = ROUND; b.segments = 5; b.limit_method = 'NONE'
    r = o.modifiers.new('細分', 'SUBSURF'); r.subdivision_type = 'SIMPLE'; r.levels = r.render_levels = 5
    for scale, strength in ((1.1, .11), (.28, .045)):
        t = bpy.data.textures.new('肌', 'CLOUDS'); t.noise_scale = scale; t.noise_depth = 5
        d = o.modifiers.new('肌', 'DISPLACE'); d.texture = t; d.strength = strength; d.mid_level = .5; d.texture_coords = 'OBJECT'
        e = bpy.data.objects.new('肌の基準', None); e.location = (seed*7.3, seed*3.1, scale*11); bpy.context.collection.objects.link(e); d.texture_coords_object = e
    o.data.materials.append(m); o.data.shade_smooth(); return o

def N(t, kind, **props):
    n = t.nodes.new(kind)
    for k, v in props.items(): setattr(n, k, v)
    return n
def noise(t, vec, scale, detail=8, rough=.6, dist=0):
    n = N(t, 'ShaderNodeTexNoise'); t.links.new(vec, n.inputs['Vector'])
    for k, v in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', dist)): n.inputs[k].default_value = v
    return n.outputs['Fac']
def ramp(t, fac, *stops):
    n = N(t, 'ShaderNodeValToRGB'); r = n.color_ramp
    while len(r.elements) < len(stops): r.elements.new(.5)
    for e, (p, c) in zip(r.elements, stops): e.position = p; e.color = (*c, 1) if len(c) == 3 else c
    t.links.new(fac, n.inputs[0]); return n.outputs[0]
def math_(t, op, a, b, clamp=False):
    n = N(t, 'ShaderNodeMath', operation=op); n.use_clamp = clamp
    for i, q in enumerate((a, b)):
        if isinstance(q, (int, float)): n.inputs[i].default_value = q
        else: t.links.new(q, n.inputs[i])
    return n.outputs[0]

def ember(name, heat, seed):
    """灰をかぶった熾。灰の薄い所・角・下のほうほど、中の赤が透ける。heat 0=燃え尽き 1=焼きたて 1.5=息を吹いた時"""
    m = mat(name, (.3, .3, .3), 0, .95); t = m.node_tree; p = t.nodes['Principled BSDF']; tc = N(t, 'ShaderNodeTexCoord')
    mp = N(t, 'ShaderNodeMapping'); mp.inputs['Location'].default_value = (seed*5.1, seed*2.7, seed*3.9); t.links.new(tc.outputs['Object'], mp.inputs[0]); o = mp.outputs[0]
    big, mid, fine = noise(t, o, .6, 6, .6, .4), noise(t, o, 2.6, 10, .74, .25), noise(t, o, 17, 6, .8)
    crust = math_(t, 'ADD', math_(t, 'MULTIPLY', big, .36), math_(t, 'ADD', math_(t, 'MULTIPLY', mid, .34), math_(t, 'MULTIPLY', fine, .30)))
    sepg = N(t, 'ShaderNodeSeparateXYZ'); t.links.new(N(t, 'ShaderNodeNewGeometry').outputs['Normal'], sepg.inputs[0]); up = math_(t, 'MAXIMUM', sepg.outputs['Z'], 0)
    ash = math_(t, 'ADD', crust, math_(t, 'MULTIPLY', up, .07 if heat else .03))
    pale = 1 if heat else .8
    t.links.new(ramp(t, ash, (.41, (.016, .012, .011)), (.47, (.085*pale, .072*pale, .066*pale)), (.525, (.27*pale, .25*pale, .235*pale)), (.60, (.62*pale, .59*pale, .565*pale))), p.inputs['Base Color'])
    b1 = N(t, 'ShaderNodeBump'); b1.inputs['Strength'].default_value = .7; b1.inputs['Distance'].default_value = .07; t.links.new(crust, b1.inputs['Height'])
    b2 = N(t, 'ShaderNodeBump'); b2.inputs['Strength'].default_value = .6; b2.inputs['Distance'].default_value = .02; t.links.new(noise(t, o, 26, 6, .8), b2.inputs['Height']); t.links.new(b1.outputs[0], b2.inputs['Normal']); t.links.new(b2.outputs[0], p.inputs['Normal'])
    # 赤く見える所: 灰の薄い所（crust が低い）＋下のほう。上の面は灰が厚い
    pos = N(t, 'ShaderNodeSeparateXYZ'); geo = N(t, 'ShaderNodeNewGeometry'); t.links.new(geo.outputs['Position'], pos.inputs[0])
    low = N(t, 'ShaderNodeMapRange'); low.inputs['From Min'].default_value = 2.5; low.inputs['From Max'].default_value = -.1; t.links.new(pos.outputs['Z'], low.inputs[0])
    if heat:
        glow = math_(t, 'SUBTRACT', math_(t, 'ADD', math_(t, 'MULTIPLY', low.outputs[0], .115), .485 + .07*(heat-1)), math_(t, 'ADD', crust, math_(t, 'MULTIPLY', up, .055)))
        hot = N(t, 'ShaderNodeMapRange'); hot.inputs['From Min'].default_value = -.035; hot.inputs['From Max'].default_value = .16; t.links.new(glow, hot.inputs[0])
        t.links.new(ramp(t, hot.outputs[0], (0, (0, 0, 0)), (.20, (.17, .006, .001)), (.42, (.62, .035, .003)), (.68, (.95, .105, .008)), (1, (1, .30, .030))), p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value = 1.0+.25*(heat-1)
    else:   # 燃え尽きた炭は、いちばん深い割れ目だけ暗く赤い
        hot = N(t, 'ShaderNodeMapRange'); hot.inputs['From Min'].default_value = .435; hot.inputs['From Max'].default_value = .38; t.links.new(crust, hot.inputs[0])
        t.links.new(ramp(t, hot.outputs[0], (0, (0, 0, 0)), (1, (.55, .035, .004))), p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = .8
    return m

def sim_pot():
    """炭を1個ずつ落として、壺の灰の上で止まった姿を決める。壺の寸法は pot.py（内側の半径 4.1cm・灰の面が 0）。"""
    kind, first, count = sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
    total = 3 if kind.endswith('3') else 4
    if True:
        best = None
        for seed in range(first, first+count):
            random.seed(seed); s = reset(64, 64, 1); s.frame_start, s.frame_end = 1, 110; bpy.ops.rigidbody.world_add()
            s.rigidbody_world.substeps_per_frame = 40; s.rigidbody_world.solver_iterations = 25; s.gravity = (0, 0, -40); s.rigidbody_world.point_cache.frame_end = 110
            m = mat('x', (1, 1, 1))
            bowl = lathe('壺', [(0, 0), (3.2, .02), (3.8, .14), (4.06, .36), (4.17, .9), (4.21, 1.8), (4.3, 9)], m, 48)
            bpy.context.view_layer.objects.active = bowl; bpy.ops.rigidbody.object_add(type='PASSIVE'); bowl.rigid_body.collision_shape = 'MESH'; bowl.rigid_body.friction = .9; bowl.rigid_body.collision_margin = .01
            bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -1)); o = bpy.context.object; o.scale = (12, 12, 2); bpy.ops.object.transform_apply(scale=True, location=False); bpy.ops.rigidbody.object_add(type='PASSIVE'); o.rigid_body.collision_shape = 'BOX'; o.rigid_body.friction = .9; o.rigid_body.collision_margin = .01
            obs = []
            for i in range(total):
                a = rad(360/total*i+random.uniform(-25, 25)); x, y, z = SIZE['cube'] if kind[:4] == 'cube' else (2.5, 2.5, 1.5)
                bpy.ops.mesh.primitive_cube_add(size=1, location=(1.95*math.cos(a), 1.95*math.sin(a), 1.9+i*2.4), rotation=[random.uniform(-.7, .7), random.uniform(-.7, .7), random.uniform(0, 6)])
                o = bpy.context.object; o.scale = (x, y, z); bpy.ops.object.transform_apply(scale=True, location=False, rotation=False); bpy.ops.rigidbody.object_add(); r = o.rigid_body
                r.collision_shape = 'BOX'; r.friction = .85; r.restitution = 0; r.mass = .02; r.linear_damping = .2; r.angular_damping = .3; r.collision_margin = .01; obs.append(o)
            for f in range(1, 111): s.frame_set(f)
            dg = bpy.context.evaluated_depsgraph_get(); ms = [o.evaluated_get(dg).matrix_world.copy() for o in obs]
            zs = [q.translation.z for q in ms]; ups = [max(abs((q.to_3x3() @ Vector(v)).z) for v in ((1, 0, 0), (0, 1, 0), (0, 0, 1))) for q in ms]
            gap = min((ms[a].translation-ms[b].translation).length for a in range(total) for b in range(a))
            # 1段に収まり、1〜2個だけ壁か隣へ寄りかかり、カメラから見て重なりの少ない姿を選ぶ
            eye = [Vector((q.translation.x, q.translation.y*math.sin(rad(32))+q.translation.z*math.cos(rad(32)))) for q in ms]
            apart = min((eye[a]-eye[b]).length for a in range(total) for b in range(a))
            lean = sum(u < .985 for u in ups); score = -max(zs)*2 - abs(lean-2)*.8 + gap*.4 + min(apart, 2.4)*2.5 + sum(u for u in ups)*.6
            if min(zs) < .6 or max(math.hypot(q.translation.x, q.translation.y) for q in ms) > 3.4: continue
            if best is None or score > best[0]: best = (score, seed, ms, [round(z, 2) for z in zs], [round(u, 2) for u in ups], round(apart, 2))
        print(kind, 'seed', best[1], 'score', round(best[0], 2), 'z', best[3], 'up', best[4], 'apart', best[5]); (HERE/f'poses-{kind}-{first}.json').write_text(json.dumps([best[0], [[list(r) for r in q] for q in best[2]]]))

def scene_poses(name):
    if name.endswith('-pot'):
        key, kind = name[:-4], name[:4]; fix = Matrix.Rotation(rad(90), 4, 'X') if kind == 'flat' else Matrix()   # 落とす時は寝かせた形、描く形は立てた形
        return kind, [Matrix(q) @ fix for q in json.loads((HERE/'poses.json').read_text())[key]]
    kind, spots = LAYOUTS[name]
    return kind, [Matrix.Translation((x, y, SIZE[kind][2]/2)) @ Matrix.Rotation(rad(a), 4, 'Z') for x, y, a in spots]

def draw(name, samples):
    px, out = int(os.getenv('PX', '300')), Path(os.getenv('OUT') or HERE/'cells'); out.mkdir(exist_ok=True)
    kind, poses = scene_poses(name)
    for look, heat, shrink in (('old', 0, .86), ('new', 1, 1), ('hot', 1.55, 1)):
        s = reset(px, px, samples); s.render.threads = int(os.getenv('T', '2')); s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; world((.30, .26, .30), .55)
        floor = mat('受け', (.20, .19, .18), .2, .6); bpy.ops.mesh.primitive_plane_add(size=9.5); fl = bpy.context.object; fl.data.materials.append(floor); fl.visible_camera = False
        obs = []
        for i, q in enumerate(poses):
            o = coal_mesh(kind, ember(f'炭{i}', heat, i+1), shrink, i+1); drop = SIZE[kind][2]*(1-shrink)/2 if not name.endswith('-pot') else .12*(shrink < 1)
            o.matrix_world = Matrix.Translation((0, 0, -drop)) @ q; obs.append(o)
        area((-9, 10, 13), (0, 0, 1), 7, 900, (1, .82, .64), 3); area((12, 8, 9), (0, 0, 1), 6, 520, (.52, .42, 1), 3)
        area((-5, -13, 7), (0, 0, 1), 7, 820, (1, .76, .56), 2); area((9, -11, 5), (0, 0, 1), 5, 300, (.60, .48, 1), 1.5)
        e = rad(32); cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = CELL; c = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(c); s.camera = c; c.rotation_euler = (rad(90)-e, 0, 0)
        for i, (o, q) in enumerate(zip(obs, poses)):
            for other in obs: other.visible_camera = other is o
            c.location = q.translation + Vector((0, -40*math.cos(e), 40*math.sin(e)))
            render(str(out/f'{name}-{look}-{i}.png'))

if __name__ == '__main__':
    if sys.argv[1] == 'sim': sim_pot()
    else: draw(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 48)
