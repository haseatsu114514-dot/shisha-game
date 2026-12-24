"""平板を切り抜いたトング用の部品。形状は mm、柄の折り返しを原点に右向きで設計する。"""
from math import atan2, cos, pi, sin, tau

import bpy


def rgba(color):
    def linear(c):
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return [linear(int(color[i:i+2], 16) / 255) for i in (1, 3, 5)] + [1]


def metal(name, hexcolor, rough=.27, metallic=.86):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = rgba(hexcolor)
    bs = mat.node_tree.nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = mat.diffuse_color
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metallic
    return mat


def spectrum(name, stops, rough=.23, tilt=0):
    """アーム全体で連続する陽極酸化チタンの発色。"""
    mat = metal(name, stops[0][1], rough, .82)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    pos = nodes.new("ShaderNodeTexCoord")
    dot = nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = (1/230, tilt/230, 0)
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = 'EASE'
    elements = ramp.color_ramp.elements
    elements.remove(elements[1])
    for i, (t, color) in enumerate(stops):
        step = elements.new(t) if i else elements[0]
        step.position, step.color = t, rgba(color)
    links.new(pos.outputs['Object'], dot.inputs[0])
    links.new(dot.outputs["Value"], ramp.inputs["Fac"])
    links.new(ramp.outputs[0], nodes["Principled BSDF"].inputs["Base Color"])
    return mat


def oval(x, y, rx, ry, n=48):
    return [(x + rx*cos(tau*i/n), y + ry*sin(tau*i/n)) for i in range(n)]


def circle(x, y, r, n=48):
    return oval(x, y, r, r, n)


def slot(x1, y1, x2, y2, r):
    angle = atan2(y2-y1, x2-x1)
    return [(x+r*cos(a), y+r*sin(a)) for x, y, start in
            [(x1, y1, angle+pi/2), (x2, y2, angle-pi/2)]
            for a in (start+pi*j/16 for j in range(17))]


def path(start, *segments):
    """直線とベジェ曲線をつなぐ。"""
    pts = [start]
    for segment in segments:
        if len(segment) == 2:
            pts.append(segment)
            continue
        x, y = pts[-1]
        a, b, c, d, e, f = segment
        for j in range(1, 17):
            t = j / 16
            u = 1-t
            pts.append((x*u**3 + 3*a*u*u*t + 3*c*u*t*t + e*t**3,
                        y*u**3 + 3*b*u*u*t + 3*d*u*t*t + f*t**3))
    if pts[-1] == start:
        pts.pop()
    return pts


def mount(data, mat):
    obj = bpy.data.objects.new(mat.name, data)
    data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj


def stroke(curve, points, z, loop):
    s = curve.splines.new("POLY")
    s.points.add(len(points)-1)
    for pt, (x, y) in zip(s.points, points):
        pt.co = (x, y, z, 1)
    s.use_cyclic_u = loop


def plate(points, mat, holes=(), z=0, thick=2.4, bevel=.4):
    curve = bpy.data.curves.new("Cut steel", "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = 'BOTH'
    curve.bevel_depth = min(thick * .45, bevel)
    curve.bevel_resolution = 3
    curve.extrude = thick/2 - curve.bevel_depth
    for polygon in [points, *holes]:
        stroke(curve, polygon, 0, True)
    obj = mount(curve, mat)
    obj.location.z = z
    return obj


def line(points, mat, z=1.3, r=.18, loop=False):
    curve = bpy.data.curves.new("Inlay", "CURVE")
    curve.dimensions = '3D'
    curve.bevel_depth = r
    curve.bevel_resolution = 3
    curve.use_fill_caps = True
    stroke(curve, points, z, loop)
    return mount(curve, mat)


def gem(x, y, rx, ry, mat, rim, z=1.3, n=8):
    """彫り留めと、上面にテーブルのあるカット石。"""
    plate(oval(x,y,rx+.76,ry+.76,n), rim, z=z+.18, thick=.66, bevel=.23)
    verts, faces = [], []
    for scale, h, offset in [(1,.46,0), (.78,1.19,.5), (.55,1.84,0)]:
        for i in range(n):
            a = (i+offset)*tau/n
            verts.append((x+rx*scale*cos(a), y+ry*scale*sin(a), z+h))
    for i in range(n):
        j = (i+1) % n
        faces.extend([(i,j,i+n), (j,j+n,i+n), (i+n,j+n,j+2*n), (i+n,j+2*n,i+2*n)])
    faces.append(tuple(range(2*n,3*n)))
    mesh = bpy.data.meshes.new("Rose cut")
    mesh.from_pydata(verts, [], faces)
    mount(mesh, mat)


def teeth(x, y, count=10, pitch=3.2, depth=1.65):
    return [(x - (i+f)*pitch, y+h) for i in range(count)
            for f, h in [(0, 0), (.55, depth), (.83, 0)]]
