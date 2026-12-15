"""Hand-thrown bowls for heads.py. Tray at z=0, grommet at 1.4 cm.
80beat: オーナー提供の80feet実写を造形・釉薬の質感の参考に、ゲーム内の紫紺と金線で仕上げる。
See docs/shisha_reference.md §4.2, bowl-phunnel-glazed-01, bowl-solaris-suyaki-01
and bowl-silicone-black-01. Straight and phunnel pairs share their outer profile.
人物　なし
場面　完成品を提供するときのハガル。内側はヒーマネで隠れる
台　　render.py の各機種。皿から1.4 cmのパッキン上に脚が乗る
HMD　 heat.py の各モデルが口縁に載る。80beatは脚の分だけ口縁が高い。リッドのみ口を覆う
炭　　選択したヒーマネの内側に入る。ハガルには直接置かない
ホース 台の右側面から奥を経て手前のハンドルまで1本
吸い口 チップなし
構図　台と正対し全体は10度、拡大時は32度の俯瞰。背景透過
"""
from itertools import pairwise
from math import cos, pi, sin, tau

from render import cable, finish, lathe, mesh, rgb, rim

# 80beat is a narrower size. Fit the complete manager around its rim, not
# around the image centre. Units in cm. Keep in sync with mountedHmsFit in equipment-style.js.
SLIM_RISE = 1.3
SLIM_SCALE = .84

# Single turned section for the small phunnel, including its round foot,
# three throwing rings, shallow cup, central spire and tapered adapter bore.
# Width 6.40, height 9.06. Slipwork follows the smaller rim and foot.
SLIM = [
    (1.4, 2.12), (1.44, 2.32), (1.53, 2.47), (1.66, 2.54), (1.83, 2.54),
    (1.98, 2.47), (2.08, 2.32), (2.14, 2.03), (2.21, 1.88), (2.34, 1.8),
    (2.61, 1.75), (3.32, 1.65), (4.7, 1.51), (5.06, 1.5),
    (5.2, 1.54), (5.34, 1.56), (5.48, 1.52), (5.58, 1.47),
    (5.68, 1.49), (5.81, 1.56), (5.97, 1.57), (6.11, 1.52), (6.19, 1.47),
    (6.29, 1.49), (6.43, 1.57), (6.58, 1.58), (6.75, 1.52), (6.84, 1.48),
    (6.96, 1.50), (7.27, 1.67), (7.61, 1.79), (7.87, 1.88), (8.1, 2.04),
    (8.32, 2.43), (8.48, 2.79), (8.63, 2.98), (8.81, 3.1), (9.02, 3.16),
    (9.35, 3.2), (10.06, 3.19), (10.28, 3.13), (10.41, 3.02), (10.46, 2.91),
    (10.42, 2.79), (10.31, 2.69), (10.13, 2.65), (9.63, 2.6), (9.39, 2.44),
    (9.26, 2.21), (9.19, 1.8), (9.18, 1.36), (9.24, 1.11), (9.4, .98),
    (10.01, .92), (10.13, .87), (10.18, .76), (10.13, .63), (10.04, .59),
    (8.63, .58), (5.32, .78), (2.24, 1.08), (1.54, 1.27), (1.42, 1.38), (1.4, 2.12),
]

