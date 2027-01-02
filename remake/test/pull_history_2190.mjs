// Real runPull/runCare and production thermal/leaf calculations; DOM, audio and clocks are controlled ports.
import assert from "node:assert/strict";
import * as rigPerformance from "../js/craft/rig-performance.js";
import * as craftVersion from "../js/core/craft-version.js";
import { HEAT_GRADES, replacementCoals } from "../js/craft/heat_logic.js";
import { LESSON_TUNING } from "../js/core/growth-effects.js";
import { steamEnvironment } from "../js/craft/steam-climate.js";
import fs from "node:fs";
import vm from "node:vm";

globalThis.document = { addEventListener() {} };
globalThis.window = {};
const { COAL_BOX_PIECES, SUPPLIED_COAL } = await import("../js/core/rules.js");
const attackBand = await import("../js/craft/attack-band.js");
const { craftContext } = await import("../js/craft/context.js");
const [{ DB }, conditions, life, coals, model, water, { judgeComment }, { improvementOf }, { gradeOf }, art] = await Promise.all([
  import("../js/core/data.js"), import("../js/craft/conditions.js"), import("../js/craft/flavor-life.js"),
  import("../js/craft/coals.js"), import("../js/craft/temperature-model.js"), import("../js/craft/water.js"),
  import("../js/craft/feedback.js"), import("../js/craft/advice.js"),
  import("../js/craft/common.js"), import("../js/craft/art.js"),
]);
DB.flavorById = Object.fromEntries(JSON.parse(fs.readFileSync(new URL("../../data/flavors.json", import.meta.url))).flavors.map(f => [f.id, f]));
DB.equipById = Object.fromEntries(JSON.parse(fs.readFileSync(new URL("../../data/equipment.json", import.meta.url))).equipment.map(e => [e.id, e]));
const noop = () => {};
const flush = async () => { for (let i = 0; i < 24; i++) await Promise.resolve(); };

class Node {
  constructor(spec = "div", attrs = {}, children = []) {
    if (Array.isArray(attrs)) { children = attrs; attrs = {}; }
    this.classes = new Set(spec.split(".").slice(1)); this.children = []; this.dataset = {}; this.listeners = {};
    this.style = { setProperty() {} }; this.isConnected = true; this.disabled = false; this.memo = {};
    this.classList = { add: (...names) => names.forEach(n => this.classes.add(n)), remove: (...names) => names.forEach(n => this.classes.delete(n)),
      toggle: (n, yes) => yes ? this.classes.add(n) : this.classes.delete(n) };
    Object.assign(this, attrs);
    // 実物の el は style オブジェクト（CSS 変数含む）を setProperty 経由で適用する。偽要素でも同じ扱いにする。
    if (attrs.style && typeof attrs.style === "object") { const vars = { ...attrs.style }; this.style = { setProperty: (k, v) => { vars[k] = v; }, ...vars }; }
    this.append(...children);
  }
  append(...nodes) { this.children.push(...nodes.flat()); }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  setAttribute(name, value) { this[name] = value; }
  addEventListener(type, handler) { (this.listeners[type] ??= []).push(handler); }
  remove() { this.isConnected = false; }
  emit(type, event = { preventDefault() {}, detail: 0 }) {
    for (const handler of this.listeners[type] || []) handler(event);
    this["on" + type]?.(event);
  }
  dispatchEvent(event) { this.emit(event.type, event); return !event.defaultPrevented; }
  click() { if (!this.disabled) this.emit("click"); }
  walk(predicate) {
    for (const child of this.children) if (child instanceof Node) {
      if (predicate(child)) return child;
      const nested = child.walk(predicate); if (nested) return nested;
    }
    return null;
  }
  querySelector(selector) {
    const found = this.walk(n => n.classes.has(selector.slice(1)));
    if (found) return found;
    if (!this.memo[selector]) { this.memo[selector] = new Node(`i${selector}`); this.children.push(this.memo[selector]); }
    return this.memo[selector];
  }
  querySelectorAll(selector) {
    if ([".pg-just", ".pg-sense-extra"].includes(selector)) return this.memo[selector] ??= Array.from({ length: 3 }, () => new Node(`i${selector}`));
    if (selector === "button") {
      const all = []; const collect = node => { for (const child of node.children) if (child instanceof Node) { if (child.dataset.test?.startsWith("care-coal-")) all.push(child); collect(child); } };
      collect(this); return all;
    }
    throw Error(`Unsupported fixture selector: ${selector}`);
  }
}

