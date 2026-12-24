// #1081 J08: 第2章の雨演出（背景分類・窓座標・3層雨粒・水紋・色調判定・天候抽選不変）の単体検証
// node --experimental-vm-modules remake/test/ch2_rain_j08.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { newGame, state } from "../js/core/state.js";
import {
  isRainy,
  weatherOf,
  rainScene,
  weatherSkyTone,
  rainProfile,
  weatherViewKind,
  renderWeatherLayer,
} from "../js/daily/weather.js";
import { MAP, STATION, ROOMS } from "../js/chapters/ch2-city-data.js";
import { CH2_SCENE_BACKGROUNDS, CITY_BACKGROUNDS } from "../js/core/city-locations.js";

function mockEl(spec, attrs = {}, children = []) {
  if (Array.isArray(attrs)) { children = attrs; attrs = {}; }
  const [tag, ...classes] = spec.split(".");
  const node = {
    tag: tag || "div",
    classList: new Set(classes.filter(Boolean)),
    dataset: { ...(attrs.dataset || {}) },
    style: { ...(attrs.style || {}) },
    attrs: { ...attrs },
    children: [],
    hidden: false,
    replaceChildren(...next) { this.children = next.flat().filter(Boolean); },
    append(...next) { this.children.push(...next.flat().filter(Boolean)); },
  };
  if (attrs.class) attrs.class.split(/\s+/).filter(Boolean).forEach((c) => node.classList.add(c));
  node.append(children);
  return node;
}

// 1. 雨判定・天候確率・日程は既存仕様のまま変わらない
newGame();
state.chapter = 2;
state.phase = "daily";
state.weatherSeed = 4;
state.day = 1;
assert.equal(isRainy(1), false, "DAY1は常に晴れ");
assert.equal(weatherOf(1), "sun");

// 既存の代表シード（ch2_daily.mjs で使われる day=16: weatherSeed=4 は雨、weatherSeed=0 は晴れ）
state.day = 16;
state.weatherSeed = 4;
assert.equal(isRainy(), true, "weatherSeed=4, day=16 は雨");
assert.equal(weatherOf(), "rain");
state.weatherSeed = 0;
assert.equal(isRainy(), false, "weatherSeed=0, day=16 は晴れ（雨ではない）");
assert.equal(weatherOf(), "sun");

state.weatherSeed = 4;
state.phase = "tournament";
assert.equal(isRainy(), false, "大会中は雨にならない");
assert.equal(weatherOf(), null);
state.phase = "daily";

// 2. 第2章の屋外背景（街マップ昼夜・駅前・会場外ベンチ・KEMURIYA外）が outdoor として判定される
for (const bg of [
  MAP.day,
  MAP.night,
  STATION,
  CH2_SCENE_BACKGROUNDS.venueBench,
  CH2_SCENE_BACKGROUNDS.naruWindow,
  "img/backgrounds/bg_ch2_venue_bench_night.webp",
  "img/backgrounds/bg_kemurikusa_outside_night.webp",
]) {
  const scene = rainScene(bg, "ch2-city");
  assert.deepEqual(scene, { mode: "outdoor", windows: [] }, `屋外背景が outdoor になっていない: ${bg}`);
}
// 恋人の節目の屋外（#3285 の駅までの帰り道・橙須の公園）も、今までの商店街と同じく屋外の雨にする
for (const bg of ["img/backgrounds/bg_station_walk_night.webp", "img/backgrounds/bg_toosu_park_day.webp"]) {
  assert.deepEqual(rainScene(bg, "ch2-city"), { mode: "outdoor", windows: [] }, `屋外背景が outdoor になっていない: ${bg}`);
}

// 3. 第2章の窓なし室内（MELTY PUFF入口・侠煙堂奥・貴方ノ為ノ此ノ煙。・閉店後あげは店・TRPGカフェ・侠煙堂店先）は部屋の中に雨を降らせない
for (const bg of [
  ROOMS.ageha,
  ROOMS.kumicho,
  ROOMS.kuraudo,
  CH2_SCENE_BACKGROUNDS.agehaClosed,
  CITY_BACKGROUNDS.trpg,
  "img/backgrounds/bg_rojiura_cinema_space.webp",
  "img/backgrounds/bg_axe_lane.webp",
  "img/backgrounds/bg_club_seam.webp",
  "img/backgrounds/bg_tonari_customer_hands.webp",
  "img/backgrounds/bg_tonari_opening_coal.webp",
  "img/backgrounds/bg_ryuji_shop.webp",
]) {
  const scene = rainScene(bg, "vn");
  assert.deepEqual(scene, { mode: "indoor", windows: [] }, `窓なし室内に雨が漏れている: ${bg}`);
}

