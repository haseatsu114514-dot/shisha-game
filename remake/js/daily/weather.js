// 天気（旧版 A8/W4）。日ごとに晴れ/雨を、セーブ固有の種から決める（約3割・DAY1 は晴れ固定）。
// 雨の日: マップに雨、観音堂・カフェは雨の回、つむぎは長居、バイトは長居客の追加注文ぶん給料に上乗せ。
import { state } from "../core/state.js";
import { setBackgroundWeatherSource } from "../core/data.js";
import { growthSkill } from "../core/growth-effects.js";

setBackgroundWeatherSource(weatherOf);

const rollsRain = (seed, day) => (Math.imul(seed + day * 7919, 2654435761) >>> 0) % 100 < 30;
const rollsCloud = (seed, day) => (Math.imul(seed + day * 104729, 2246822519) >>> 0) % 100 < 30;
/**
 * 第4章で日本を発った後か。出発の朝の到着・宿の場面は、街の札がまだ "home" のまま読むので、出発の日付で見る。
 * 準備期間の無い旧保存は、出発前のtonari2場面（プロローグの先頭2つ）を読んだ後をドバイとする。
 */
const ch4Abroad = (s, day) => {
  if (s?.chapter !== 4) return false;
  const prep = s.flags?._ch4_prep, progress = s.flags?._ch4;
  if (prep) return prep.departed === true
    || (Number.isInteger(prep.startDay) && Number.isInteger(prep.days) && day >= prep.startDay + prep.days);
  return !!progress && (progress.part !== "prologue" || progress.stage >= 2);
};
/**
 * ドバイには雨を降らせない。雨の抽選が出た日は晴れにする。ドバイにいるのは、第4章・第5章で flags._ch2_region が
 * "dubai"（HUD の街の札と同じ判定）の時と、第4章で日本を発った後。
 */
export const inDryRegion = (s, day = s?.day) => (s?.flags?._ch2_region === "dubai" && (s.chapter === 4 || s.chapter === 5))
  || ch4Abroad(s, day);

export function isRainy(day = state?.day) {
  if (!state || !day || day < 2 || state.phase === "tournament") return false;
  if (state.weatherSeed == null) state.weatherSeed = Math.floor(Math.random() * 100000);
  return !inDryRegion(state, day) && rollsRain(state.weatherSeed, day);
}

/** 渡したセーブで、その日が雨か（読むだけ。種がまだ無いセーブは晴れ扱いで、種を作らない）。台本の読み分けに使う。 */
export function rainyFor(s, day = s?.day) {
  if (!s || !day || day < 2 || s.phase === "tournament" || s.weatherSeed == null) return false;
  return !inDryRegion(s, day) && rollsRain(s.weatherSeed, day);
}

/** 渡したセーブの、その日の空模様（読むだけ。weatherOf と同じ決まり）。次に開く地図の絵を先に選ぶ時に使う。 */
export function weatherFor(s, day = s?.day) {
  if (!s || !day || s.phase === "tournament") return null;
  if (rainyFor(s, day)) return "rain";
  return day >= 2 && s.weatherSeed != null && !rollsRain(s.weatherSeed, day) && rollsCloud(s.weatherSeed, day) ? "cloud" : "sun";
}

/**
 * DAYカードに出す天気（CI109）。雨は isRainy のまま。雨でない日の約3割を「くもり」として見せるだけで、
 * くもりは会話・給料・制作を変えず、専用の曇天画がある背景だけ切り替える。DAY1 は晴れ。大会中は null。
 */
export function weatherOf(day = state?.day) {
  if (!state || !day || state.phase === "tournament") return null;
  if (isRainy(day)) return "rain";
  if (day < 2 || rollsRain(state.weatherSeed, day)) return "sun"; // ドバイで雨の抽選が出た日
  return rollsCloud(state.weatherSeed, day) ? "cloud" : "sun";
}
export const WEATHER_LABEL = { sun: "晴れ", cloud: "くもり", rain: "雨" };

