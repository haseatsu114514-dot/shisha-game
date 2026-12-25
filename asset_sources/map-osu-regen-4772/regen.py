#!/usr/bin/env python3
"""#4772 橙須の地図（bg_osu_map_day / night）を1枚の絵として作り直し、店や施設の場所をその店らしい建物にする。

python3 regen.py guide              下絵を作る（今の昼の地図に、店のアイコンを建物を描く場所へ貼る）→ guide/guide_day.png
python3 regen.py day [--n 2]        下絵から昼の地図を描く → originals/day_NN.png
python3 regen.py fix <昼の原画> [--n 2]  描いた昼の地図の店と駅を、街の斜めの向き（等角の格子）に合わせて描き直す
                                    → originals/day_NN.png
python3 regen.py fit <昼の原画> [--n 3]  店の建物を街の縮尺（隣の建物1棟ぶん）に縮めて描き直す → originals/day_NN.png
python3 regen.py blend <昼の原画> [--n 3]  店も街の格子・角度にそろえた普通の建物にし、1階に控えめな手がかりだけ残す
                                    → originals/day_NN.png
python3 regen.py flat <昼の原画> --size 2560x1440 [--n 3]  同じ構図のままフラットベクター調に描き直す
                                    → originals/flat_NN.png（#4800 オーナー決定3「パターンA（フラットベクター）」）
python3 regen.py pixel <昼の原画>   描いた地図を、同じ構図のままドット絵に描き直す試作 → originals/pixel_NN.png
python3 regen.py night <昼の原画>   採用した昼の地図を、同じ街の夜にする → originals/night_NN.png
python3 regen.py hires <原画> --size 2560x1440  採用した絵を、構図も中身も変えずに大きい画素数で描き直す
                                    → originals/hires_NN.png（#4800 で地図は 2560x1440 に決定）
python3 regen.py expand <原画> --size 2560x1440 [--n 2]  街を0.85倍に縮めて四方へ描き足す（下の段の店先を縦86%以内へ）
                                    → originals/expand_NN.png（2026-12-05 オーナー「今までの画風で　サイズだけ今回の
                                    マップ自体も縦にも広くしたり新しいエリア書いたりとかもしていいよ」）
python3 regen.py shops <広げた昼> --size 2560x1440 [--n 2]  店の外観を、内装の背景と台詞で決まっている姿に合わせる
                                    → originals/shops_NN.png（2026-12-05 オーナー「内装や外装が決まってる店はそれを守りたい
                                    窓がある店なら景色とか」「背景を見ると2Fかなって店もある」）
python3 regen.py plants <昼> --size 2560x1440 [--n 2]  緑を本物の日本の繁華街らしく減らす（2026-12-05 オーナー「謎植物多い」）
                                    → originals/plants_NN.png（建物・道・店・名所は動かさない）
python3 regen.py terrace <昼> --size 2560x1440 [--n 2]  緑を減らした地図で、喫茶こはくのテラスの木（木陰の席）だけを戻す
python3 regen.py tall <昼> --size 2048x2048 [--n 2]  縦画面の全体表示用に、16:9の地図を正方形の真ん中に置いて上下を描き足す
                                    → originals/tall_NN.png（2026-12-05 オーナー「全体にしたときに縦幅の余白を埋めたい」）
python3 regen.py night <正方形の昼> --size 2048x2048 --night-ref night_11.png  正方形の夜（照明の手本は16:9の夜）
python3 regen.py export_tall <昼> <夜>  正方形の2枚を assets/backgrounds/bg_osu_map_tall_{day,night}.png に書き出す
python3 regen.py export <昼> <夜>   採用した2枚を原画 assets/backgrounds/bg_osu_map_*.png（2560x1440）に書き出す
                                    （続けて python3 remake/tools/build_images.py と python3 tools/background_catalog.py sync）

アイコンは「ここにこの店」の目印で、出来上がりの絵には描かせない。名所（線路と川・テレビ塔・楕円のガラス屋根の広場・
観音堂・十字のアーケードと招き猫・神社・右の賃貸マンション＝家）は今の地図の位置のまま残す。
出来上がった地図で各店の建物の位置を測り、remake/js/looks/vertical/map-places.js の HOME_PINS をそこへ合わせる。
キーは環境変数 OPENAI_API_KEY。
"""
from __future__ import annotations
import argparse, base64, hashlib, io, json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[1]
API = "https://api.openai.com/v1/images/edits"
BASE = "8f595ebc"  # 作り直す前の地図（main）
OUT_SIZE = "2048x1152"
FINAL = (2560, 1440)  # #4800 オーナー決定: 16:9・2560x1440（生成で出せなければ 2048x1152 を原寸で）
LOGO = "assets/ui/store_logos/{}.webp"
SHEET = "assets/ui/map-facilities-579.webp"
EXTRA = "assets/ui/map-facilities-extra-579.webp"