# Wheel profiles, bottom to top (height, radius). The adapter and the raised lip
# are common to all the finishes, including the slim sizes of the two lids.
SILICONE = [
    (1.44, 1.84), (1.5, 1.86), (1.61, 1.86), (2.32, 1.77), (3.75, 1.57),
    (4.42, 1.5), (4.94, 1.49), (5.28, 1.53), (5.61, 1.66), (5.98, 1.91),
    (6.52, 2.48), (7.12, 3.43), (7.46, 3.81), (7.8, 4), (8.15, 4.08), (8.55, 4.1),
]
CLAY = [
    (1.54, 1.94), (1.7, 2.23), (1.91, 2.34), (2.12, 2.33), (2.43, 2.25),
    (4.12, 1.98), (4.74, 1.96), (5.24, 2.03), (5.57, 2.24), (5.89, 2.66),
    (6.25, 3.38), (6.57, 3.83), (6.86, 3.97), (7.19, 4.01), (8.52, 4.08),
]
LOTUS = [
    (1.54, 2.02), (1.74, 2.22), (1.97, 2.22), (2.17, 2.07), (2.35, 1.91),
    (2.84, 1.73), (3.62, 1.63), (4.37, 1.6), (4.86, 1.67), (5.25, 1.83),
    (5.38, 2.02), (5.54, 2.06), (5.69, 1.98), (5.81, 2.03), (6.02, 2.32),
    (6.56, 3.61), (6.78, 3.94), (7.05, 4.1), (7.37, 4.15), (8.51, 4.18),
]
PHUNNEL = [
    (1.51, 2.04), (1.67, 2.18), (1.84, 2.14), (2.03, 1.94), (2.28, 1.86),
    (3.8, 1.52), (4.55, 1.47), (5.03, 1.5), (5.38, 1.64), (5.76, 1.91),
    (6.16, 2.5), (6.98, 3.94), (7.24, 4.15), (7.43, 4.19), (8.57, 4.2),
]
CUP = {
    "tsutsu": [(4.19, 1.65), (4.47, 2), (4.86, 3.09), (5.2, 3.57), (5.59, 3.72), (8.56, 3.99)],
    "wan": [(4.49, 1.6), (4.82, 1.79), (5.23, 2.43), (5.8, 3.29), (6.51, 3.87), (7.25, 4.12), (8.55, 4.18)],
    "hira": [(4.88, 1.48), (5.46, 1.58), (5.88, 1.92), (6.52, 2.95), (7.23, 4.06), (7.47, 4.22), (8.57, 4.22)],
}
BOWLS = {
    "silicone_bowl": SILICONE, "suyaki_hagal": CLAY, "hagal_80beat": SLIM, "moon_phunnel": LOTUS,
    "obsidian_straight": CLAY, "celestial_phunnel": LOTUS, "nightside_premier_hagal": PHUNNEL,
    "kumogama_phunnel": PHUNNEL, "frost_silicone": SILICONE,
}
for key, wall in CUP.items():
    for suffix in ("", "_phunnel"):
        BOWLS["rokuro_" + key + suffix] = [
            (1.58, 1.96), (1.76, 2.06), (2, 2.01), (2.22, 1.85), (3.21, 1.65), *wall,
        ]

# Gradients through a glaze pool. The dark ends contact the post and the underside of the lid.
COLORS = {
    "moon_phunnel": "152439 1f5380 d9eeee fff8e3 f2f2e9 84bfde 265e9e 163a74 9cd7e7 fdf4de 34506a",
    "celestial_phunnel": "072024 063233 0b6964 6be2b3 228b79 034749 042534 0e615c 4bc297 95f3c8 183732",
    "obsidian_straight": "160f18 23162d 412c5b 100c1e 181426 332044 110f1b 1c1521 483051 211a2e 130e14",
    "nightside_premier_hagal": "090718 191127 342451 131731 0a0e18 1d2843 090919 191839 37204f 0a1734 0a0513",
    "kumogama_phunnel": "45231b 946c4b 5a4436 396959 6a9972 9ec993 365744 153f36 537851 dce6aa 385243",
    "hagal_80beat": "302019 29192e 714380 26234b 414b83 261934 796390 202451 643a71 211d3e 18191e",
    "silicone_bowl": "0d0d0f 19191b 181819 171719 171719 18181a 171719 1a191b 1a1a1b 1b1a1d 131214",
    "frost_silicone": "13314e 236493 489fb6 80d4df 378aba 277cab 21516b 367ca1 81cbdd adf3f7 103755",
    "suyaki_hagal": "4d2516 984e29 c76d3a cd8558 b36944 b25d32 8d4724 c46a37 d48a55 a44f2b 532419",
    "rokuro": "4c3224 955133 294359 186085 152f49 105078 1b6091 13344e 226c93 5ea6ab 3b2020",
    "rokuro_phunnel": "472a1e a7704e 84bec7 143964 0f456d 196793 0c2f55 255983 2096a0 91e0dc 4c2725",
}

# Keep the satin finish independent of the amount of visible residue.
WEAR = .30


