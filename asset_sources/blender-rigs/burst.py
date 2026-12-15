"""アマバースト。二重蓋・鋳物の厚みは実写を参照し、炎の意匠は制作画面と共用する。"""

from math import cos, sin

import bpy
from render import rgb, rim


def handle(parts, label, angle, spread, z, metal, rubber, inset):
    """Two independently mounted flame grips, one on each metal tongue."""
    collection = bpy.context.collection
    parts.rounded_block("つまみの受け金具", (3.72*cos(angle), 3.72*sin(angle), z),
                        (.88, .64, .17), .065, collection, metal, angle)
    grip = parts.flame_grip(label, (4.06*cos(angle), 4.06*sin(angle), z),
                            angle + spread, collection, rubber, inset)
    # Tip the rubber face slightly toward the user, away from the hot dome.
    grip.rotation_euler.x = .19
    grip.scale = (1.23, 1.72, 1.35)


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
    # Let the shutter cross the rounded end, leaving the three tongues
    # of each cutout readable even when the steel reflects the coals.
    parts.flame_vents(cover, collection, phase=.07, width=1.08, depth=1.35)
    parts.flame_vents(shutter, collection, phase=.084, width=1.18, depth=1.44)
    parts.turn("アマバースト｜軸鋲", [
        (.002,2.38),(.18,2.38),(.18,2.69),(.29,2.69),(.31,2.73),(.28,2.79),
        (.21,2.84),(.12,2.87),(.002,2.88),
    ], collection, trim)
    outer, inner = {
        "amaburst_hms": ("b3231a", "ff5330"),
        "amber_amaburst": ("943222", "ffb041"),
        "flare_amaburst": ("5c1420", "ff4621"),
    }[name]
    grip = parts.material("耐熱ゴムの炎", rgb(outer)[:3], 0, .62, .012)
    inset = parts.material("炎の色差し", rgb(inner)[:3], 0, .53, .009)
    handle(parts, "受け皿の炎形グリップ", -.74, -.07, .47, metal, grip, inset)
    handle(parts, "蓋の炎形グリップ", -.29, .42, 1.05, metal, grip, inset)