# 建物を描く場所（地図に対する百分率。建物の中心）、下絵に貼るアイコン、描く建物
PLACES = {
    "tonari": ((70, 49), (LOGO.format("tonari"), (812, 15, 551, 684)),
        "tonari: a small long-established shisha lounge on the ground floor of an old narrow two-storey building; honey-coloured "
        "wooden shop front with big windows glowing warm, through which colourful Turkish mosaic hanging lamps (ruby, turquoise, "
        "amber) are clearly visible; cream plaster walls with deep green trim"),
    "naru": ((47, 22), (LOGO.format("kemuriya"), (0, 0, 1485, 499)),
        "KEMURIYA: a stylish popular shisha lounge on a street corner; dark charcoal-tiled building with a deep forest-green "
        "awning, black and gold trim, wide windows showing a calm green interior with green sofas and warm pendant lights"),
    "adam": ((68, 85), (LOGO.format("eden"), (36, 53, 605, 719)),
        "EDEN: a shisha lounge in the old downtown themed like a lush Middle-Eastern garden; old low building overgrown with ivy "
        "and vines, a deep crimson door under a carved wooden arch, warm Turkish lanterns in the windows, a rooftop garden, two "
        "small apple trees with red apples in terracotta pots at the entrance"),
    "minto": ((40, 85), (LOGO.format("peppermint"), (772, 242, 640, 231)),
        "PEPPERMINT: a cute concept-cafe style shisha lounge; pastel mint-green facade with white arched windows, a pink and "
        "white striped scalloped awning, pink hearts, a pink door with a heart window, pink and mint balloons at the entrance"),
    "shop": ((20, 37), (LOGO.format("dr-fookah"), (1337, 281, 662, 260)),
        "Dr.fookah: a professional shisha supply wholesale store; sturdy black and dark-grey two-storey building with large "
        "bright display windows lined with glass jars, small boxes and metal tins, a dark metal awning, a half-raised rolling "
        "shutter with stacked cardboard boxes"),
    "cafe": ((58, 71), (SHEET, (1552, 104, 568, 539)),
        "Kissa Kohaku: a retro Japanese coffee shop (kissaten); small red-brown brick building with amber stained-glass windows "
        "glowing honey-gold, a brown and cream striped awning, a wooden door and a small stand sign shaped like a coffee cup"),
    "c_station": ((88, 86), (LOGO.format("c-station"), (1533, 157, 481, 440)),
        "C.STATION: a modern shisha cafe and event venue that runs the local shisha competitions; contemporary building with a "
        "tall glass curtain-wall front, inside teal sofas, warm string lights and a small stage with a spotlight"),
    "choizap": ((34, 46), (EXTRA, (844, 49, 633, 459)),
        "Sakutto Gym: a bright modern 24-hour fitness gym; white building with an orange accent stripe and a full-height glass "
        "front through which rows of treadmills, exercise bikes and dumbbell racks are visible"),
    "axe_bar": ((53, 93), (LOGO.format("axe-bar-map-enamel"), None),
        "an axe-throwing bar; rustic dark-timber and corrugated-steel building with a big glass garage door through which round "
        "wooden target boards are visible, crossed axes decoration above the door"),
    "ch5_to_tokyo": ((10, 88), ("assets/ui/map-facilities-delivery-truck-teal.webp", None),
        "Dr.fookah's warehouse: a grey warehouse with a raised loading bay and an open roll-up shutter, cardboard boxes on "
        "pallets, and a delivery truck with a teal cab and a silver box body backed up to the bay"),
    "shishark": ((87, 34), (LOGO.format("shishark"), (60, 9, 648, 497)),
        "SHISHARK: a playful shark-themed shisha bar; bright cobalt-blue shop front with white ocean-wave patterns, a big "
        "friendly cartoon shark sculpture leaping out above the door, round porthole windows"),
    "station": ((30, 16), ("assets/ui/map-facilities-shinkansen-station.webp", None),
        "a small local railway station on the elevated railway line: a compact station building with a dark tiled roof, cream "
        "walls, a round clock and an entrance with ticket gates, connected to a covered platform on the viaduct"),
}
LANDMARKS = ("the elevated railway with the orange-striped train and the river along the top left; the tall lattice TV tower "
             "and the oval glass-roofed plaza with the park trees at the top right; the large red-and-grey Buddhist temple "
             "(Kannon hall) with its grounds, trees and red torii gate on the left; the cross-shaped glass-roofed shopping arcade "
             "in the centre with the giant white beckoning-cat statue at its crossing; the small red shrine with stone stairs "
             "and a plaza right of the centre; and the tall beige apartment block with balconies on the right")
DAY = ("Image 1 is the daytime city map of a Japanese visual novel game: a hand-painted isometric bird's-eye view of a Japanese "
       "downtown. The game's map icons pasted on it on small white plates are placement markers only. Repaint the whole map as one finished, "
       "seamless illustration with exactly the same camera angle, framing and painted style.\n\n"
       "Keep the town layout of Image 1: the street grid and crossings and these landmarks in the same places: {landmarks}.\n\n"
       "Remove every pasted icon and its white plate. At the position of each icon, paint a building that is obviously that kind of place, the "
       "same scale and style as the buildings around it, with its shop front facing the street and easy to recognise even when "
       "the map is shown small. {orient}\n{places}\n\n"
       "Everything else stays ordinary city blocks like in Image 1. No icons, map pins, labels, readable text, letters, numbers "
       "or logos anywhere in the picture (sign panels stay plain). No shisha, hookah or water-pipe equipment.")
# 店を正面向きの箱に描くと、斜めの格子の街から浮く（オーナー指摘「斜めになってるスポットが多いので自然に」）
ORIENT = ("Each of these buildings must stand on its city block exactly like the ordinary buildings around it: the same "
          "isometric angle, its walls running parallel to the diagonal streets so that a front face and a side face are seen, "
          "and its shop front along the street. Never turn a building to face the viewer straight on.")
STATION = ("the local railway station built into the elevated railway line: the tracks and the orange-striped train run "
           "straight through a long platform with a canopy roof on the viaduct, following the direction of the line, and the "
           "station building with its entrance and ticket gates sits under and beside the viaduct, facing a small station "
           "plaza with a bus stop and taxis")
