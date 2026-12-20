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
const inDryRegion = (s, day = s?.day) => (s?.flags?._ch2_region === "dubai" && (s.chapter === 4 || s.chapter === 5))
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
const CHOIZAP_WINDOWS = [[731,152,61,28],[815,152,50,28],[1123,156,104,24]];
// 新カフェ店内の窓ガラスだけ。枠・室内の椅子・テーブルへ雨を重ねない。
const CAFE_WINDOWS = [[366,169,31,136],[457,169,13,141],[494,166,62,144],[582,160,138,160],[769,144,84,171],[913,130,31,182]];
// 晴れの昼と夜は縦長の原画。曇りの昼は横長で、サッシの位置が違う。座標の単位だけ共通にする。
const CAFE_TALL_WINDOWS = [[447,158,83,135],[564,154,64,138],[726,149,351,154],[1212,140,65,158]];
const MAP_BG_RE = /^bg_(?:osu_map(?:_tall(?:_station)?)?|map_local|(?:widehanga|tokyo)_map(?:_tall)?)(?:_day|_night)?\.png$/;
// 第2章・柚ヶ谷の窓がある室内（1280×720 背景の実画像で確認した外窓ガラス領域のみ。柱・家具・水槽・暖簾・障子を避ける）
const YUZUGAYA_C_STATION_WINDOWS = [[878,100,24,168],[914,78,34,190],[962,54,34,284],[1114,8,64,300],[1182,8,64,300]];
const YUZUGAYA_SHOP_WINDOWS = [[60,66,96,102],[172,112,70,228],[256,146,48,172]];
const YUZUGAYA_AQUARIUM_WINDOWS = [[6,38,66,310],[152,144,84,204],[272,224,60,124],[358,276,42,72]];
const YUZUGAYA_SENTO_WINDOWS = [[41,104,46,42],[115,146,55,27],[190,181,45,17],[443,147,13,28]];
const VOLK_SHOP_WINDOWS = [[2,8,64,232],[126,48,70,300],[204,80,44,264],[256,98,26,242]];

const OUTDOOR_BG_RE = /^bg_(?:widehanga_station|street|kannon|tonari_outside|shishark|shishark_preparing|ch2_venue_bench|kemurikusa_outside|station_walk|toosu_park|tokyo_benten|tokyo_station)(?:_day|_night)?\.png$/;

