"""着せ替え用の台。形状、場面、再生成手順は SERIES.md を参照。寸法は cm。"""

import os
import sys
from math import cos, pi, radians, sin, tau
from pathlib import Path

import bpy
from mathutils import Matrix

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root))
sys.path.append(str(root.parent / "tong-designs"))
import render as rig
import trays
from hose import hose_and_handle
from water import prepare_opening
from forms import circle, gem, line, oval, path, plate

# 金属、ステム、七宝、ガラス、縁取り
FINISHES = {
    "lilac": ("ebe0ff", "432178", "ae5fff", "9d5afb", "fff1b7"),
    "azure": ("c3e4ff", "112e75", "0877ff", "2687ff", "8df9ff"),
    "ruby": ("ffc16b", "301529", "e40032", "f11748", "ffcf71"),
    "aurora": ("bec1ff", "2c1962", "5dfcda", "5c54ed", "b2fff3"),
    "cyan": ("faca71", "063953", "05c7c9", "02bfbf", "78ffce"),
    "shitsuya": ("525260", "11111c", "8f1325", "393446", "ec9949"),
    "peach": ("ffb69e", "943654", "ff8eaa", "ff829b", "ffdf91"),
    "lime": ("e7ce8a", "285c28", "9abf31", "9dc934", "f8efab"),
    "gold": ("f5b447", "492918", "196aa4", "ea9229", "ffdf72"),
}
H, T = 20, 51  # ポート下端と皿の高さ。特注台と同じ投影を使う。


def star(x, y, size, mat, z=2):
    plate([(x+size*r*cos(a), y+size*1.32*r*sin(a))
           for i in range(8) for a, r in [(i*pi/4, .32 if i % 2 else 1)]],
          mat, z=z, thick=1.5, bevel=.19)


