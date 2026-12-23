"""調整の炭入れ（care-carrier.webp）。黒い鋳鉄の浅い鉢に灰を敷き、熾を散らす。焼きたての炭はゲーム側で1個ずつ載せる。
カメラは調整の台の俯瞰（asset_sources/blender-rigs/heat.py）と同じ、水平から32度の正射影。横17.2cmぶんを1376pxで写す。
使い方: python carrier.py [サンプル数] （OUT=出力 T=スレッド SCALE=倍率）。本番は96サンプル。
出力の carrier_raw.png を Pillow で quality=90, method=6 の webp にして remake/img/ui/vertical-craft/care-carrier.webp へ置く。
"""
import sys, math, random, os
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from common import *  # noqa: E402,F403
W, H, SPAN = 1376, 456, 17.2
SCALE = float(os.getenv("SCALE", "1"))
s = reset(int(W*SCALE), int(H*SCALE), int(sys.argv[1]) if len(sys.argv) > 1 else 32, True)
s.render.threads = int(os.getenv("T", "2"))
world((.035, .03, .055), .7)
s.view_settings.view_transform = 'Filmic'; s.view_settings.look = 'High Contrast'
N = lambda t, kind, **kw: [n := t.nodes.new(kind), [setattr(n, k, v) for k, v in kw.items()]][0]
def surface(m, lumps, fine):
    """鋳肌: 大きなうねりと細かいざらつき。"""
    t = m.node_tree; p = t.nodes['Principled BSDF']; c = N(t, 'ShaderNodeTexCoord'); prev = None
    for scale, strength, dist, detail in (lumps, fine):
        n = N(t, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        b = N(t, 'ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
        t.links.new(c.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs['Fac'], b.inputs['Height'])
        if prev: t.links.new(prev.outputs['Normal'], b.inputs['Normal'])
        prev = b
    t.links.new(prev.outputs['Normal'], p.inputs['Normal']); return t, p, c
def worn_edges(m, base, bright, rough):
    """使い込んだ鉄: 所々で地金が出る。"""
    t, p, c = surface(m, (1.6, .35, .08, 3), (11, .28, .02, 6))
    n = N(t, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.4; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .7
    r = N(t, 'ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .42; e[0].color = (*base, 1); e[1].position = .66; e[1].color = (*bright, 1)
    t.links.new(c.outputs['Object'], n.inputs['Vector']); t.links.new(n.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], p.inputs['Base Color'])
    rr_ = N(t, 'ShaderNodeMapRange'); rr_.inputs['To Min'].default_value = rough[0]; rr_.inputs['To Max'].default_value = rough[1]; t.links.new(n.outputs['Fac'], rr_.inputs['Value']); t.links.new(rr_.outputs[0], p.inputs['Roughness'])
iron = mat('鉄', (.05, .045, .045), .85, .5); worn_edges(iron, (.045, .038, .038), (.12, .085, .066), (.62, .36))
edge = mat('縁', (.2, .12, .08), .95, .36); worn_edges(edge, (.075, .055, .048), (.62, .33, .16), (.52, .24))
brass = mat('真鍮', (.62, .36, .13), 1, .28); worn_edges(brass, (.30, .16, .06), (.86, .54, .22), (.42, .22))
def rr(a, b, r, n=16): return [(sx*(a-r)+r*math.cos(t), sy*(b-r)+r*math.sin(t)) for q, (sx, sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for t in [math.pi/2*q+math.pi/2*i/n for i in range(n+1)]]
def dense(p, k=26): return [(a[0]+(b[0]-a[0])*i/m, a[1]+(b[1]-a[1])*i/m) for a, b in zip(p, p[1:]+p[:1]) for m in [k if math.dist(a, b) > .6 else 1] for i in range(m)]
def shell(name, loops, m, cap=None):
    v = []
    for a, b, r, z in loops: v += [(x, y, z) for x, y in dense(rr(a, b, r))]
    n = len(v)//len(loops); f = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(len(loops)-1) for i in range(n)]
    if cap: f.append(tuple(range((len(loops)-1)*n, len(loops)*n)))
    return mesh(name, v, f, m)
A, B, R, T = 6.85, 2.72, 1.3, 1.62
shell('外', [(A-.62, B-.56, R-.4, 0), (A-.44, B-.40, R-.25, .06), (A-.30, B-.27, R-.15, .4), (A-.12, B-.11, R-.04, T-.42), (A-.08, B-.07, R, T-.34)], iron)
# 縁: 指で持てる厚みの丸い縁
shell('縁', [(A-.10, B-.09, R, T-.36), (A+.02, B+.02, R, T-.30), (A+.08, B+.08, R, T-.18), (A+.05, B+.05, R, T-.05), (A-.05, B-.05, R-.04, T+.02), (A-.20, B-.20, R-.12, T+.02), (A-.32, B-.32, R-.2, T-.04), (A-.38, B-.38, R-.22, T-.16)], edge)
shell('内', [(A-.38, B-.38, R-.22, T-.16), (A-.50, B-.48, R-.25, .8), (A-.74, B-.70, R-.32, .30)], iron)
# 正面: 煙の印を抜いた真鍮の札と鋲
def plate(x, z, w, h, m, y):
    v = dense(rr(w, h, h*.45, 8), 4); n = len(v)
    return mesh('札', [(x+a, y, z+b) for a, b in v] + [(x+a*.94, y-.05, z+b*.86) for a, b in v], [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)] + [tuple(range(n, 2*n))], m)
front = -(B-.17)
def ball(loc, r, m, squash=.55):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=r, location=loc); o = bpy.context.object; o.scale = (1, squash, 1); o.data.materials.append(m)
    for q in o.data.polygons: q.use_smooth = True
for x in (-5.6, -3.4, 3.4, 5.6): ball((x, front-.03, .74), .125, edge)
plate(0, .74, 1.55, .26, brass, front-.02)
# 左右の耳: 縁の下に留めた輪の取っ手。輪の外側まで絵に入れる
for sx in (-1, 1):
    for y in (-.52, .52): ball((sx*(A-.02), y, T-.46), .22, edge, 1)
    bpy.ops.mesh.primitive_torus_add(major_radius=.82, minor_radius=.14, major_segments=64, minor_segments=16, location=(sx*(A+.72), 0, T-.62), rotation=(0, sx*math.radians(20), 0)); o = bpy.context.object; o.data.materials.append(edge)
    for q in o.data.polygons: q.use_smooth = True
# 灰: 低い所だけ赤い
ash = bpy.data.materials.new('灰'); ash.use_nodes = True; t = ash.node_tree; p = t.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = 1
c = N(t, 'ShaderNodeTexCoord'); n = N(t, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.3; n.inputs['Detail'].default_value = 10; n.inputs['Roughness'].default_value = .74
t.links.new(c.outputs['Object'], n.inputs['Vector'])
col = N(t, 'ShaderNodeValToRGB'); e = col.color_ramp.elements; e[0].position = .36; e[0].color = (.014, .010, .010, 1); e[1].position = .66; e[1].color = (.17, .145, .14, 1)
red = N(t, 'ShaderNodeValToRGB'); e = red.color_ramp.elements; e[0].position = .29; e[0].color = (1, .30, .03, 1); e[1].position = .43; e[1].color = (0, 0, 0, 1); k = e.new(.365); k.color = (.5, .04, .002, 1)
t.links.new(n.outputs['Fac'], col.inputs[0]); t.links.new(n.outputs['Fac'], red.inputs[0]); t.links.new(col.outputs[0], p.inputs['Base Color']); t.links.new(red.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 1.9
b = N(t, 'ShaderNodeBump'); b.inputs['Strength'].default_value = .9; b.inputs['Distance'].default_value = .16; t.links.new(n.outputs['Fac'], b.inputs['Height']); t.links.new(b.outputs['Normal'], p.inputs['Normal'])
random.seed(4); M = 90; v = []; f = []
for j in range(M//2+1):
    for i in range(M+1):
        x, y = (i/M*2-1)*(A-.66), (j/(M//2)*2-1)*(B-.62); v.append((x, y, .36+.05*math.sin(x*2.3+y)+.04*math.cos(y*4.1-x)+random.uniform(-.012, .012)))
for j in range(M//2):
    for i in range(M): q = j*(M+1)+i; f.append((q, q+1, q+M+2, q+M+1))
mesh('灰の面', v, f, ash)
bit = mat('かけら', (.028, .022, .022), 0, .9); surface(bit, (7, .8, .05, 3), (14, .3, .02, 3))
for i in range(46):
    x, y = random.uniform(-A+1, A-1), random.choice([random.uniform(B-1.15, B-.8), random.uniform(-B+.8, -B+1.05), random.uniform(-B+.85, B-.85)]); r = random.uniform(.07, .2)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r, location=(x, y, .42+r*.4), rotation=(random.random()*3, random.random()*3, 0)); o = bpy.context.object; o.scale = (1, random.uniform(.6, 1), random.uniform(.5, .9)); o.data.materials.append(ash if i % 4 == 0 else bit)
for x in (-4.65, -1.55, 1.55, 4.65):
    d = bpy.data.lights.new('炭', 'POINT'); d.energy = 42; d.color = (1, .25, .05); d.shadow_soft_size = .8; o = bpy.data.objects.new('炭', d); o.location = (x, .1, 1.5); bpy.context.collection.objects.link(o)
# 店の明かり: 左奥は暖色、右奥は紫。手前は低い位置の琥珀で、正面の壁と札を見せる
area((-8, 9, 12), (0, 0, 1), 7, 1100, (1, .80, .60), 3); area((11, 8, 8), (0, 0, 1), 6, 1200, (.52, .40, 1), 3)
area((-5, -12, 1.7), (-1, -2, .7), 8, 1900, (1, .70, .46), 1); area((9, -12, 1.7), (3, -2, .7), 6, 1100, (.56, .44, 1), 1); area((-2, -9, 12), (0, -2, 1.6), 9, 420, (1, .78, .58), 2)
e = math.radians(32); cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = SPAN; o = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(o); s.camera = o
o.location = (0, -60*math.cos(e), .8+60*math.sin(e)); o.rotation_euler = (math.radians(90)-e, 0, 0)
render(str(HERE/(os.getenv('OUT') or 'carrier_raw.png')))
