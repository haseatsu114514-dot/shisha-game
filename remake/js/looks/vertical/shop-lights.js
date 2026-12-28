// 原画の発光面を測った中心 x, y、発光部の幅（px）、店ごとの光の強さ、光を受ける面（指定時のみ）。
// 取付金具や模様は描き足さず、原画の光源に合わせる。
const sign = [["opal", 815, 277, 17, .44], ["opal", 1076, 223, 17, .39]];
const lights = {
  // 会話用のモザイク灯。lanterns.py の笠の中心と直径を元絵の座標へ戻す。
  // 絵に焼き込まれた光を残し、ガラスの中心にだけ弱い揺らぎを重ねる。
  "tonari-mosaic": [
    [74, 168, 100], [151, 218, 61], [159, 55, 76], [196, 255, 47],
    [236, 123, 86], [294, 200, 39], [351, 89, 85], [406, 209, 41],
    [462, 154, 64], [530, 225, 83], [584, 132, 95], [655, 241, 44],
    [675, 104, 50], [724, 206, 36],
  ].map(([x, y, diameter]) => ["opal", 476 + x, y, diameter * .46, .19]),
  // 冒頭の夕景は従来の縦絵専用の配置。
  tonari: [
    ["opal", 160, 150, 62, .38, "plaster"], ["opal", 331, 57, 51, .29],
    ["opal", 478, 188, 41, .35, "window-side"], ["opal", 358, 284, 22, .38], ["opal", 73, 306, 18, .33],
  ],
  "bg_mukai_shop.png": [["opal", 770, 75, 8, .62, "stairs"]],
  "bg_mukai_shop_day.png": [["opal", 1006, 100, 10, .42]],
  "bg_ch2_rei_entry.png": [
    ["spot", 634, 71, 9, .70], ["spot", 714, 74, 10, .79],
    ["spot", 755, 74, 10, .74], ["spot", 809, 70, 9, .68],
  ],
  "bg_ch2_kumicho_entry.png": [["reflector", 367, 103, 20, .53], ["reflector", 857, 103, 20, .56]],
  "bg_yuzugaya_trpg.png": [
    ["lantern", 572, 202, 19, .42], ["lantern", 709, 172, 32, .47, "table"],
    ["lantern", 820, 168, 35, .46, "table"], ["lantern", 460, 227, 11, .29],
  ],
  "bg_fookah_showroom.png": [
    ["spot", 136, 86, 19, .34], ["spot", 193, 136, 17, .45],
    ["spot", 414, 141, 19, .47], ["spot", 606, 141, 18, .45], ["spot", 714, 122, 17, .36],
  ],
  "bg_fookah_tokyo.png": [
    ["spot", 565, 114, 18, .43], ["spot", 614, 143, 16, .46], ["spot", 655, 169, 14, .41],
  ],
  "bg_fookah_dubai.png": [["lantern", 719, 240, 23, .54]],
  "bg_ageha_cafe_day.png": [
    ["opal", 467, 85, 23, .29], ["opal", 589, 170, 15, .32], ["opal", 764, 216, 12, .28],
    ["opal", 1016, 222, 12, .28], ["opal", 1127, 205, 16, .31], ["opal", 1186, 171, 20, .26],
  ],
  "bg_axe_lounge_night.png": [
    ["spot", 683, 82, 15, .49], ["spot", 883, 81, 14, .49], ["spot", 827, 140, 9, .40],
    ["spot", 1072, 176, 8, .39], ["spot", 1105, 40, 13, .42],
  ],
  "bg_dubai_souq_day.png": [["lantern", 503, 163, 27, .53], ["lantern", 625, 269, 13, .43]],
  "bg_dubai_street_night.png": [
    ["lantern", 541, 341, 20, .60], ["lantern", 611, 376, 14, .55], ["lantern", 688, 401, 11, .46],
  ],
  "kemurikusa.png": [
    ["tungsten", 704, 177, 30, .55], ["tungsten", 820, 230, 23, .50], ["tungsten", 883, 261, 18, .48],
    ["tungsten", 1421, 289, 16, .56], ["tungsten", 1540, 247, 24, .59],
  ],
  "peppermint.png": [
    ["opal", 640, 142, 39, .32], ["opal", 822, 190, 59, .36],
    ["opal", 930, 222, 31, .37], ["opal", 1236, 242, 31, .29],
  ],
  "bg_cafe_day.png": [
    ["tungsten", 434, 101, 22, .41], ["tungsten", 191, 201, 16, .40], ["opal", 178, 326, 17, .23],
  ],
  "bg_cafe_night.png": [
    ["tungsten", 429, 102, 24, .65], ["tungsten", 187, 201, 16, .58], ["opal", 177, 327, 19, .49],
  ],
  "bg_eden_shop.png": [
    ["opal", 237, 198, 29, .40], ["opal", 413, 266, 24, .36], ["lantern", 569, 168, 19, .44],
    ["lantern", 480, 174, 18, .34], ["opal", 299, 298, 18, .32], ["opal", 583, 313, 17, .31],
  ],
  "bg_ch2_ageha_entry.png": [
    ["opal", 613, 272, 33, .32], ["opal", 849, 239, 26, .33],
    ["opal", 459, 37, 13, .29], ["opal", 565, 66, 11, .33], ["opal", 633, 86, 10, .28],
  ],
  "bg_ageha_shop.png": [
    ["opal", 689, 84, 15, .35], ["opal", 828, 48, 18, .30],
    ["opal", 818, 126, 11, .32], ["opal", 960, 17, 19, .21], ["opal", 1037, 89, 16, .35],
  ],
  "bg_steve_shop.png": [["reflector", 942, 139, 81, .54], ["opal", 1373, 108, 61, .41]],
  "bg_steve_shop_day.png": [["reflector", 844, 122, 71, .41], ["opal", 1225, 94, 54, .28]],
  "bg_shishark.png": sign,
  "bg_shishark_preparing_night.png": sign,
  "bg_ramen_counter_night.png": [["reflector", 517, 158, 198, .31]],
  "bg_volk_shop.png": [
    ["reflector", 757, 67, 44, .44], ["reflector", 976, 67, 44, .52], ["reflector", 1230, 67, 44, .41],
  ],
  "bg_club_seam.png": [
    ["aqua", 426, 134, 14, .75], ["violet", 497, 134, 15, .79],
    ["violet", 775, 134, 15, .79], ["aqua", 846, 134, 14, .75],
  ],
  "bg_hideaway.png": [
    ["lantern", 898, 170, 36, .48], ["lantern", 1078, 210, 30, .43], ["lantern", 776, 271, 13, .35],
  ],
  "bg_longlong_shop.png": [["lantern", 1182, 296, 49, .41], ["lantern", 875, 395, 24, .46]],
  "bg_dubai_alley_cafe_night.png": [["tungsten", 795, 114, 28, .54]],
};

// Blender の正投影カメラの幅。端までの余白にガラスのにじみと傘の反射がある。
const field = { tungsten: 5.6, opal: 4.6, reflector: 3.6, spot: 15, lantern: 4.8, aqua: 6, violet: 6 };
export function hasShopLights(file) {
  return !!lights[file];
}

export function addShopLights(file, piece, key) {
  if (!lights[file]) return;
  // 小物が切り替わっても同じ電球は同じ明るさから続ける。
  const now = (document.timeline?.currentTime ?? 0) / 1000;
  lights[file].forEach(([model, x, y, width, power, area], i) => {
    const size = width * field[model];
    const bulb = piece("lamps/" + model, [x - size / 2, y - size / 2, size, size], "lamp lamp-" + model);
    if (area) bulb.dataset.spill = area;
    const period = file === "bg_club_seam.png" ? 3.8 : 4.8 + (x % 13) * .13;
    bulb.style.setProperty("--power", key === "table-night" && area === "table" ? power * 1.35 : power);
    bulb.style.setProperty("--period", period + "s");
    bulb.style.setProperty("--phase", -((now + i * 2.17) % period) + "s");
  });
}
