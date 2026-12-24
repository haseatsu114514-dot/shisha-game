"""ココタンの独自案。画像生成を使わず、形を座標で描いて SVG と PNG にする。 python3 draw.py"""
import math, subprocess, sys
from pathlib import Path
H = Path(__file__).resolve().parent
INK, COAL, TOP, SIDE = '#1a1412', '#3b3431', '#574d48', '#28221f'
ASH, ASH2, STEEL, STEEL2, HI = '#f1ebe0', '#cfc5b6', '#b4babf', '#747b82', '#eef1f2'
EMB, EMB2, RED, GOLD, GOLD2 = '#ff6a1f', '#ffc24a', '#d8322b', '#e2ac34', '#a8741c'

def bez(p, t):
    a, b, c, d = p; u = 1 - t
    return tuple(u**3*a[i] + 3*u*u*t*b[i] + 3*u*t*t*c[i] + t**3*d[i] for i in (0, 1))
def poly(pts): return 'M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z'
def prof(t, w):  # 腕の幅: 根元→くびれ→広い先
    k = [(0, .62), (.28, .42), (.55, .80), (.74, 1), (.88, .9), (.96, .55), (1, .16)]
    for (a, x), (b, y) in zip(k, k[1:]):
        if t <= b: s = (t-a)/(b-a); s = s*s*(3-2*s); return w*(x+(y-x)*s)
def ear(p, w=46, teeth=5):
    """トングの腕1本。先の約4割に歯、中央に溝。"""
    L, R, mid, N = [], [], [], 240
    for i in range(N+1):
        t = i/N; x, y = bez(p, t); x2, y2 = bez(p, min(1, t+.004)); x1, y1 = bez(p, max(0, t-.004))
        d = math.hypot(x2-x1, y2-y1); nx, ny = -(y2-y1)/d, (x2-x1)/d; h = prof(t, w)
        if t > .56: s = ((t-.56)/.44*teeth) % 1; h += (15*(s/.75) if s < .75 else 15*(1-s)/.25) * min(1, (1.0-t)*7) - 3
        L.append((x+nx*h, y+ny*h)); R.append((x-nx*h, y-ny*h)); mid.append((x, y, nx, ny, prof(t, w)))
    o = poly(L+R[::-1]); sh = [(x+7, y+7) for x, y in L+R[::-1]]
    slot = 'M' + 'L'.join(f'{m[0]:.1f},{m[1]:.1f}' for m in mid[int(N*.58):int(N*.86)])
    hi = 'M' + 'L'.join(f'{m[0]+m[2]*m[4]*.55:.1f},{m[1]+m[3]*m[4]*.55:.1f}' for m in mid[int(N*.05):int(N*.52)])
    return (f'<path d="{poly(sh)}" fill="{STEEL2}" stroke="{INK}" stroke-width="13"/><path d="{o}" fill="{STEEL}" stroke="{INK}" stroke-width="11"/>'
            f'<path d="{hi}" stroke="{HI}" stroke-width="8" fill="none"/><path d="{slot}" stroke="{INK}" stroke-width="19" fill="none"/><path d="{slot}" stroke="#4d5359" stroke-width="9" fill="none"/>')
def ears(cx=505, cy=378, up=None, flop=None):
    up = up or [(cx-34, cy-6), (cx-40, cy-120), (cx-150, cy-190), (cx-118, cy-335)]
    flop = flop or [(cx+34, cy-6), (cx+50, cy-190), (cx+225, cy-235), (cx+282, cy-10)]
    loop = f'M{cx-34},{cy-14} C{cx-38},{cy+46} {cx+38},{cy+46} {cx+34},{cy-14}'
    return ear(up) + ear(flop) + (f'<path d="{loop}" stroke="{INK}" stroke-width="62" fill="none"/><path d="{loop}" stroke="{STEEL}" stroke-width="40" fill="none"/>'
        f'<path d="M{cx-40},{cy-4} C{cx-34},{cy+24} {cx-10},{cy+34} {cx+4},{cy+34}" stroke="{HI}" stroke-width="7" fill="none"/><circle cx="{cx+2}" cy="{cy+18}" r="13" fill="{GOLD}" stroke="{INK}" stroke-width="9"/>')