const FRAME_MS = 16;
async function harness({ noWobble = false, lessons = [], skills = [], auto = null, tournament = false, direct = false, legacyBoard = false } = {}) {
  let now = 1000, frameId = 0, panel;
  const frames = new Map(), metrics = { results: 0, temperature: null, pullHeat: [], coalsUsed: 0 };
  const context = vm.createContext({
    CustomEvent,
    setTimeout: fn => { Promise.resolve().then(fn); },
    document: { hidden: false, addEventListener() {}, removeEventListener() {} }, performance: { now: () => now },
    requestAnimationFrame(fn) { const id = ++frameId; frames.set(id, fn); return id; },
    cancelAnimationFrame(id) { frames.delete(id); },
  });
  const imports = {
    "../core/util.js": { el: (...args) => { assert(!direct, `縦画面に旧パネルを作らない: ${args[0]}`); return new Node(...args); }, sleep: async () => {}, clamp: (v, a, b) => Math.max(a, Math.min(b, v)), rand: (a, b) => (a + b) / 2 },
    // 変化時だけ書く部品（#3500）。偽の要素では、書く側の挙動をそのまま写す。
    "../core/dom-write.js": { setText: (node, text) => { node.textContent = text; }, setAttr: (node, name, value) => node.setAttribute(name, value),
      setData: (node, key, value) => { node.dataset[key] = String(value); }, setFlag: (node, key, value) => { node[key] = value; } },
    "../core/ui.js": { countdown: async () => {}, shake: noop },
    "../core/audio.js": { SE: new Proxy({}, { get: () => noop }), startBubbling: () => noop },
    "./session.js": { stepPanel: () => (panel = Object.assign(new Node(), { directCraft: direct })), refreshBench: noop, tickerSay: noop, reactAudience: noop,
      setBenchRankProgress: (_cs, snapshot, options) => (options?.drawing ? metrics.drawing : metrics.rank).push(snapshot),
      setBenchTemperature: (_cs, temp) => { metrics.temperature = temp; }, setBenchDraw: noop, failBench: async () => {}, setBenchLeaf: noop, dockBenchLeaf: noop,
      strainBench: () => false, scoreStep: noop, waitBenchReady: async () => {}, explainTutorialStep: async () => true, craftTest: { auto, aim: null } },
    "./common.js": { gradeOf, autoSkill: () => auto, PULL_MAX_SLOW: 1.5, skill: { slow: () => 1, cappedSlow: () => 1, window: cs => cs.retryAssist ? 5.8 : 1, clarity: () => noWobble ? 1 / .7 : 1 },
      resultCard: async () => { metrics.results++; }, keys: () => noop },
    "./heat.js": { HEAT_GRADES },
    "./heat_logic.js": { replacementCoals },
    "./conditions.js": conditions,
    "./versus-balance.js": await import("../js/craft/versus-balance.js"),
    "./score.js": await import("../js/craft/score.js"),
    "./tournament-format.js": await import("../js/craft/tournament-format.js"),
    "./fx.js": { impact: noop, exhale: async () => false, smokeRing: () => false },
    "./art.js": art,
    "./thermometer.js": { buildThermometer: () => {
      assert(!direct, "縦画面に旧温度計を作らない");
      return { root: new Node(), update: noop, preview: value => { metrics.preview = value; }, pop: noop };
    } },
    // 桜井式の攻めの帯（SKR04）。この一台は練習なので帯は出ないが、読み込みは本物を使う。
    "./attack-band.js": attackBand,
    // シーシャ作りの版（CRN16）は本物を使う。この一台は版を持たないのでリニューアル
    "../core/craft-version.js": { ...craftVersion },
    "./flavor-life.js": life, "./coals.js": coals, "./coal-capacity.js": await import("../js/craft/coal-capacity.js"), "./temperature-model.js": model,
    "./mix-impression.js": await import("../js/craft/mix-impression.js"),
    "./flavor-guide.js": { actualExpressionCard: () => "Recorded expression" },
    "./clock.js": { createCraftClock: () => ({ now: () => now, paused: false, dispose: noop }) },
    "./effect-visual.js": { effectVisible: () => false, effectBadge: noop, effectLine: noop, senseExtra: () => 0, effectTier: () => 0 },
    "./water.js": water,
    "./rig-performance.js": rigPerformance,
    // 制作の表示名と、心得の盤の効き目（盤を灯していない状態。#2166）
    "./context.js": { craftContext },
    "./audience.js": { audienceFor: () => [] },
    "../core/data.js": { faceIconUrl: () => null },
    "../core/state.js": { state: {} },
    // 炭の在庫（COAL01）。この一台は練習なので、大会の炭を使う処理は呼ばれない
    "../core/coal-stock.js": { isCoal: (id) => Object.hasOwn(COAL_BOX_PIECES, id), SUPPLIED_COAL,
      useTournamentCoals: picks => {
        assert(tournament, "練習では炭の在庫を使わない");
        metrics.coalsUsed += picks.length;
        return { supplied: 0 };
      } },
    "../core/growth-mode.js": { levelGrowth: () => !legacyBoard },
    "../core/growth-effects.js": { criticalRatio: () => 0, growthPerks: () => null, growthFeature: () => false, useGrowthInsurance: () => false,
      growthSkill: (_s, id) => skills.includes(id), growthLesson: (_s, id) => lessons.includes(id), growthCritical: () => false,
      settleGrowthPhase: (s, cs, key, result) => result?.score, LESSON_TUNING, SKILL_TUNING: {} },
  };
  const source = fs.readFileSync(new URL("../js/craft/pull.js", import.meta.url), "utf8");
  const mod = new vm.SourceTextModule(source, { context });
  await mod.link(spec => {
    if (["./pull-draw.js", "./stage-layout.js", "./runaway-cells.js"].includes(spec)) {
      const source = fs.readFileSync(new URL(`../js/craft/${spec}`, import.meta.url), "utf8");
      return new vm.SourceTextModule(source, { context });
    }
    const exports = imports[spec]; assert(exports, `Unexpected import: ${spec}`);
    return new vm.SyntheticModule(Object.keys(exports), function () { for (const [name, value] of Object.entries(exports)) this.setExport(name, value); }, { context });
  });
  await mod.evaluate();
  const find = test => panel.walk(n => n.dataset.test === test);
  const until = async predicate => {
    for (let step = 0; step < 4000; step++) {
      await flush(); if (predicate()) return;
      now += FRAME_MS; const pending = [...frames.values()]; frames.clear(); pending.forEach(fn => fn(now));
    }
    throw Error(`Native pull fixture did not reach the requested state: ${JSON.stringify({ now, frames: frames.size, button: find("pull-stop")?.disabled, pos: panel.querySelector(".pg-needle").dataset.pos, choosing: !!find("care-coal-0") })}`);
  };
  return {
    metrics, zones: mod.namespace.ZONES, shortfall: mod.namespace.hasStartupShortfall,
    async runAuto(cs, round = 0) {
      metrics.rank = [];
      metrics.drawing = [];
      let done = false;
      const running = round ? mod.namespace.runCare(cs, { round }) : mod.namespace.runPull(cs);
      running.then(() => { done = true; }, () => { done = true; });
      await until(() => done);
      await running;
      assert.equal(frames.size, 0, "Completed automatic pull disposes its frame loop");
    },
    async run(cs, round, positions, coalCount = 2, { beforeSwap, beforePull, skipPull = false } = {}) {
      metrics.pullHeat = [];
      metrics.forecasts = [];
      metrics.rank = [];
      metrics.drawing = [];
      const running = round ? mod.namespace.runCare(cs, { round }) : mod.namespace.runPull(cs);
      // E06 案A: 調整の温度は炭で戻す。通常は2個替え、吸いは確かめの一口にする。
      if (round) {
        await until(() => find(`care-coal-${coalCount}`));
        beforeSwap?.(find);
        find(`care-coal-${coalCount}`).click();
        find("care-confirm").click();
      }
      if (round) {
        await until(() => find("care-return"));
        const before = metrics.temperature, leaf = JSON.stringify(cs.leaf);
        let ticks = 0;
        await until(() => ++ticks > 100); // 選択を考えている間は時計も葉も進めない。
        assert.equal(metrics.temperature, before);
        assert.equal(JSON.stringify(cs.leaf), leaf);
        find(skipPull ? "care-return" : "care-pull").click();
        if (skipPull) {
          await running;
          assert.equal(cs.care.pulls, 0);
          assert.equal(cs.care.temp, before, "吸わず戻す時は交換直後の温度を評価する");
          assert.equal(frames.size, 0);
          return;
        }
      }
      await until(() => find("pull-stop") && !find("pull-stop").disabled);
      if (beforePull) await beforePull(find, panel, ms => {
        const end = now + ms;
        return until(() => now >= end);
      });
      for (const target of positions) {
        await until(() => !find("pull-stop").disabled && Math.abs(Number(panel.querySelector(".pg-needle").dataset.pos) / 100 - target) < .015);
        const before = metrics.temperature;
        metrics.forecasts.push(metrics.preview);
        find("pull-stop").emit("pointerdown");
        await until(() => !panel.querySelector(".pull-play").dataset.draw);
        metrics.pullHeat.push(metrics.temperature - before);
      }
      assert(!find("pull-serve").disabled); find("pull-serve").click(); await running;
      assert.equal(frames.size, 0, "Completed pull disposes its frame loop");
    },
  };
}

