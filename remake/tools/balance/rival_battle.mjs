// node remake/tools/balance/rival_battle.mjs --n 1000 --seed 1 --op mid
// --plan peach|sakura|tea --n 1800 --seed 88 で第4章の申請した葉だけを9配合で比較。
// 地図の一台勝負用。操作は plan.json と旧 #5449 の誤差モデル、勝敗は本編の判定。
// 提供・調整は目標温度からのずれで近似。途中の葉の消耗や操作ミスからの立て直しは含まない。
// 実測は別集計。ブラウザのコンソールで __remake.craftTest.rivalTrials = [] として
// 1人1周ずつ試遊し、copy(JSON.stringify(__remake.craftTest.rivalTrials)) で配列だけを保存。
// node remake/tools/balance/rival_battle.mjs --trials play.json （版は試遊時に別記）
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import assert from "node:assert/strict";

const { values } = parseArgs({ options: {
  n: { type: "string", default: "1000" }, seed: { type: "string", default: "1" },
  op: { type: "string", default: "mid" }, profile: { type: "string", default: "standard" },
  offset: { type: "string", default: "0" }, scale: { type: "string", default: "1" },
  trials: { type: "string" }, plan: { type: "string" },
} });
const n = Number(values.n), seed = Number(values.seed);
assert(Number.isSafeInteger(n) && n > 0 && Number.isSafeInteger(seed), "Use a positive sample count and integer seed");
globalThis.document = { addEventListener() {} };
globalThis.window = {};
globalThis.localStorage = { getItem: () => null };

const { DB } = await import("../../js/core/data.js");
const { newState, setState } = await import("../../js/core/state.js");
const { seeded, clamp } = await import("../../js/core/util.js");
const { newGrowth, totalExpFor } = await import("../../js/core/growth.js");
const { gainFlavorExperience } = await import("../../js/core/flavor-mastery.js");
const { lightNodes } = await import("../../js/core/growth-board.js");
const { newSession } = await import("../../js/craft/session.js");
const { computeShisha } = await import("../../js/craft/score.js");
const { CH4_PLAN_LEAVES, evaluateMix, mixFlavorIds } = await import("../../js/craft/steps.js");
const { skill } = await import("../../js/craft/common.js");
const { RINGS, evaluateFoil, judgeTiming, pressDepth } = await import("../../js/craft/holes_logic.js");
const { HEAT_GRADES, HEAT_TUNING, coalJustSeconds, evaluateCoalTiming, heatPowerFromPicks, summarizeCoalTimings, spaceReadyTimes } = await import("../../js/craft/heat_logic.js");
const { WATER, evaluateWater } = await import("../../js/craft/water.js");
const { STEAM_TUNING, steamHeartRadius } = await import("../../js/craft/steam.js");
const { pullFocusFromSteam, pullResult, isBurnt, isColdOut } = await import("../../js/craft/conditions.js");
const { temperatureBands, makerMixProfile } = await import("../../js/craft/temperature-model.js");
const { captureImpression } = await import("../../js/craft/mix-impression.js");
const { ensureFlavorLife } = await import("../../js/craft/flavor-life.js");
const { judgeRivalBattle, RIVAL_BATTLE_BASE } = await import("../../js/daily/rival-battle.js");
const json = file => JSON.parse(readFileSync(new URL(file, import.meta.url)));
for (const key of ["flavors", "equipment", "recipes"]) DB[key] = json(`../../../data/${key}.json`)[key];
DB.flavorById = Object.fromEntries(DB.flavors.map(f => [f.id, f]));
DB.equipById = Object.fromEntries(DB.equipment.map(e => [e.id, e]));
const { operations } = json("./plan.json");

// 押す時刻の標準偏差（ms）、押す長さ（秒）、水位。
const scatter = { poor: [135, .080, .095], mid: [56, .025, .035], perfect: [12, .004, .004] };
const { op, profile } = values;
const offset = Number(values.offset), scale = Number(values.scale);
assert(Number.isFinite(scale) && scale > 0, "--scale must be positive");
assert(Number.isSafeInteger(offset), "--offset must be an integer");
assert(["bare", "standard", "trained"].includes(profile), "--profile bare|standard|trained");
assert(Object.hasOwn(scatter, op), "--op poor|mid|perfect");
const cfg = operations[op];
const [timing, hold, water] = scatter[op];