/** 空模様は同じ保存済みの種を読むだけ。表示のために天気を抽選し直さない。第4章の出発前日は、明日（ドバイDAY1）をドバイの天気で出す。 */
export function tomorrowForecast(s = state) {
  if (!growthSkill(s, "K05") || !Number.isFinite(s?.weatherSeed) || s.phase === "tournament") return null;
  const day = (s.day || 1) + 1;
  const rain = rollsRain(s.weatherSeed, day);
  return WEATHER_LABEL[rain ? (inDryRegion(s, day) ? "sun" : "rain") : rollsCloud(s.weatherSeed, day) ? "cloud" : "sun"];
}

/** 雨の日だけ出す回（晴れの日はローテーションに出さない＝天気と文が食い違わない）。施設ごとに順番に読む（daily/spots.js の quietTurn） */
export const RAIN_SPOT_TEXTS = { kannon: ["kannon_rain", "kannon_rain_drops"], cafe: ["cafe_window_rain", "cafe_rain_full"] };

// 雨は背景の外に出す。窓が確認できない店内は音だけにし、部屋の中に降らせない。
const TONARI_WINDOWS = [[2,70,54,245],[88,91,56,237],[300,148,31,160],[351,167,31,137],[830,196,46,108],[898,196,46,108]];
const HOME_WINDOWS = [[681,133,99,134],[803,133,62,134]];
const C_STATION_WINDOWS = [[540,190,17,99],[572,183,23,118],[609,174,39,129],[741,157,53,139],[812,147,51,150],[881,139,38,146],[1061,107,65,209],[1145,91,114,220]];
const CHOIZAP_WINDOWS = [[279,169,31,122],[731,152,61,28],[815,152,50,28],[1123,156,48,24],[1184,156,43,24]];
// 新カフェ店内の窓ガラスだけ。枠・室内の椅子・テーブルへ雨を重ねない。
const CAFE_WINDOWS = [[366,169,31,136],[457,169,13,141],[494,166,62,144],[582,160,138,160],[769,144,84,171],[913,130,31,182]];
// 晴れの昼と夜は縦長の原画。曇りの昼は横長で、サッシの位置が違う。座標の単位だけ共通にする。
const CAFE_TALL_WINDOWS = [[447,158,83,135],[564,154,64,138],[726,149,351,154],[1212,140,65,158]];
const MAP_BG_RE = /^bg_(?:osu_map(?:_tall(?:_station)?|_finale)?|map_local|(?:widehanga|tokyo)_map(?:_tall)?)(?:_day|_night)?\.png$/;
// 第2章・柚ヶ谷の窓がある室内（1280×720 背景の実画像で確認した外窓ガラス領域のみ。柱・家具・水槽・暖簾・障子を避ける）
const YUZUGAYA_C_STATION_WINDOWS = [[878,100,19,168],[916,90,34,190],[976,55,20,238],[1114,8,64,300],[1182,8,64,300]];
const YUZUGAYA_SHOP_WINDOWS = [[83,63,63,111],[180,112,62,228],[270,146,40,172]];
const YUZUGAYA_AQUARIUM_WINDOWS = [[58,92,35,211],[195,164,32,162],[274,209,35,137],[397,271,17,77]];
const YUZUGAYA_SENTO_WINDOWS = [[55,120,35,40],[109,152,30,34],[156,169,18,26],[226,212,28,21]];
const VOLK_SHOP_WINDOWS = [[2,8,64,232],[130,54,54,270],[224,90,22,154],[250,103,11,213]];

const LAB_WINDOWS = [[1,2,45,147],[72,51,102,139],[245,91,35,105],[299,109,21,90]];

