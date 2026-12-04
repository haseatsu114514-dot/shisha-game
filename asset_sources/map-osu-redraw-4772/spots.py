"""#4772 橙須の地図で描き直す場所（縦画面のピン位置・描き直す範囲・参照画像・描く建物）。

at: 縦画面のピン位置（地図に対する百分率。remake/js/looks/vertical/map-places.js の HOME_PINS と同じ値）。
box: ピン位置からの描き直す範囲 [左, 上, 右, 下]（地図の px。看板はピン位置の上に立つので、店先は範囲の下寄りに描く）。
icon: ピンに出るアイコン（店のロゴか施設アイコン）。("logo", ファイル名, [x, y, w, h]) / ("facility", シート, [x, y, w, h])。
refs: その店の背景（remake/img/backgrounds/。配色と素材の参考）。
"""
LOGO = "assets/ui/store_logos/{}.webp"
SHEET = "assets/ui/map-facilities-579.webp"
EXTRA = "assets/ui/map-facilities-extra-579.webp"

SPOTS = {
    "tonari": dict(at=(69, 46), box=(-80, -20, 100, 85), icon=(LOGO.format("tonari"), (812, 15, 551, 684)),
        refs=["bg_tonari_inside_day.webp"],
        subject="tonari, a small long-established shisha lounge on the ground floor of an old narrow two-storey building in a "
        "Japanese downtown street (it used to be a little cigar bar). Honey-colored wooden shop front with big wooden-framed "
        "windows glowing warm; through them a cluster of colorful Turkish mosaic hanging lamps (ruby, turquoise, amber) is "
        "clearly visible. Cream plaster walls, deep green trim, one wall lamp beside the wooden door, a potted plant at the "
        "entrance. Cozy, welcoming, a little old-fashioned."),
    "naru": dict(at=(38, 19), box=(-100, -40, 100, 70), icon=(LOGO.format("kemuriya"), (0, 0, 1485, 499)),
        refs=["bg_kemurikusa_outside_night.webp"],
        subject="KEMURIYA, a popular stylish shisha lounge on a street corner near the end of the covered shopping arcade. A dark "
        "charcoal-tiled corner building with a deep forest-green fabric awning, black and gold trim, wooden-framed glass double "
        "doors and wide display windows showing a calm green interior with green sofas and warm pendant lights, a brass wall "
        "lamp glowing amber."),
    "adam": dict(at=(50, 30), box=(-75, -30, 90, 30), icon=(LOGO.format("eden"), (36, 53, 605, 719)),
        refs=["bg_eden_shop.webp"],
        subject="EDEN, a shisha lounge in the old downtown, themed like a lush Middle-Eastern garden. A low old building whose "
        "shop front is overgrown with ivy and hanging vines, a deep crimson door under a carved wooden arch, windows glowing "
        "with warm Turkish lanterns, red and dark-green cushions inside, two small apple trees with red apples in terracotta "
        "pots by the entrance. Crimson, deep green, brass gold."),
    "shop": dict(at=(62, 17), box=(-100, -40, 100, 75), icon=(LOGO.format("dr-fookah"), (1337, 281, 662, 260)),
        refs=["bg_fookah_showroom.webp"],
        subject="Dr.fookah, a professional shisha supply wholesale store in a wholesale district. A sturdy two-storey building with "
        "a black and white facade: large bright display windows showing tall glass cabinets lined with jars, small boxes and "
        "metal tins, a dark grey metal awning, a half-raised rolling shutter on one side with stacked cardboard boxes by it. "
        "Professional, organised, charcoal grey, brushed steel and white light."),
    "shishark": dict(at=(88, 38), box=(-100, -60, 100, 27), icon=(LOGO.format("shishark"), (60, 9, 648, 497)),
        refs=["bg_shishark.webp"],
        subject="SHISHARK, a playful shark-themed shisha bar. A bright cobalt-blue shop front with white ocean-wave patterns along "
        "its base, a big friendly cartoon shark sculpture leaping out above the door, round porthole windows glowing warm, a "
        "blue door with a porthole. Fun, nautical, blue and white."),
    "station": dict(at=(9, 39), box=(-90, -40, 100, 48), icon=None,
        refs=[],
        subject="a small local railway station house (the station for the one-stop train to the neighbouring city, on the "
        "railway line along the river just above). A compact station building with a dark tiled gabled roof, cream walls, a "
        "round clock under the gable, an open entrance with ticket gates and a glowing blank route-map panel, a small bus and "
        "taxi stop shelter on the sidewalk in front. Friendly everyday small-town station."),
    "choizap": dict(at=(26, 40), box=(-100, -50, 100, 42), icon=(EXTRA, (844, 49, 633, 459)),
        refs=[],
        subject="Sakutto Gym, a bright modern 24-hour fitness gym. A clean white and orange building with a full-height glass "
        "front through which rows of treadmills, exercise bikes and dumbbell racks are clearly visible under bright white "
        "light, an orange accent stripe along the facade."),
    "minto": dict(at=(35, 69), box=(-100, -30, 100, 85), icon=(LOGO.format("peppermint"), (772, 242, 640, 231)),
        refs=[],
        subject="PEPPERMINT, a cute concept-cafe style shisha lounge popular on social media. A pastel mint-green shop front with "
        "white arched window frames, a pink and white striped scalloped awning, pink heart decorations, a pink door with a "
        "heart window, pastel pink stools visible through the big window, pink and mint balloons by the entrance. Sweet, pop, "
        "mint green and baby pink."),
    "c_station": dict(at=(55, 71), box=(-100, -40, 100, 85), icon=(LOGO.format("c-station"), (1533, 157, 481, 440)),
        refs=["bg_c_station_day.webp"],
        subject="C.STATION, a modern shisha cafe and event space that runs the local shisha competitions. A clean contemporary "
        "building with a tall glass curtain-wall front and flat roof; inside a bright lounge with deep teal sofas, low black "
        "tables, warm string lights and a small raised stage with a spotlight; a blank event banner stand and two small "
        "spotlights on stands by the entrance. Teal, white and warm wood."),
    "cafe": dict(at=(78, 71), box=(-100, -50, 75, 85), icon=(SHEET, (1552, 104, 568, 539)),
        refs=[],
        subject="Kissa Kohaku, a retro Japanese coffee shop (kissaten). A small old building with a dark red-brown brick front, "
        "amber stained-glass windows glowing honey-gold, a brown and cream striped awning, a wooden door with a brass handle, "
        "a blank lit stand sign shaped like a coffee cup and a small potted plant by the door. Nostalgic, amber and brown."),
    "ch5_to_tokyo": dict(at=(9, 90), box=(-100, -60, 100, 94), icon=("assets/ui/map-facilities-delivery-truck-teal.webp", None),
        refs=[],
        subject="the loading dock of Dr.fookah's warehouse, where its delivery truck leaves for Tokyo. A grey industrial "
        "warehouse building with a wide raised loading bay and an open roll-up shutter, stacked cardboard boxes on pallets, and "
        "a delivery truck with a teal cab and a silver box body backed up to the bay."),
    "axe_bar": dict(at=(32, 94), box=(-100, -60, 100, 56), icon=(LOGO.format("axe-bar-map-enamel"), None),
        refs=["bg_axe_lounge_night.webp"],
        subject="an axe-throwing bar. A rustic building with a dark timber and corrugated-steel front, a big open window or "
        "glass garage door through which round wooden target boards on the back wall are clearly visible, crossed axes "
        "decoration above the door, warm industrial lights. Rugged, wood brown and black with warm light."),
    "rest": dict(at=(68, 91), box=(-100, -60, 100, 85), icon=(SHEET, (842, 125, 663, 556)),
        refs=[],
        subject="the hero's home: a modest small three-storey residential apartment house. Light walls, small balconies with "
        "potted plants and a little laundry, an outdoor staircase and mailboxes by the entrance. "
        "Ordinary, lived-in and homely."),
}