# day_01 で店の建物が描かれた場所（地図に対する百分率）
FIX_AT = {"tonari": (70, 48), "naru": (48, 23), "adam": (66, 87), "minto": (39, 86), "shop": (21, 38), "cafe": (58, 74),
          "c_station": (87, 88), "choizap": (35, 49), "axe_bar": (53, 92), "ch5_to_tokyo": (9, 89), "shishark": (86, 36),
          "station": (27, 12)}
FIX = ("Image 1 is the daytime city map of a Japanese visual novel game: a hand-painted isometric bird's-eye view of a Japanese "
       "downtown whose streets run diagonally. Most shop buildings in it are wrongly drawn facing the viewer straight on, so they "
       "look pasted on and tilted against the town. Repaint the whole map as one finished, seamless illustration with exactly "
       "the same camera angle, framing, painted style and town layout: the same streets, crossings, trees and ordinary "
       "buildings, and these landmarks unchanged: {landmarks}.\n\n"
       "Redraw only the buildings below, each in the same place (given in percent of the picture from the left and from the "
       "top), about the same size and keeping what it looks like. {orient}\n{places}\n\n"
       "Replace the station near the railway at the top left with {station}.\n\n"
       "No icons, map pins, labels, readable text, letters, numbers or logos anywhere in the picture (sign panels stay plain). "
       "No shisha, hookah or water-pipe equipment.")
# day_05 で店の建物が描かれた場所（建物の中心。地図に対する百分率）。駅は高架に組み込んだままにする
FIT_AT = {"tonari": (69, 49), "naru": (47, 25), "adam": (66, 87), "minto": (38, 88), "shop": (21, 37), "cafe": (57, 73),
          "c_station": (87, 88), "choizap": (35, 48), "axe_bar": (54, 91), "ch5_to_tokyo": (9, 89), "shishark": (87, 36)}
# 店がアーケードや周りの建物より大きすぎて街に馴染まない（2026-12-04 オーナー「アーケードに対して店がやけに大きいとかへん」）
FIT = ("Image 1 is the daytime city map of a Japanese visual novel game: a hand-painted isometric bird's-eye view of a Japanese "
       "downtown. The shop buildings listed below are drawn far too big for this town: two or three times the size of the "
       "ordinary buildings around them, dwarfing the narrow glass-roofed shopping arcade, so they do not blend in. Repaint "
       "the whole map as one finished, seamless illustration with exactly the same camera angle, framing, painted style and "
       "town layout: the same streets, crossings, trees, ordinary buildings, the station on the elevated railway at the top "
       "left, and these landmarks unchanged: {landmarks}.\n\n"
       "Redraw each listed shop in the same place (given in percent of the picture from the left and from the top) at the "
       "true scale of the town: a small shop building about the size of one ordinary neighbouring building, roughly 5 percent "
       "of the picture width, two or three storeys, with doors and windows the same size as those of the neighbouring "
       "buildings and of the little shops inside the arcade. {orient} Fill the space that frees up with ordinary small "
       "buildings, sidewalks and street details like the rest of the town. Keep each shop recognisable only by its colours, "
       "awning, shop front and one small decoration, with the same detail and brightness as its neighbours:\n{places}\n\n"
       "No icons, map pins, labels, readable text, letters, numbers or logos anywhere in the picture (sign panels stay plain). "
       "No shisha, hookah or water-pipe equipment.")
# day_07 で店の建物がある場所（建物の中心。地図に対する百分率）と、1階に残す控えめな手がかり。
# 店が斜めや正面を向いて街から浮く（2026-12-04 オーナー「店が斜めを向いてたりも変　ぱっと見で分からなくてもいいから街に馴染ませたい」）
BLEND_AT = {
    "shop": ((20, 39), "a dark grey shop front with a half-raised rolling shutter"),
    "naru": ((47.5, 30), "a deep green awning over a calm warm-lit shop front"),
    "choizap": ((34, 48), "a glass ground floor with a few exercise machines inside"),
    "tonari": ((70, 51), "a honey-coloured wooden shop front with a few small coloured lantern lights"),
    "shishark": ((84.5, 39), "a cobalt-blue shop front with round porthole windows and a small shark figure above the door"),
    "cafe": ((57.7, 76), "red-brown brick walls and a brown-and-cream striped awning"),
    "minto": ((37, 89), "a mint-green ground floor with a pink and white striped awning"),
    "axe_bar": ((52.5, 92), "a dark timber shop front with a big glass garage door"),
    "adam": ((66, 90), "ivy on the walls, a crimson door and two small potted trees at the entrance"),
    "c_station": ((86.7, 89), "a tall glass ground floor with warm light and teal sofas inside"),
    "ch5_to_tokyo": ((9.5, 89), "a grey warehouse with a loading bay and a teal-cab delivery truck"),
}
BLEND = ("Image 1 is the daytime city map of a Japanese visual novel game: a hand-painted isometric bird's-eye view of a Japanese "
         "downtown. Its ordinary buildings all stand on one isometric grid: their walls run parallel to the two diagonal street "
         "directions, so every building shows its left face and its right face at the same angle. A few special buildings in it "
         "break this: they are turned to a different angle, show one flat face to the viewer, or are drawn in a different way "
         "from their neighbours, so they stand out and look pasted on. Repaint the whole map as one finished, seamless "
         "illustration with exactly the same camera angle, framing, painted style and town layout: the same streets, "
         "crossings, trees, the station on the elevated railway at the top left, and these landmarks unchanged: {landmarks}.\n\n"
         "Make every building without exception stand on the same isometric grid at the same angle as its neighbours, with the "
         "same proportions, rooftop clutter (air-conditioning units, water tanks), rows of windows, colours and level of detail. "
         "The buildings at the positions below (percent of the picture from the left and from the top) are small shops: draw "
         "each one as an ordinary low building of this town, the same size and angle as the buildings next to it, and give it "
         "only a subtle hint on its ground floor that can be found when looking closely. Blending into the town matters more "
         "than being recognisable:\n{places}\n\n"
         "No icons, map pins, labels, readable text, letters, numbers or logos anywhere in the picture (sign panels stay plain). "
         "No shisha, hookah or water-pipe equipment.")
