// パッキングは適温帯を動かさず、温まり速度だけを変える（表示用の前提を固定）。
// node remake/test/packing_temperature.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { DB } from "../js/core/data.js";
import { temperatureBands, temperatureAfterSteam } from "../js/craft/conditions.js";

const flavors = JSON.parse(fs.readFileSync(new URL("../../data/flavors.json", import.meta.url))).flavors;
DB.flavorById = Object.fromEntries(flavors.map(f => [f.id, f]));

const base = {
  mix: { double_apple: 9, mint: 3 },
  steamSeconds: 480,
  heat: { heatPower: 50 },
  holes: { total: 24, minimumComplete: true },
  place: "three",
  environment: { rainy: false, ambientC: 23, humidityPercent: 52 },
};

const packs = ["fluffy", "normal", "firm"];
const bands = packs.map(pack => temperatureBands({ ...base, pack }));
assert.deepEqual(bands[0], bands[1]);
assert.deepEqual(bands[1], bands[2]);
assert.equal(bands[0].selected, true);
console.log("[packing temperature] PASS: packing choice does not move temperature bands");

const temps = Object.fromEntries(packs.map(pack => [pack, temperatureAfterSteam({ ...base, pack }, 480)]));
assert(temps.fluffy > temps.normal, `fluffy should warm faster: ${JSON.stringify(temps)}`);
assert(temps.normal > temps.firm, `firm should warm slower: ${JSON.stringify(temps)}`);
// conditions.js の係数: fluffy 1.08 / normal 1 / firm 0.85（表示の「熱の入り」注記と一致させる）
assert(temps.fluffy / temps.normal > 1);
assert(temps.firm / temps.normal < 1);
console.log(`[packing temperature] PASS: warm-up order fluffy(${temps.fluffy.toFixed(4)}) > normal(${temps.normal.toFixed(4)}) > firm(${temps.firm.toFixed(4)})`);

const { drawFeel, drawResistance } = await import("../js/craft/draw-feel.js");
const { judgeLiking } = await import("../js/craft/judge-liking.js");
const { evaluateWater } = await import("../js/craft/water.js");
const { leafDamagePerPull } = await import("../js/craft/flavor-life.js");
const { JUDGE_TASTING, drawPreferenceSummary, TOURNAMENT_PANELS, UNANNOUNCED_SEAT, stationJudgeSeats } = await import("../js/core/judge-preferences.js");
const draws = ["軽い", "普通", "重い"];
const normal = { water: .5, waterResult: evaluateWater(.5, 0), pack: "normal" };
assert.deepEqual([0, .5, 1].map(water => drawFeel({ ...normal, water, waterResult: evaluateWater(water, 0) })), draws);
assert.deepEqual(packs.map(pack => drawResistance({ ...normal, pack })), [-.375, 0, .375]);
assert.deepEqual(packs.map(pack => drawFeel({ ...normal, pack })), ["普通", "普通", "普通"]);
assert.deepEqual(["wide", "small", "shallow"].map(size => drawFeel({ ...normal, holes: { total: 24, holeSizes: { [size]: 24 } } })), draws);
assert.deepEqual([36, 24, 12].map(total => drawFeel({ ...normal, holes: { total } })), draws);
assert.equal(drawFeel({ ...normal, holes: { skipped: true, total: 0 } }), "普通");
assert.equal(drawFeel({ ...normal, water: .2, waterResult: evaluateWater(.2, 0), pack: "firm" }), "軽い");
assert.equal(drawFeel({ ...normal, water: .9, waterResult: evaluateWater(.9, 0), pack: "firm", holes: { total: 35 } }), "重い");
assert.equal(drawFeel({ ...normal, water: .46 }), "普通", "keep a previously confirmed water preference across load");
assert.equal(drawFeel({ water: .46, pack: "normal" }), "軽い");
// 3段階の表示の内側でも現在位置が動き、今後増える配置も穴数から評価できる。
const reading = (total, pack = "normal") => drawResistance({ ...normal, pack, holes: { total } });
assert(reading(23) > reading(24) && reading(24) > reading(25));
assert.equal(drawFeel({ ...normal, holes: { total: 23 } }), "普通");
// 詰め方の1段は標準から3穴ぶん。大きく増減しても水より弱い。
assert.equal(reading(21, "fluffy"), reading(24));
assert.equal(reading(12) - reading(24), 5 / 6);
assert.equal(reading(24) - reading(36), 5 / 6);
assert(reading(60, "firm") < reading(48, "firm"));
const damage = packs.map(pack => leafDamagePerPull({ ...base, pack }));
assert.ok(damage[0] > damage[1] && damage[1] > damage[2]);
// 各区間の中央は全員が狙う位置から0.25離れ、3点から0.375引く。隣は＋1点、正反対は−1点。
const centers = [.46, .50, .54].map(water => ({ ...normal, water, waterResult: evaluateWater(water, 0) }));
const likes = cs => Object.keys(JUDGE_TASTING).filter(judge => judgeLiking(judge, cs).draw === 2.625);
assert.deepEqual(centers.map(likes), [["samechan", "dr_charcoal"], ["uezono", "sensu"], ["emil", "da_silva"]]);
const byPreference = { 軽い: [2.625, 1, -1], 普通: [1, 2.625, 1], 重い: [-1, 1, 2.625] };
for (const [judge, { draw }] of Object.entries(JUDGE_TASTING)) {
  assert.deepEqual(centers.map(cs => judgeLiking(judge, cs).draw), byPreference[draw], judge);
}
// 同じ「軽い」の内側で、水量または穴の数で好みに合わせられる。途中保存を経ても同じ位置。
for (const [water, total, same, doctor] of [[.45, 24, 3, 2.125], [.47, 24, 2.125, 3], [.45, 20, 2.125, 3]]) {
  const cs = JSON.parse(JSON.stringify({ water, waterResult: evaluateWater(water, 0), holes: { total } }));
  assert.equal(drawFeel(cs), "軽い");
  assert.deepEqual(["samechan", "dr_charcoal"].map(judge => judgeLiking(judge, cs).draw), [same, doctor]);
}
assert.equal(judgeLiking("uezono", { ...normal, failed: "burn" }).draw, 0);
assert.equal(judgeLiking("uezono", { ...normal, waterResult: { score: 100 } }).draw, 0);
assert.equal(drawPreferenceSummary(TOURNAMENT_PANELS[3].seats), "軽い1人　普通2人　重い1人");
assert.equal(drawPreferenceSummary(TOURNAMENT_PANELS[4].seats), "軽い1人　普通1人　重い2人");
console.log("[draw feel] PASS: craft inputs, durability, chapter panels, judge preferences and legacy records");

const regionalSeats = TOURNAMENT_PANELS[2].seats;
assert.deepEqual(stationJudgeSeats(2), [UNANNOUNCED_SEAT, "dr_charcoal", "sensu"]);
assert.deepEqual(stationJudgeSeats(2, regionalSeats, true), ["samechan", "dr_charcoal", "sensu"]);
assert.deepEqual(stationJudgeSeats(2, ["uezono", "dr_charcoal", "sensu"]), TOURNAMENT_PANELS[1].seats);
assert.deepEqual(stationJudgeSeats(1), TOURNAMENT_PANELS[1].seats);
console.log("[C.STATION] PASS: keeps the guest seat private and preserves the tournament lineup");