// 4. 第2章の窓あり室内（C.STATION柚ヶ谷昼夜・Dr.fookah柚ヶ谷・都市型水族館・銭湯・鉄の煙）は窓ガラス領域だけに雨を出す
const windowedCh2 = [
  [CITY_BACKGROUNDS.c_station, 5],
  [CITY_BACKGROUNDS.c_station_night, 5],
  [CITY_BACKGROUNDS.shop, 3],
  [CITY_BACKGROUNDS.aquarium, 4],
  [CITY_BACKGROUNDS.sento, 4],
  // MELTY PUFF の入口・閉店後と違い、昼の店内原画には左手の外窓がある。
  ["img/backgrounds/bg_ageha_shop.webp", 3],
  ["../assets/backgrounds/bg_ch2_volk_entry.webp", 6],
  ["img/backgrounds/bg_volk_shop.webp", 4],
  ["img/backgrounds/bg_volk_shop_day.webp", 4],
];
for (const [bg, expectedPanes] of windowedCh2) {
  const scene = rainScene(bg, "vn");
  assert.equal(scene?.mode, "indoor", `窓あり室内が indoor ではない: ${bg}`);
  assert.equal(scene?.windows.length, expectedPanes, `窓数が想定と異なる: ${bg}`);
  for (const [x, y, w, h] of scene.windows) {
    assert(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1280 && y + h <= 720,
      `窓座標が 1280x720 ステージ外に出ている (${bg}): [${x},${y},${w},${h}]`);
    if (bg === CITY_BACKGROUNDS.aquarium) {
      assert(x + w <= 460, `水族館の外窓雨が右側の水槽領域に重なっている: x+w=${x + w}`);
    }
  }
}

// 5. 色調とビュー区分の判定（曇天差分のない第2章昼背景・夜tint・曇天差分済み背景）
assert.equal(weatherSkyTone(MAP.day, ""), "day");
assert.equal(weatherSkyTone(MAP.day, "night"), "night");
assert.equal(weatherSkyTone(MAP.night, ""), "night");
assert.equal(weatherSkyTone(STATION, ""), "day");
assert.equal(weatherSkyTone("img/backgrounds/bg_street_overcast_day.webp", ""), "overcast");
assert.equal(weatherSkyTone("img/backgrounds/bg_kannon_rain_day.webp", ""), "overcast");
assert.equal(weatherSkyTone("img/backgrounds/bg_kannon_rain_night.webp", ""), "night");
assert.equal(rainScene("img/backgrounds/bg_kannon_rain_day.webp", "vn")?.mode, "outdoor");
assert.equal(rainScene("img/backgrounds/bg_kannon_rain_night.webp", "vn")?.mode, "outdoor");

assert.equal(weatherViewKind(MAP.day, rainScene(MAP.day, "map")), "map");
assert.equal(weatherViewKind(STATION, rainScene(STATION, "ch2-city")), "station");
assert.equal(weatherViewKind(CH2_SCENE_BACKGROUNDS.venueBench, rainScene(CH2_SCENE_BACKGROUNDS.venueBench, "vn")), "street");
assert.equal(weatherViewKind(CITY_BACKGROUNDS.c_station, rainScene(CITY_BACKGROUNDS.c_station, "vn")), "indoor");

// 6. DOM 構築（屋外3層 far/mid/near + 霧 + 水紋、室内は1窓5粒の契約維持）
const host = mockEl("div#weather");
renderWeatherLayer(host, rainScene(MAP.day, "map"), { sky: "day", view: "map", el: mockEl });
assert.equal(host.hidden, false);
assert.equal(host.dataset.mode, "outdoor");
assert.equal(host.dataset.sky, "day");
assert.equal(host.dataset.view, "map");
assert.equal(host.children.length, 1);
const outdoorSheet = host.children[0];
const movingDrops = outdoorSheet.children.filter((c) => c.classList.has("weather-drop"));
const outdoorDrops = movingDrops.flatMap(drop => [drop, ...drop.children]);
assert.equal(movingDrops.length, 15);
for (const drop of movingDrops) {
  assert.ok(drop.style.animationDuration);
  assert.ok(drop.children.every(child => child.classList.has("weather-drop")
    && child.dataset.depth === drop.dataset.depth && child.style.animation === "none"));
}
for (const [depth, count] of [["far", 32], ["mid", 31], ["near", 15]]) {
  assert.equal(movingDrops.filter(d => d.dataset.depth === depth).length, 5);
  assert.equal(outdoorDrops.filter(d => d.dataset.depth === depth).length, count);
}
const outdoorMist = outdoorSheet.children.filter((c) => c.classList.has("weather-mist"));
const outdoorRipples = outdoorSheet.children.filter((c) => c.classList.has("weather-ripple"));
assert.equal(outdoorDrops.length, 78);
assert.equal(outdoorMist.length, 1);
assert.equal(outdoorRipples.length, 0, "俯瞰地図の屋根に水紋を置かない");
const depths = new Set(outdoorDrops.map((d) => d.dataset.depth));
assert.deepEqual(depths, new Set(["far", "mid", "near"]), "遠・中・近の3層雨粒が揃っている");