HIRES = ("Image 1 is the finished city map of a Japanese visual novel game. Repaint it at a higher resolution as exactly the "
         "same picture: the same camera, framing, composition, every street, building, shop front, vehicle, tree and landmark "
         "in exactly the same place, size, shape and colour, the same painted style and lighting. Only add finer, crisper "
         "detail to edges, windows and textures. No text, no labels, no map pins.")
FLAT = ("Image 1 is the finished daytime city map of a Japanese visual novel game. Redraw it as a clean flat vector "
        "illustration, like a polished SVG city map: flat solid colour fills with at most two flat shade steps per surface "
        "(a lit side and a shaded side), crisp clean geometric edges, simple shapes, no painterly brushwork, no texture, no "
        "noise, no soft gradients, no photographic detail. Keep exactly the same composition, isometric camera angle and "
        "framing: every street, crossing, building footprint and height, vehicle, tree and landmark in the same place and "
        "size, with the same colours. Simplify small clutter (rooftop units, tiny windows, railings) into neat simple shapes. "
        "Keep the subtle ground-floor hints of the small shops (awning colours, shop fronts, the ivy, the small shark, the "
        "delivery truck) so they can still be found when looking closely, and keep every building on the same isometric "
        "grid. Landmarks to keep: {landmarks}. No text, no labels, no logos, no map pins.")
PIXEL = ("Image 1 is the finished daytime city map of a Japanese visual novel game. Redraw it as pixel art, like the town "
         "map of a polished 16-bit era role-playing game: the whole picture about 480 square pixels wide, crisp pixel edges, "
         "clean dark pixel outlines on the buildings, a limited colour palette with flat shading steps, no blur, no "
         "anti-aliasing, no soft gradients. Keep exactly the same composition and camera: every street, crossing, building, "
         "shop front, vehicle, tree and landmark in the same place, the same size and the same colours, so that each shop is "
         "still easy to recognise. No text, no labels, no map pins.")
# 街を縮める倍率と、縮めた街を置く位置（左・上からの百分率）。下の段の店先（今の縦97%）が 86% に、
# 駅の建物の上端（今の7%）が10%近くに来る。ピンは 新x = 7.5 + 0.85x、新y = 3.55 + 0.85y で写り、生成後に実測で合わせる
EXPAND_SCALE, EXPAND_AT = 0.85, (7.5, 3.55)
EXPAND_AREAS = ("along the bottom, a quiet residential district: low two- and three-storey houses and small apartment "
                "buildings with little gardens and balconies, a small neighbourhood park with trees and a sandpit, a coin "
                "parking lot and a street lined with trees; along the left, the river and the elevated railway with the "
                "train continue out of the picture, with ordinary city blocks below them; along the right, more office and "
                "apartment blocks and the park trees continue; along the top, the rooftops of the city blocks beyond the "
                "railway and around the tower plaza continue")
EXPAND = ("Image 1 is the finished daytime city map of a Japanese visual novel game: a hand-painted isometric bird's-eye view "
          "of a Japanese downtown. It has been shrunk and placed inside a larger canvas, and the plain grey margins around it "
          "(about {l}% of the width on the left and on the right, {t}% of the height at the top and {b}% at the bottom) are "
          "empty. Repaint the whole canvas as one finished, seamless illustration. Keep everything of the existing map exactly "
          "where it is in the canvas and at the same size, with the same camera angle, lighting and painted style: every "
          "street, building, shop front, tree, vehicle and these landmarks: {landmarks}.\n\n"
          "Extend the town naturally into the margins so that the picture fills the whole canvas edge to edge with no border, "
          "no frame and no visible seam: continue every street, the elevated railway, the train and the river where they "
          "reach the old edge, on the same isometric grid (the same two diagonal street directions) and at the same scale as "
          "the buildings next to them. New areas: {areas}. The new areas are ordinary parts of the same town: nothing in them "
          "may look like a shop to visit, a landmark, a tower, a temple, a shrine, a stadium or a big sign.\n\n"
          "No icons, map pins, labels, readable text, letters, numbers or logos anywhere in the picture (sign panels stay "
          "plain). No shisha, hookah or water-pipe equipment.")