SIL = 'M244,520 C236,440 290,412 360,404 L640,392 C742,388 800,420 806,500 L816,710 C818,800 768,846 680,852 L372,866 C276,868 240,820 238,740 Z'
def body(chip=True):
    s = f'<clipPath id="c"><path d="{SIL}"/></clipPath><path d="{SIL}" fill="{COAL}"/><g clip-path="url(#c)">'
    s += f'<path d="M220,500 L330,380 L820,370 L830,452 C780,470 730,488 676,492 L330,502 Z" fill="{TOP}"/><path d="M690,490 C750,480 790,462 830,440 L830,880 L690,880 C712,820 706,600 690,490 Z" fill="{SIDE}"/>'
    s += f'<path d="M250,506 C400,498 560,498 676,492 C700,520 712,780 690,846" stroke="{INK}" stroke-width="6" fill="none"/>'
    s += f'<path d="M742,560 l26,-10 M738,700 l34,-12 M752,640 l14,-6 M420,430 l46,-3 M640,420 l30,-2" stroke="{INK}" stroke-width="6"/>'
    s += '</g>' + f'<path d="{SIL}" fill="none" stroke="{INK}" stroke-width="15"/>'
    if chip:  #  欠けた角。中の火が見える
        s = f'<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000"><rect width="1000" height="1000" fill="#fff"/><path d="M200,752 L252,752 L292,770 L304,806 L346,816 L357,900 L200,900 Z" fill="#000"/></mask><g mask="url(#m)">{s}</g>'
        s += f'<path d="M252,752 L292,770 L304,806 L346,816 L357,858 L322,846 L306,858 L282,828 L262,822 Z" fill="{EMB}" stroke="{INK}" stroke-width="13"/><path d="M270,776 L288,790 L294,816 L330,828" stroke="{EMB2}" stroke-width="9" fill="none"/>'
    return s
def limb(d, w=30): return f'<path d="{d}" stroke="{INK}" stroke-width="{w+20}" fill="none"/><path d="{d}" stroke="{COAL}" stroke-width="{w}" fill="none"/>'
def hand(x, y, r=0, flip=1):  # 灰がついて白くなった、にぎり手
    return f'<g transform="translate({x},{y}) rotate({r}) scale({flip},1)"><path d="M-34,14 C-46,-20 -24,-44 4,-42 C36,-42 46,-14 38,12 C32,40 -22,44 -34,14 Z" fill="{ASH}" stroke="{INK}" stroke-width="12"/><path d="M-8,-40 C-26,-66 -52,-52 -38,-22" fill="{ASH}" stroke="{INK}" stroke-width="12"/><path d="M6,-14 l22,-3 M6,6 l22,0" stroke="{INK}" stroke-width="7"/></g>'
def feet(): return ''.join(f'<path d="M{x-54},904 C{x-62},862 {x-20},846 {x+6},846 C{x+48},846 {x+66},874 {x+58},904 Z" fill="{COAL}" stroke="{INK}" stroke-width="13"/><path d="M{x-56},906 C{x-54},884 {x-30},892 {x-14},880 C{x+4},892 {x+30},876 {x+59},890 L{x+58},906 Z" fill="{ASH}" stroke="{INK}" stroke-width="9"/>' for x in (408, 620))
def mic(x, y, r): return f'<g transform="translate({x},{y}) rotate({r})"><path d="M-15,20 L-11,118 L11,118 L15,20 Z" fill="{GOLD2}" stroke="{INK}" stroke-width="11"/><circle r="38" fill="{GOLD}" stroke="{INK}" stroke-width="12"/><path d="M-32,8 C-12,20 12,20 32,8 M-34,-8 C-12,4 12,4 34,-8" stroke="{INK}" stroke-width="6" fill="none"/></g>'
def brow(d, w=34): return f'<path d="{d}" stroke="{INK}" stroke-width="{w+16}" fill="none"/><path d="{d}" stroke="{ASH}" stroke-width="{w}" fill="none"/>'

BAND = lambda d: f'<path d="{d}" stroke="{INK}" stroke-width="52" fill="none" stroke-linecap="butt" stroke-dasharray="0 34 62 2000"/><path d="{d}" stroke="{RED}" stroke-width="34" fill="none" stroke-linecap="butt" stroke-dasharray="0 42 46 2000"/>'
MICARM = 'M800,680 C880,720 850,836 742,830'
def micarm(d=MICARM, x=728, y=826, r=-70, m=(712, 752, 22)): return mic(*m)+limb(d)+BAND(d)+hand(x, y, r, -1)
def eye(x, y, a=20, b=20): return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{ASH}"/>'
def crack(d, w=18): return f'<path d="{d}" stroke="{INK}" stroke-width="{w+20}" fill="none"/><path d="{d}" stroke="{EMB}" stroke-width="{w}" fill="none"/><path d="{d}" stroke="{EMB2}" stroke-width="{w*.35:.0f}" fill="none"/>'
UP, HIP = limb('M262,690 C196,664 164,606 178,556')+hand(176, 538, 0), limb('M262,650 C186,646 168,738 262,742')
A = {}
A['1'] = ('灰まゆ', '太いまゆは積もった灰。目より雄弁', lambda: feet()+HIP+body()+ears()+brow('M316,610 C344,574 390,580 418,608')+brow('M530,582 C566,556 606,568 632,604')+
  eye(384, 672, 21, 13)+eye(566, 668, 21, 13)+f'<path d="M448,744 C462,726 492,726 506,746" stroke="{ASH}" stroke-width="13" fill="none"/>'+micarm())