const INDOOR_WINDOWS_BY_BG = [
  [/^bg_tonari_inside_(?:day|night)\.png$/, TONARI_WINDOWS],
  [/^bg_home_(?:day|night)\.png$/, HOME_WINDOWS],
  [/^bg_c_station_(?:day|night)\.png$/, C_STATION_WINDOWS],
  [/^bg_choizap(?:_day|_night)?\.png$/, CHOIZAP_WINDOWS],
  [/^bg_cafe_(?:day|night)\.png$/, CAFE_WINDOWS],
  [/^bg_yuzugaya_c_station(?:_night)?\.png$/, YUZUGAYA_C_STATION_WINDOWS],
  [/^bg_yuzugaya_shop\.png$/, YUZUGAYA_SHOP_WINDOWS],
  [/^bg_yuzugaya_aquarium\.png$/, YUZUGAYA_AQUARIUM_WINDOWS],
  [/^bg_yuzugaya_sento\.png$/, YUZUGAYA_SENTO_WINDOWS],
  [/^bg_volk_shop(?:_day)?\.png$/, VOLK_SHOP_WINDOWS],
];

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
  if (MAP_BG_RE.test(file) || OUTDOOR_BG_RE.test(file)) {
    return { mode: "outdoor", windows: [] };
  }
  if (/\/(?:dot|photo2?)\//.test(background)) return { mode: "indoor", windows: [] };
  if (/(?:^|\/)bg_cafe_(day|night)\.(webp|png)(?:[?#]|$)/.test(background)) {
    return { mode: "indoor", windows: CAFE_TALL_WINDOWS };
  }
  const windows = INDOOR_WINDOWS_BY_BG.find(([re]) => re.test(file))?.[1] || [];
  return { mode: "indoor", windows };
}

/** 背景が曇天差分済みか、昼の通常原画か、夜かを判定する（晴天原画に雨が重なる時の色調補正用）。 */
export function weatherSkyTone(background = "", tint = "") {
  const clean = String(background || "").split(/[?#]/)[0];
  if (!clean) return "none";
  if (/_(?:overcast_(?:day|night)|rain_day)\.(?:png|webp)$/.test(clean)) return "overcast";
  if (tint === "night" || /_night\.(?:png|webp)$/.test(clean)) return "night";
  return "day";
}

/** 屋外雨の見え方区分（地図・駅前広場・街路・室内）。 */
export function weatherViewKind(background = "", scene = null) {
  if (!scene) return "none";
  if (scene.mode !== "outdoor") return "indoor";
  const file = weatherFile(background);
  if (MAP_BG_RE.test(file)) return "map";
  if (/^bg_widehanga_station/.test(file)) return "station";
  return "street";
}

// 画面と音で同じ場所を使う。構図の違う別絵には原画の路面や石段を重ねない。
export function rainProfile(background, scene) {
  const view = weatherViewKind(background, scene);
  const file = weatherFile(background);
  const place = !scene ? "none" : view === "map" ? "map"
    : /^bg_kannon_/.test(file) ? "temple" : /^bg_cafe_/.test(file) ? "cafe"
    : /^bg_home_/.test(file) ? "home" : scene.mode === "indoor" ? "indoor" : "street";
  const original = scene && !/\/(?:dot|photo2?)\//.test(background);
  const surface = original && /^bg_street_/.test(file) ? "road"
    : original && place === "temple" && /_rain_(?:day|night)\./.test(String(background).split(/[?#]/)[0]) ? "steps" : "";
  return { view, place, surface, night: /_night\.png$/.test(file), tall: scene?.windows === CAFE_TALL_WINDOWS };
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
    const n = map ? mapCount : count;
    for (let i = 0; i < n; i++) {
      const duration = seconds * pick(.87, 1.2);
      const gust = depth === "near" && !map;
      node.append(el("i.weather-drop", { dataset: { depth }, style: {
        left: `${((i + pick(-.3, 1.3)) * 100 / n).toFixed(2)}%`,
        "--wind": `${(wind + pick(-2.4, 2.4)).toFixed(2)}deg`,
        "--length": `${(length * pick(.72, 1.32)).toFixed(1)}px`,
        "--satellite": `${pick(-34, 34).toFixed(1)}px`,
        opacity: pick(.73, 1).toFixed(2),
        animationDuration: `${duration.toFixed(3)}s` + (gust ? ", 7.3s" : ""),
        animationDelay: `${-pick(0, duration).toFixed(3)}s` + (gust ? ", 0s" : ""),
      } }));
    }
  }
}

// 輪の中心が着水点。駅は横断歩道、通りは手前の路面に寄せ、俯瞰地図の屋根には出さない。
function rainContacts(node, pick, surface, el) {
  for (let i = 0; i < 9; i++) {
    // 道路は奥ほど幅を狭める。観音堂は階段の踏み面と下の石畳だけに置く。
    const y = surface === "steps" ? [66,69,72,75,78,80,92,95,98][i]
      : surface === "road" ? 62 + i * 3.2 + pick(-1, 1) : pick(67, 79);
    const x = surface === "steps" ? pick(39, 61)
      : surface === "road" ? pick(Math.max(35, 66 - (y - 58) * 1.13), 66.8)
      : (i + pick(.16, .84)) * 100 / 9;
    const size = Math.min(31, (y - 55) * pick(.92, 1.32));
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
  host.dataset.time = night ? "night" : "day";
  host.hidden = !scene;
  if (!scene) return;

  const seed = view === "map" ? 175 : view === "station" ? 526 : 303;
  const pick = rainPattern(seed + (sky === "night" ? 197 : 0));
  if (scene.mode === "outdoor") {
    const node = el("div.weather-sheet.outdoor", { dataset: { view, sky } });
    node.append(el("span.weather-mist", { "aria-hidden": "true" }));
    if (view === "station") rainContacts(node, pick, "", el);
    if (surface && view === "street") {
      const ground = el("div.weather-ground", { dataset: { surface } });
      rainContacts(ground, pick, surface, el);
      node.append(ground);
    }
    rainStreaks(node, pick, view === "map", el);
    host.append(node);
    return;
  }

  // ガラスの座標は原画(1280x720)に対する比率。縦版では原画と同じ cover の面に載せる。
  for (const [x, y, w, h] of scene.windows) {
    const node = el("div.weather-sheet.window", { style: {
      left: `${100 * x / 1280}%`, top: `${100 * y / 720}%`,
      width: `${100 * w / 1280}%`, height: `${100 * h / 720}%`,
    } });
    for (let i = 0; i < 5; i++) {
      const duration = pick(4.2, 8.4);
      node.append(el("i.weather-drop", { style: {
        left: `${(i * 18 + pick(6, 20)).toFixed(2)}%`,
        "--length": `${pick(7, 20).toFixed(1)}px`,
        opacity: pick(.45, .88).toFixed(2),
        animationDuration: `${duration.toFixed(2)}s`,
        animationDelay: `${-pick(0, duration).toFixed(2)}s`,
      } }));
    }
    host.append(node);
  }
}