# 広げた地図の上で、店の建物の位置（広げる前の BLEND_AT を、実測した写し方 新=t+s*旧 で写す）
EXPAND_FIT = (0.85, 7.5, 3.55)
# 店の外観の正本: 店内の背景（assets/backgrounds）・外観の背景・台詞（data/dialogue）から読んだもの。
SHOP_LOOKS = {
    # bg_tonari_inside_*: 2面の窓の外に同じ高さのビルとベランダの手すり。ch5_main「窓の外に、店先の黒板が見えた」
    # 「外から中が見えない」。brand: 小さいが橙須の老舗（元は葉巻のバー）
    "tonari": "tonari, a small long-established shisha lounge on the SECOND floor of an old narrow three-storey building on a "
              "street corner: on the second floor, wooden-framed windows on both street sides with a narrow balcony railing, "
              "warm light and a few small colourful mosaic hanging lamps and hanging green plants only faintly seen through the "
              "glass; the ground floor below is a closed little shop with a shutter, and beside it a narrow doorway with stairs "
              "up and a small A-frame chalkboard on the pavement",
    # bg_kemurikusa_outside_night: 灰色のコンクリートのビルの1階、深緑の日よけ、焦げ茶の木枠の大きな窓、隣にシャッター
    "naru": "KEMURIYA: a ground-floor shop in a grey concrete building: a deep green awning over a wide dark-wood-framed "
            "window and a wooden door, a small chalkboard stand, a closed rolling shutter right next to it",
    # bg_eden_shop: 窓のない、蔦とランタンの囲われた部屋。brand: 林檎の意匠（緑と赤）
    "adam": "EDEN: a low old building whose walls are covered with ivy and vines, with no big shop windows, only a small "
            "crimson door under a warm lantern, and two small potted apple trees at the entrance",
    # peppermint: ミントとピンクの内装、レースのカーテンの窓。growth_lessons「窓から見える席」（通りから中が見える1階）
    "minto": "PEPPERMINT: a ground-floor shop with a pastel mint-green front, a pink and white striped awning, a large window "
             "with a white lace curtain facing the street, and a mint door with a small heart-shaped window",
    # bg_fookah_showroom と ch1_rio: 1階が店（試飲席）、2階は黒いフィルムの窓のショールーム、外に非常階段、問屋街
    "shop": "Dr.fookah: a dark grey and black three-storey building in a wholesale street: on the ground floor a bright shop "
            "front with display windows and a half-raised rolling shutter with stacked cardboard boxes; on the second floor "
            "windows covered with black film; a steel emergency staircase on its side wall",
    # bg_cafe_*: 1階、大きなガラス戸の外にテラス席（籐の椅子・大理石の丸テーブル・黒い鉄の柵）、赤い日よけ、前に街路樹
    "cafe": "Kissa Kohaku, a retro coffee shop on the ground floor: big glass doors and windows under a red scalloped awning, "
            "opening onto a small outdoor terrace with rattan chairs and little round marble tables behind a black iron "
            "railing, shaded by leafy street trees in front",
    # bg_choizap_*: 白い壁に黄緑の差し色、1階のガラス越しにマシン。無人の24時間ジム
    "choizap": "Sakutto Gym, an unmanned 24-hour gym: a white building with lime-green accent stripes and a glass ground floor "
               "through which treadmills and weight racks are seen",
    # bg_c_station_*: 床から天井までの窓が2面、外にビル群と木の上の方。brand: 店舗と同じビルにイベントホール
    "c_station": "C.STATION: a modern mid-rise building that also holds an event hall: the shisha cafe is on the second and "
                 "third floors behind floor-to-ceiling glass windows wrapping the corner, with teal sofas and warm string "
                 "lights seen inside; a glass entrance lobby on the ground floor; leafy trees along the pavement reach up "
                 "to the second floor",
    # bg_shishark: 提灯の古い飲み屋の通り（電柱）に建つ木造2階建ての1階、青い店構え。lover_events「SHISHARKの屋上」
    "shishark": "SHISHARK: the ground floor of an old two-storey wooden building in a narrow old street of small izakaya bars "
                "with paper lanterns and utility poles: a cobalt-blue shop front with white wave patterns, round porthole "
                "windows and a small shark figure above the door; a flat rooftop with a few string lanterns",
    # bg_axe_lounge_night: 赤煉瓦の壁、黒い鉄枠の大きな窓のロフト
    "axe_bar": "the axe-throwing bar: an old red-brick industrial building with large black steel-framed windows and a dark "
               "timber entrance",
    "ch5_to_tokyo": "Dr.fookah's warehouse: a grey warehouse with a loading bay and a delivery truck with a teal cab",
}
SHOPS = ("Image 1 is the daytime city map of a Japanese visual novel game: a hand-painted isometric bird's-eye view of a "
         "Japanese downtown. Repaint the whole map as one finished, seamless illustration with exactly the same camera "
         "angle, framing, painted style and town layout: every street, crossing, tree, vehicle and ordinary building in the "
         "same place, the station on the elevated railway at the top left, and these landmarks unchanged: {landmarks}.\n\n"
         "The buildings at the positions below (percent of the picture from the left and from the top) are places the "
         "player visits. Their interiors and street fronts are already fixed in the game, so redraw each one to match its "
         "description exactly: which floor the shop is on, its colours, its windows and what stands around it. Every one of "
         "them must still stand on the same isometric grid at the same angle as its neighbours, about the same size as the "
         "buildings next to it, with the same rooftop clutter and level of detail, so that it blends into the town:\n"
         "{places}\n\n"
         "No icons, map pins, labels, readable text, letters, numbers or logos anywhere in the picture (sign panels and the "
         "chalkboards stay plain). No shisha, hookah or water-pipe equipment.")
# 緑の決まり（オーナー「謎植物多い」2026-12-05）。同じ形の丸い木が道・交差点・広場・屋上・店先に散らばっていた
GREENERY = ("Greenery must look like a real dense Japanese downtown, where trees are few: trees only inside parks, in the temple "
            "and shrine grounds, along the riverbank, and as one tidy row of street trees along the one or two widest avenues; "
            "small hedges and garden shrubs only inside the fences of detached houses. No tree or bush may stand in a road, "
            "an intersection, a crosswalk, a car park, the middle of a plaza or pavement, on a rooftop or in front of a shop "
            "entrance; no rows of trees along ordinary narrow streets; no weeping willows, no flowering bushes, no vegetable "
            "plots, no potted plants scattered along pavements; no identical round lollipop-shaped trees repeated everywhere.")