const beforeDrawing = JSON.stringify(state);
function station() {
  renderRain(STATION);
  return host.children[0].children;
}
const strokes = station().filter(c => c.classList.has("weather-drop")).map(c => c.style);
assert.equal(strokes.length, 54);
const plaza = host.children[0].children.find(c => c.classList.has("weather-ground"));
assert.equal(plaza.dataset.surface, "widehanga_station");
assert.equal(plaza.children.filter(c => c.classList.has("weather-ripple")).length, 9);
for (const key of ["--wind", "--length", "animationDuration", "animationDelay"]) {
  assert(new Set(strokes.map(style => style[key])).size > 12, key + " に粒ごとの差がある");
}
assert.deepEqual(station().filter(c => c.classList.has("weather-drop")).map(c => c.style), strokes);
assert.equal(JSON.stringify(state), beforeDrawing, "雨の再描画は天候と進行を変えない");

// 室内窓の構築（ch1_facility_art 互換の 1窓5粒 = windows.length * 5）
const indoorScene = rainScene(CITY_BACKGROUNDS.c_station, "vn");
renderWeatherLayer(host, indoorScene, { sky: "day", view: "indoor", el: mockEl });
assert.equal(host.dataset.mode, "indoor");
assert.equal(host.children.length, indoorScene.windows.length);
const totalWindowDrops = host.children.reduce(
  (sum, sheet) => sum + sheet.children.filter((c) => c.classList.has("weather-drop")).length,
  0,
);
assert.equal(totalWindowDrops, indoorScene.windows.length * 5);