// 見えている外窓だけを原画上の [左, 上, 幅, 高さ] で切る（1280×720 換算）。
// 昼夜で窓枠が動く店はファイル名を優先。新幹線の斜めの窓下は CSS でさらに切る。
const INDOOR_WINDOWS_BY_BG = {
  __proto__: null,
  tonari_inside: TONARI_WINDOWS,
  home: [[671,113,100,156],[816,128,51,154]],
  home_day: HOME_WINDOWS,
  home_night: HOME_WINDOWS,
  home_shisha: [[413,3,203,220],[665,3,199,220],[507,250,108,44],[670,250,190,44]],
  c_station: C_STATION_WINDOWS,
  c_station_lobby: C_STATION_WINDOWS,
  choizap: CHOIZAP_WINDOWS,
  cafe: CAFE_WINDOWS,
  yuzugaya_c_station: YUZUGAYA_C_STATION_WINDOWS,
  yuzugaya_shop: YUZUGAYA_SHOP_WINDOWS,
  yuzugaya_aquarium: YUZUGAYA_AQUARIUM_WINDOWS,
  yuzugaya_sento: YUZUGAYA_SENTO_WINDOWS,
  volk_shop: VOLK_SHOP_WINDOWS,
  ageha_cafe: [[2,2,78,348],[111,55,59,282],[186,74,12,256],[337,149,11,156],[360,162,13,145]],
  ageha_room: [[715,133,108,180],[845,133,87,179]],
  ageha_shop: [[404,111,50,192],[474,125,50,175],[549,139,39,162]],
  axe_lounge: [[88,24,30,39],[130,41,43,33],[186,58,36,32],[88,83,30,45],[130,97,43,38],[186,111,36,34],[88,153,30,48],[130,162,43,43],[186,174,36,37],[88,224,30,52],[130,231,43,46],[186,237,36,42]],
  ch2_volk_entry: [[420,78,71,56],[505,78,86,56],[617,81,122,50],[765,80,80,54],[861,81,70,52],[1012,81,20,54]],
  ch3_hotel: [[592,33,240,214]],
  ch3_saku_video: [[940,1,79,95],[1057,1,221,103]],
  ch3_train_arrival: [[448,0,832,612]],
  doctor_lab: [[29,170,89,38],[68,215,50,80],[211,95,85,201],[191,54,35,36],[322,116,38,128],[385,141,29,98]],
  fookah_tokyo: [[569,127,26,35],[569,182,26,106],[614,181,82,225],[715,181,69,229],[797,181,86,229],[903,183,27,46],[903,306,40,104],[614,126,82,35],[715,125,69,33],[804,123,79,34],[903,123,40,36]],
  kumogama_studio: [[1018,117,15,25],[1018,164,15,32],[1053,99,24,32],[1053,154,24,30],[1097,78,30,34],[1097,136,30,40],[1154,48,51,34],[1154,112,51,46],[1238,16,38,39],[1238,90,38,54]],
  longlong_shop: [[891,175,50,167]],
  mukai_attic: [[687,128,83,152],[792,123,92,156]],
  mukai_shop: [[458,66,39,216],[515,66,75,216],[610,66,46,192]],
  ramen_counter: [[17,317,28,53],[17,389,28,62],[65,318,11,50],[65,389,11,62],[224,329,10,43],[224,390,10,51]],
  shiori_room: [[617,167,25,91],[661,167,85,96],[686,267,60,52],[766,125,72,166],[844,231,25,53]],
  shisha9000: [[2,2,26,182],[54,43,60,119],[136,70,50,129],[241,109,29,108]],
  smoke_lab: LAB_WINDOWS,
  smoke_lab_duel: LAB_WINDOWS,
  steve_shop: [[1047,47,75,76],[1047,157,75,58],[1154,25,98,85],[1154,144,105,98]],
  steve_shop_day: [[1078,48,70,77],[1078,157,70,93],[1178,27,79,83],[1180,146,95,71]],
  yohaku_shop: [[676,62,33,248]],
};

