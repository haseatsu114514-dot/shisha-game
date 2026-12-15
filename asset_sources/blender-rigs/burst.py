"""アマバーストの二重蓋。オーナーの実写に合わせ、三つの丸窓と一対の葉形グリップを作る。"""

from math import cos, sin

import bpy
from render import cable, rgb, rim


def leaf(parts, angle, z, metal, rubber):
    """The two rubber pull tabs follow the movable lid and fixed pan independently."""
    collection = bpy.context.collection

    def at(r, across=0, rise=0):
        return (r*cos(angle) - across*sin(angle), r*sin(angle) + across*cos(angle), z + rise)

    parts.rounded_block("つまみの受け金具", at(3.72), (.88, .64, .17), .065, collection, metal, angle)
    # Rounded shoulders taper into the leaf tip. The rubber wraps around the tongue.
    edge = [(3.81, 0), (3.84, .36), (3.99, .62), (4.22, .77), (4.50, .82),
            (4.78, .79), (5.06, .67), (5.30, .47), (5.50, .24), (5.68, .06), (5.70, 0)]
    outline = [(x, -y) for x, y in edge] + edge[-2:0:-1]
    vertices, faces = parts.extrude_outline(outline, -.18, .18)
    grip = parts.mesh_object("耐熱ゴムの葉", [at(*p) for p in vertices], faces, collection, rubber)
    parts.round_edges(grip, .095)
    cable("葉脈", [at(4.06, 0, .175), at(5.40, 0, .175)], .031, rubber)
    for r in (4.30, 4.70):
        for side in (-1, 1):
            cable("葉脈", [at(r, 0, .175), at(r + .30, .36*side, .175)], .028, rubber)


def dome(parts, name, metal, trim):
    collection = bpy.context.collection
    pan = parts.turn("アマバースト｜受け皿", [
        (.002,.015),(3.13,.015),(3.29,.045),(3.43,.15),(3.50,.34),(3.50,.61),
        (3.47,.67),(3.33,.67),(3.28,.55),(3.25,.28),(3.16,.19),(.002,.19),
    ], collection, metal)
    parts.perforate(pan, collection, [*parts.flat_holes(2.45, .10, 16, .095, .45),
                                     *parts.flat_holes(1.63, .10, 9, .11, .45, .07),
                                     *parts.flat_holes(.79, .10, 5, .115, .45)])
    lining = parts.material("煤けた合わせ目", rgb("292428")[:3], .54, .48, 0)
    rim(.74, 3.35, .112, lining)
    rim(.61, 3.49, .028, trim)
    cover = parts.turn("アマバースト｜ドーム", [
        (3.31,.815),(3.47,.815),(3.54,.88),(3.56,1.03),(3.53,1.33),(3.43,1.63),
        (3.28,1.91),(3.09,2.13),(2.90,2.29),(2.73,2.39),(2.43,2.48),(1.96,2.57),
        (1.42,2.63),(.89,2.67),(.26,2.69),(.002,2.69),(.002,2.56),(.26,2.56),
        (.89,2.54),(1.42,2.50),(1.96,2.44),(2.43,2.35),(2.73,2.26),
        (2.94,2.10),(3.12,1.89),(3.29,1.55),(3.37,1.19),(3.36,.95),
    ], collection, metal)
    shutter = parts.turn("アマバースト｜回転式の調整板", [
        (.002,2.39),(.89,2.37),(1.42,2.33),(1.96,2.27),(2.43,2.18),(2.75,2.08),
        (2.78,2.18),(2.43,2.29),(1.96,2.38),(1.42,2.44),(.89,2.48),(.002,2.50),
    ], collection, metal)
    # Offset the two sets of holes by ~17° so that a crescent of metal and the
    # actual coals are visible through each opening from above.
    parts.perforate(cover, collection, parts.flat_holes(1.58, 2.51, 3, .965, .95, .098))
    parts.perforate(shutter, collection, parts.flat_holes(1.58, 2.35, 3, .965, .95, .051))
    parts.turn("アマバースト｜軸鋲", [
        (.002,2.38),(.18,2.38),(.18,2.69),(.29,2.69),(.31,2.73),(.28,2.79),
        (.21,2.84),(.12,2.87),(.002,2.88),
    ], collection, trim)
    tone = {"amaburst_hms": "007553", "amber_amaburst": "602620", "flare_amaburst": "2c2022"}[name]
    grip = parts.material("葉形シリコン", rgb(tone)[:3], 0, .64, .012)
    leaf(parts, -1.03, .47, metal, grip)
    leaf(parts, -.55, 1.05, metal, grip)