// 縦地図でも目に見えている屋外の雨と音の場所が一致する。雨天原画の時刻も保持する。
function renderRain(file) {
  const scene = rainScene(file, "vn");
  const profile = rainProfile(file, scene);
  renderWeatherLayer(host, scene, { ...profile, sky: weatherSkyTone(file), el: mockEl });
  return host.children[0]?.children.find(n => n.classList.has("weather-ground"));
}
for (const file of [
  "img/backgrounds/bg_osu_map_tall_station_rain_day.webp?v=1",
  "bg_osu_map_tall_station_rain_night.webp#map",
  "bg_osu_map_finale_day.webp", "bg_osu_map_tall_day.png", "bg_widehanga_map_tall_night.webp", "bg_tokyo_map_day.png", "bg_tokyo_map_tall_day.webp",
]) {
  assert.equal(renderRain(file), undefined);
  assert.equal(host.dataset.mode, "outdoor", file);
  assert.equal(host.dataset.view, "map", file);
  assert.equal(host.dataset.place, "map", file);
}
// 地面の切り抜きと音色は表示中の背景に追随する。昼夜とも地面に9か所の着水点。
for (const [place, names] of Object.entries({
  park: ["tokyo_park_day", "tokyo_park_night", "tokyo_benten_day", "tokyo_benten_night", "toosu_park_day"],
  station: ["tokyo_station_day", "tokyo_station_night", "widehanga_station_day"],
  street: ["club_seam_entrance", "mukai_backdoor_day", "mukai_backdoor_night", "ch2_venue_bench_night",
    "kemurikusa_outside_night", "station_walk_night", "shishark", "shishark_preparing_night"],
})) {
  for (const name of names) {
    const ground = renderRain(`img/backgrounds/bg_${name}.webp?v=5`);
    assert.equal(host.dataset.mode, "outdoor", name);
    assert.equal(host.dataset.place, place, name);
    assert.equal(ground.dataset.surface, name.replace(/_(day|night)$/, ""));
    assert.match(ground.style["--pools"], /radial-gradient/);
    assert.equal(ground.children.length, 9);
    for (const ripple of ground.children) {
      assert(ripple.classList.has("weather-ripple"));
      const x = parseFloat(ripple.style.left), y = parseFloat(ripple.style.top);
      assert(x > 0 && x < 100 && y >= 55 && y <= 95, name);
      if (name === "club_seam_entrance") assert(x <= 45, "入口の階段には降らせない");
      if (name.startsWith("shishark")) assert(x < 56 && y > 69, "店の壁には降らせない");
    }
  }
}
for (const name of [
  "ageha_cafe_day", "ageha_room_night", "ageha_shop", "axe_lounge_night", "c_station_lobby",
  "ch3_hotel_night", "ch3_saku_video", "doctor_lab", "fookah_tokyo", "kumogama_studio_day",
  "kumogama_studio_night", "longlong_shop", "mukai_attic", "mukai_shop", "mukai_shop_day",
  "ramen_counter_night", "shiori_room_day", "shiori_room_night", "shisha9000", "smoke_lab",
  "smoke_lab_duel_day", "steve_shop", "steve_shop_day", "tonari_inside", "yohaku_shop", "yohaku_shop_day",
]) {
  const file = `bg_${name}.png#room`;
  assert.equal(renderRain(file), undefined);
  assert.equal(host.dataset.mode, "indoor", name);
  assert.equal(host.dataset.place, name === "ageha_cafe_day" ? "cafe" : "window", name);
  assert(host.children.length > 0 && host.children.every(n => n.classList.has("window")), name);
  for (const [x, y, w, h] of rainScene(file, "vn").windows) {
    assert(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1280 && y + h <= 720, name);
  }
}
renderRain("bg_ch3_train_arrival.webp");
assert.equal(host.dataset.place, "train");
assert.equal(host.children.length, 1);
assert.equal(host.children[0].children.length, 24);
assert.equal(weatherSkyTone("bg_club_seam_entrance.webp"), "night");
assert.equal(weatherSkyTone("bg_mukai_shop.webp"), "night");
assert.equal(weatherSkyTone("bg_mukai_shop_day.webp"), "day");
for (const style of ["dot", "photo", "photo2"]) {
  assert.equal(renderRain(`img/backgrounds/${style}/bg_tokyo_station_day.webp`), undefined);
  assert.equal(host.dataset.mode, "outdoor");
  assert.equal(host.children[0].children.filter(n => n.classList.has("weather-ripple")).length, 0);
  renderRain(`img/backgrounds/${style}/bg_shiori_room_day.webp`);
  assert.equal(host.children.length, 0);
}
assert.equal(renderRain("bg_street_overcast_night.webp").dataset.surface, "road");
assert.equal(host.dataset.time, "night");
assert.equal(renderRain("bg_kannon_rain_day.webp?v=12").dataset.surface, "steps");
assert.equal(host.dataset.place, "temple");
assert.equal(renderRain("bg_kannon_day.webp"), undefined);
assert.equal(renderRain("img/backgrounds/dot/bg_street_night.webp"), undefined);
renderRain("bg_cafe_overcast_day.webp");
assert.equal(host.dataset.place, "cafe");
assert.equal(host.dataset.format, "wide");
assert.equal(host.children.length, 6);
renderRain("bg_cafe_night.webp");
assert.equal(host.dataset.format, "portrait");
assert.equal(host.children.length, 4);
renderRain("bg_home_shisha_night.webp");
assert.equal(host.children.length, 4);
assert.equal(host.dataset.place, "home");
renderRain("bg_home_overcast_night.webp");
assert.equal(host.dataset.place, "home");
assert.equal(host.dataset.format, "wide");
renderRain("bg_eden_shop.webp");
assert.equal(host.dataset.place, "indoor");
assert.equal(host.children.length, 0);
renderRain("bg_dubai_map_tall_day.webp");
assert.equal(host.dataset.place, "none");
assert.equal(host.hidden, true);
assert.equal(JSON.stringify(state), beforeDrawing);

// 7. CSS の軽量化・reduced-motion 対応確認（map-weather の background-position アニメ廃止）
const baseCss = fs.readFileSync(new URL("../css/base.css", import.meta.url), "utf8");
const dailyCss = fs.readFileSync(new URL("../css/daily.css", import.meta.url), "utf8");
assert.match(baseCss, /\.weather-drop\[data-depth="far"\]/);
assert.match(baseCss, /\.weather-drop\[data-depth="mid"\]/);
assert.match(baseCss, /\.weather-drop\[data-depth="near"\]/);
assert.match(baseCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*\.weather-drop,\s*\.weather-ripple\s*\{\s*animation:\s*none;\s*display:\s*none;\s*\}/);
assert.doesNotMatch(dailyCss, /animation:\s*map-rainfall/, "map-weather の重い background-position アニメーションは廃止済み");

console.log("[ch2 rain J08] outdoor/indoor classification, window bounds, 3-tier depth drops, ripples, CSS load & reduced-motion: PASS");
