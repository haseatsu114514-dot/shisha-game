"""蜜柑。車体の吸気口を思わせる三連ルーバーと、跳ね上げた橙のフレーム。"""
from forms import plate, line, metal, spectrum, circle, teeth


def orange():
    paint = spectrum("Persimmon candy", [
        (0,"#f93c0e"), (.24,"#ff7108"), (.43,"#ff4100"),
        (.66,"#ff8615"), (.82,"#ff4800"), (1,"#e64109")], tilt=.7)
    graphite = metal("Graphite", "#20202c", .29, .64)
    black = metal("Vent", "#070910", .44, .4)
    ivory = metal("Racing white", "#fff4cd", .24, .48)
    alloy = metal("Alloy", "#808899", .25)
    edge = metal("Amber", "#ffa41c", .22)

    body = [(0,7),(8,7),(14,10),(41,10),(48,7),(74,7),
            (85,14),(116,14),(121,18),(152,18),(162,11),(176,11),
            (190,4),(213,4),(225,1),(230,-4.8),
            *teeth(228,-5,9,2.85,1.7),(199,-5),(195,-3),(177,-3),
            (169,-7),(149,-7),(143,-11),(89,-11),(76,-6),
            (48,-6),(42,-9),(15,-9),(8,-7),(0,-7)]
    grip = [(22,0),(29,5.4),(67,2),(60,-2),(29,-4)]
    windows = [[(93+14*i,-6),(103+14*i,9),(111+14*i,9),(101+14*i,-6)]
               for i in range(3)]
    port = [(158,-2),(170,7.5),(176,7.5),(189,1),(175,1),(169,-2)]
    plate(body, paint, [grip,*windows,port,circle(12,0,3.5)], bevel=.53)
    line(grip, graphite, r=1, loop=True)
    line(port, graphite, r=.73, loop=True)
    line(circle(12,0,4.65), graphite, r=1.1, loop=True)
    line(circle(12,0,3.8), alloy, z=1.88, r=.26, loop=True)
    # 斜めの送風口をひと続きの枠に収める。背面まで抜いてリブの厚みを見せる。
    housing = [(79,-2),(87,11.5),(143,11.5),(149,6),(140,-8.5),(88,-8.5)]
    plate(housing, graphite, windows, z=1.73, thick=1.38, bevel=.45)
    for vent in windows:
        line(vent, black, z=2.41, r=.48, loop=True)
        line(vent[:2], edge, z=2.8, r=.55)
    # サイドスポイラーと、先端までつながる二色のストライプ。
    fairing = [(107,12.5),(125,17.2),(151,17.2),(161,10.2),(166,10.2),
               (145,-5.8),(133,-5.8),(147,12.5)]
    plate(fairing, paint, z=2.48, thick=1.15, bevel=.45)
    plate([(122,15.65),(150,15.65),(154,12.4),(140,-4.1),
           (136,-4.1),(149,13.9)], ivory, z=3.13, thick=.37, bevel=.13)
    line([(158,11.1),(144,-4.3)], graphite, z=3.14, r=1.02)
    plate([(148,-6),(161,3.2),(155,-3),(171,-3),(167,-5.6)],
          graphite, z=1.52, thick=.91, bevel=.3)
    for y in (6,-5):
        line([(19,y),(32,y+.5),(74,y*.63)], ivory, r=.53)
    for i in range(3):
        x = 65+4*i
        line([(x,-3.4),(x+6,5)], graphite, r=.81)
    # 交換式のつかみ部。段付きの外側と銀の刃先で炭を挟む。
    jaw = [(193,-2),(198,3.6),(213,3.6),(224,.55),(229,-4.25),
           (218,-2.1),(197,-2.1)]
    plate(jaw, graphite, z=1.39, thick=.81, bevel=.3)
    plate([(204,-.9),(212,2.3),(222,.3),(225,-1.5),(214,.45)],
          paint, z=1.94, thick=.57, bevel=.21)
    line([(198,-3.2),(219,-3.2),(228,-4.5)], alloy, r=.72)
    for x,y,z in [(88,1,2.5),(172,9.25,1.44),(199,.4,1.9)]:
        plate(circle(x,y,2.9 if x==88 else 1.57,6), alloy, z=z, thick=.85, bevel=.29)
        plate(circle(x,y,1.47 if x==88 else .84,6), black, z=z+.44, thick=.32, bevel=.12)