const fresh = steamSeconds => {
  const cs = { mode: "rehearsal", mix: { lemon: 12 }, pack: "normal", water: .5, steamSeconds,
    equip: { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" },
    environment: { rainy: false }, holes: { total: 24, minimumComplete: true }, parts: { shisha: 70 } };
  life.ensureFlavorLife(cs);
  cs.steam = { score: 100, temp: model.temperatureBands(cs).ideal[0] + .0001 };
  return cs;
};

// VSのレモンは従来の温度点だけなら適温全域で100。着地した虹と口数で上限を判定する。
for (const [practiceKind, positions, first, final, expected, roomMatch = false, sameBuild = false] of [
  ["versus", [.5, .5], false, false, 100, true],
  ["versus", [.5, .5], false, false, 99, true, true],
  ["practice", [.5, .5], false, false, 100],
  ["versus", [.5, .5], false, false, 99],
  ["versus", [.5, .725], false, true, 100],
  ["versus", [.725, .55], true, false, 100],
  ["versus", [.725, .55, .5], true, false, 99],
]) {
  const h = await harness({ noWobble: true }), cs = fresh(480);
  cs.practiceKind = practiceKind;
  cs.roomMatch = roomMatch;
  cs.sameBuild = sameBuild;
  const bands = model.temperatureBands(cs);
  cs.steam.temp = (bands.nearRainbow[0] + bands.rainbow[0]) / 2;
  await h.run(cs, 0, positions);
  assert.equal(model.isRainbowTemperature(h.metrics.rank[0].pull.temp, bands), first);
  assert.equal(cs.pull.inRainbow, final);
  assert.equal(cs.pull.score, expected);
  assert.equal(h.metrics.rank.at(-1).pull.score, expected);
}

// 縦画面には操作盤も温度計も作らず、同じ自動入力で吸い出しと調整の記録が一致する。
{
  const simulate = async direct => {
    const h = await harness({ direct, auto: "good" }), cs = fresh(480);
    await h.runAuto(cs);
    await h.runAuto(cs, 1);
    assert.equal(h.metrics.results, 2);
    return JSON.parse(JSON.stringify([cs.pull, cs.careHistory, cs.leaf]));
  };
  assert.deepEqual(await simulate(true), await simulate(false));
}

// 台の説明どおり、開始から同じ8コマ後の針を比較する。調整の針には効かない。
async function needleAt(rig, round = 0) {
  const h = await harness(), cs = fresh(480);
  cs.equip.rig = rig;
  if (round) cs.pull = { temp: model.temperatureBands(cs).center };
  let pos;
  await h.run(cs, round, round ? [.5] : [.5, .5], 1, { async beforePull(find, panel, advance) {
    await advance(8 * FRAME_MS);
    pos = Number(panel.querySelector(".pg-needle").dataset.pos);
  } });
  return pos;
}
const standardPos = await needleAt("home_rig_pro");
assert(standardPos > 0);
assert.equal(await needleAt(undefined), standardPos);
assert.equal(await needleAt("stand_walnut"), standardPos);
assert(Math.abs(await needleAt("stand_stainless") * 1.12 - standardPos) < .02);
assert(Math.abs(await needleAt("stand_custom") * 1.10 - standardPos) < .02);
assert.equal(await needleAt("stand_custom", 1), await needleAt("home_rig_pro", 1));
console.log("PASS 台の操作感: 吸い出しの針だけ装備に応じてゆっくりになる");

// 第3章の焼失経路。広い穴と蒸らしの乱数両端は共通。炭が全部早取りのケースと、
// 4回被弾した状態で暴走マスを避けて焦げるケースを別々に通す。失敗状態は直接書かない。
const steamVariations = [{ offset: -.05, transfer: .92 }, { offset: 0, transfer: 1 }, { offset: .05, transfer: 1.08 }];
for (const { grade, hits } of [{ grade: "early", hits: 0 }, { grade: "just", hits: 4 }]) {
  for (const variation of steamVariations) {
    const h = await harness({ auto: "burn" });
    const cs = Object.assign(fresh(600), {
      mix: { chocolate: 4, double_apple: 8 },
      environment: steamEnvironment(false, 42, 5),
      holes: { total: 24, outer: 12, middle: 12, minimumComplete: true, holeSizes: { wide: 24 } },
      heat: { heatPower: 50 + HEAT_GRADES[grade].hp, picks: [grade, grade, grade] },
    });
    cs.steam = { score: hits ? 73 : 100, hits, temp: conditions.temperatureAfterSteam(cs, 600, variation) };
    await h.runAuto(cs);
    for (let round = 1; round <= 2 && !cs.failed; round++) await h.runAuto(cs, round);
    if (hits) assert.equal(cs.runawayCells.length, 2 * hits, "Each of the four hits creates two runaway cells");
    assert.equal(cs.failed, "burnt", `Burn automation must actually burn the Chapter 3 craft (${grade}/${hits})`);
    const failedResult = cs.care || cs.pull;
    assert.equal(failedResult.failed, "burnt");
    assert.equal(failedResult.temp, model.BURST_TEMP);
    assert.equal(failedResult.score, 0);
    assert.equal(cs.burnt, true);
  }
}
console.log("PASS burn automation: six wide-hole Chapter 3 cases, including eight runaway cells");

// 本番の吸い出しの終了時に試喫のための一台を固定する。後から届く調整結果では更新しない。
{
  const h = await harness({ tournament: true }), cs = fresh(480);
  Object.assign(cs, { mode: "tournament", chapter: 1, tastingVersion: 1,
    holes: { skipped: true, outerEven: 1 }, mixInfo: { score: 90, total: 12, intensity: 5 } });
  await h.run(cs, 0, [.5, .5]);
  assert.equal(cs.pull.manualJusts, 2);
  const served = JSON.parse(JSON.stringify(cs.pull.tasting));
  assert(Number.isFinite(served.craftQuality) && Number.isFinite(served.duration));
  assert(Number.isFinite(cs.pull.thermal));
  await h.run(cs, 1, [], 1, { skipPull: true });
  assert(Number.isFinite(cs.careHistory[0].thermal));
  assert.deepEqual(cs.pull.tasting, served);
  assert.equal(cs.careHistory[0].tasting, undefined);
}

// 同じ炭と器なら、針を止めるまでの同じ2秒間に落ちる熱は難易度に左右されない。
for (const count of [0, 2, 4]) {
  const samples = [];
  for (const [level, skills] of [[0, []], [1, []], [2, []], [0, ["K11"]]]) {
    const h = await harness({ tournament: true, noWobble: true, skills });
    const cs = Object.assign(fresh(480), { mode: "tournament", chapter: 1, pull: { temp: .5 }, pullDone: true,
      retryAssist: level > 0, retryAssistLevel: level });
    if (count === 4) cs.heat = { picks: ["pre", "pre", "pre"] };
    await h.run(cs, 1, [.5], count, {
      async beforePull(_find, _panel, advance) {
        const start = h.metrics.temperature;
        await advance(2000);
        assert(h.metrics.temperature < start, "試し吸いの待機中も冷える");
        samples.push([start, h.metrics.temperature, cs.leaf.dmg]);
      },
    });
  }
  assert.deepEqual(samples[1], samples[0], "イージーでも冷え方は同じ");
  assert.deepEqual(samples[2], samples[0], "ベリーイージーでも冷え方は同じ");
  const [start, end, damage] = samples[0], [kept, cooled, reduced] = samples[3];
  assert.equal(kept, start, "火の番で交換直後の温度は上がらない");
  assert(Math.abs(kept - cooled - (start - end) * (count ? .8 : 1)) < 1e-10, "交換した時だけ冷えを2割抑える");
  if (count === 4) assert(damage > 0 && reduced === damage / 2, "一度に替えたときの葉の傷みは半分");
}

// #4884: 全章の大会は2回の調整を維持し、各回の吸いは任意。同じ温度・葉・在庫の実計算を通す。
for (const chapter of [1, 2, 3, 4, 5]) {
  const h = await harness({ tournament: true }), cs = fresh(480);
  Object.assign(cs, { mode: "tournament", chapter, pull: { temp: model.temperatureBands(cs).center }, pullDone: true });
  const leaf = JSON.stringify(cs.leaf);
  await h.run(cs, 1, [], 1, { skipPull: true });
  const first = JSON.stringify(cs.careHistory[0]);
  assert(Number.isFinite(cs.care.score));
  assert.equal(cs.careHistory[0].coalsDetail.count, 1);
  assert.equal(JSON.stringify(cs.leaf), leaf, "0口で吸引による葉の消耗を付けない");
  await h.run(cs, 2, [.5], 1);
  assert.equal(JSON.stringify(cs.careHistory[0]), first);
  assert.deepEqual(Array.from(cs.careHistory, c => c.pulls), [0, 1]);
  assert.deepEqual(Array.from(cs.careHistory, c => c.manualJusts), [0, 1]);
  assert.equal(h.metrics.coalsUsed, 2, "交換にだけ在庫を使う");
  assert.equal(cs.careCoalsUsed, 2);
}
for (const count of [0, 1, 2, 3]) {
  const h = await harness(), cs = fresh(480);
  Object.assign(cs, { mode: "tutorial", pull: { temp: .5 }, pullDone: true });
  await h.run(cs, 1, [], count, { skipPull: true });
  assert.equal(cs.careHistory.length, 1);
  assert.equal(cs.careCoals.count, count);
  assert.equal(h.metrics.coalsUsed, 0, "最初の接客は店の炭を使う");
  assert(Number.isFinite(cs.care.score));
}
console.log("PASS: optional care returns without a draw, pauses selection, records both tournament rounds and exact coal usage");

for (const [steamSeconds, extra] of [[480, false], [600, false], [480, true]]) {
  const h = await harness(), cs = fresh(steamSeconds), before = model.temperatureBands(cs);
  await h.run(cs, 0, [.5, .5]);
  assert.deepEqual(h.metrics.rank.map(snapshot => [snapshot.step, snapshot.pull.pulls, snapshot.progress]), [
    ["shisha", 1, .5], ["shisha", 2, 1],
  ]);
  assert.equal(h.metrics.rank.at(-1).pull.score, cs.pull.score);
  for (const [i, result] of h.metrics.rank.entries()) {
    const previews = h.metrics.drawing.filter(s => s.pull.pulls === i + 1);
    assert(previews.length >= 5, "一口の間もゲージを更新する");
    const start = i ? h.metrics.rank[0].pull.score * .5 : 0, end = result.pull.score * result.progress;
    let prior = i / 2;
    for (const s of previews) {
      assert(s.progress > prior && s.progress < result.progress);
      const quality = s.pull.score * s.progress;
      assert(quality >= Math.min(start, end) - 1e-6 && quality <= Math.max(start, end) + 1e-6, "途中で適温を通過しても着地点を超えない");
      prior = s.progress;
    }
  }
  await h.run(cs, 1, [.7]);
  assert(h.metrics.drawing.some(s => s.step === "care1" && s.progress > .35 && s.progress < 1));
  await h.run(cs, 2, extra ? [.81, .5, .5] : [.7]);
  const restored = JSON.parse(JSON.stringify(cs)), rounds = [restored.pull, ...restored.careHistory];
  const after = model.temperatureBands(restored), snapshot = JSON.stringify(restored);
  assert.deepEqual(rounds.map(result => result.pulls), extra ? [2, 1, 3] : [2, 1, 1]);
  assert(rounds.every(result => result.inZone && !result.failed), "Every result is a recorded thermal success");
  assert(rounds.every(result => Number.isFinite(result.impression?.sourness)), "Each actual stage keeps its own lemon impression");
  // 2026-12-23 オーナー「葉っぱの持ちも少し気にする必要あるバランスに」: 調整は安全な口数でも一口ごとに葉が減る。提供の吸い出しは減らない。
  const sip = life.LEAF_DAMAGE.careSip * life.leafDamagePerPull(cs), careSips = rounds.filter(result => result !== restored.pull).reduce((sum, result) => sum + result.pulls, 0);
  assert.equal(h.metrics.results, 3);
  assert.match(judgeComment(restored), /提供も2回の調整も いい温度だった/);
  if (extra) {
    assert.equal(restored.leaf.dmg, careSips * sip + 13 / 16, "The third care pull adds the over-pull damage");
    assert(restored.leaf.hp > 0);
    assert(model.isIdealTemperature(restored.pull.temp, before));
    assert(!model.isIdealTemperature(restored.pull.temp, after), "Later real leaf damage narrows the historical serving band");
    assert.match(improvementOf(restored), /調整2回目.*吸う回数を減らし/);
    assert.doesNotMatch(improvementOf(restored), /熱を戻して|少し下げて/, "Historical success must not become thermal blame");
    // Legacy records still use the measured-temperature fallback when the band flag is absent.
    const legacy = JSON.parse(snapshot); delete legacy.pull.inZone;
    assert.match(improvementOf(legacy), /調整2回目.*吸う回数を減らし/, "The lower scored adjustment wins over a legacy temperature inference");
    legacy.careHistory[1].pulls = 1;
    assert.match(improvementOf(legacy), /提供.*熱を戻して/);
    for (const [failed, expected] of [["cold", /冷え切る前に炭を交換/], ["burnt", /熱が上がり切る前/]]) {
      const ended = JSON.parse(snapshot); ended.careHistory[1].failed = failed;
      assert.match(improvementOf(ended), expected, "Known thermal failures precede excessive-pull advice");
    }
    const depleted = JSON.parse(snapshot); depleted.careHistory[1].failed = "leaf";
    assert.match(improvementOf(depleted), /調整2回目.*吸う回数を減らし/);
    depleted.careHistory[1].pulls = 1;
    assert.match(improvementOf(depleted), /調整2回目で葉が尽きた/);
  } else {
    assert.equal(restored.leaf.dmg, careSips * sip, "Only the care sips wear the leaf in safe rounds");
    assert(after.ideal[1] - after.ideal[0] < before.ideal[1] - before.ideal[0], "The worn leaf narrows the ideal band");
    assert.match(improvementOf(restored), /同じ手順でもう一台作り 今回の仕上がりを再現/);
  }
  assert.equal(JSON.stringify(restored), snapshot, "Reviewing the saved history does not change results");
  console.log(JSON.stringify({ steamSeconds, extra, counts: rounds.map(result => result.pulls), damage: restored.leaf.dmg,
    serving: restored.pull.temp, originalBand: before.ideal, finalBand: after.ideal, next: improvementOf(restored) }));
}
console.log("PASS: real pull/care safe-history negative controls and later-overpull temperature-history regression");

// 配合の勘（M-W3）は提供の温度・加点・記録を変えない。実際の提供と調整を比較。
for (const id of ["orange", "mint"]) {
  const results = [];
  for (const lessons of [[], ["M-W3"]]) {
    const h = await harness({ lessons }), cs = fresh(480); cs.mix = { [id]: 12 };
    cs.steam.temp = model.temperatureBands(cs).center;
    await h.run(cs, 0, [.5, .5]);
    await h.run(cs, 1, [.5]);
    assert(!Object.hasOwn(cs, "naruFinish"));
    results.push([cs.pull.temp, cs.pull.score, cs.care.temp, cs.care.score]);
  }
  assert.deepEqual(results[0], results[1]);
}

// 王煙楼の龍は初回の提供で確定する。スモークリングは全例未習得。
const { bonusOf, finalize } = await import("../js/craft/score.js");
for (const [mode, learned, count, dragon, setup] of [
  ["tournament", true, 2, true], ["tournament", false, 2, false],
  ["tournament", true, 3, false], ["rehearsal", true, 2, false], ["home", true, 2, false],
  ["rehearsal", true, 2, true, { practiceKind: "rival_battle" }],
  ["rehearsal", true, 2, true, { practiceOrder: "naru_match" }],
]) {
  const h = await harness({ lessons: learned ? ["M-S7"] : [], tournament: mode === "tournament" });
  const cs = { ...fresh(480), mode, chapter: 1, ...setup };
  cs.holes.outerEven = .8;
  const check = session => {
    assert.equal(!!session.pull.dragonSmoke, dragon);
    const base = { ...session, pull: { ...session.pull, dragonSmoke: false } };
    const { bonus, notes } = bonusOf(session);
    assert.ok(Math.abs(bonus - bonusOf(base).bonus - (dragon ? .6 : 0)) < 1e-10);
    assert.deepEqual(notes.filter(note => note.includes("龍の煙")), dragon ? ["龍の煙 +0.6"] : []);
  };
  const plumes = [];
  const beforePull = (_, panel) => panel.querySelector(".pull-play").addEventListener("pull-exhale", e => {
    plumes.push(!!e.detail.dragonSmoke);
  });
  await h.run(cs, 0, Array(count).fill(.35), 2, { beforePull });
  assert.deepEqual(plumes, count === 3 ? [false, true, false] : [false, dragon]);
  assert.equal(cs.pull.pulls, count);
  check(cs);
  plumes.length = 0;
  await h.run(cs, 1, [.5, .5], 2, { beforePull });
  assert.deepEqual(plumes, [false, false]);
  assert.equal(cs.care.dragonSmoke, undefined);
  const restored = JSON.parse(JSON.stringify(cs));
  check(restored);
  const without = { ...restored, pull: { ...restored.pull, dragonSmoke: false } };
  finalize(without);
  finalize(restored);
  assert.ok(Math.abs(restored.total - without.total - (dragon ? .6 : 0)) < 1e-10);
  assert.equal(restored.rank, without.rank);
  assert.equal(restored.gradeScore, without.gradeScore);
  assert.ok(!bonusOf({ ...cs, failed: "leaf" }).notes.some(note => note.includes("龍の煙")));
}
console.log("PASS 龍の煙: 初回提供・習得・回数・試し吸い・調整後の再集計");

// E06: 補正後の合計上げ幅を制限する。安全回数（Dobajの+1を含む）は変えない。
const { skippedFoilResult } = await import("../js/craft/holes_logic.js");
for (const flavor of ["lemon", "cappuccino"]) for (const foil of [false, true]) for (const rainy of [false, true]) {
  const h = await harness(), cs = fresh(480);
  cs.mix = { [flavor]: 12 };
  cs.environment.rainy = rainy;
  if (foil) {
    cs.equip.hms = "tanukish_lid";
    cs.holes = { total: 24, outer: 12, middle: 8, inner: 4, minimumComplete: true };
  } else cs.holes = skippedFoilResult();
  const previous = model.temperatureBands(cs).ideal[0] + .04;
  cs.pull = { temp: previous };
  const safe = flavor === "cappuccino" ? 3 : 2;
  await h.run(cs, 1, Array(safe).fill(.82), 0);
  assert.equal(cs.care.pulls, safe);
  assert(Math.abs(cs.leaf.dmg - safe * life.LEAF_DAMAGE.careSip * life.leafDamagePerPull(cs)) < 1e-9, "Safe pulls, including Dobaj's bonus, wear the leaf once each");
  assert(cs.care.temp - cs.care.startTemp <= .05, "Safe upper-just pulls stay within the total care heat budget");
  assert(cs.care.temp < previous - .02, "No replacement coals: safe pulls cannot recover the previous temperature");
}
// Unsafe upper pulls cannot bypass the cap. Each care round receives a fresh budget.
for (const positions of [Array(5).fill(.82), [.82, .82, .17, .82, .82]]) {
  const h = await harness(), cs = fresh(480); cs.mix = { cappuccino: 12 };
  cs.holes = skippedFoilResult(); cs.pull = { temp: .60 };
  await h.run(cs, 1, positions, 0);
  assert.equal(cs.care.pulls, 5, "The existing five-pull limit is unchanged");
  assert.equal(cs.leaf.dmg, (5 * life.LEAF_DAMAGE.careSip + 2) * 13 / 16, "Pulls beyond Dobaj's safe three add the over-pull damage");
  assert(cs.care.temp - cs.care.startTemp <= .05, "Over-pulling or lowering first cannot increase the positive heat budget");
  const previous = cs.care.temp;
  await h.run(cs, 2, [.82], 0);
  assert(cs.care.temp > cs.care.startTemp + .02, "A new care round resets the pull budget");
  assert(cs.care.temp < previous, "Even the next care cannot restore its elapsed-time drop with a pull");
}
console.log("PASS E06: no-coal cumulative safe/unsafe upper pulls, Dobaj bonus, rain, foil/skipped foil, round budget reset");

// 揺らぎのみ固定して実吸引の加算を直接計測。下げても正の予算は戻らず、補正後で上限が掛かる。
for (const charcoal of ["flat_charcoal", "cube_charcoal"]) {
  const h = await harness({ noWobble: true }), cs = fresh(480);
  cs.mix = { cappuccino: 12 }; cs.holes = skippedFoilResult();
  cs.equip.charcoal = charcoal; cs.pull = { temp: .60 };
  await h.run(cs, 1, [.82, .82, .17, .82, .82], 0);
  const positive = h.metrics.pullHeat.filter(heat => heat > 0).reduce((a, b) => a + b, 0);
  assert(positive > .049 && positive <= .0500000001, `Actual positive heat is capped after coal/foil response: ${positive}`);
  assert(h.metrics.pullHeat[2] < -.02, "Lowering still works after the upper budget is used");
  assert(Math.abs(h.metrics.pullHeat[3]) < 1e-10 && Math.abs(h.metrics.pullHeat[4]) < 1e-10,
    "Lowering must not replenish the budget; previewing the next pull must not consume it either");
}
console.log("PASS E06: measured positive heat cap after flat/cube response, no lower-pull refund");

// Coal selection stays pending until confirmed and its prediction uses the actual swap heat.
for (const grade of ["raw", "just"]) {
  const h = await harness(), cs = fresh(480);
  cs.heat = { picks: Array(3).fill(grade) };
  cs.pull = { temp: .5 };
  let forecast;
  await h.run(cs, 1, [.5], 2, {
    beforeSwap(find) {
      const two = find("care-coal-2");
      const initial = h.metrics.temperature;
      assert.equal(h.metrics.preview, initial);
      const four = find("care-coal-4");
      four.click();
      const high = h.metrics.preview;
      two.click();
      two.emit("blur");
      forecast = h.metrics.preview;
      assert(forecast > initial && forecast < high);
      assert.equal(h.metrics.temperature, initial);
      assert.equal(h.metrics.coalsUsed, 0);
      assert.equal(two["aria-pressed"], "true");
      assert.equal(four["aria-pressed"], "false");
      assert(!find("care-place-inner"));
    },
    beforePull() { assert(Math.abs(h.metrics.temperature - forecast) < 1e-10); },
  });
}

// あげはの技は通常の上げ吸いだけに効く。予告・着地・採点に同じ温度を使う。
{
  const plain = await harness(), ageha = await harness({ lessons: ["M-S4"] });
  const { ideal, center } = model.temperatureBands(fresh(480));
  const first = async (h, start, at = .86) => {
    const cs = fresh(480);
    cs.steam.temp = start;
    await h.run(cs, 0, [at, .5], 0, { beforePull(find) { assert(!find("pull-deep")); } });
    const temp = start + h.metrics.pullHeat[0];
    assert(Math.abs(temp - h.metrics.forecasts[0]) < 1e-9);
    assert.equal(h.metrics.rank[0].pull.temp, h.metrics.forecasts[0]);
    return temp;
  };
  const normal = await first(plain, .1);
  assert(Math.abs(await first(ageha, .1) - normal - .04) < 1e-9);
  assert.equal(await first(ageha, ideal[0] - (normal - .1) - .01), ideal[0]);
  for (const [temp, at] of [[.25, .69], [.25, .15], [ideal[0], .86], [center, .5]]) {
    assert.equal(await first(ageha, temp, at), await first(plain, temp, at));
  }
  const cs = fresh(480), start = ideal[0] - 3 * conditions.heatDelta(cs, .175) - .06;
  assert(plain.shortfall(cs, start) && !ageha.shortfall(cs, start));
}
const assisted = await harness({ lessons: ["M-S4", "M-B3"], legacyBoard: true });
const practice = fresh(480);
practice.mix = { cappuccino: 12 };
Object.assign(practice, { retryAssist: true, retryAssistLevel: 2 });
await assisted.run(practice, 0, [.5, .5], 0, { beforePull(find, panel) {
  const play = panel.querySelector(".pull-play");
  const dial = play.querySelector(".pull-dial");
  const spans = dial.querySelectorAll(".pg-just").map(node => +node.dataset.span);
  assert(spans.every((span, i) => {
    const zone = assisted.zones[i];
    return span > 0 && span <= zone.to - zone.from + 1e-4;
  }));
  const pips = find("pull-count").children[0].children;
  assert.deepEqual(Array.from(pips, pip => pip.classes.has("over")), [false, false, false, false, true]);
  assert.equal(find("pull-blind"), null);
  const deep = find("pull-deep");
  const predicted = Math.min(1, assisted.metrics.temperature + conditions.heatDelta(practice, LESSON_TUNING.deepHeat));
  deep.emit("focus");
  assert.equal(assisted.metrics.preview, predicted);
  deep.emit("pointerenter");
  deep.emit("blur");
  assert.equal(assisted.metrics.preview, predicted);
  deep.emit("pointerleave");
  assert.notEqual(assisted.metrics.preview, predicted);
} });
console.log("PASS pull previews: graded coal swap matches outcome after reselecting the coal count, assisted bounds and deep-pull focus/hover");
