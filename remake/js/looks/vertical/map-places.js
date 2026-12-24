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
// 端の看板は指が届きにくいので、同じ建物の中で内側へ寄せる（#5959）。看板どうしは全体表示で指1本ぶん離す。
// ここに無い行き先が地図に出る時（第5章だけの行き先など）は、その地域は 16:9 の絵と上の座標のまま出す（map.js の squareCovers）。
const SQUARE_PINS = {
  // 橙須の従来版。高架駅の絵を使わない画面用。
  home: {
    station: [15, 13], shop: [26, 32], naru: [50, 19], choizap: [67, 22],
    tonari: [62, 52], shishark: [80, 36], kannon: [16, 50], rest: [89, 46], cafe: [53, 77],
    minto: [26, 72], adam: [66, 80], axe_bar: [41, 77], c_station: [88, 80], ch5_to_tokyo: [12, 82],
  },
  // 柚ヶ谷（#5959 で描き直し。asset_sources/map-cities-oblique-5959/）。高架の線路の裏に銭湯とボドゲカフェ、駅前に大きな交差点。
  // 県大会ホールとC.STATIONは同じ建物で、右のガラス屋根がホール、左の棟がC.STATION。侠煙堂は大通りから一本入った雑居ビルの2階。
  widehanga: {
    station: [45.5, 34.5], ch2_c_station: [62.5, 36], ch2_tournament_hall: [73.7, 25.7],
    ch2_aquarium: [24.6, 46.4], ch2_shop: [62.6, 55.4], ch2_ageha: [76.2, 47],
    ch2_sento: [26, 30], ch2_kumicho: [75.2, 63.5], ch2_rei: [50, 64],
    rojiura_cinema: [37.4, 72.2], trpg_bar: [38, 22.5], ch5_lab: [62.6, 72.2],
  },
  // 東京（#5959 で描き直し）。れんがの高架ぞいに東京駅と池の公園、ジムはその高架下。配送車は東京店の裏の置き場、空港バスは駅前広場。
  // mukaiと奥の部屋・屋根裏は同じ長い木造店で、奥の端に屋根裏の棟がある。雲窯は池へ抜ける通り。
  tokyo: {
    home: [23.6, 47.8], shop: [25.1, 31.6], enmaku: [49.3, 48.3], saku: [49.3, 48.3],
    mukai: [23.3, 66.8], room: [31, 58.3], attic: [31, 58.3], volk: [75.5, 63.6], steve: [50, 64],
    club: [37.4, 71.9], gym: [65.9, 33.2], park: [59.8, 43.2], shrine: [72.5, 45.3], kumogama: [62.9, 56.9],
    ch5_to_dubai: [36.2, 39.5],
  },
  // ドバイ（#5959 で描き直し）。まっすぐなクリークの左の岸が旧市街、右の岸が街の中心・大会会場・空港、左下の角が砂漠。
  // 屋敷の客間・中庭・主屋は同じ塀の中。宿とロビーは橋のたもと。FESTA は大会会場の前庭の出張ブース。
  dubai: {
    ch4_dubai_inn: [46.9, 30.6], ch4_dubai_naru: [58.6, 30], ch4_dubai_tour_desk: [33.6, 68.2],
    ch4_dubai_souq: [24.8, 49.3], ch5_dubai_souq: [24.8, 49.3], ch4_dubai_mosque: [38.5, 40.1], ch5_dubai_mosque: [38.5, 40.1],
    ch4_dubai_creek: [47.7, 46.9], ch5_dubai_creek: [47.7, 46.9], ch4_dubai_longlong: [50, 64.4],
    ch4_dubai_alley: [47.5, 75.9], ch5_dubai_alley: [47.5, 75.9], ch4_dubai_festa: [75, 75.4],
    ch4_dubai_shop: [62.6, 56.2], ch5_dubai_shop: [62.6, 56.2], ch4_dubai_practice: [75.5, 62.9],
    ch4_dubai_cafe: [75.2, 47.9], ch5_dubai_cafe: [75.2, 47.9],
    ch4_dubai_dunes: [22.8, 75.6], ch5_dubai_home: [80, 37.5], ch5_dubai_noor_desk: [33.6, 68.2],
    ch5_dubai_sheikh: [41.4, 20.4], ch5_dubai_taiyo: [33.6, 29.4], ch5_dubai_guest: [21.8, 31],
  },
};
// 橙須の高架駅の絵（#5515。#5959 でまっすぐな格子の街の斜め見下ろしに描き直した。asset_sources/map-osu-oblique-5959/）。
// 右上は栄（北が右上。テレビ塔の南東にオアシス21、南西に観覧車）、左下は大須（観音堂・アーケード・瓦屋根の店）。
// 押す店はすべて横20〜80%・縦20〜80%の内側に置き、端には線路・ドーム・テレビ塔・オアシス21と家並みだけを置く。
// Dr.fookah と SHISHARK は商店街（アーケード）の交差点の角、tonari は観音堂のすぐ左、配送車は C.STATION の右の倉庫、博士への連絡は家の奥の通り。
// 看板の足は、その店の屋根の上。どの2か所も全体表示で指1本ぶん（44px）以上離す（look_vertical.mjs の map-spots-easy-to-tap）。
const OSU_STATION_PINS = {
  station: [22.5, 20.6], minto: [50, 25.8], choizap: [75.7, 24],
  cafe: [37.2, 33.2], shishark: [50, 41.7], tonari: [24.8, 41.3],
  kannon: [38.4, 45.6], shop: [63, 48.8], naru: [75.2, 41.6],
  axe_bar: [37.4, 65.9], adam: [24.8, 74.8], c_station: [49.1, 72.2],
  rest: [75.2, 72], ch5_to_tokyo: [61.7, 65.8], ch5_call: [75.8, 57],
};
// 出張先は依頼の内容によらず、配送の倉庫の向かいにある横長のビルに置く。
export const osuStationPinPosition = (id, destinationType) =>
  destinationType === "work" ? [62, 79] : OSU_STATION_PINS[id];

// ラクダの行き先は、レース（ミニゲーム）の時は砂漠へ出る道、Dr.fookah の店先で会う時はその店の前
const SQUARE_CAMEL = { game: [35.3, 79.6], meeting: [62, 70.6] };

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
  ch5_dubai_cafe: [90, 64],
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