A['2'] = ('ひび口', '口は割れ目。話すと火が見え、黙ると閉じる', lambda: feet()+UP+body(False)+ears()+eye(372, 640, 23, 23)+eye(580, 634, 17, 17)+
  crack('M366,706 L404,742 L440,722 L478,762 L516,728 L550,748 L594,700')+micarm())
def corner():
    sil = 'M500,384 C420,396 330,416 268,434 C236,444 226,470 228,506 L240,740 C242,786 262,804 300,816 L462,868 Q500,880 540,868 L702,812 C742,798 760,782 762,738 L772,504 C774,466 764,444 734,434 C670,414 580,394 500,384 Z'
    return (f'<clipPath id="k"><path d="{sil}"/></clipPath><path d="{sil}" fill="{COAL}"/><g clip-path="url(#k)"><path d="M500,360 L200,440 C300,480 420,520 500,536 C580,520 700,480 800,440 Z" fill="{TOP}"/><path d="M500,536 C600,516 700,486 800,440 L800,900 L500,900 Z" fill="{SIDE}"/><path d="M226,452 C310,490 420,522 500,536 C580,522 690,490 776,452 M500,536 L500,890" stroke="{INK}" stroke-width="7" fill="none"/></g><path d="{sil}" fill="none" stroke="{INK}" stroke-width="15"/>'
      f'<path d="M500,640 C484,668 470,690 472,706 C482,724 520,724 528,706 C530,690 516,668 500,640 Z" fill="{EMB}" stroke="{INK}" stroke-width="11"/><path d="M494,680 L490,700" stroke="{EMB2}" stroke-width="9"/>'
      +eye(386, 648, 16, 24)+eye(612, 648, 16, 24)+f'<path d="M440,756 L500,780 L556,754" stroke="{ASH}" stroke-width="13" fill="none"/>')
A['3'] = ('角はな', '炭の角がそのまま鼻になる', lambda: feet()+limb('M250,690 C184,700 160,774 226,800')+hand(242, 794, 80)+corner()+ears(500, 372)+micarm('M760,680 C840,720 820,836 716,834', 702, 830, -70, (688, 756, 20)))
def hole(x, y, a, b): return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{INK}"/><ellipse cx="{x+3}" cy="{y+b*.32:.0f}" rx="{a*.72:.0f}" ry="{b*.55:.0f}" fill="{EMB}"/><ellipse cx="{x+4}" cy="{y+b*.5:.0f}" rx="{a*.42:.0f}" ry="{b*.27:.0f}" fill="{EMB2}"/>'
A['4'] = ('穴あき', '目と口は穴だけ。奥で火が燃える', lambda: feet()+limb('M262,700 C214,726 196,780 208,816')+hand(208, 824, 170)+body(False)+ears()+hole(388, 656, 34, 38)+hole(572, 650, 34, 38)+hole(482, 752, 27, 38)+
  mic(884, 470, -6)+limb('M806,690 C866,670 896,616 882,566')+BAND('M806,690 C866,670 896,616 882,566')+hand(880, 556, 0, -1))
def jito(x, y): return f'<path d="M{x-46},{y} L{x+46},{y-4} C{x+48},{y+44} {x-44},{y+50} {x-46},{y} Z" fill="{ASH}" stroke="{INK}" stroke-width="11"/><path d="M{x+4},{y+1} L{x+42},{y-1} C{x+42},{y+32} {x+4},{y+34} {x+4},{y+1} Z" fill="{INK}"/><path d="M{x-56},{y+2} L{x+58},{y-5}" stroke="{ASH2}" stroke-width="13"/>'
JA = 'M804,710 C820,820 640,872 524,832'
A['5'] = ('じと目', '口はマイクの裏。目だけで物を言う', lambda: feet()+HIP+body()+ears()+jito(376, 640)+jito(562, 634)+mic(470, 746, -14)+limb(JA)+BAND(JA)+hand(506, 826, -80, -1))
A['6'] = ('灰まゆ＋ひび口', '1のまゆと2の口を合わせた形', lambda: feet()+UP+body(False)+ears()+brow('M306,612 C334,572 384,570 416,606')+brow('M532,590 C562,552 612,556 640,592')+
  eye(376, 668, 20, 14)+eye(580, 660, 20, 14)+crack('M404,730 L438,756 L472,736 L506,768 L542,734 L574,720', 16)+micarm())