def crest(name, alloy, body, enamel, trim):
    """トングと同じ面取りをした透かし。正面の留め具をローカル座標で造形する。"""
    before = set(bpy.context.scene.objects)
    pearl = rig.finish("Pearl", "fff6f4", .28, .19)
    if name == "lilac":
        moon = path((6, 24), (-22, 19, -23, -14, 9, -16),
                    (-4, -25, -22, -11, -21, 6), (-20, 20, -6, 28, 6, 24))
        plate(moon, alloy, thick=4, bevel=.72)
        line(path((1, 24), (-24, 20, -24, -14, 3, -17)), trim, z=2, r=.52)
        star(4, 4, 9, trim)
        gem(4, 4, 3, 4, enamel, alloy, z=3)
        star(13, 16, 3.1, pearl)
        line([(4, 8), (13, 16)], alloy, z=1, r=.52)
        line([(0, -18), (0, -28)], alloy, z=1, r=.45)
        gem(0, -26, 2.7, 4, enamel, alloy)
    elif name == "azure":
        wave = path((-16, -15), (-9, -1, -7, 17, 8, 17), (21, 17, 20, 0, 10, 3),
                    (15, 6, 10, 11, 6, 7), (-1, 1, 5, -7, 12, -3),
                    (7, -17, -13, -11, -15, -22))
        plate(wave, enamel, thick=3)
        line(wave, alloy, z=1.53, r=.75, loop=True)
        line(path((-12, -10), (-4, 0, -6, 15, 8, 14), (18, 13, 16, 4, 12, 5)),
             trim, z=1.61, r=.82)
        line(path((-16, -19), (-7, -8, 12, -17, 17, 1)), alloy, z=1.6, r=1.1)
        for x, y, r in [(7, 1, 2.3), (-8, 12, 2), (-13, 8, 1), (-5, 18, 1.3)]:
            gem(x, y, r, r, pearl, alloy)
    elif name == "ruby":
        # 両側の爪を外に反らして、王冠と深紅の菱形を重ねる。
        cut = [(0, -24), (-13, -5), (-18, 16), (-9, 8), (0, 24), (9, 8), (18, 16), (13, -5)]
        plate(cut, body, thick=3)
        line(cut, alloy, z=1.6, r=.86, loop=True)
        gem(0, -2, 11.4, 16.4, enamel, trim, z=2, n=4)
        for x, y in [(-18, 16), (0, 24), (18, 16)]:
            gem(x, y, 1.45, 1.7, enamel, alloy, z=2)
        for side in (-1, 1):
            line([(side*12, -2), (0, -23)], alloy, z=2, r=.84)
            line([(side*14, 7), (side*11, -3)], trim, z=3, r=.75)
    elif name == "aurora":
        for i, tint in enumerate(["e745aa", "953efa", "375bff", "1baeff", "04f4dc", "83ff9c", "ffd353"]):
            # 左下の共通の羽軸から右上に伸びる、長さの違う風切羽。
            x, y = -14 + i*4.6, 5 + i*3.5
            vane = path((-10, -24), (x-6, -6, x-9, y-7, x, y),
                        (x-1, y-10, x+5, -7, -10, -24))
            anodized = rig.finish("Titanium", tint, .65, .24)
            plate(vane, anodized, z=.45*i, thick=1.8)
            line(vane[:17], trim, z=.45*i+.91, r=.28)
        line(path((-13, -26), (1, -16, 15, -7, 19, 18)), alloy, z=3.6, r=1.17)
    elif name == "cyan":
        blue = rig.finish("Lapis", "0b319b", .46, .17)
        for i in [-2, 2, -1, 1, 0]:
            a = radians(i*19)
            length = 33-abs(i)*3
            x, y = length*sin(a), length*cos(a)-12
            def fan(u, v):
                return x+u*cos(a)+v*sin(a), y-u*sin(a)+v*cos(a)
            z = 2-abs(i)*1.5
            eye = path((0, -12), fan(-8, -4), (*fan(-10, 5), *fan(-3, 9), *fan(0, 9)),
                       (*fan(3, 9), *fan(10, 5), *fan(8, -4)))
            plate(eye, enamel, z=z)
            line(eye, alloy, z=z+1.25, r=.58, loop=True)
            gem(x, y, 4.25, 5.2, blue, alloy, z=z+1.6)
            gem(x, y-.85, 1.86, 2.36, trim, body, z=z+3.6)
        gem(0, -11, 5.2, 8.2, blue, alloy, z=4)
    elif name == "shitsuya":
        # 朱の下地を鎬の隙間だけに残す。正面には小さな真鍮の割り環。
        for side in (-1, 1):
            cut = [(0, -33), (3*side, -20), (9*side, -8), (11*side, 8),
                   (6*side, 18), (side, 30), (side, 8), (4*side, 0), (side, -9)]
            plate(cut, enamel, thick=3)
            plate([(x+side, y) for x, y in cut], body, z=2, thick=2.2, bevel=.84)
            line([(x+side, y) for x, y in cut[1:5]], alloy, z=3, r=.32)
        line([(5.8*cos(i*.12), 5.8*sin(i*.12)) for i in range(-22, 23)], trim, z=4, r=.62)
        gem(0, 0, 2.2, 4, body, alloy, z=4, n=4)
    elif name == "peach":
        # 中央の切れ込みと、淡い花芯が見える五弁の桜。
        pink = rig.finish("Blush", "ffe4e0", .14, .24)
        for x, y, s, z in [(5, 2, 1, 0), (-8, -11, .57, 4), (-6, 17, .43, 4)]:
            for i in range(5):
                a = i*tau/5 + .12
                petal = path((0, 0), (-6, 3, -13, 19, -2, 17), (0, 14), (2, 17),
                             (13, 19, 6, 3, 0, 0))
                outline = [(x+s*(u*cos(a)+v*sin(a)), y+s*(v*cos(a)-u*sin(a))) for u, v in petal]
                plate(outline, enamel if s == 1 else pink, z=z, thick=2, bevel=.4)
                line(outline, pink if s == 1 else alloy, z=z+1, r=.41, loop=True)
                line([(x, y), (x+8*s*sin(a), y+8*s*cos(a))], trim, z=z+1.4, r=.38)
            gem(x, y, 3*s, 3*s, trim, alloy, z=z+1.4)
    elif name == "lime":
        jade = rig.finish("Jade", "14834a", .32, .22)
        for side, mid in [(1, 3), (-1, -13)]:
            for i, (u, v) in enumerate([(12, 23), (18, 13), (18, -3)]):
                x, y = u*side, v+mid
                blade = path((0, mid), (side*3, mid+14-i*4, x*.7, y+2, x, y),
                             (x*.6, y-7, side*11, mid-5, 0, mid))
                plate(blade, jade if i == 1 else enamel, z=i*1.45)
                line(blade, alloy, z=i*1.45+1.27, r=.32, loop=True)
                line(path((0, mid), (side*9, mid+6-i*3, x*.9, y, x, y)),
                     trim, z=i*1.45+1.31, r=.31)
    elif name == "gold":
        for x, y, r, teeth, z in [(0, 1, 14.7, 14, 0), (8, -16, 7, 8, 4), (-9, 16, 6.3, 8, 4)]:
            wheel = [(x+size*r*cos(a), y+size*r*sin(a)) for i in range(teeth)
                     for offset, size in [(0, 1), (.26, 1), (.35, 1.17), (.85, 1.17), (.93, 1)]
                     for a in [tau*(i+offset)/teeth]]
            plate(wheel, alloy, holes=[circle(x, y, .73*r)], z=z, thick=2.2, bevel=.26)
            line(circle(x, y, .83*r), body, z=z+1.12, r=.32, loop=True)
            for i in range(6):
                a = i*tau/6
                line([(x, y), (x+r*.8*cos(a), y+r*.8*sin(a))], trim, z=z, r=.91)
            gem(x, y, r*.32, r*.32, enamel, trim, z=z+1)
    bpy.context.view_layer.update()
    pose = (Matrix.Translation((0, -1.34, 37.8)) @ Matrix.Rotation(radians(80), 4, "X")
            @ Matrix.Scale(.225, 4))
    for part in set(bpy.context.scene.objects) - before:
        part.matrix_world = pose @ part.matrix_world