def weather(mat, color=None, *, porous=False, rise=0):
    """Leave a broken smoke line across the lip and horizontal scuffs from wiping."""
    tree = mat.node_tree
    link = tree.links.new
    bs = tree.nodes["Principled BSDF"]
    bs.location = (900, 150)
    tree.nodes["Material Output"].location = (1250, 150)
    glazed = color is not None and not porous
    bs.inputs["Coat Weight"].default_value = .24 if glazed else 0
    bs.inputs["Coat Roughness"].default_value = .175
    bs.inputs["Specular IOR Level"].default_value = .25 if porous else .38

    def node(tag, x, y):
        n = tree.nodes.new("ShaderNode" + tag)
        n.location = (x, y)
        return n

    def remap(value, x, y, lo, hi, start, end):
        m = node("MapRange", x, y)
        link(value, m.inputs[0])
        for i, v in enumerate((lo, hi, start, end), 1):
            m.inputs[i].default_value = v
        return m.outputs[0]

    # All the inlays, bands and the foot use the same local origin (cm).
    # This keeps the scorch continuous across seams, even in an assembled rig.
    local = node("TexCoord", -1250, 950).outputs["Object"]
    z = node("SeparateXYZ", -990, 1140)
    link(local, z.inputs[0])
    soot = node("TexNoise", -990, 930)
    soot.inputs["Scale"].default_value = 1.65
    soot.inputs["Detail"].default_value = 5
    soot.inputs["Roughness"].default_value = .7
    link(local, soot.inputs[0])
    stain = node("Math", -730, 1090)
    stain.operation = "MULTIPLY_ADD"
    link(soot.outputs[0], stain.inputs[0])
    stain.inputs[1].default_value = 4
    link(z.outputs["Z"], stain.inputs[2])
    lip = 9.86 + rise
    scorch = remap(stain.outputs[0], -500, 1120, lip, lip + 1.39, 0, .48 * WEAR)
    streak = node("VectorMath", -710, 820)
    streak.operation = "MULTIPLY"
    streak.inputs[1].default_value = (.8, .8, 5.2)
    link(local, streak.inputs[0])
    rub = node("TexNoise", -470, 780)
    rub.inputs["Scale"].default_value = 4
    rub.inputs["Detail"].default_value = 2
    link(streak.outputs[0], rub.inputs[0])
    metallic = bs.inputs["Metallic"].default_value > .5
    rough = bs.inputs["Roughness"].default_value
    link(remap(rub.outputs[0], 470, -100, .24, .72, rough - .06, rough + .1), bs.inputs["Roughness"])

    marks = node("MixRGB", 205, 530)
    marks.blend_type = "MULTIPLY"
    link(remap(rub.outputs[0], -220, 730, .28, .55, (.88 if metallic else .58) * WEAR, 0), marks.inputs[0])
    if color is None:
        marks.inputs[1].default_value = bs.inputs["Base Color"].default_value
    else:
        link(color, marks.inputs[1])
    marks.inputs[2].default_value = rgb("754525")
    edge = node("MixRGB", 490, 570)
    link(scorch, edge.inputs[0])
    link(marks.outputs[0], edge.inputs[1])
    edge.inputs[2].default_value = rgb("2a1b15")
    link(edge.outputs[0], bs.inputs["Base Color"])
    return mat


def worn_trim(tag, tone, metal=0, rough=.52):
    return weather(finish(tag, tone, metal, rough), porous=rough >= .65)