// 章中盤の想定Lvと地図上で出会える相手の例。試行数は相手ごとに同じ。
const local = ["naru", "adam", "minto"];
const shops = [...local, "ageha", "kumicho", "kuraudo"];
const tokyo = ["ayatori", "steve", "volk"];
const scenarios = [
  [1, 9, local, [{ lemon: 10, mint: 2 }, { lemon: 3, double_apple: 9 }, { lemon: 8, mint: 4 }]],
  [2, 18, [...shops, "dr_charcoal"], [{ afsahr_strawberry: 8, mint: 4 }, { afsahr_strawberry: 6, double_apple: 6 }, { afsahr_strawberry: 12 }]],
  [3, 29, tokyo, [{ chocolate: 8, mint: 4 }, { chocolate: 4, double_apple: 8 }, { chocolate: 12 }]],
  [4, 40, ["master_hookah"], [{ peach: 8, mint: 4 }, { double_apple: 9, mint: 3 }, { lemon: 8, mint: 4 }]],
  [5, 51, [...shops, ...tokyo, "sheikh", "master_hookah"], [{ double_apple: 12 }]],
];
assert.deepEqual(new Set(scenarios.flatMap(s => s[2])), new Set(Object.keys(RIVAL_BATTLE_BASE)));
const plan = values.plan;
if (plan !== undefined) assert(Object.hasOwn(CH4_PLAN_LEAVES, plan), "--plan peach|sakura|tea");

function planMixes(leaf) {
  const blends = [4, 6, 8, 10].flatMap(g => [
    { [leaf]: g, mint: 12 - g }, { [leaf]: g, double_apple: 12 - g },
  ]);
  return [...blends, { [leaf]: 12 }];
}

function setup(chapter, level) {
  const state = setState(newState());
  Object.assign(state, { chapter, phase: "daily", growth: newGrowth() });
  if (chapter === 4) state.flags._ch4_strategy = plan || "peach";
  const g = state.growth;
  g.level = level;
  g.xp = g.settledXp = totalExpFor(level);
  // 盤の近いマスに分散。bare は初期機材で盤なし、trained は市販機材と課題の葉の熟練あり。
  if (profile === "trained") {
    state.equip.bowl = "hagal_80beat";
    state.equip.hms = "amaburst_hms";
    state.owned.push(state.equip.bowl, state.equip.hms);
    const leaf = ["", "lemon", "afsahr_strawberry", "chocolate", CH4_PLAN_LEAVES[plan || "peach"], "double_apple"][chapter];
    gainFlavorExperience(state, { [leaf]: 1 }, 12, DB.flavorById);
  }
  if (profile !== "bare") {
    const ids = "B1 S1 W1 B4 S4 W4 B7 S7 W2 B3 S2 W5 B6 S5 W8 B9 S8 W3".split(" ").slice(0, level);
    g.earned = g.hidane.any = ids.length;
    assert.equal(lightNodes(ids, state).length, ids.length);
  }
  return state;
}

function craft(state, mix, random) {
  const normal = () => scale * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const cs = newSession("rehearsal");
  Object.assign(cs, {
    practiceKind: "rival_battle", mix, pack: "normal", place: "triangle", foilOptIn: true,
    water: clamp(WATER.neutral + water * normal(), 0, 1), steamSeconds: 360,
  });
  cs.waterResult = evaluateWater(cs.water, 0, 0, cs.equip.rig);
  cs.mixInfo = evaluateMix(cs);
  assert(cs.mixInfo.regOk && cs.mixInfo.total === 12 && Object.keys(mix).every(id => mixFlavorIds(cs).includes(id)));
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

  const window = coalJustSeconds(skill.window(cs), false, state.goods);
  const [low, high] = HEAT_TUNING.readyRange;
  const ready = spaceReadyTimes(Array.from({ length: 3 }, () => low + random() * (high - low)), HEAT_TUNING.readyGap);
  const timings = ready.map(t => evaluateCoalTiming(t + window / 2 + cfg.coalBias + cfg.coalSigma * normal(), t, window));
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
  const bonus = makerMixProfile(cs).safePullsBonus;
  for (let round = 0; round <= 2; round++) {
    const bands = temperatureBands(cs);
    const focus = round ? 1 : pullFocusFromSteam(cs).slow;
    const temp = clamp(bands.center + cfg.temperatureSigma * normal() / (slow * focus), 0, 1);
    if (isBurnt(temp) || (round > 0 && isColdOut(temp))) {
      cs.failed = isBurnt(temp) ? "burnt" : "cold";
      cs.pullDone = true;
      break;
    }
    const pulls = round ? 1 : 3;
    const result = { temp, pulls, over: temp > bands.ideal[1], ...pullResult(temp, pulls, 0, bands, (round ? 2 : 3) + bonus) };
    result.impression = captureImpression(cs, result);
    if (round) cs.careHistory.push(result);
    else { cs.pull = result; cs.pullDone = true; }
  }
  return { cs, shisha: cs.failed ? null : computeShisha(cs) };
}