// 着水できる地面の [左端%, 右端%, 高さ%]。同じ構図の昼夜は共用。
// 濡れた光と波紋が建物やベンチにかからないよう、奥から手前に並べる。
const SHISHARK_ROAD = [[9,16,70],[12,21,74],[17,26,78],[22,33,82],[31,43,87],[34,56,94]];
const PAVEMENT = {
  ch2_venue_bench: [[41,51,63],[48,61,68],[34,45,73],[50,67,78],[26,50,84],[54,80,89]],
  club_seam_entrance: [[25,32,56],[23,36,63],[31,40,69],[20,35,74],[34,45,81],[18,45,89]],
  kemurikusa_outside: [[31,43,74],[47,58,76],[26,41,84],[44,56,87],[55,70,90],[32,54,93]],
  mukai_backdoor: [[64,68,58],[60,67,62],[53,63,67],[50,59,71],[42,53,76],[61,76,83]],
  shishark: SHISHARK_ROAD,
  shishark_preparing: SHISHARK_ROAD,
  station_walk: [[60,68,58],[55,65,63],[51,62,67],[46,58,71],[56,69,76],[36,55,82]],
  tokyo_benten: [[48,54,56],[45,55,61],[43,54,65],[42,58,70],[40,57,75],[34,62,82]],
  tokyo_park: [[50,55,56],[44,54,61],[40,52,65],[36,55,70],[45,62,75],[31,56,82]],
  tokyo_station: [[47,59,62],[55,68,66],[35,48,69],[45,64,73],[28,45,78],[48,69,83]],
  toosu_park: [[34,42,60],[39,52,64],[33,48,68],[40,53,73],[32,46,78],[41,56,84]],
  widehanga_station: [[47,55,70],[54,66,73],[42,55,76],[36,47,79],[49,60,83],[37,66,88]],
};
const OUTDOORS = new Set(["street", "kannon", "tonari_outside", ...Object.keys(PAVEMENT)]);
const alternateArt = background => /(?:^|\/)(?:dot|photo2?)\//.test(background);
const artName = file => file.replace(/^bg_/, "").replace(/\.png$/, "");
const locationName = file => artName(file).replace(/_(?:day|night)$/, "");

