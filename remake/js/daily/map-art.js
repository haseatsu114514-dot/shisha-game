// 地図の絵の名前の対応（VMC03・VMC04）。本編の地図（daily/map.js の先読み）と縦画面の地図（looks/vertical/map.js）が使う。
// 絵はどれも同じフォルダに並ぶので、ファイル名だけを置き換える（?v= などの続きは残す）。

// 縦画面の地図は、章ごとに 1:1 で描き直した正方形の絵（#4888）を使う。橙須は共通背景から正方形（core/data.js の BG_ALIASES）。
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
export const tallMapUrl = (url) => swap(TALL_MAPS, url);

/** 同じ地域の、もう一方の時間帯の地図の絵。地図の絵でなければ ""。 */
export const otherTimeMapUrl = (url) => swap(OTHER_TIME, url);