PLANTS = ("Image 1 is the finished daytime city map of a Japanese visual novel game: a hand-painted isometric bird's-eye view of "
          "a Japanese downtown. Repaint the whole map as the same finished illustration with the same framing, camera angle, "
          "lighting and painted style. Keep every street, building, shop front, vehicle and these landmarks exactly where and "
          "as they are: {landmarks}. Keep the ivy-covered windowless building with the crimson door and the two small potted "
          "trees at its entrance, and the trees shading the terrace seats of the coffee shop with the red scalloped awning.\n\n"
          "Change only the plants: remove the scattered trees, bushes and potted plants that do not belong, and paint the "
          "pavement, asphalt, plaza paving or ground that would be under them, so the town looks more built-up and less "
          "green. {greenery}\n\n"
          "No icons, map pins, labels, readable text, letters, numbers or logos anywhere in the picture (sign panels stay "
          "plain). No shisha, hookah or water-pipe equipment.")

# plants で喫茶こはくのテラスの木まで消えた時に戻す（ch1_spots「大きな窓の外はテラス席。木の葉ごしに」）。位置は 16:9 の地図の割合
TERRACE_AT = (60, 72)
TERRACE = ("Image 1 is the finished daytime city map of a Japanese visual novel game: a hand-painted isometric bird's-eye view "
           "of a Japanese downtown. Repaint it as the same finished illustration with the same framing, camera angle, lighting "
           "and painted style, keeping every street, building, shop front, vehicle, plant and landmark exactly where and as "
           "they are. Change only one thing: the retro coffee shop with the red scalloped awning, at about {x}% from the left "
           "and {y}% from the top, has a fenced terrace with round tables and chairs; add two leafy deciduous trees growing "
           "inside that terrace fence, so their canopies shade the terrace tables and the seats are seen through the leaves. "
           "Do not add any other tree or plant anywhere. No icons, map pins, labels, readable text, letters, numbers or "
           "logos anywhere in the picture. No shisha, hookah or water-pipe equipment.")

# 縦画面の全体表示用の正方形の地図。16:9の地図（幅いっぱい）を縦の真ん中に置き、上下を描き足す。
# 16:9 の地図の座標 y（%）は、正方形では TALL_TOP + y * TALL_SPAN / 100 になる（remake/js/looks/vertical/map.js と同じ値）
TALL = (2048, 2048)
TALL_TOP, TALL_SPAN = 21.875, 56.25
TALL_AREAS = ("along the top, beyond the elevated railway and the river: more ordinary city blocks of offices and apartment "
              "buildings, one small park and the river with a bridge continuing to the edge; along the bottom: the quiet "
              "residential district continues, with low houses and small apartment buildings packed close together along "
              "narrow streets, one small playground and a little canal with a footbridge")
TALL_PROMPT = ("Image 1 is the finished daytime city map of a Japanese visual novel game: a hand-painted isometric bird's-eye "
               "view of a Japanese downtown. It fills the full width of a square canvas, and the plain grey bands above and "
               "below it (each about 22% of the height) are empty. Repaint the whole square canvas as one finished, seamless "
               "illustration. Keep everything of the existing map exactly where it is in the canvas and at the same size, "
               "with the same camera angle, lighting and painted style: every street, building, shop front, tree, vehicle "
               "and these landmarks: {landmarks}.\n\n"
               "Extend the same town naturally into the empty bands so that the picture fills the whole canvas edge to edge, "
               "still seen from the same high bird's-eye angle (no sky, no horizon, no distant skyline), with no border and "
               "no visible seam: continue every street, the elevated railway, the train and the river where they reach the "
               "old edge, on the same isometric grid and at the same scale. New areas: {areas}. The new areas are ordinary "
               "parts of the same town: nothing in them may look like a shop to visit, a landmark, a tower, a temple, a "
               "shrine, a stadium or a big sign. {greenery}\n\n"
               "No icons, map pins, labels, readable text, letters, numbers or logos anywhere in the picture (sign panels "
               "stay plain). No shisha, hookah or water-pipe equipment.")
NIGHT = ("Image 1 is the finished daytime city map of a Japanese visual novel game. Image 2 is an older night version of the same "
         "town: use it only as the reference for the night lighting and colours. Repaint Image 1 as the same map at night: keep "
         "every street, building, shop front, landmark, tree and detail of Image 1 exactly where and as they are, with the "
         "same camera and framing, and change only the lighting: deep blue-violet night shading, warm glowing windows, lit "
         "shop fronts, street lamps and the warm glow of the shopping arcade, like Image 2. Keep the drawing style of Image 1 "
         "exactly (the same hand-painted look, line work and level of detail; for a flat vector map: flat colour fills, at "
         "most two flat shade steps, crisp edges, no painterly texture); take only the colours of the night light from "
         "Image 2, even where its town layout differs from Image 1. No text, no labels, no map pins.")


def git_image(rel: str) -> Image.Image:
    raw = subprocess.run(["git", "-C", str(REPO), "show", f"{BASE}:{rel}"], check=True, capture_output=True).stdout
    return Image.open(io.BytesIO(raw)).convert("RGB")


def icon(spec) -> Image.Image:
    path, frame = spec
    im = Image.open(REPO / path).convert("RGBA")
    if frame:
        x, y, w, h = frame; im = im.crop((x, y, x + w, y + h))
    return im.crop(im.getchannel("A").getbbox())


def guide() -> Path:
    base = git_image("assets/backgrounds/bg_osu_map_day.png").convert("RGBA")
    W, H = base.size
    for name, ((x, y), spec, _) in PLACES.items():
        im = icon(spec); im.thumbnail((round(W * 0.07), round(H * 0.10)), Image.LANCZOS)
        # 地図の上で目印と分かるよう、白い札に載せる
        plate = Image.new("RGBA", (im.width + 16, im.height + 12), (0, 0, 0, 0))
        ImageDraw.Draw(plate).rounded_rectangle([0, 0, plate.width - 1, plate.height - 1], 10, fill=(255, 252, 244, 235),
                                                outline=(60, 40, 30, 255), width=2)
        plate.alpha_composite(im, (8, 6))
        base.alpha_composite(plate, (round(x * W / 100 - plate.width / 2), round(y * H / 100 - plate.height / 2)))
    out = ROOT / "guide" / "guide_day.png"; out.parent.mkdir(exist_ok=True)
    base.convert("RGB").save(out)
    return out


