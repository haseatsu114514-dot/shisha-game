// node remake/tools/balance/rival_judging.mjs --n 300 --seed 1
// 実際の勝率ではなく、同じ一台を全員・各レベルに出した時の感度を比較する。
// 初期装備・好調・晴れ・盤と熟練の上乗せなし。対戦相手のレベル補正だけを動かす。
// measure.mjs と共通の入力誤差に、穴あけの押し始めと長さのばらつきを加える。
// 調整は提供時と同じく目標温度からの誤差で近似。操作途中の失敗やリトライは含まない。
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import assert from "node:assert/strict";

const { values } = parseArgs({ options: { n: { type: "string", default: "300" }, seed: { type: "string", default: "1" } } });
const n = Number(values.n), seed = Number(values.seed);
assert(Number.isSafeInteger(n) && n > 0 && Number.isSafeInteger(seed), "Use a positive sample count and integer seed");
globalThis.document = { addEventListener() {} };
globalThis.window = {};
globalThis.localStorage = { getItem: () => null };
Math.random = () => { throw Error("Unseeded random draw"); };
const { DB } = await import("../../js/core/data.js");
const { setState } = await import("../../js/core/state.js");
const { seeded, clamp } = await import("../../js/core/util.js");
const { STAMINA_CONDITIONS } = await import("../../js/core/condition.js");
const { computeShisha } = await import("../../js/craft/score.js");
const { evaluateMix } = await import("../../js/craft/steps.js");
const { skill } = await import("../../js/craft/common.js");
const { RINGS, evaluateFoil, judgeTiming, pressDepth } = await import("../../js/craft/holes_logic.js");
const { HEAT_GRADES, HEAT_TUNING, coalJustSeconds, evaluateCoalTiming, heatPowerFromPicks, summarizeCoalTimings } = await import("../../js/craft/heat_logic.js");
const { WATER, evaluateWater } = await import("../../js/craft/water.js");
const { STEAM_TUNING, steamHeartRadius } = await import("../../js/craft/steam.js");
const { pullFocusFromSteam, pullResult } = await import("../../js/craft/conditions.js");
const { temperatureBands } = await import("../../js/craft/temperature-model.js");
const { captureImpression } = await import("../../js/craft/mix-impression.js");
const { ensureFlavorLife } = await import("../../js/craft/flavor-life.js");
const { RIVALS, judgeRivalBattle } = await import("../../js/daily/rival-judging.js");

