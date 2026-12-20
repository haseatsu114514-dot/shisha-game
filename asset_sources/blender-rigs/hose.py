"""吸い出しの立ち絵 craft-pull-hajime.webp と craft-pull-hajime-exhale.webp の黒ホースと黒・銀のハンドル。
docs/shisha_reference.md §4。台、炭、HMD、構図は render.py の各完成品に従う。
右ポートから背面を通って手前に一本。チップなし。held_ ではハジメの手元へ左に抜ける。
"""
from mathutils import Vector
from render import cable, finish, grain, lathe, mount


def satin(label, tone, rough, metal=0):
    mat = finish(label, tone, metal, rough)
    bs = mat.node_tree.nodes["Principled BSDF"]
    bs.inputs["Coat Weight"].default_value = .018
    bs.inputs["Specular IOR Level"].default_value = .32 if not metal else .5
    return mat


def hose_and_handle(h, *, classic, held=False):
    # The same black set travels with Hajime, irrespective of the stem's finish.
    rubber = satin("黒シリコン", "1b181d", .56)
    grain(rubber, 13, .18, .018)
    tube = cable(
        "Hose",
        [
            (4.31, -1.71, h + 9.35) if classic else (4.77, -1.58, h + 4.56),
            (8.3, -3, h + 12.4) if classic else (8.7, -3, h + 7),
            (14.2, -2, h + 10.7) if classic else (13.4, -2, h + 7.4),
            (17.1, 1, h + 3),
            (15, 5, min(h / 2, 10)),
            (8, 11, 2),
            (-9, 11, .83),
            (-16, 4, .83),
            (-18, -8, .83),
            *([(-22, -12, .83), (-27, -16, 1)] if held else [(-15, -13.6, .83), (-9, -16.3, 1)]),
        ],
        .83, rubber, True,
    )
    points = tube.data.splines[0].bezier_points
    # Curves with automatic tangents can dip below both neighbouring points.
    # Keep the centreline at least one hose radius above the floor.
    radius = tube.data.bevel_depth
    for point in points:
        if point.handle_left.z < radius:
            point.handle_left_type = "FREE"
            point.handle_left.z = radius
        if point.handle_right.z < radius:
            point.handle_right_type = "FREE"
            point.handle_right.z = radius
    # Leave the ferrule along its axis, then relax into the hanging curve.
    start, end = points[0], points[-1]
    start.handle_right_type = "FREE"
    axis = (.69, -.25, .68) if classic else (.81, -.31, .54)
    start.handle_right = start.co + 2.1 * Vector(axis)
    if classic:
        start.radius = .86
    if held:
        return

    # A 20 cm rigid handle matching the portrait, including both silver sleeves.
    axis = Vector((1, -.19, 0)).normalized()
    origin = end.co - .18 * axis
    end.handle_left_type = "FREE"
    end.handle_left = end.co - 1.8 * axis
    handle(origin, axis)


def handle(origin, axis, *, detail=False):
    """One rigid assembly from the hose adapter to the lip, along a unit axis."""
    black = satin("黒アルマイト", "242127", .32 if detail else .40, .38)
    grain(black, 9, .13, .014)
    silver = satin("ヘアライン仕上げ", "d8d4d5", .22 if detail else .34, .89)
    grain(silver, 4, .14, .021, stretch=(1, 1, 6))

    def turn(label, profile, material):
        mount(lathe(label, profile, material), origin, axis)

    turn("Hose adapter", [
        (0, .79), (0, .89), (.045, .94), (.13, .96), (1.52, .96),
        (1.64, .94), (1.71, .90), (1.71, .80),
    ], silver)
    turn("Grip", [
        (1.62, .83), (1.7, .96), (1.82, 1), (2.13, 1),
        (11.95, .88), (12.53, .865), (12.62, .84), (12.67, .78),
    ], black)
    turn("Silver shaft", [
        (12.58, .74), (12.66, .82), (12.73, .835), (16.49, .75),
        (16.57, .73), (16.62, .675),
    ], silver)
    # The rounded black lip folds inwards around a real recessed bore.
    turn("Mouthpiece", [
        (16.56, .645), (16.63, .73), (16.74, .74), (19.8, .595),
        (19.94, .57), (20, .51), (20, .395), (19.95, .355),
        (19.82, .34), (16.55, .34), (16.55, .01),
    ], black)