const rows = new Map();
function count(label, match) {
  if (!rows.has(label)) rows.set(label, { n: 0, wins: 0, runoff: 0, failed: 0 });
  const row = rows.get(label);
  row.n++;
  if (match.result === "win") row.wins++;
  if (match.runoff) row.runoff++;
  if (match.failed) row.failed++;
}

function tally(match, attempt, chapter, level, who, health) {
  count("全試合", match);
  for (const label of ["全体", "第" + chapter + "章", "Lv" + level, level >= 40 ? "Lv40+" : "Lv1–39", who, "Lv" + level + "/" + who, health]) {
    count(attempt + "/" + label, match);
  }
}

// 同じ一台を章内の各相手に提示。負けた場合だけ同日・同配合でもう一度作る。
// 決選と操作の乱数を分け、判定を変更しても入力と常連が変わらないようにする。
function simulate() {
  for (const [chapter, standard, rivals, defaults] of scenarios) {
    if (plan && chapter !== 4) continue;
    const mixes = plan ? planMixes(CH4_PLAN_LEAVES[plan]) : defaults;
    const level = clamp(standard + offset, 1, 99);
    Math.random = () => seeded(seed, chapter);
    const state = setup(chapter, level);
    for (let i = 0; i < n; i++) {
      const key = Math.imul(seed - 1, 2654435761) + 1 + i + chapter * 1000000;
      state.weatherSeed = Math.floor(seeded(key, 1) * 100000);
      state.day = 8 + i % 7;
      state.stamina = i % 2 ? 40 : 100;
      const mix = mixes[i % mixes.length];
      const startMastery = state.flavorMastery;
      let pending = rivals;
      for (const attempt of ["初戦", "再戦"]) {
        if (!pending.length) break;
        let salt = attempt === "初戦" ? 10 : 300;
        Math.random = () => seeded(key, ++salt);
        const { cs, shisha } = craft(state, mix, Math.random);
        // 同日最初の一台で得た熟練度は再戦から有効。別の試行には引き継がない。
        if (attempt === "初戦" && cs.pullDone) {
          state.flavorMastery = { ...startMastery };
          gainFlavorExperience(state, mix, 2, DB.flavorById);
        }
        pending = pending.filter(who => {
          Math.random = () => seeded(key, (attempt === "初戦" ? 600 : 700) + rivals.indexOf(who));
          const match = judgeRivalBattle(cs, shisha, who, state);
          tally(match, attempt, chapter, level, who, cs.condition.health);
          count(attempt + "/第" + chapter + "章/" + JSON.stringify(mix), match);
          return match.result === "lose";
        });
      }
      state.flavorMastery = startMastery;
    }
  }
}

if (values.trials) {
  const trials = JSON.parse(readFileSync(values.trials, "utf8"));
  assert(Array.isArray(trials) && trials.length, "試遊記録の配列が必要です");
  const seen = new Set();
  for (const match of trials) {
    const { chapter, level, who, health, result, runoff, failed } = match;
    assert([1, 2, 3, 4, 5].includes(chapter) && Number.isInteger(level) && level >= 1 && level <= 99);
    assert(Object.hasOwn(RIVAL_BATTLE_BASE, who) && ["win", "lose"].includes(result));
    assert(typeof runoff === "boolean" && typeof failed === "boolean" && (!failed || (result === "lose" && !runoff)));
    const key = chapter + "/" + who;
    tally(match, seen.has(key) ? "再戦" : "初戦", chapter, level, who, health);
    seen.add(key);
  }
  console.log("試遊記録（同じ章・相手の2試合目以降を再戦として集計）");
} else {
  const original = Math.random;
  try { simulate(); } finally { Math.random = original; }
  console.log("操作モデル", { n, seed, op, profile, offset, scale, plan });
}
console.log("条件\t試合\t勝\t負\t勝率%\t決選\t制作失敗");
for (const [label, r] of rows) {
  console.log([label, r.n, r.wins, r.n - r.wins, (100 * r.wins / r.n).toFixed(1), r.runoff, r.failed].join("\t"));
}
