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
// 店は周りの建物と同じ大きさなので、看板の足は屋根の上に立て、店先が看板の下に見えるようにする。
// 位置を動かす時は地図の絵も合わせて描き直す。線路・タワー・ドーム・観音堂の本堂・アーケード・招き猫には看板を重ねない。
// 橙須の座標は、縦画面で使う正方形の絵（bg_osu_map_tall_*・2048x2048）の割合（MSV09）。16:9 の地図（横画面・会話の背景）
// で中央の帯に集まっていた店を、正方形の上下へ散らして描き直した: 上の段に サクッとジム・Dr.fookah・KEMURIYA・SHISHARK、
// 真ん中に 駅・tonari・観音堂・喫茶こはく・家、下の段に 配送便の倉庫・PEPPERMINT・斧投げBar・EDEN・C.STATION。
const HOME_PINS = {
  choizap: [12, 11.5], shop: [45, 11], naru: [62, 22.5], shishark: [88, 15.5],
  station: [33.6, 31.6], tonari: [66.6, 47.3], kannon: [16, 55.5], rest: [84, 54.5], cafe: [55, 58.2],
  ch5_to_tokyo: [13, 81], minto: [33, 77.5], axe_bar: [49, 85], adam: [66.5, 85], c_station: [85, 80],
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

export function regionPinPosition(region, id) {
  if (region === "home") return HOME_PINS[id];
  if (region === "widehanga" && id === "rojiura_cinema") return [30, 95];
  if (region === "tokyo") return TOKYO_PINS[id.replace(/^ch[35]_tokyo_/, "")];
  if (region === "dubai") return DUBAI_PINS[id];
}
