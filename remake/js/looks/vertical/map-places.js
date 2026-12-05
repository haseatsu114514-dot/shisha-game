// 通常のスポット定義に含まれない地域では、その章の行き先カタログを読む。
// 章のコードは該当の地図が開かれるまで読み込まない。
export async function regionSpots(chapter, region) {
  if (chapter === 5) {
    const daily = await import("../../chapters/ch5-daily.js");
    if (region === "tokyo") return daily.chapterFiveTokyoSpots;
    if (region === "dubai") return daily.chapterFiveDubaiSpots;
    if (region === "widehanga") return daily.chapterFiveCitySpots;
    return daily.chapterFiveHomeSpots;
  }
  if (region === "tokyo" && chapter === 3) {
    return (await import("../../chapters/ch3-tokyo-daily.js")).chapterThreeTokyoSpots;
  }
  if (region === "dubai" && chapter === 4) {
    return (await import("../../chapters/ch4-dubai-daily.js")).chapterFourDubaiSpots;
  }
  if (region === "widehanga") {
    const [{ PREPARATION_SPOTS }, { CITY_SHOP, CITY_CHAIN, CITY_OUTINGS }] = await Promise.all([
      import("../../chapters/ch2-preparation.js"), import("../../chapters/ch2-outings.js"),
    ]);
    const spots = [...PREPARATION_SPOTS, CITY_SHOP, CITY_CHAIN, ...CITY_OUTINGS];
    return () => spots;
  }
  return null;
}

// 縦画面の全体地図。看板の下端が街路や建物に来るよう、背景に対する百分率で配置する。
// 橙須の地図は、ピンの足元の建物をその店らしく描いてある（#4772。asset_sources/map-osu-regen-4772/）。
// 1章の7か所（Dr.fookah・KEMURIYA・tonari・家・観音堂・PEPPERMINT・EDEN）が地図の全体に散るよう建物を置いた。
// 店は周りの建物と同じ大きさなので、看板の足は屋根の上に立て、店先が看板の下に見えるようにする。
// 位置を動かす時は地図の絵も合わせて描き直す。線路・タワー・ドーム・観音堂の本堂・アーケード・招き猫には看板を重ねない。
// 地図は 2560x1440（#4800）。街を0.85倍にして四方へ描き足したので、下の段の店先も縦86%より上に来る
// （前の座標から 新x = 7.5 + 0.85x、新y = 3.55 + 0.85y で写した）。縮めた分だけ看板が近づくので、5章で看板が並ぶ
// 駅・Dr.fookah・ジムと、喫茶こはく・斧投げBar・EDEN は、同じ建物の屋根の中で足をずらし、全体表示でも看板を重ねない。
// 縦画面はこの絵の上下を描き足した正方形の絵（bg_osu_map_tall_*・MSV07）を使い、ここの座標を真ん中の帯へ写す（map.js の TALL_BAND）。
const HOME_PINS = {
  station: [33.6, 17.2], shop: [24.5, 33.3], naru: [48.3, 25.7], choizap: [37.2, 41.8],
  tonari: [66.6, 45.2], shishark: [79.8, 32.9], kannon: [16, 59.7], rest: [84, 58], cafe: [55, 64.6],
  minto: [39, 75.8], adam: [66.6, 77], axe_bar: [52.6, 79.6], c_station: [81, 76.7], ch5_to_tokyo: [16, 80.1],
};

// 縦画面の昼の正方形（#4888 採用の v3-5）。この絵は 16:9 を真ん中の帯に置いて上下を足す構図ではなく、
// 街が画面全体に広がっている。ピンは正方形の絵に対する百分率（看板の足を屋根の上へ）。
// 16:9 の本編地図と夜の正方形（tall_night）は上の HOME_PINS + TALL_BAND のまま。
const HOME_PINS_TALL_DAY = {
  station: [15, 13], shop: [26, 32], naru: [50, 19], choizap: [32, 38],
  tonari: [62, 52], shishark: [80, 36], kannon: [16, 50], rest: [89, 46], cafe: [53, 77],
  minto: [26, 72], adam: [66, 80], axe_bar: [41, 77], c_station: [88, 80], ch5_to_tokyo: [12, 82],
};

// 東京の再訪でも、同じ店や公園は同じ位置に置く。
const TOKYO_PINS = {
  home: [25, 17], shop: [12, 30], steve: [33, 40], volk: [64, 28], club: [85, 39],
  mukai: [16, 62], enmaku: [51, 53], saku: [51, 53], kumogama: [72, 67], park: [91, 63],
  gym: [23, 90], room: [41, 79], attic: [41, 79], shrine: [89, 92],
  ch5_to_dubai: [63, 96],
};

const DUBAI_PINS = {
  ch4_dubai_inn: [20, 25], ch4_dubai_naru: [23, 46], ch4_dubai_longlong: [41, 55],
  ch4_dubai_souq: [12, 59], ch5_dubai_souq: [20, 51],
  ch4_dubai_mosque: [7, 40], ch5_dubai_mosque: [7, 43],
  ch4_dubai_shop: [73, 60], ch5_dubai_shop: [73, 60],
  ch4_dubai_alley: [25, 88], ch5_dubai_alley: [25, 88],
  ch4_dubai_creek: [44, 92], ch5_dubai_creek: [44, 92], ch4_dubai_dunes: [9, 89],
  ch5_dubai_sheikh: [20, 29], ch5_dubai_taiyo: [36, 39], ch5_dubai_guest: [7, 66],
};

export function regionPinPosition(region, id, { tallDay = false } = {}) {
  if (region === "home") return (tallDay ? HOME_PINS_TALL_DAY : HOME_PINS)[id];
  if (region === "widehanga" && id === "rojiura_cinema") return [30, 95];
  if (region === "tokyo") return TOKYO_PINS[id.replace(/^ch[35]_tokyo_/, "")];
  if (region === "dubai") return DUBAI_PINS[id];
}
