"""調整の炭壺（care-coal-pot）。炭焼きの工程の炭壺（heat_carrier）と同じ、使い込んだ銅色の壺。灰を敷き、持ち手は後ろへ倒す。
木の台に置き、炭の明かりが灰・壺の内側・台へ落ちる。焼きたての炭はゲーム側で1個ずつ載せる。
カメラは調整の台の俯瞰（asset_sources/blender-rigs/heat.py）と同じ、水平から32度の正射影。横 SPAN cm を W px で写す。
使い方: python pot.py [サンプル数]（OUT=出力 LIT=1 炭の明かりあり・0 なし MASK=1 台を消した切り抜き用 T=スレッド SCALE=倍率）
"""
import sys, math, random, os, json
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from common import *  # noqa: E402,F403
W, H, SPAN = 1376, 760, 14.2
SCALE, LIT, MASK = float(os.getenv("SCALE", "1")), float(os.getenv("LIT", "1")), os.getenv("MASK")
s = reset(int(W*SCALE), int(H*SCALE), int(sys.argv[1]) if len(sys.argv) > 1 else 32, bool(MASK))
s.render.threads = int(os.getenv("T", "4"))
world((.03, .028, .045), .6)
s.view_settings.view_transform = 'Filmic'; s.view_settings.look = 'Medium High Contrast'
def N(t, kind, **kw):
    n = t.nodes.new(kind)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def noise(t, vec, scale, detail=6, rough=.6, dist=0):
    n = N(t, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist
    t.links.new(vec, n.inputs['Vector']); return n.outputs['Fac']
def ramp(t, fac, *stops):
    r = N(t, 'ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (at, col) in zip(e, stops): q.position = at; q.color = (*col, 1)
    t.links.new(fac, r.inputs[0]); return r.outputs[0]
def bump(t, h, strength, dist, prev=None):
    b = N(t, 'ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist; t.links.new(h, b.inputs['Height'])
    if prev: t.links.new(prev, b.inputs['Normal'])
    return b.outputs['Normal']
def scaled(t, vec, sx, sy, sz):
    m = N(t, 'ShaderNodeMapping'); m.inputs['Scale'].default_value = (sx, sy, sz); t.links.new(vec, m.inputs['Vector']); return m.outputs[0]

# 銅と鉄の古色: 黒ずんだ地に、擦れた所だけ赤銅が出る。横の細い挽き目
def patina(name, dark, mid, bright, at=(.36, .56, .74), rough=(.62, .3), rings=0):
    m = mat(name, mid, 1, .45); t = m.node_tree; p = t.nodes['Principled BSDF']; o = N(t, 'ShaderNodeTexCoord').outputs['Object']
    big, fine = noise(t, o, .8, 10, .66, .3), noise(t, o, 7, 8, .7)
    mix = N(t, 'ShaderNodeMath', operation='MULTIPLY_ADD'); t.links.new(fine, mix.inputs[0]); mix.inputs[1].default_value = .32; t.links.new(big, mix.inputs[2])
    off = N(t, 'ShaderNodeMath', operation='SUBTRACT'); t.links.new(mix.outputs[0], off.inputs[0]); off.inputs[1].default_value = .16
    t.links.new(ramp(t, off.outputs[0], (at[0], dark), (at[1], mid), (at[2], bright)), p.inputs['Base Color'])
    r = N(t, 'ShaderNodeMapRange'); r.inputs['From Min'].default_value = at[0]; r.inputs['From Max'].default_value = at[2]; r.inputs['To Min'].default_value = rough[0]; r.inputs['To Max'].default_value = rough[1]
    t.links.new(off.outputs[0], r.inputs['Value']); t.links.new(r.outputs[0], p.inputs['Roughness'])
    n = bump(t, noise(t, o, 2.2, 6), .25, .05)
    n = bump(t, fine, .22, .018, n)
    if rings: n = bump(t, noise(t, scaled(t, o, .02, .02, 1), rings, 3), .25, .03, n)
    t.links.new(n, p.inputs['Normal']); return m
pot = patina('壺', (.030, .018, .014), (.17, .078, .042), (.55, .25, .115), (.32, .50, .70), rings=5)
lip = patina('縁', (.05, .025, .016), (.33, .15, .07), (.74, .39, .19), (.28, .46, .66), (.5, .22))
inside = patina('内側', (.012, .009, .008), (.05, .028, .02), (.19, .085, .045), rings=5)
strap = patina('持ち手', (.03, .017, .012), (.20, .090, .045), (.58, .28, .13), (.32, .52, .7), (.55, .26))

R, FLOOR, TOP = 4.68, 2.1, 3.95   # 縁の半径・灰の面・縁の高さ
lathe('胴', [(0, .22), (2.1, .22), (2.3, .0), (2.66, .0), (2.72, .12), (2.68, .4), (2.75, .52), (3.15, .76), (3.65, 1.2), (4.05, 1.85), (4.28, 2.5), (4.41, 3.1), (4.45, TOP-.42)], pot)
lathe('縁', [(4.43, TOP-.46), (4.58, TOP-.42), (4.67, TOP-.3), (4.69, TOP-.12), (4.63, TOP+.0), (4.5, TOP+.05), (4.35, TOP+.02), (4.27, TOP-.08), (4.24, TOP-.22)], lip)
lathe('胴の帯', [(4.41, 3.11), (4.50, 3.09), (4.53, 3.0), (4.50, 2.91), (4.38, 2.89)], lip)
lathe('内', [(4.25, TOP-.2), (4.21, 3.0), (4.15, 2.4), (3.9, 1.7), (0, 1.6)], inside)
def tube(name, pts, r, m, cyclic=False):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 5; sp = c.splines.new('NURBS'); sp.points.add(len(pts)-1)
    for q, a in zip(sp.points, pts): q.co = (*a, 1)
    sp.use_endpoint_u = not cyclic; sp.use_cyclic_u = cyclic; sp.order_u = 4; sp.resolution_u = 12
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def box(name, loc, size, m, w=.05, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); q = bpy.context.object; q.name = name; q.scale = size; bpy.ops.object.transform_apply(scale=True, location=False, rotation=False); q.data.materials.append(m); return bevel(q, w, 3)
def stud(loc, r, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=r, location=loc); q = bpy.context.object; q.scale = (.55, 1, 1); q.data.materials.append(m)
    for f in q.data.polygons: f.use_smooth = True
# 左右の耳: 縁をまたぐ厚い留め金と鋲。持ち手の帯はここから後ろへ倒れる
HZ, L, tilt = TOP-.5, 6.5, math.radians(3)
for sx in (-1, 1):
    box('留め金', (sx*(R+.06), 0, TOP-.75), (.2, .95, 1.75), strap); box('留め金の爪', (sx*(R-.12), 0, TOP+.09), (.62, .95, .14), strap)
    box('受け', (sx*(R+.27), 0, HZ), (.26, 1.25, .78), strap, .08)
    for z in (HZ, TOP-1.38): stud((sx*(R+(.42 if z == HZ else .18)), 0, z), .17, lip)
# 持ち手: 平たい帯の弓。細い帯を内側にもう1本重ね、上の中ほどは黒い木の握り
def bow(name, half, reach, wide, thick, m, lift=0):
    n = 72; v = []; f = []
    for i in range(n+1):
        a = math.pi*i/n; x = half*math.cos(a); k = abs(math.sin(a))**.82; y = reach*k; nx, ny = math.cos(a)/half, math.sin(a)/reach; q = math.hypot(nx, ny); nx, ny = nx/q, ny/q
        for du, dv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            px, py, pz = x+nx*thick*du/2, y+ny*thick*du/2, wide*dv/2+lift
            v.append((px, py*math.cos(tilt)+pz*math.sin(tilt), HZ-py*math.sin(tilt)+pz*math.cos(tilt)))
    for i in range(n):
        for j in range(4): f.append((i*4+j, i*4+(j+1) % 4, (i+1)*4+(j+1) % 4, (i+1)*4+j))
    f += [(3, 2, 1, 0), (n*4, n*4+1, n*4+2, n*4+3)]
    return bevel(mesh(name, v, f, m, False), .035, 2)
bow('持ち手', R+.36, L, .62, .2, strap); bow('持ち手の内', R+.02, L-.75, .34, .16, strap)
for a in (38, 60, 120, 142):   # 二本の帯をつなぐ桟
    t0 = math.radians(a); k = math.sin(t0)**.82; p0, p1 = ((R+.36)*math.cos(t0), L*k), ((R+.02)*math.cos(t0), (L-.75)*k)
    tube('桟', [(x, y*math.cos(tilt), HZ-y*math.sin(tilt)) for x, y in (p0, ((p0[0]+p1[0])/2, (p0[1]+p1[1])/2), p1)], .1, strap)

# 灰: 壺に厚く敷いた白い灰。炭を置いた所が少しくぼむ
ash = bpy.data.materials.new('灰'); ash.use_nodes = True; t = ash.node_tree; p = t.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = 1; o = N(t, 'ShaderNodeTexCoord').outputs['Object']
grain = noise(t, o, 5.5, 10, .72); t.links.new(ramp(t, grain, (.30, (.045, .040, .038)), (.47, (.19, .175, .165)), (.70, (.50, .48, .46))), p.inputs['Base Color'])
t.links.new(bump(t, grain, .8, .09), p.inputs['Normal'])
M = 150; v = []; f = []; random.seed(5); PIT = [(q[0][3], q[1][3]) for q in json.loads((HERE/'poses.json').read_text())['cube4']]
wave = lambda x, y: (1-.7*min(1, math.hypot(x, y)/4.15)**3)*(.10*math.sin(x*1.3+.6)*math.cos(y*1.7) + .05*math.sin(x*3.1-y*2.3) + .03*math.cos(x*5.3+y*4.1))
for j in range(M+1):
    for i in range(M+1):
        x, y = (i/M*2-1)*4.17, (j/M*2-1)*4.17; d = math.hypot(x, y); k = min(1, 4.15/d) if d else 1; x, y = x*k, y*k
        z = FLOOR+wave(x, y)+.16*max(0, (math.hypot(x, y)-3.0)/1.1)-sum(.07*math.exp(-((x-a)**2+(y-b)**2)/1.7) for a, b in PIT)+random.uniform(-.012, .012); v.append((x, y, z))
for j in range(M):
    for i in range(M): q = j*(M+1)+i; f.append((q, q+1, q+M+2, q+M+1))
mesh('灰の面', v, f, ash)
random.seed(11); crumb = mat('かけら', (.022, .019, .019), 0, .9); pale = mat('白いかけら', (.42, .40, .38), 0, 1)
for i in range(90):
    a, d = random.uniform(0, 2*math.pi), 3.7*math.sqrt(random.random()); r = random.choice([random.uniform(.03, .07)]*4 + [random.uniform(.08, .15)])
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r, location=(d*math.cos(a), d*math.sin(a), FLOOR+.04+r*.5), rotation=[random.random()*3 for _ in range(3)]); q = bpy.context.object
    q.scale = (1, random.uniform(.6, 1), random.uniform(.5, .9)); q.data.materials.append(random.choice([crumb, crumb, pale]))

# 木の台: 濃い胡桃色の板。目地と木目
table = mat('台', (.08, .035, .018), 0, .6); t = table.node_tree; p = t.nodes['Principled BSDF']; o = N(t, 'ShaderNodeTexCoord').outputs['Object']
long = scaled(t, o, .07, 1.15, 1); g1 = noise(t, long, 1.7, 9, .62, 1.3); g2 = noise(t, scaled(t, o, .35, 9, 1), 2.6, 5, .6)
mix = N(t, 'ShaderNodeMath', operation='ADD'); mix.use_clamp = True; half = N(t, 'ShaderNodeMath', operation='MULTIPLY'); half.inputs[1].default_value = .35; t.links.new(g2, half.inputs[0]); t.links.new(g1, mix.inputs[0]); t.links.new(half.outputs[0], mix.inputs[1])
t.links.new(ramp(t, mix.outputs[0], (.48, (.010, .0045, .003)), (.64, (.034, .0145, .008)), (.84, (.080, .037, .019))), p.inputs['Base Color'])
rr = N(t, 'ShaderNodeMapRange'); rr.inputs['To Min'].default_value = .5; rr.inputs['To Max'].default_value = .8; t.links.new(g1, rr.inputs['Value']); t.links.new(rr.outputs[0], p.inputs['Roughness'])
t.links.new(bump(t, mix.outputs[0], .28, .035), p.inputs['Normal'])
for i, y in enumerate((-13.3, -5.9, 1.5, 8.9, 16.3)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(i*7.3-12, y, -.5)); q = bpy.context.object; q.scale = (70, 7.36, 1); bpy.ops.object.transform_apply(scale=True, location=False); q.data.materials.append(table); bevel(q, .07, 3)

if MASK:
    for q in bpy.data.objects:
        if q.data and q.type == 'MESH' and q.data.materials and q.data.materials[0] == table: q.hide_render = True
# 炭の明かり: 載せる4個の足もとから皿と台へ
if LIT:
    for x, y in PIT:
        d = bpy.data.lights.new('炭', 'POINT'); d.energy = 52*LIT; d.color = (1, .21, .035); d.shadow_soft_size = .7; q = bpy.data.objects.new('炭', d); q.location = (x, y, FLOOR+1.15); bpy.context.collection.objects.link(q)
# 店の明かり: 左奥の暖色、右奥の紫、手前の弱い琥珀
area((-9, 10, 13), (0, 0, 1), 7, 1250, (1, .80, .60), 3); area((12, 8, 9), (0, 0, 1), 6, 950, (.52, .42, 1), 3)
area((-5, -13, 5), (0, -3, 2), 7, 1500, (1, .72, .50), 2); area((9, -11, 3), (2, -3, 2), 5, 650, (.60, .48, 1), 1.5); area((0, 3, 16), (0, 0, 4), 5, 260, (1, .9, .8), 5)
e = math.radians(32); cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = SPAN; o = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(o); s.camera = o
AIM = 3.18
o.location = (0, -60*math.cos(e), AIM+60*math.sin(e)); o.rotation_euler = (math.radians(90)-e, 0, 0)
render(str(HERE/(os.getenv('OUT') or 'basket_raw.png')))