function weatherFile(background) {
  return String(background || "").split(/[?#]/)[0].split("/").pop().replace(/\.webp$/, ".png")
    .replace(/_(?:overcast|rain)_(day|night)\.png$/, "_$1.png");
}

/** 見えている背景と画面に対応する雨。抽選とセーブ値は既存 isRainy を使う。 */
export function rainScene(background, screen) {
  if (["title", "end", "result", "count", "trpg", "staff-roll"].includes(screen)) return null;
  const file = weatherFile(background);
  // ドバイの背景にも雨を重ねない（第5章でドバイへ発つ機内の場面は、街の札が変わる前に読む）
  if (!file || /(?:title|tournament)/.test(file) || /^bg_(?:dubai_|fookah_dubai)/.test(file) || !isRainy()) return null;
  if (MAP_BG_RE.test(file) || OUTDOORS.has(locationName(file))) {
    return { mode: "outdoor", windows: [] };
  }
  if (alternateArt(background)) return { mode: "indoor", windows: [] };
  if (/(?:^|\/)bg_cafe_(day|night)\.(webp|png)(?:[?#]|$)/.test(background)) {
    return { mode: "indoor", windows: CAFE_TALL_WINDOWS };
  }
  const windows = INDOOR_WINDOWS_BY_BG[artName(file)] || INDOOR_WINDOWS_BY_BG[locationName(file)] || [];
  return { mode: "indoor", windows };
}

/** 背景が曇天差分済みか、昼の通常原画か、夜かを判定する（晴天原画に雨が重なる時の色調補正用）。 */
export function weatherSkyTone(background = "", tint = "") {
  const clean = String(background || "").split(/[?#]/)[0];
  if (!clean) return "none";
  if (/_(?:overcast_(?:day|night)|rain_day)\.(?:png|webp)$/.test(clean)) return "overcast";
  if (tint === "night" || /_night\.(?:png|webp)$/.test(clean)
    || /^(?:club_seam_entrance|ch3_saku_video|home|osu_map_finale|mukai_shop|steve_shop|volk_shop|yohaku_shop)$/.test(artName(weatherFile(clean)))) return "night";
  return "day";
}

/** 屋外雨の見え方区分（地図・駅前広場・街路・室内）。 */
export function weatherViewKind(background = "", scene = null) {
  if (!scene) return "none";
  if (scene.mode !== "outdoor") return "indoor";
  const file = weatherFile(background);
  if (MAP_BG_RE.test(file)) return "map";
  if (/^bg_(?:widehanga|tokyo)_station/.test(file)) return "station";
  return "street";
}

// 画面と音で同じ場所を使う。構図の違う別絵には原画の路面や石段を重ねない。
export function rainProfile(background, scene) {
  const view = weatherViewKind(background, scene);
  const file = weatherFile(background);
  const name = locationName(file);
  const night = weatherSkyTone(background) === "night" || /_night\.png$/.test(file);
  const tall = scene?.windows === CAFE_TALL_WINDOWS;
  let place = "none", surface = "";
  if (scene?.mode === "indoor") {
    if (name === "home" || name === "home_shisha") place = "home";
    else if (name === "cafe" || name === "ageha_cafe") place = "cafe";
    else if (name === "ch3_train_arrival") place = "train";
    else place = scene.windows.length ? "window" : "indoor";
  } else if (scene) {
    if (name === "kannon") place = "temple";
    else if (name === "tokyo_park" || name === "toosu_park" || name === "tokyo_benten") place = "park";
    else place = view;
    if (!alternateArt(background)) {
      if (name === "street") surface = "road";
      else if (name === "kannon" && /_rain_(?:day|night)\./.test(String(background).split(/[?#]/)[0])) surface = "steps";
      else if (PAVEMENT[name]) surface = name;
    }
  }
  return { view, place, surface, night, tall };
}

// 天候抽選とは無関係な描画専用の系列。同じ場面に戻っても配置が飛ばず、乱数やセーブを消費しない。
function rainPattern(seed) {
  return (min, max) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return min + (max - min) * seed / 4294967296;
  };
}

// 速さは遠景ほどゆっくり。地図はスクロールする絵の幅が画面の約2倍なので少し増やす。
// 粒ごとに風向きに沿った長さ・初期位相を持たせる。描画中にJSで座標を更新しない。
const RAIN_PLANES = [
  { depth: "far", count: 24, mapCount: 32, length: 17, seconds: 1.14 },
  { depth: "mid", count: 21, mapCount: 31, length: 26, seconds: 0.83 },
  { depth: "near", count: 9, mapCount: 15, length: 39, seconds: 0.61 },
];

function rainStreaks(node, pick, map, el) {
  const wind = pick(5, 10);
  for (const { depth, count, mapCount, length, seconds } of RAIN_PLANES) {
    // 地図だけ、同じ奥行きの数本を同じ風と速さで落とす。遠・中・近の粒数は
    // 変えずに、地図を動かす間も計算するアニメーションを各層5つにまとめる。
    const n = map ? mapCount : count;
    const groups = map ? 5 : n;
    const gust = depth === "near" && !map;
    const streak = () => ({
      "--length": `${(length * pick(.72, 1.32)).toFixed(1)}px`,
      "--satellite": `${pick(-34, 34).toFixed(1)}px`,
      // 一緒に落ちる粒には親の透明度も掛かる。
      opacity: pick(map ? .85 : .73, 1).toFixed(2),
    });
    for (let i = 0; i < groups; i++) {
      const duration = seconds * pick(.87, 1.2);
      const x = i + (map ? pick(.2, .8) : pick(-.3, 1.3));
      const drop = el("i.weather-drop", { dataset: { depth }, style: {
        left: `${(x * 100 / groups).toFixed(2)}%`,
        "--wind": `${(wind + pick(-2.4, 2.4)).toFixed(2)}deg`,
        ...streak(),
        animationDuration: `${duration.toFixed(3)}s` + (gust ? ", 7.3s" : ""),
        animationDelay: `${-pick(0, duration).toFixed(3)}s` + (gust ? ", 0s" : ""),
      } });
      // 余った粒を各組の左右に散らす。位置は親からの距離だけで決まり、毎フレームの更新は不要。
      for (let j = i + groups; j < n; j += groups) {
        const side = Math.floor(j / groups) % 2 ? 1 : -1;
        drop.append(el("i.weather-drop", { dataset: { depth }, style: {
          ...streak(), animation: "none",
          left: `${(side * pick(14, 110)).toFixed(1)}px`,
          top: `${pick(-52, 32).toFixed(1)}px`,
        } }));
      }
      node.append(drop);
    }
  }
}

// 輪の中心が着水点。駅は横断歩道、通りは手前の路面に寄せ、俯瞰地図の屋根には出さない。
function rainContacts(node, pick, surface, el) {
  const bands = PAVEMENT[surface];
  for (let i = 0; i < 9; i++) {
    // 道路は奥ほど幅を狭める。観音堂は階段の踏み面と下の石畳だけに置く。
    const band = bands?.[i % bands.length];
    const y = band ? band[2] + pick(-.55, .55)
      : surface === "steps" ? [66,69,72,75,78,80,92,95,98][i]
      : 62 + i * 3.2 + pick(-1, 1);
    const x = band ? pick(band[0], band[1])
      : surface === "steps" ? pick(39, 61)
      : pick(Math.max(35, 66 - (y - 58) * 1.13), 66.8);
    const size = Math.min(31, Math.max(9, y - 55) * pick(.92, 1.32));
    const duration = pick(1.15, 1.95);
    node.append(el("b.weather-ripple", { style: {
      left: `${x.toFixed(1)}%`,
      top: `${y.toFixed(1)}%`, width: `${size.toFixed(1)}px`,
      animationDuration: `${duration.toFixed(2)}s`,
      animationDelay: `${-pick(0, duration).toFixed(2)}s`,
    } }));
  }
}

/** 背景だけに描く。屋外は雨筋と霞、室内は指定された窓ガラスだけに水滴を置く。 */
export function renderWeatherLayer(host, scene, { sky = "day", view = "street", place = view, surface = "", night = false, tall = false, el } = {}) {
  if (!host || !el) return;
  host.replaceChildren();
  host.dataset.mode = scene?.mode || "none";
  host.dataset.sky = scene ? sky : "none";
  host.dataset.view = scene ? view : "none";
  host.dataset.place = scene ? place : "none";
  host.dataset.format = tall ? "portrait" : "wide";
  host.dataset.time = night || sky === "night" ? "night" : "day";
  host.hidden = !scene;
  if (!scene) return;

  const seed = view === "map" ? 175 : view === "station" ? 526 : 303;
  const pick = rainPattern(seed + (sky === "night" ? 197 : 0));
  if (scene.mode === "outdoor") {
    const node = el("div.weather-sheet.outdoor", { dataset: { view, sky } });
    node.append(el("span.weather-mist", { "aria-hidden": "true" }));
    if (surface) {
      // 水たまりの反射も波紋と同じ範囲に収める。静止画なので描画中の再計算はしない。
      const bands = PAVEMENT[surface];
      const style = {};
      if (bands) {
        style["--pools"] = bands.map(([left, right, y], i) =>
          `radial-gradient(ellipse ${(right - left) / 2}% ${1 + i * .51}% at ${(left + right) / 2}% ${y}%, var(--puddle), transparent)`
        ).join(",");
      }
      const ground = el("div.weather-ground", { dataset: { surface }, style });
      rainContacts(ground, pick, surface, el);
      node.append(ground);
    }
    rainStreaks(node, pick, view === "map", el);
    host.append(node);
    return;
  }

  // ガラスの座標は原画(1280x720)に対する比率。縦版では原画と同じ cover の面に載せる。
  const glass = rainPattern(717);
  for (const [x, y, w, h] of scene.windows) {
    // 停まった粒は一枚のガラスにまとめ、広い窓にも等間隔の模様が出ないようにする。
    const beads = Array.from({ length: Math.min(180, Math.ceil(w * h / 1500)) }, () => {
      const x = glass(1, 98).toFixed(1), y = glass(1, 98).toFixed(1);
      return `${x}cqw ${y}cqh #f2faffaa, ${x}cqw calc(${y}cqh + 1px) #1228429c`;
    });
    const node = el("div.weather-sheet.window", { style: {
      "--beads": beads.join(","),
      left: `${100 * x / 1280}%`, top: `${100 * y / 720}%`,
      width: `${100 * w / 1280}%`, height: `${100 * h / 720}%`,
    } });
    // 格子窓は粒を間引く。車窓は一枚が広く、風で水滴が横へ流れる。
    const train = place === "train";
    const count = train ? 24 : scene.windows.length > 8 && h < 80 ? 2 : 5;
    for (let i = 0; i < count; i++) {
      const duration = train ? pick(1.9, 3.8) : pick(4.2, 8.4);
      node.append(el("i.weather-drop", { style: {
        left: `${((i + pick(.22, .94)) * 100 / count).toFixed(2)}%`,
        "--length": `${pick(7, 20).toFixed(1)}px`,
        opacity: pick(.45, .88).toFixed(2),
        animationDuration: `${duration.toFixed(2)}s`,
        animationDelay: `${-pick(0, duration).toFixed(2)}s`,
      } }));
    }
    host.append(node);
  }
}
