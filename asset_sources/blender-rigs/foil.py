"""提供の完成品で、陶器とHMDの間に張るアルミ。人物・炎なし。
docs/shisha_reference.md §4、オーナー実写の折り込みを参考にしたアルミ箔。
台・ホース・吸い口・構図は render.py と heads.py、炭は heat.py のHMD内。
"""

from itertools import pairwise
from math import cos, sin, tau
from random import Random

from bowls import BOWLS, SILICONE, SLIM_SCALE, section_for
from render import finish, mesh


def aluminium():
    mat = finish("折り目のあるアルミ箔", "d8dadc", .94, .245)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bs = nodes["Principled BSDF"]
    bs.inputs["Coat Weight"].default_value = 0
    # Fine diagonal crease lines crossing the broader pinches of the mesh.
    uv = nodes.new("ShaderNodeTexCoord")
    uv.location = (-980, 0)
    ridges = nodes.new("ShaderNodeTexVoronoi")
    ridges.location = (-740, 0)
    ridges.feature = "DISTANCE_TO_EDGE"
    ridges.inputs["Scale"].default_value = 4.1
    links.new(uv.outputs["Object"], ridges.inputs["Vector"])
    normal = nodes.new("ShaderNodeBump")
    normal.location = (-390, 0)
    normal.inputs["Strength"].default_value = .32
    normal.inputs["Distance"].default_value = .074
    links.new(ridges.outputs["Distance"], normal.inputs["Height"])
    links.new(normal.outputs["Normal"], bs.inputs["Normal"])
    return mat


def needs_foil(name):
    return BOWLS[name] is not SILICONE


def wrap(name, deep=False):
    """Cover the mouth only on assembled non-silicone bowls. Units in cm.
    The silicone bowls get it (deep) only for the coal swap, when the sleeve is lifted off."""
    if not needs_foil(name) and not deep:
        return
    slim = name == "hagal_80beat"
    # Leave 0.006 cm clearance inside the rolled lip of the Turkish sleeve.
    sleeve = 4.40 * .897 * (SLIM_SCALE if slim else 1) - .006
    profile = section_for(name, name)
    lip, seat = max(profile)
    rng = Random(name)
    phase = rng.uniform(-.24, .24) if deep else rng.uniform(-.76, .76)
    tilt = rng.uniform(-2, 2)
    sides, rows = 216, 42 if deep else 16
    vertices, faces = [], []

    def radius(z):
        for (a, r), (b, s) in pairwise(profile):
            if a <= z < b:
                return r + (s - r) * (z - a) / (b - a)
        return seat

    for j in range(sides):
        a = tau*j/sides
        # A short crimp leaves the stampwork visible. With the deep sleeve,
        # the corners of a larger sheet tuck under the shoulder onto the neck.
        fold = cos(4*(a + .65 + phase) + .34*sin(3*a))
        if deep:
            depth = (3.83 if slim else 4.37) + .65*fold + .23*sin(6*a + tilt)
        else:
            depth = .91 + .54*max(0, fold)**1.75
        depth += .105*sin(8*a + tilt) + .065*cos(21*a + phase) + rng.uniform(-.055, .055)
        # A flat top with a smoothly rolled outer edge.
        column = [(seat*.94, lip+.003), (seat, lip+.003), (seat+.053, lip)]
        for k in range(1, rows+1):
            u = k / rows
            d = depth * u
            z = lip - d
            z += depth / rows * rng.uniform(-.27, .27)
            pleat = .5 + .5*cos(41*a + 2.3*sin(8*a) + 2.7*d + .64*sin(7*d + 19*a))
            crimp = .5 + .5*sin(23*a - 8*d + 1.2*sin(5*a))
            # Steeper folds where the foil gathers around the narrow neck.
            r = radius(z)
            excess = max(0, seat - r)
            lift = .083 + .025*pleat + .041*crimp + .015*rng.random()
            lift += excess * (.036 + .12*pleat + .059*crimp)
            # Leave clearance for the raised flutes on the black clay.
            if name == "obsidian_straight" and z < 6.26:
                lift += .074 * r * min(1, 6.26 - z)
            r += lift
            if deep:
                r = min(r, sleeve)
            column.append((r, z))
        for r, z in column:
            vertices.append((r*sin(a), -r*cos(a), z))
    stride = rows + 3
    for j in range(sides):
        for k in range(stride-1):
            p, q = j*stride+k, ((j+1) % sides)*stride+k
            if rng.random() < .5:
                faces.extend([(p,p+1,q), (p+1,q+1,q)])
            else:
                faces.extend([(p,p+1,q+1), (p,q+1,q)])
    faces.append(tuple(j*stride for j in range(sides)))
    return mesh("アルミ｜引き締めた縁と折り返し", vertices, faces, aluminium(), smooth=False)