def png(im: Image.Image) -> bytes:
    buf = io.BytesIO(); im.save(buf, "PNG"); return buf.getvalue()


def call(files, prompt, args, tag, mask=None):
    data = {"model": args.model, "prompt": prompt, "size": args.size, "quality": args.quality, "n": "1", "output_format": "png"}
    headers = {"Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}"}
    t0 = time.time()
    for attempt in range(3):
        sent = files + ([("mask", ("mask.png", mask, "image/png"))] if mask else [])
        r = requests.post(API, headers=headers, data=data, files=sent, timeout=1200)
        if r.status_code == 200:
            break
        if r.status_code in (429, 500, 502, 503) and attempt < 2:
            time.sleep(30 * (attempt + 1)); continue
        return f"NG {tag}: {r.status_code} {r.text[:400]}"
    raw = base64.b64decode(r.json()["data"][0]["b64_json"])
    out = ROOT / "originals"; out.mkdir(exist_ok=True)
    # 不採用の画像を整理した後も、制作記録にある番号は再利用しない。
    log = out / "log.jsonl"
    history = log.read_text(encoding="utf-8") if log.exists() else ""
    n = 1
    while True:  # 同時に仕上がった候補が同じ番号を取り合わないよう、新規作成でだけ書く
        dest = out / f"{tag}_{n:02d}.png"
        if f'"{dest.name}"' in history:
            n += 1
            continue
        try:
            with open(dest, "xb") as f:
                f.write(raw)
            break
        except FileExistsError:
            n += 1
    rec = {"file": dest.name, "sha256": hashlib.sha256(raw).hexdigest(), "model": args.model, "quality": args.quality,
           "size": args.size, "endpoint": "images/edits", "inputs": [f[1][0] for f in files] + (["mask.png"] if mask else []),
           "prompt": prompt,
           "seconds": round(time.time() - t0, 1)}
    with log.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    return f"OK {dest.name} {rec['seconds']}s"


def day(args):
    g = Image.open(guide())
    places = "\n".join(f"- the {icon_name(n)} icon: {STATION if n == 'station' else desc}"
                       for n, (_, _, desc) in PLACES.items())
    prompt = DAY.format(landmarks=LANDMARKS, places=places, orient=ORIENT)
    files = [("image[]", ("guide_day.png", png(g), "image/png"))]
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, prompt, args, "day"), range(args.n))))


def icon_name(name: str) -> str:
    return {"tonari": "tonari lantern logo", "naru": "KEMURIYA logo", "adam": "EDEN apple logo", "minto": "PEPPERMINT logo",
            "shop": "Dr.fookah logo", "cafe": "coffee cup and croissant", "c_station": "C.STATION logo",
            "choizap": "gym (Sakutto Gym)", "axe_bar": "axe bar badge", "ch5_to_tokyo": "teal delivery truck",
            "shishark": "SHISHARK shark logo", "station": "train station"}[name]


def fix(args):
    d = Image.open(ROOT / "originals" / args.names[0]).convert("RGB")
    places = "\n".join(f"- at about {FIX_AT[n][0]}% / {FIX_AT[n][1]}%: {desc}" for n, (_, _, desc) in PLACES.items()
                       if n != "station")
    prompt = FIX.format(landmarks=LANDMARKS, orient=ORIENT, places=places, station=STATION)
    files = [("image[]", (args.names[0], png(d), "image/png"))]
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, prompt, args, "day"), range(args.n))))


def fit(args):
    d = Image.open(ROOT / "originals" / args.names[0]).convert("RGB")
    places = "\n".join(f"- at about {FIT_AT[n][0]}% / {FIT_AT[n][1]}%: {desc}" for n, (_, _, desc) in PLACES.items()
                       if n in FIT_AT)
    prompt = FIT.format(landmarks=LANDMARKS, orient=ORIENT, places=places)
    files = [("image[]", (args.names[0], png(d), "image/png"))]
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, prompt, args, "day"), range(args.n))))


def blend(args):
    d = Image.open(ROOT / "originals" / args.names[0]).convert("RGB")
    places = "\n".join(f"- at about {x}% / {y}%: {hint}" for (x, y), hint in BLEND_AT.values())
    prompt = BLEND.format(landmarks=LANDMARKS, places=places)
    files = [("image[]", (args.names[0], png(d), "image/png"))]
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, prompt, args, "day"), range(args.n))))


def hires(args):
    d = Image.open(ROOT / "originals" / args.names[0]).convert("RGB")
    files = [("image[]", (args.names[0], png(d), "image/png"))]
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, HIRES, args, "hires"), range(args.n))))


def flat(args):
    d = Image.open(ROOT / "originals" / args.names[0]).convert("RGB")
    files = [("image[]", (args.names[0], png(d), "image/png"))]
    prompt = FLAT.format(landmarks=LANDMARKS)
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, prompt, args, "flat"), range(args.n))))


def pixel(args):
    d = Image.open(ROOT / "originals" / args.names[0]).convert("RGB")
    files = [("image[]", (args.names[0], png(d), "image/png"))]
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, PIXEL, args, "pixel"), range(args.n))))


