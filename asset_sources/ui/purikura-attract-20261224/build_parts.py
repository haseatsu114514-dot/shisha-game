"""待機画面の小物（SVG）: あそびかた4コマ・ヒョウ柄の地紋・タッチする手。
使い方: python build_parts.py <出力フォルダ>"""
import math, random, sys
from parts import n, HEART, SPARK, bear, fluffy, LINE, DEFS

OUT = sys.argv[1]
def save(name, w, h, body, defs=""):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><defs>{defs}</defs>{body}</svg>'
    open(f"{OUT}/{name}.svg", "w").write(svg); print(name, len(svg), "bytes")
def mark(shape, x, y, k, fill, rot=0, edge="#fff", w=14):
    return f'<path d="{shape}" transform="translate({n(x)} {n(y)}) rotate({rot}) scale({k}) translate(-50 -50)" fill="{fill}" stroke="{edge}" stroke-width="{w}" stroke-linejoin="round" paint-order="stroke"/>'
def smooth(pts):
    """点を通るなめらかな閉じた線（Catmull-Rom）"""
    m = len(pts); d = f"M{n(pts[0][0])} {n(pts[0][1])}"
    for i in range(m):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % m], pts[(i + 2) % m]
        d += f"C{n(p1[0] + (p2[0] - p0[0]) / 6)} {n(p1[1] + (p2[1] - p0[1]) / 6)} {n(p2[0] - (p3[0] - p1[0]) / 6)} {n(p2[1] - (p3[1] - p1[1]) / 6)} {n(p2[0])} {n(p2[1])}"
    return d + "Z"

# ── ヒョウ柄（上下左右がつながる 240×240。地は透明で、色は CSS が敷く） ──
rnd = random.Random(6042); T = 240
def ring(cx, cy, r, squash, turn):
    pts = []
    for i in range(9):
        a = turn + 2 * math.pi * i / 9; k = r * rnd.uniform(.86, 1.14)
        pts.append((cx + math.cos(a) * k, cy + math.sin(a) * k * squash))
    return pts
spots, dots = [], []
for cx, cy, r in [(34, 36, 25), (104, 22, 22), (176, 44, 27), (224, 104, 22), (68, 100, 27), (142, 112, 26), (28, 164, 24), (98, 176, 27), (176, 180, 26), (232, 206, 21), (54, 226, 22), (136, 236, 21)]:
    spots.append((smooth(ring(cx, cy, r, rnd.uniform(.72, .9), rnd.uniform(0, 6))), r, rnd.uniform(0, 1), cx, cy))
for cx, cy, r in [(70, 58, 6), (140, 66, 7), (212, 18, 6), (12, 112, 7), (104, 134, 6), (184, 142, 6), (62, 148, 5), (142, 206, 7), (20, 200, 5), (200, 238, 6), (84, 214, 5), (212, 150, 5)]:
    dots.append((smooth(ring(cx, cy, r, .8, rnd.uniform(0, 6))), r, cx, cy))
def tiled(node, cx, cy, reach):
    return "".join(f'<g transform="translate({dx} {dy})">{node}</g>' if dx or dy else node
        for dx in (-T, 0, T) for dy in (-T, 0, T) if -reach < cx + dx < T + reach and -reach < cy + dy < T + reach)
body = ""
for d, r, phase, cx, cy in spots:
    around = 2 * math.pi * r * .92; cut = around / rnd.choice((2, 3))
    body += tiled(f'<path d="{d}" fill="#ff8bc8" stroke="#a80f60" stroke-width="{n(r * .4)}" stroke-dasharray="{n(cut * .72)} {n(cut * .28)}" stroke-dashoffset="{n(cut * phase)}"/>', cx, cy, r * 1.5)
for d, r, cx, cy in dots: body += tiled(f'<path d="{d}" fill="#a80f60" stroke="none"/>', cx, cy, r * 1.4)
save("leopard", T, T, f'<g stroke-linecap="round">{body}</g>')

# ── タッチする手（指先が左上） ──
save("touch", 120, 132, f'<g stroke="{LINE}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">'
  '<path d="M44 84 L24 30 Q20 16 31 12 Q42 9 47 21 L60 55 Q64 45 74 49 Q80 51 82 58 Q88 50 96 55 Q101 58 102 65 Q109 62 113 70 Q119 86 113 104 Q107 122 88 127 L68 130 Q56 131 47 121 L21 96 Q13 86 21 79 Q29 73 38 80Z" fill="#fff"/>'
  '<path d="M60 55 L67 76 M82 58 L87 74 M102 65 L105 77" fill="none" stroke-width="5"/><path d="M30 21q2-3 6-3" fill="none" stroke="#ffc4de" stroke-width="5"/></g>')