def column(name, alloy, body, enamel, trim):
    rig.band(24.68, 1.04, 26.2, alloy, "Core")
    if name == "lime":
        for z in [26, 31.5, 37, 42.5]:
            rig.lathe("Bamboo", [(z, 1.37), (z+.36, 1.54), (z+2.62, 1.26), (z+5.52, 1.41)], enamel)
            rig.rim(z+.41, 1.46, .13, body)
            rig.rim(z+.69, 1.45, .059, alloy)
    elif name in ("aurora", "peach"):
        rig.lathe("Spiral", [(26+i*.25, 1.29) for i in range(91)], body, n=64,
                  flutes=7, depth=.076, twist=-1.92)
        for j in range(3):
            rig.cable("Vine", [(1.42*cos(a), 1.42*sin(a), 27+i*.25)
                      for i in range(87) for a in [i*.084+j*tau/3]], .068, enamel)
    else:
        rig.band(26, 1.29, 22.5, body, "Sleeve", n=16, smooth=False)
        if name == "shitsuya":
            for z in (30.64, 44.42):
                rig.band(z, 1.42, .45, enamel)
        if name == "gold":
            for z in (31, 41.2):
                for i in range(7):
                    rig.rim(z+i*.46, 1.3, .125, alloy)
    for sign in (-1, 1):
        def end(offset):
            return 37.75 + sign * offset
        profile = [(end(d), r) for d, r in [(8.2, 1.26), (9.4, 1.59), (9.6, 1.6),
                   (10.3, 1.4), (11.6, 1.93), (12.25, 2.17), (12.7, 2.17), (13, 1.5)]]
        rig.lathe("Chased cap", profile[::sign], alloy)
        for d, r, w, finish in [(12.44, 2.13, .14, trim), (11.6, 1.89, .21, enamel),
                                (9.4, 1.54, .15, body), (7.7, 1.29, .086, trim)]:
            rig.rim(end(d), r, w, finish)
    crest(name, alloy, body, enamel, trim)


