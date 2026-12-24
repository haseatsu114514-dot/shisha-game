"""管の長さと円周に沿って巻く箔。裏側と手前で同じ柄を使う。"""
from bisect import bisect_right
from itertools import accumulate
from math import cos, sin, tau

import bpy
from mathutils import Vector
from mathutils.geometry import interpolate_bezier
from forms import mount, metal


def foil(name, spline, base, trim, inlay):
    points = spline.bezier_points
    centers = [v for a, b in zip(points, points[1:]) for v in
               interpolate_bezier(a.co, a.handle_right, b.handle_left, b.co, 33)[:-1]]
    centers.append(points[-1].co.copy())
    distances = list(accumulate(((a-b).length for a, b in zip(centers, centers[1:])), initial=0))
    up = Vector((0, 0, 1))

    def polar(x, angle, r):
        i = min(len(centers)-2, bisect_right(distances, x)-1)
        t = (x-distances[i])/(distances[i+1]-distances[i])
        mid = centers[i].lerp(centers[i+1], t)
        axis = centers[i+1]-centers[i]
        side = axis.cross(up).normalized()
        return mid + r*(sin(angle)*side.cross(axis).normalized()+cos(angle)*side)

    def strip(center, mat, width, delta=lambda a: 0, r=8.39, a0=0, arc=tau):
        coords = []
        faces = []
        for i in range(65):
            a = a0 + arc*i/64
            x = center + delta(a)
            w = width(i/32-1) if callable(width) else width
            # 曲がり角でも管の中に箔が沈まないよう、長さ方向も分割。
            for j in range(9):
                coords.append(polar(x+w*(j/8-.5), a, r))
                if i and j:
                    k = 9*i+j
                    faces.append((k-10, k-9, k, k-1))
        mesh = bpy.data.meshes.new('Foil')
        mesh.from_pydata(coords, [], faces)
        for f in mesh.polygons:
            f.use_smooth = True
        mount(mesh, mat)

    if name == 'lilac':
        stars = metal('Silver foil', '#f8eaff', .39, .24)
        for x in range(33, int(distances[-1])-10, 79):
            for a in (.33, 2.86):
                for offset, size, angle in [(0, 1, a), (15, .46, a+.45), (29, .25, a-.2), (-15, .22, a-.2)]:
                    strip(x+offset, stars, lambda t: size*14*(1-abs(t))**3,
                          a0=angle-.82*size, arc=1.64*size)
        return
    for x in range(52, int(distances[-1])-20, 137):
        if name == 'azure':
            for i in range(3):
                strip(x+6*i, trim if i == 0 else inlay, 2.8-i*.55, lambda a: 5*cos(3*a))
        elif name == 'ruby':
            strip(x, base, 23)
            for a in (.36, 2.82):
                strip(x, trim, lambda t: 19*(1-abs(t)), r=8.53, a0=a-1, arc=2)
                strip(x, inlay, lambda t: 12*(1-abs(t)), r=8.65, a0=a-.64, arc=1.28)
        elif name == 'aurora':
            for i in range(3):
                strip(x+i*6, trim, 2.7-i*.68, lambda a: 7*cos(a))
        elif name == 'cyan':
            shift = lambda a: 5*sin(a*3)
            strip(x, base, 20, shift)
            for side in (-1, 1):
                strip(x+side*10, trim, 2.5, shift, r=8.53)
            for a in (.28, 2.86):
                strip(x+3.5, inlay, lambda t: 12*(1-t*t)**.5, r=8.54, a0=a-.68, arc=1.36)
                strip(x+3.5, base, lambda t: 7*(1-t*t)**.5, r=8.66, a0=a-.38, arc=.76)
        elif name == 'peach':
            # 白い五弁の桜とこぼれる紅い花びら。花の中心に金箔を置く。
            for a in (.36, 2.82):
                for i in range(5):
                    p = i*tau/5
                    strip(x+4.6*cos(p), inlay, lambda t: 5.5*(1-t*t)**.5,
                          a0=a+.49*sin(p)-.31, arc=.62)
                strip(x, trim, lambda t: 5*(1-t*t)**.5, r=8.52, a0=a-.29, arc=.58)
                for side in (-1, 1):
                    strip(x+side*18, base, lambda t: 6*(1-t*t), lambda angle: 6*sin(angle-a),
                          a0=a+side*.32-.5, arc=1)
        elif name == 'lime':
            strip(x, base, 8)
            strip(x, trim, 2.6, r=8.52)
            for a in (.33, 2.86):
                for side in (-1, 1):
                    strip(x+15, base, lambda t: 10*(1-t*t), lambda angle: side*18*sin(angle-a),
                          a0=a+side*.49-.48, arc=.96)
        elif name == 'gold':
            strip(x, base, 19)
            for side in (-1, 1):
                strip(x+side*12, trim, 2.3)
            for a in (.33, 2.86):
                strip(x, trim, lambda t: 16*(1-t*t)**.5, r=8.52, a0=a-.84, arc=1.68)
                strip(x, base, lambda t: 11*(1-t*t)**.5, r=8.64, a0=a-.56, arc=1.12)
                strip(x, inlay, lambda t: 6*(1-t*t)**.5, r=8.76, a0=a-.32, arc=.64)
        elif name == 'koei':
            strip(x, base, 18)
            strip(x, trim, 3.5, r=8.55)
            for side in (-1, 1):
                strip(x+side*11, inlay, 1.5)