# ── あそびかた4コマ（左上は番号の丸が乗るので空ける。200×133。中身は 200×150 で描いて縮める） ──
def step(i, body): save(f"step-{i}", 200, 133, f'<g transform="translate(11 0) scale(.89)">{body}</g>')
def card(x, y, rot, fill, art):
    return f'<g transform="translate({x} {y}) rotate({rot}) scale(.88)"><rect x="-27" y="-34" width="54" height="68" rx="9" fill="{fill}" stroke="#fff" stroke-width="7"/><rect x="-31" y="-38" width="62" height="76" rx="12" fill="none" stroke="{LINE}" stroke-width="3.6"/>{art}</g>'
step(1, bear(100, 60, .92, "white", "open", 0, bowside=1)
  + card(54, 118, -14, "#ffb9dc", mark(HEART, 0, 0, .36, "#ff2f97", 0, "#fff", 10)) + card(100, 124, 0, "#a9dcff", '<path d="M-19 14q-1-13 11-13 4-12 15-7 12-1 12 10 7 2 2 10z" fill="#fff"/>') + card(146, 118, 14, "#ffd860", mark(SPARK, 0, 0, .46, "#fff", 0, "#f59a1c", 7))
  + f'<g stroke="{LINE}" stroke-width="3.6"><path d="{fluffy(77, 143, 15, 13, 13, 1.08)}" fill="#fff1df"/><path d="{fluffy(123, 143, 15, 13, 13, 1.08)}" fill="#fff1df"/></g>')
step(2, bear(100, 82, .98, "pink", "wink", 6, bowside=-1, bowfill="#ffe04a", paws="peace")
  + f'<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M152 14h24q6 0 6 6v24M182 106v24q0 6-6 6h-24M48 136H24q-6 0-6-6v-24" stroke="{LINE}" stroke-width="13"/><path d="M152 14h24q6 0 6 6v24M182 106v24q0 6-6 6h-24M48 136H24q-6 0-6-6v-24" stroke="#fff" stroke-width="6.5"/></g>' + mark(SPARK, 166, 52, .5, "#fff", 0, "#ff4fa8", 9))
step(3, bear(84, 84, .98, "white", "happy", -6, bowside=-1)
  + '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M128 72c-14-24 8-42 22-22 6-24 38-16 30 8-5 16-22 24-34 34" stroke="#fff" stroke-width="17"/><path d="M128 72c-14-24 8-42 22-22 6-24 38-16 30 8-5 16-22 24-34 34" stroke="#17c3e8" stroke-width="9"/></g>'
  + f'<g transform="translate(146 92) rotate(38)" stroke="{LINE}" stroke-width="3.8" stroke-linejoin="round"><path d="M0 0 L-9 17 H9Z" fill="#17c3e8"/><path d="M-11 17 H11 V54 Q11 62 0 62 Q-11 62 -11 54Z" fill="#ff4fa8"/><path d="M-11 25H11" stroke="#ffe04a" stroke-width="7"/><path d="M-11 21H11M-11 29H11" stroke-width="3"/></g>'
  + f'<path d="{fluffy(118, 130, 17, 15, 14, 1.08)}" fill="#fff1df" stroke="{LINE}" stroke-width="3.8"/>')
def frame(x, y, fill, fur, eyes, art):
    return f'<svg x="{x}" y="{y}" width="66" height="54" viewBox="0 0 66 54"><rect width="66" height="54" fill="{fill}"/>{bear(33, 32, .4, fur, eyes)}{art}</svg>'
step(4, f'<g transform="rotate(-7 100 75)"><rect x="60" y="8" width="82" height="130" rx="9" fill="#fff" stroke="{LINE}" stroke-width="4"/>'
  + frame(68, 16, "#ff9ccf", "white", "wink", mark(HEART, 55, 13, .16, "#ff2f97", 12, "#fff", 18)) + frame(68, 76, "#b9a6ff", "pink", "happy", mark(SPARK, 12, 12, .2, "#ffe04a", 0, "#fff", 16)) + "</g>"
  + mark(HEART, 36, 104, .46, "#ff3fa4", -16, LINE, 9) + mark(SPARK, 168, 36, .56, "#ffd857", 0, LINE, 7) + mark(SPARK, 34, 42, .36, "#fff", 0, LINE, 9) + mark(HEART, 170, 108, .34, "#ff8fc7", 14, LINE, 11))

# ── 料金の札（ギザギザの丸） ──
def burst(points, outer, inner): return smooth([(100 + math.cos(math.pi * i / points) * (outer if i % 2 == 0 else inner), 100 + math.sin(math.pi * i / points) * (outer if i % 2 == 0 else inner)) for i in range(points * 2)])
save("price", 200, 200, f'<path d="{burst(16, 97, 86)}" fill="{LINE}"/><path d="{burst(16, 92, 81)}" fill="#fff"/><path d="{burst(16, 83, 73)}" fill="url(#g)"/><circle cx="100" cy="100" r="66" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="7 6"/>',
     '<linearGradient id="g" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fff6b8"/><stop offset=".5" stop-color="#ffd23f"/><stop offset="1" stop-color="#ffa928"/></linearGradient>')