# 6の表情。耳・まゆ・口の火・体の熱で感情を出す
FLOP = [(471, 372), (455, 190), (290, 150), (232, 372)]  # 左耳もたらす
UPR = [(539, 372), (545, 258), (660, 190), (628, 44)]    # 右耳も立てる
HOT = {COAL: '#c9431b', TOP: '#ee8232', SIDE: '#8e2c14'}
def hot(t):
    for a, b in HOT.items(): t = t.replace(a, b)
    return t
WAG = limb('M262,690 C196,664 168,610 184,570')+hand(184, 556, 20)
def smoke():  # 頭の上へ細くのぼり、先がくるっと巻く虹色の煙
    o = ''
    for i, c in enumerate(('#e8483f', '#f29a2e', '#f3d24a', '#5fb870', '#4b8fd6', '#8a62c4')):
        k = (i-2.5)*13; o += f'<path d="M{508+k*.25:.0f},362 C{440+k:.0f},280 {588+k:.0f},226 {516+k:.0f},140 C{478+k:.0f},{88-k*.4:.0f} {566+k*.3:.0f},{40+k*.9:.0f} {588-k*.1:.0f},{92+k*.5:.0f}" stroke="{c}" stroke-width="14.5" fill="none"/>'
    return o
A['6b'] = ('あおり', '片まゆを上げ、口の端だけ割れる', lambda: feet()+WAG+body(False)+ears()+brow('M306,634 C334,612 382,614 416,632')+brow('M532,566 C560,522 612,528 640,570')+
  f'<path d="M352,672 L402,672" stroke="{ASH}" stroke-width="13"/>'+eye(582, 652, 20, 15)+crack('M442,752 L476,762 L508,744 L542,756 L586,712', 16)+micarm())
A['6c'] = ('熱い実況', '全身が焼け、両耳が立ち、口が大きく割れる', lambda: hot(feet()+UP+body(False))+ears(up=None, flop=UPR)+brow('M306,584 C340,582 384,604 416,634')+brow('M532,626 C560,592 606,568 644,566')+
  eye(374, 668, 21, 21)+eye(584, 658, 21, 21)+f'<path d="M392,718 L430,736 L468,712 L506,738 L546,708 L590,716 L566,790 L526,776 L490,806 L452,780 L416,792 Z" fill="{EMB2}" stroke="{INK}" stroke-width="13"/><path d="M424,762 L456,752 L492,774 L528,750 L560,758" stroke="#fff4cf" stroke-width="11" fill="none"/>'+hot(micarm()))
A['6d'] = ('黙る', '口の火が消え、両耳がたれ、煙が虹色になる', lambda: smoke()+feet()+limb('M262,700 C214,726 196,780 208,816')+hand(208, 824, 170)+body(False)+ears(up=FLOP)+brow('M312,560 C340,530 384,530 412,560')+brow('M538,546 C564,516 608,518 634,546')+
  eye(378, 664, 30, 32)+eye(576, 658, 30, 32)+f'<circle cx="382" cy="668" r="11" fill="{INK}"/><circle cx="580" cy="662" r="11" fill="{INK}"/><path d="M438,752 L462,760 L486,750 L510,760 L532,750" stroke="{INK}" stroke-width="12" fill="none"/>'+limb('M806,700 C858,726 872,780 862,812')+BAND('M806,700 C858,726 872,780 862,812')+mic(872, 884, 178)+hand(864, 806, 180, -1))
def svg(k):  # 線をわずかに揺らして、定規で引いたような均一さをなくす
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="60 0 880 940" stroke-linejoin="round" stroke-linecap="round"><filter id="w" x="-5%%" y="-5%%" width="110%%" height="110%%"><feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="%s"/><feDisplacementMap in="SourceGraphic" scale="9"/></filter><g filter="url(#w)">%s</g></svg>' % (k[0], A[k][2]()))
for k in A: (H/f'n{k}.svg').write_text(svg(k), encoding='utf-8')
