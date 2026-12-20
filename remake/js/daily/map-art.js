// 地図の絵の名前の対応（VMC03・VMC04）。本編の地図（daily/map.js の先読み）と縦画面の地図（looks/vertical/map.js）が使う。
// 絵はどれも同じフォルダに並ぶので、ファイル名だけを置き換える（?v= などの続きは残す）。

// 縦画面の地図は、章ごとに 1:1 で描き直した正方形の絵（#4888）を使う。橙須は共通背景から正方形（core/data.js の BG_ALIASES）。
// #5515・#5319: 橙須を訪れる全章の縦マップに使う高架駅案01。帰郷などの場面背景は差し替えない。
const OSU_MAP = /(?:^|\/)bg_osu_map_(?:tall_)?(?:day|night)\.(?:webp|png)(?=$|[?#])/;
const STATION_MAP = /(bg_osu_map_tall_station_(?:(?:overcast|rain)_)?)(day|night)\.webp(?=$|[?#])/;
export const isOsuStationMapUrl = (url) => STATION_MAP.test(url);

export function osuStationMapFile(url, time, weather) {
  if (!OSU_MAP.test(url) || (time !== "day" && time !== "night") || url.includes("/dot/")) return "";
  const sky = weather === "rain" ? "rain_" : weather === "cloud" ? "overcast_" : "";
  return `backgrounds/bg_osu_map_tall_station_${sky}${time}.webp`;
}

const TALL_MAPS = [
  [/bg_osu_map_(?:tall_)?(day|night)\.(webp|png)(?=$|[?#])/, "bg_osu_map_tall_$1.$2"],
  [/bg_widehanga_map_(day|night)\.(webp|png)(?=$|[?#])/, "bg_widehanga_map_tall_$1.$2"],
  [/bg_tokyo_map_(day|night)\.(webp|png)(?=$|[?#])/, "bg_tokyo_map_tall_$1.$2"],
  // ドバイは昼（bg_dubai_map）と、夜の行動枠の夕景（bg_dubai_map_dusk）
  [/bg_dubai_map\.(webp|png)(?=$|[?#])/, "bg_dubai_map_tall_day.$1"],
  [/bg_dubai_map_dusk\.(webp|png)(?=$|[?#])/, "bg_dubai_map_tall_dusk.$1"],
];

// 同じ地域の、もう一方の時間帯の地図（昼⇔夜。ドバイは昼⇔夕景）。正方形の絵にも使える
const OTHER_TIME = [
  [/(bg_(?:osu|widehanga|tokyo)_map_(?:tall_)?)day\.(webp|png)(?=$|[?#])/, "$1night.$2"],
  [/(bg_(?:osu|widehanga|tokyo)_map_(?:tall_)?)night\.(webp|png)(?=$|[?#])/, "$1day.$2"],
  [/bg_dubai_map\.(webp|png)(?=$|[?#])/, "bg_dubai_map_dusk.$1"],
  [/bg_dubai_map_dusk\.(webp|png)(?=$|[?#])/, "bg_dubai_map.$1"],
  [/bg_dubai_map_tall_day\.(webp|png)(?=$|[?#])/, "bg_dubai_map_tall_dusk.$1"],
  [/bg_dubai_map_tall_dusk\.(webp|png)(?=$|[?#])/, "bg_dubai_map_tall_day.$1"],
];

const swap = (table, url) => {
  const hit = url && table.find(([pattern]) => pattern.test(url));
  return hit ? url.replace(hit[0], hit[1]) : "";
};

/** 縦画面で出す正方形の地図の絵。対応する絵が無い地図（大会の夜の街など）は ""。 */
export const tallMapUrl = (url) => isOsuStationMapUrl(url) ? url : swap(TALL_MAPS, url);

/** 同じ地域の、もう一方の時間帯の地図の絵。地図の絵でなければ ""。 */
export const otherTimeMapUrl = (url) => isOsuStationMapUrl(url)
  ? url.replace(STATION_MAP, (_, prefix, time) => `${prefix}${time === "day" ? "night" : "day"}.webp`)
  : swap(OTHER_TIME, url);