def filigree(name, alloy, body, enamel, trim):
    # 釉の線がねじれたガラスの面に沿うよう、高さに対して半径を補間する。
    wall = [(2.15, 8.6), (2.6, 9.45), (3.45, 10.2), (4.45, 10.67), (5.8, 10.82),
            (7, 10.6), (8.4, 9.9), (9.6, 8.75), (11, 6.8), (12.8, 5.13),
            (14.5, 4.2), (16.5, 3.68), (18.3, 3.55), (20, 3.55)]

    def point(a, z):
        for (z0, r0), (z1, r1) in zip(wall, wall[1:]):
            if z <= z1:
                r = (r0 + (r1-r0)*(z-z0)/(z1-z0))*(1 + .018*cos(16*a-1.22*z)) + .056
                return r*sin(a), -r*cos(a), z

    def stripe(level, width, mat, wave=lambda a: 0):
        rig.cable("Fillet", [point(a, level+wave(a)) for a in (tau*k/288 for k in range(288))],
                  width, mat, loop=True)

    stripe(3.35, .102, alloy)
    stripe(3.8, .055, trim)
    if name == "lilac":
        stripe(6.1, .056, alloy, lambda a: 1.45*cos(5*a))
        for i in range(16):
            a, z, size = i*tau/16, 7+1.25*cos(5*i*tau/16), .72 if i % 2 else 1.38
            points = [point(a+size*r*.081*cos(t), z+size*r*sin(t))
                      for j in range(8) for t, r in [(j*pi/4, .29 if j % 2 else 1)]]
            rig.mesh("Star", [*points, point(a, z)],
                     [(j, (j+1) % 8, 8) for j in range(8)], trim, False)
    elif name == "azure":
        for i in range(4):
            stripe(5.1+i*.88, .145-i*.022, alloy if i != 2 else trim, lambda a: 1.03*cos(6*a+.53*i))
    elif name in ("ruby", "shitsuya"):
        for i in range(12):
            a = tau*i/12
            top = 9.7 if name == "ruby" else 7.15
            w = .22 if name == "ruby" else .12
            for size, mat in [(1, alloy), (.59, enamel)]:
                corners = [(a+x*w*size, 6.2+y*(top-6.2)*size)
                           for x, y in [(0, 1), (.84, 0), (0, -.66), (-.84, 0)]]
                coords = [point(u+(v-u)*t, h+(k-h)*t)
                          for (u, h), (v, k) in zip(corners, corners[1:]+corners[:1])
                          for t in (j/12 for j in range(12))]
                rig.cable("Rosette", coords, .094, mat, loop=True)
        if name == "shitsuya":
            stripe(4.5, .21, body)
            stripe(4.93, .062, enamel)
    elif name == "aurora":
        for i, tint in enumerate(["f672c4", "ad5fff", "6c86ff", "38fff4", "a2ffc1"]):
            mat = rig.finish("Spectrum", tint, .55, .23)
            stripe(5.3+i*.66, .13, mat, lambda a: 1.56*sin(3*a+.27*i))
    elif name == "cyan":
        for i in range(12):
            a = tau*i/12
            for w, h, mat in [(.24, 2.91, alloy), (.147, 1.78, body), (.091, 1.1, trim)]:
                coords = [point(a+w*cos(t)*(.88+.3*sin(t)), 6.63+h*sin(t))
                          for t in (j*tau/56 for j in range(56))]
                rig.cable("Plume", coords, .114, mat, loop=True)
    elif name == "peach":
        for i in range(12):
            a, z = tau*i/12, 6.2 + 1.35*cos(i*pi)
            petals = [point(a+.16*cos(t)*r, z+1.72*sin(t)*r) for t in (tau*j/100 for j in range(100))
                      for r in [.75+.28*cos(5*t+i)]]
            rig.cable("Sakura", petals, .109, trim, loop=True)
            rig.cable("Pollen", [point(a+.037*cos(t), z+.4*sin(t)) for t in (tau*j/24 for j in range(24))],
                      .155, alloy, loop=True)
    elif name == "lime":
        for i in range(13):
            a = tau*i/13
            for side in (-1, 1):
                outline = [point(a+.134*sin(t)+side*.046*sin(2*t), 6.77+2.65*sin(t)+.38*cos(t))
                           for t in (tau*j/56 for j in range(56))]
                rig.cable("Leaf", outline, .082, alloy if side == 1 else body, loop=True)
    elif name == "gold":
        stripe(7.15, .092, alloy)
        stripe(7.52, .051, trim)
        for i in range(60):
            a = tau*i/60
            rig.cable("Tick", [point(a, 7-j*(.29 if i % 5 else .76)) for j in range(4)],
                      .061 if i % 5 else .116, body if i % 5 else trim)
    rig.rim(18.6, 3.58, .13, alloy)
    rig.rim(18.2, 3.58, .075, trim)


def render(name, view, output):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    metal, ink, color, tint, edge = FINISHES[name]
    alloy = rig.finish("Alloy", metal, .91, .24)
    body = rig.finish("Lacquer", ink, .32, .24)
    enamel = rig.finish("Enamel", color, .41, .21)
    trim = rig.finish("Fine gold", edge, .75, .24)
    materials = alloy, body, enamel, trim
    tray = view == "tray"
    water = view == "water"
    bare = view == "bare"
    if tray:
        trays.wear(T, "stand_custom", alloy, body, enamel)
    else:
        rig.bottle("series", H, tint, alloy, body, enamel, open_mouth=water)
        filigree(name, *materials)
    if water:
        prepare_opening(scene, "series", H, tint, alloy, body, enamel)
    else:
        if not tray:
            rig.heart(H, alloy, body, enamel)
        column(name, *materials)
        rig.tray(T, "series", alloy, body, enamel, bare=bare)
        rig.rim(T+.73, 10.45, .095, enamel)
        if tray:
            trays.prepare_closeup(scene, T, "series", alloy, body, enamel)
        else:
            rig.inlay(T, "series", alloy, enamel)
            if bare:
                rig.studio(scene, 58.85, 24, 26.405)
            else:
                hose_and_handle(H, classic=False, held=view == "held")
                rig.fill("series", H)
                rig.studio(scene, 69.7, 69.7*.632, 30.3)
            rig.studio_glints(scene)
    scene.render.resolution_x, scene.render.resolution_y = {
        "water": (540, 800), "tray": (960, 960), "bare": (457, 1120),
    }.get(view, (632, 1000))
    scene.cycles.max_bounces = 2
    scene.cycles.transparent_max_bounces = 6
    scene.cycles.sample_clamp_indirect = 1.35
    scene.render.resolution_percentage = 70 if tray else 80
    scene.render.filepath = str(output / f"{view}_stand_custom_{name}.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    folder, *models = sys.argv[sys.argv.index("--") + 1:]
    destination = Path(folder).resolve()
    destination.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("RIG_SAMPLES", "8")
    for layer in os.getenv("RIG_VIEWS", "bare,served,water,held,tray").split(","):
        for model in models or FINISHES:
            render(model, layer, destination)
