// 原画の発光面を測った中心 x, y、発光部の幅（px）、店ごとの光の強さ。
// 取付金具や模様は描き足さず、原画の光源に合わせる。
const sign = [["opal", 815, 277, 17, .44], ["opal", 1076, 223, 17, .39]];
const lights = {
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
const field = { tungsten: 5.6, opal: 4.6, reflector: 3.6, lantern: 4.8, aqua: 6, violet: 6 };
export function hasShopLights(file) {
  return !!lights[file];
}

export function addShopLights(file, piece) {
  if (!lights[file]) return;
  // 小物が切り替わっても同じ電球は同じ明るさから続ける。
  const now = (document.timeline?.currentTime ?? 0) / 1000;
  lights[file].forEach(([model, x, y, width, power], i) => {
    const size = width * field[model];
    const bulb = piece("lamps/" + model, [x - size / 2, y - size / 2, size, size], "lamp lamp-" + model);
    const period = file === "bg_club_seam.png" ? 3.8 : 4.8 + (x % 13) * .13;
    bulb.style.setProperty("--power", power);
    bulb.style.setProperty("--period", period + "s");
    bulb.style.setProperty("--phase", -((now + i * 2.17) % period) + "s");
  });
}