def night(args):
    d = Image.open(ROOT / "originals" / args.names[0]).convert("RGB")
    old = (Image.open(ROOT / "originals" / args.night_ref).convert("RGB") if args.night_ref
           else git_image("assets/backgrounds/bg_osu_map_night.png"))
    files = [("image[]", ("day.png", png(d), "image/png")), ("image[]", ("old_night.png", png(old), "image/png"))]
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, NIGHT, args, "night"), range(args.n))))


def expand_canvas(name: str):
    """縮めた街を置いた下絵と、描き足す所（余白と、つなぎ目の細い帯）を透明にしたマスク。"""
    W, H = FINAL
    src = Image.open(ROOT / "originals" / name).convert("RGB")
    w, h = round(W * EXPAND_SCALE), round(H * EXPAND_SCALE)
    x0, y0 = round(W * EXPAND_AT[0] / 100), round(H * EXPAND_AT[1] / 100)
    canvas = Image.new("RGB", FINAL, (160, 160, 160))
    canvas.paste(src.resize((w, h), Image.LANCZOS), (x0, y0))
    mask = Image.new("RGBA", FINAL, (0, 0, 0, 0))
    seam = round(W * 0.012)  # つなぎ目は描き直させる
    mask.paste((0, 0, 0, 255), (x0 + seam, y0 + seam, x0 + w - seam, y0 + h - seam))
    return canvas, mask  # 下絵はいつでも作り直せるので保存しない


def expand(args):
    canvas, mask = expand_canvas(args.names[0])
    l, t = EXPAND_AT
    b = round(100 - t - 100 * EXPAND_SCALE, 1)
    prompt = EXPAND.format(l=l, t=t, b=b, landmarks=LANDMARKS, areas=EXPAND_AREAS)
    files = [("image[]", ("expand_canvas.png", png(canvas), "image/png"))]
    use_mask = None if args.no_mask else png(mask)
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, prompt, args, "expand", use_mask), range(args.n))))


def shops(args):
    d = Image.open(ROOT / "originals" / args.names[0]).convert("RGB")
    sc, tx, ty = EXPAND_FIT
    places = "\n".join(f"- at about {tx + sc * x:.0f}% / {ty + sc * y:.0f}%: {SHOP_LOOKS[n]}"
                        for n, ((x, y), _) in BLEND_AT.items())
    prompt = SHOPS.format(landmarks=LANDMARKS, places=places)
    files = [("image[]", (args.names[0], png(d), "image/png"))]
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, prompt, args, "shops"), range(args.n))))


def plants(args):
    d = Image.open(ROOT / "originals" / args.names[0]).convert("RGB")
    prompt = PLANTS.format(landmarks=LANDMARKS, greenery=GREENERY)
    files = [("image[]", (args.names[0], png(d), "image/png"))]
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, prompt, args, "plants"), range(args.n))))


def terrace(args):
    d = Image.open(ROOT / "originals" / args.names[0]).convert("RGB")
    prompt = TERRACE.format(x=TERRACE_AT[0], y=TERRACE_AT[1])
    files = [("image[]", (args.names[0], png(d), "image/png"))]
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, prompt, args, "terrace"), range(args.n))))


def tall(args):
    W, H = TALL
    src = Image.open(ROOT / "originals" / args.names[0]).convert("RGB")
    bh = round(H * TALL_SPAN / 100)
    canvas = Image.new("RGB", TALL, (160, 160, 160))
    canvas.paste(src.resize((W, bh), Image.LANCZOS), (0, round(H * TALL_TOP / 100)))
    prompt = TALL_PROMPT.format(landmarks=LANDMARKS, areas=TALL_AREAS, greenery=GREENERY)
    files = [("image[]", ("tall_canvas.png", png(canvas), "image/png"))]
    with ThreadPoolExecutor(args.n) as pool:
        print("\n".join(pool.map(lambda _: call(files, prompt, args, "tall"), range(args.n))))


def export_tall(args):
    for tod, file in zip(("day", "night"), args.names):
        im = Image.open(ROOT / "originals" / file).convert("RGB")
        if im.size != TALL:
            im = im.resize(TALL, Image.LANCZOS)
        dest = REPO / "assets/backgrounds" / f"bg_osu_map_tall_{tod}.png"
        im.save(dest, "PNG", optimize=True)
        print(dest.relative_to(REPO), im.size)


def export(args):
    for tod, file in zip(("day", "night"), args.names):
        im = Image.open(ROOT / "originals" / file).convert("RGB").resize(FINAL, Image.LANCZOS)
        dest = REPO / "assets/backgrounds" / f"bg_osu_map_{tod}.png"
        im.save(dest, "PNG", optimize=True)
        print(dest.relative_to(REPO), im.size)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["guide", "day", "fix", "fit", "blend", "hires", "flat", "pixel", "night", "expand", "shops", "plants", "terrace", "tall", "export", "export_tall"])
    ap.add_argument("names", nargs="*")
    ap.add_argument("--model", default="gpt-image-2.6-sunburst")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--n", type=int, default=1)
    ap.add_argument("--size", default=OUT_SIZE)
    ap.add_argument("--night-ref", help="night の照明の手本（originals/ の夜の原画。省くと作り直す前の main の夜）")
    ap.add_argument("--no-mask", action="store_true", help="expand でマスクを送らない（描き足す所は灰色の余白だけで示す）")
    args = ap.parse_args()
    if args.mode == "guide":
        print(guide())
    else:
        {"day": day, "fix": fix, "fit": fit, "blend": blend, "hires": hires, "flat": flat, "pixel": pixel, "night": night, "expand": expand, "shops": shops, "plants": plants, "terrace": terrace, "tall": tall, "export": export,
         "export_tall": export_tall}[args.mode](args)
    return 0


if __name__ == "__main__":
    sys.exit(main())
