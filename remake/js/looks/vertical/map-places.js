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
// ここは 16:9 の地図の座標。縦画面の正方形の地図（bg_*_map_tall_*）は下の SQUARE_PINS を使う。
const HOME_PINS = {
  station: [33.6, 17.2], shop: [24.5, 33.3], naru: [48.3, 25.7], choizap: [37.2, 41.8],
  tonari: [66.6, 45.2], shishark: [79.8, 32.9], kannon: [16, 59.7], rest: [84, 58], cafe: [55, 64.6],
  minto: [39, 75.8], adam: [66.6, 77], axe_bar: [52.6, 79.6], c_station: [81, 76.7], ch5_to_tokyo: [16, 80.1],
};

// 縦画面の正方形の地図（#4888。章ごとに 1:1 で描き直した絵）。街が画面全体に広がる構図で、16:9 の絵を真ん中の帯に置く形ではない。
// ピンは正方形の絵に対する百分率（看板の足を、その店の建物の屋根の上へ）。昼と夜（ドバイは夕景）は同じ構図なので同じ座標を使う。
// 店は周りと同じ大きさの建物の一つとして描いてあり、看板で見分ける。位置を動かす時は絵の建物も確かめる。
// ここに無い行き先が地図に出る時（第5章だけの行き先など）は、その地域は 16:9 の絵と上の座標のまま出す（map.js の squareCovers）。
const SQUARE_PINS = {
  // 橙須の従来版。高架駅の絵を使わない画面用。
  home: {
    station: [15, 13], shop: [26, 32], naru: [50, 19], choizap: [67, 22],
    tonari: [62, 52], shishark: [80, 36], kannon: [16, 50], rest: [89, 46], cafe: [53, 77],
    minto: [26, 72], adam: [66, 80], axe_bar: [41, 77], c_station: [88, 80], ch5_to_tokyo: [12, 82],
  },
  // 柚ヶ谷。駅裏に銭湯とTRPGバー。県大会ホールとC.STATIONは同じビルの別階。侠煙堂は路地の雑居ビル2階。
  widehanga: {
    station: [31, 23.5], ch2_c_station: [68.5, 23.5], ch2_tournament_hall: [81.5, 19],
    ch2_aquarium: [13.5, 42], ch2_shop: [50, 40.5], ch2_ageha: [83.5, 35],
    ch2_sento: [35, 11.5], ch2_kumicho: [88, 50.5], ch2_rei: [54, 65.5],
    rojiura_cinema: [28.5, 68.5], trpg_bar: [19.5, 13.5], ch5_lab: [12.5, 85],
  },
  // 東京。配送車は東京店の裏、空港バスは駅前。mukaiと奥の部屋・屋根裏は同じ木造店。雲窯は池へ抜ける路地。
  tokyo: {
    home: [21, 30.5], shop: [33, 28], enmaku: [36.5, 53], saku: [36.5, 53],
    mukai: [7.5, 53.5], room: [17.5, 51], attic: [17.5, 51], volk: [47.5, 73], steve: [17.5, 67.5],
    club: [36, 84.5], gym: [85.5, 32], park: [67.5, 73], shrine: [86, 72.5], kumogama: [71, 54.5],
    ch5_to_dubai: [53, 22.5],
  },
  // ドバイ。屋敷の中庭と客間は左上、空港は東岸。砂漠へ向かう道は左下の橋を挟んだ両岸。
  dubai: {
    ch4_dubai_inn: [21, 22], ch4_dubai_naru: [32, 31], ch4_dubai_tour_desk: [17.5, 46],
    ch4_dubai_souq: [27, 56], ch5_dubai_souq: [27, 56], ch4_dubai_mosque: [39, 42], ch5_dubai_mosque: [39, 42],
    ch4_dubai_creek: [55, 38], ch5_dubai_creek: [55, 38], ch4_dubai_longlong: [50, 75],
    ch4_dubai_alley: [36, 81], ch5_dubai_alley: [36, 81], ch4_dubai_festa: [21, 75],
    ch4_dubai_shop: [64, 81], ch5_dubai_shop: [64, 81], ch4_dubai_cafe: [79, 74], ch4_dubai_practice: [85, 52],
    ch4_dubai_dunes: [7, 67], ch5_dubai_home: [90, 35], ch5_dubai_noor_desk: [17.5, 46],
    ch5_dubai_sheikh: [21, 22], ch5_dubai_taiyo: [32, 31], ch5_dubai_guest: [10.5, 32],
  },
};
// 橙須の高架駅案01（#5515）。SHISHARKはアーケード東脇の青いひさしの店。配送車は問屋の裏手。
// #5959: 端のスポットを内側へ寄せた。Dr.fookahは左上端から商店街（アーケード北側の店舗列）の中へ移し、
// PEPPERMINTは絵に描かれた自店の建物の店先まで少し下げた（建物自体は元からその場所にある）。
// ジム・休憩所・C.STATION・第5章の2点も端から内側へ寄せた。観音堂は本堂の屋根のまま（東の木立は屋根ではない）。
const OSU_STATION_PINS = {
  shop: [59, 58], minto: [46, 20], cafe: [36, 32], choizap: [83.5, 34], axe_bar: [61.5, 40],
  tonari: [16, 63], kannon: [29.5, 62], naru: [76, 62.5], adam: [34, 80], c_station: [57, 83.5], rest: [76, 83.5],
  station: [23, 39], shishark: [48.5, 62.5],
  ch5_to_tokyo: [27.5, 23.5], ch5_call: [84.5, 74.5],
};
// 出張先は依頼の内容によらず、商店街の南東に置く。
export const osuStationPinPosition = (id, destinationType) =>
  destinationType === "work" ? [66, 73] : OSU_STATION_PINS[id];

// ラクダの行き先は、レース（ミニゲーム）の時は砂漠へ出る道、Dr.fookah の店先で会う時はその店の前
const SQUARE_CAMEL = { game: [9, 83], meeting: [64, 63] };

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

/** 正方形の地図での位置（無ければ undefined）。destinationType はラクダの行き先の出し分けに使う。 */
export function squarePinPosition(region, id, destinationType = "") {
  if (region === "dubai" && id === "ch4_dubai_camel") return SQUARE_CAMEL[destinationType === "game" ? "game" : "meeting"];
  const pins = SQUARE_PINS[region];
  if (!pins || !id) return undefined;
  return pins[region === "tokyo" ? id.replace(/^ch[35]_tokyo_/, "") : id];
}

export function regionPinPosition(region, id) {
  if (region === "home") return HOME_PINS[id];
  if (region === "widehanga" && id === "rojiura_cinema") return [30, 95];
  if (region === "tokyo") return TOKYO_PINS[id.replace(/^ch[35]_tokyo_/, "")];
  if (region === "dubai") return DUBAI_PINS[id];
}