def surface(kind):
    """Break the colour bands with glaze runs, mineral flecks and a fine granular relief."""
    silicone = "silicone" in kind
    bare = kind == "suyaki_hagal"
    palette = COLORS[kind].split()
    denim = kind == "hagal_80beat"
    mat = finish("Fired finish · " + kind, palette[3], 0, .78 if bare else .68 if silicone else .27)
    tree = mat.node_tree
    bs = tree.nodes["Principled BSDF"]

    def node(tag, x, y):
        n = tree.nodes.new("ShaderNode" + tag)
        n.location = (x, y)
        return n

    link = tree.links.new
    uv = node("TexCoord", -1410, 110).outputs["Generated"]
    height = node("SeparateXYZ", -1200, 200)
    link(uv, height.inputs[0])
    stretch = node("VectorMath", -1200, -60)
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = (1, 1, .4)
    link(uv, stretch.inputs[0])
    noise = node("TexNoise", -990, -50)
    noise.inputs["Scale"].default_value = 9
    noise.inputs["Detail"].default_value = 4
    link(stretch.outputs[0], noise.inputs[0])
    drift = node("Math", -760, -30)
    drift.operation = "MULTIPLY_ADD"
    amount = .025 if bare or silicone else .14 if denim else .18 if kind == "moon_phunnel" else .33
    link(noise.outputs["Fac"], drift.inputs[0])
    drift.inputs[1].default_value, drift.inputs[2].default_value = amount, -.5 * amount
    level = node("Math", -569, 255)
    level.operation = "ADD"
    link(drift.outputs[0], level.inputs[0])
    link(height.outputs["Z"], level.inputs[1])
    tint = node("ValToRGB", -390, 270)
    stops = tint.color_ramp.elements
    stops.remove(stops[1])
    for i, color in enumerate(palette):
        z = [0, .055, .105, .205, .345, .45, .56, .68, .83, .93, 1][i]
        s = stops.new(z) if i else stops[0]
        s.position, s.color = z, rgb(color)
    link(level.outputs[0], tint.inputs[0])
    speck = node("TexNoise", -835, -290)
    link(uv, speck.inputs[0])
    speck.inputs["Scale"].default_value = 104 if silicone else 43 if bare else 59
    speck.inputs["Detail"].default_value = 2
    rough = node("Bump", -288, -340)
    rough.inputs["Strength"].default_value = .47 if bare else .09 if silicone else .18
    rough.inputs["Distance"].default_value = .083 if bare else .021
    link(speck.outputs["Fac"], rough.inputs["Height"])
    link(rough.outputs[0], bs.inputs["Normal"])
    if not silicone and not bare:
        # Pooled glaze softens the grit and bends reflections in broader waves.
        pool = node("Bump", -538, -595)
        pool.inputs["Strength"].default_value = .54
        pool.inputs["Distance"].default_value = .115
        link(noise.outputs["Fac"], pool.inputs["Height"])
        link(pool.outputs[0], rough.inputs["Normal"])
        link(pool.outputs[0], bs.inputs["Coat Normal"])
    flecks = node("ValToRGB", -575, -205)
    flecks.color_ramp.elements[0].position = .279
    flecks.color_ramp.elements[0].color = rgb("38261c" if bare else "25323d")
    flecks.color_ramp.elements[1].position = .408
    link(speck.outputs["Fac"], flecks.inputs[0])
    mix = node("MixRGB", -80, 228)
    # Iron grains show through the denim slip. Glaze thins around the rolled lip.
    if denim:
        edge = node("ValToRGB", -364, 576)
        edge.color_ramp.elements[0].position = .976
        edge.color_ramp.elements[1].position = .999
        link(level.outputs[0], edge.inputs[0])
        rim_tint = node("MixRGB", -96, 533)
        link(edge.outputs[0], rim_tint.inputs[0])
        link(tint.outputs[0], rim_tint.inputs[1])
        rim_tint.inputs[2].default_value = rgb("906747")
        link(rim_tint.outputs[0], mix.inputs[1])
    else:
        link(tint.outputs[0], mix.inputs[1])
    if denim or kind in {"obsidian_straight", "nightside_premier_hagal"}:
        flecks.color_ramp.elements[0].color = rgb("d7a568" if denim else "9e917e")
        flecks.color_ramp.elements[1].color = rgb("000000")
        mix.blend_type = "ADD"
        mix.inputs[0].default_value = .145 if denim else .26 * WEAR
    else:
        mix.blend_type = "MULTIPLY"
        mix.inputs[0].default_value = .09 if silicone else .42 if bare else .36
    link(flecks.outputs[0], mix.inputs[2])
    return weather(mat, mix.outputs[0], porous=bare or silicone, rise=SLIM_RISE if denim else 0)