const json = file => JSON.parse(readFileSync(new URL(file, import.meta.url)));
for (const key of ["flavors", "equipment", "recipes"]) DB[key] = json(`../../../data/${key}.json`)[key];
DB.flavorById = Object.fromEntries(DB.flavors.map(f => [f.id, f]));
DB.equipById = Object.fromEntries(DB.equipment.map(e => [e.id, e]));
const { operations } = json("./plan.json");
const equip = { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" };
const state = setState({
  cycle: 1, chapter: 5, day: 1, flags: {}, owned: Object.values(equip), goods: [], flavorMastery: {},
  stats: { technique: 10, sense: 10, guts: 10, charm: 10, insight: 10 }, stamina: 100,
});
const mixes = [{ double_apple: 9, mint: 3 }, { lemon: 8, mint: 4 }, { double_apple: 6, lemon: 6 }];
// 押す時刻の標準偏差（ms）、押し続ける長さの標準偏差（秒）、水位の標準偏差。
const scatter = { poor: [135, .080, .095], mid: [56, .025, .035], perfect: [12, .004, .004] };

function craft(operation, i) {
  const cfg = operations[operation];
  let salt = 0;
  const random = () => seeded(seed + i, ++salt);
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const [timing, hold, water] = scatter[operation];
  const cs = {
    mode: "rehearsal", practiceKind: "rival_battle", chapter: state.chapter, condition: STAMINA_CONDITIONS.green,
    equip, mix: mixes[i % mixes.length], pack: "normal", place: "triangle", foilOptIn: true,
    water: clamp(WATER.neutral + water * normal(), 0, 1), steamSeconds: 360, masteryAtStart: {},
  };
  cs.waterResult = evaluateWater(cs.water, 0);
  cs.mixInfo = evaluateMix(cs);
  ensureFlavorLife(cs);
  const slow = skill.slow(cs), width = skill.window(cs, "holes");
  const rings = RINGS.filter(r => r.targets).map(ring => {
    const holes = Array.from({ length: ring.targets }, (_, k) => {
      const judge = judgeTiming(timing * normal(), width, cs.condition.window);
      const dur = clamp(.16 + hold * normal(), 0, .30 * slow);
      return { a: k * 2 * Math.PI / ring.targets, k, judge, dur, depth: pressDepth(dur, slow) };
    }).filter(h => h.judge !== "MISS");
    return { ...ring, holes, taken: Array(ring.targets).fill(true) };
  });
  cs.holes = evaluateFoil(rings, {}, 1);

  const window = coalJustSeconds(skill.window(cs), false, []);
  const [low, high] = HEAT_TUNING.readyRange;
  const timings = Array.from({ length: 3 }, () => {
    const ready = low + random() * (high - low);
    return evaluateCoalTiming(ready + window / 2 + cfg.coalBias + cfg.coalSigma * normal(), ready, window);
  });
  const picks = timings.map(t => t.phase);
  const avg = key => picks.reduce((sum, pick) => sum + HEAT_GRADES[pick][key], 0) / picks.length;
  cs.heat = {
    score: summarizeCoalTimings(timings).accuracy, picks, timings, heatPower: heatPowerFromPicks(picks),
    heatStability: 50 + avg("hs"), burnRisk: 30 + avg("br"), aromaRetention: 55 + avg("ar"),
  };
  let hits = 0;
  const radius = steamHeartRadius(cs.condition.focus);
  for (let j = 0; j < 6; ++j) {
    const distance = cfg.nearMissMean + cfg.nearMissSigma * normal();
    if (random() < 1 / cs.condition.focus && distance < radius) ++hits;
  }
  cs.steam = { seconds: cs.steamSeconds, hits, score: Math.max(0, 100 - hits * STEAM_TUNING.hitPenalty) };
  const bands = temperatureBands(cs);
  function serve(round) {
    const focus = round ? 1 : pullFocusFromSteam(cs).slow;
    const temp = clamp(bands.center + cfg.temperatureSigma * normal() / (slow * focus), 0, 1);
    const pulls = round ? 1 : 3;
    const result = { temp, pulls, over: temp > bands.ideal[1], ...pullResult(temp, pulls, 0, bands) };
    result.impression = captureImpression(cs, result);
    return result;
  }
  cs.pull = serve(0);
  cs.pullDone = true;
  cs.careHistory = [serve(1), serve(2)];
  return { cs, shisha: computeShisha(cs), day: 1 + i % 7, weatherSeed: seed + i };
}

const levels = [5, 23, 60, 99];
const rivals = Object.keys(RIVALS);
const percent = (wins, count) => (100 * wins / count).toFixed(1);
console.log(`第5章／初期装備／各条件 ${n} 台／seed ${seed}。数値は勝率（%）`);
console.log(["操作", "相手", ...levels.map(level => `Lv${level}`), "平均"].join("\t"));
for (const operation of ["poor", "mid", "perfect"]) {
  const batch = Array.from({ length: n }, (_, i) => craft(operation, i));
  const totals = levels.map(() => 0);
  const print = (name, wins, count) => console.log([operation, name, ...wins.map(k => percent(k, count)),
    percent(wins.reduce((a, b) => a + b), count * levels.length)].join("\t"));
  for (const who of rivals) {
    const wins = levels.map((level, j) => {
      let won = 0;
      for (const { cs, shisha, day, weatherSeed } of batch) {
        const s = { ...state, day, weatherSeed, growth: { level } };
        if (judgeRivalBattle(cs, shisha, who, s).result === "win") ++won;
      }
      totals[j] += won;
      return won;
    });
    if (operation === "mid") print(who, wins, n);
  }
  print("全員", totals, n * rivals.length);
}