def section_for(name, kind):
    if name == "hagal_80beat":
        return SLIM
    # Narrow the shoulder and lip to fit a standard 8 cm lid. Keep the leg
    # and grommet unchanged. The slipwork follows this same turned profile.
    profile = [(z, r - .22 * max(0, r - 2.5)) for z, r in BOWLS[name]]
    width = profile[-1][1]
    outer = [
        (1.4, profile[0][1] - .24), *profile, (8.84, width + .03), (9.04, width),
        (9.13, width - .09), (9.16, width - .23),
    ]
    # A real opening and a tapered hole for the adapter, with a thick lip under the manager.
    inner = [(9.16, width - .54), (9.09, width - .65), (8.91, width - .73),
             (8.11, width - .87), (7.76, width - 1.01), (7.49, width - 1.49)]
    if name.endswith("_straight") or name == "suyaki_hagal" or kind == "rokuro":
        inner += [(7.45, .01), (6.92, .01)]
    else:
        inner += [(7.46, 1.59), (7.55, 1.21), (8.68, .94), (8.76, .83), (8.72, .64)]
    return outer + inner + [(6.84, .72), (3.88, .87), (1.52, 1.32), (1.4, 1.39), outer[0]]


def bowl(name):
    """Wheel throw the cup, then add the slip, inset bands and hand-painted details."""
    kind = name
    if name.startswith("rokuro_"):
        kind = "rokuro_phunnel" if name.endswith("_phunnel") else "rokuro"
    section = section_for(name, kind)
    cup = lathe("80beat · Indigo" if name == "hagal_80beat" else "Thrown bowl", section, surface(kind), n=144)

    def radius(z):
        # The first intersection is on the outside of the turned profile.
        for (a, r), (b, s) in pairwise(section):
            if a <= z <= b and b > a:
                return r + (s - r) * (z - a) / (b - a)
        raise ValueError(f"Decoration outside {name}: {z}")

    def point(a, z, outset=.024):
        r = radius(z) + outset
        return r * sin(a), -r * cos(a), z

    def trim(material, *rows):
        for z, size in rows:
            rim(z, radius(z) - size * .17, size, material)

    def fluted(count, amount, twist=0, top=6.26):
        for v in cup.data.vertices:
            x, y = v.co.xy
            z = section[v.index // 144][0]
            if 1.95 < z < top and x * x + y * y > 2:
                a = -pi + tau * (v.index % 144) / 144
                factor = 1 + amount * cos(count * a + twist * z) * min(1, z - 1.95, top - z)
                v.co.x *= factor
                v.co.y *= factor

    def jewel(label, offset, height, w, h, mat):
        # Four-point enamel star curved onto the piece, with a slightly raised ridge.
        pts = [point(offset, height, .073)]
        for k in range(8):
            a = k * pi / 4
            scale = .29 if k % 2 else 1
            pts.append(point(offset + cos(a) * w * scale / radius(height), height + sin(a) * h * scale))
        mesh(label, pts, [(0, i + 1, (i + 1) % 8 + 1) for i in range(8)], mat, False)

    def scroll(mat, z, count, amount, size, phase=0):
        wire = []
        for k in range(240):
            a = tau * k / 240
            wire.append(point(a, z + amount * cos(count * a + phase), .01))
        cable("Slip trail", wire, size, mat, loop=True)

    def satin(tag, tone):
        return worn_trim(tag, tone, rough=.72)

    if name == "hagal_80beat":
        # Retain 80beat's violet slip and fine gold rings on the slimmer form.
        # Leave the rounded lip, throwing rings and adapter seat undisturbed.
        gold = worn_trim("Honey gold", "edb961", .64, .44)
        lilac = worn_trim("Lilac slip", "bd93d2", 0, .38)
        trim(gold, (1.72, .051), (2.07, .038), (10.03, .046))
        trim(lilac, (2.35, .045), (9.21, .051), (9.57, .041))
        fluted(12, .027, top=5.06)
        return

    if "silicone" in name:
        if kind == "frost_silicone":
            rubber = satin("Soft-touch moulding", "93e6ea")
            trim(rubber, (1.85, .084), (5.38, .083), (7.93, .074), (8.58, .088))
            fluted(18, .059, 1.55)
            for i in range(16):
                jewel("Ice crystal", tau * i / 16, 8.23, .38, .29, rubber)
        else:
            rubber = satin("Soft-touch moulding", "242329")
            trim(rubber, (1.85, .049), (5.38, .044), (7.99, .045), (8.58, .054))
            fluted(24, .018)
            scroll(rubber, 7.57, 19, .155, .054)
        return

    if name == "suyaki_hagal":
        ochre = satin("Burnished earth", "bc5a30")
        umber = satin("Smoked clay", "743311")
        trim(ochre, (1.96, .083), (2.42, .071), (5.14, .06), (7.06, .101), (8.41, .085))
        trim(umber, (2.29, .035), (5.28, .034), (7.2, .046), (8.21, .048))
        for phase in (0, pi):
            scroll(umber, 7.72, 11, .29, .039, phase)
        for i in range(22):
            jewel("Stamped clay", tau * i / 22, 7.72, .18, .147, umber)
        return

    if kind.startswith("rokuro"):
        oxide = satin("Clay edge", "a76243")
        blue = worn_trim("Blue slip", "9bd6de" if kind.endswith("phunnel") else "265579")
        trim(oxide, (1.75, .079), (8.88, .063))
        trim(blue, (2.06, .046), (7.98, .078), (8.54, .084))
        for i in range(3):
            scroll(blue, 2.39 + i * .22, 2, .064, .054, .55 * i)
        if kind.endswith("phunnel"):
            scroll(blue, 7.5, 8, .235, .05)
        return

    gold = worn_trim("Honey gold", "ffbf59", .65, .49)
    platinum = worn_trim("Pale gold", "ffe9b1", .56, .45)
    trim(gold, (1.77, .074), (2.11, .05), (8.79, .059))
    if name == "moon_phunnel":
        cobalt = worn_trim("Cobalt liner", "103768", .08, .52)
        trim(gold, (5.47, .088), (7.15, .07), (8.19, .047))
        trim(cobalt, (2.25, .048), (5.32, .05), (7.44, .066))
        # The waxing crescent and its fine outline follow the curvature of the foot.
        for mat, scale, rise in [(cobalt, 1.09, .025), (gold, 1, .053)]:
            edge, faces = [], []
            for i in range(41):
                t = -1 + i / 20
                z = 3.73 + scale * t
                for x in (-.58, -.19):
                    arc = x * max(0, 1 - t * t)**.57 + .199 * t * t + .12 * t
                    edge.append(point(arc * scale, z, rise))
                if i:
                    j = i * 2
                    faces.append((j - 2, j - 1, j + 1, j))
            mesh("Moon inlay", edge, faces, mat)
        jewel("North star", .24, 3.69, .36, .48, gold)
        jewel("North star", .24, 3.69, .17, .32, platinum)
        for i in range(18):
            jewel("Falling lights", tau * i / 18, 7.85, .23, .26, gold)
    elif name == "celestial_phunnel":
        trim(gold, (5.42, .074), (7.03, .069), (8.31, .057))
        fluted(18, .034, 2.6)
        for phase in (0, pi):
            scroll(gold, 7.72, 7, .48, .046, phase)
        for i in range(14):
            jewel("Star", tau * i / 14, 7.72, .34, .36, platinum)
    elif name == "obsidian_straight":
        fluted(16, .074, 0)
        copper = worn_trim("Copper foil", "bc603b", .62, .5)
        trim(copper, (5.79, .075), (7.01, .103), (8.21, .058))
        for i in range(15):
            jewel("Flint", tau * i / 15, 7.64, .45, .42, gold)
    elif name == "nightside_premier_hagal":
        trim(platinum, (4.96, .067), (7.29, .066), (8.36, .048))
        for i in range(20):
            jewel("Meteor", tau * i / 20, 7.83, .29, .43 if i % 2 == 0 else .17, platinum)
        scroll(gold, 3.57, 2, .85, .045)
    elif name == "kumogama_phunnel":
        trim(platinum, (7.46, .05), (8.34, .052))
        for i in range(3):
            scroll(platinum, 7.68 + i * .184, 6, .14, .039, .58 * i)
