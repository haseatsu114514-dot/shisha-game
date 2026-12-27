// 本番の炭焼き・雑念回避を同じ操作/仮想時計で比較。色の境界とレッスンの扱いも確認。
// node --experimental-vm-modules remake/test/stamina_condition.mjs
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import { hasAffinity, cleanCoalStock } from "../js/core/state.js";
import * as craftArt from "../js/craft/art.js";
const jsRoot = new URL("../js/", import.meta.url);
let now = 1000, frameId = 0, frames = new Map(), panel, spawned = 0;
class Element {
  constructor(spec) {
    const [tag, ...classes] = spec.split(".");
    this.tag = tag; this.classes = new Set(classes); this.children = []; this.listeners = {}; this.dataset = {};
    this.style = { setProperty(name, value) { this[name] = value; }, getPropertyValue(name) { return this[name] || ""; } };
    this.classList = { add: (...v) => v.forEach((c) => this.classes.add(c)), remove: (...v) => v.forEach((c) => this.classes.delete(c)),
      contains: (c) => this.classes.has(c), toggle: (c, yes) => yes ? this.classes.add(c) : this.classes.delete(c) };
    this.offsetWidth = classes.includes("dodge-word") ? 160 : 22;
    this.offsetHeight = classes.includes("dodge-word") ? 28 : 22;
  }
  append(...nodes) {
    // 出現数は生成数ではなく box への追加回数で数える（プール再利用でも出現は1回と数える。#4540）
    const flat = nodes.flat().filter(Boolean);
    for (const node of flat) if (node.classes?.has("dodge-word") || node.classes?.has("dodge-object")) spawned++;
    this.children.push(...flat);
  }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  cloneNode(deep = false) {
    const node = new Element([this.tag, ...this.classes].join("."));
    node.dataset = { ...this.dataset }; Object.assign(node.style, this.style);
    if (deep) node.append(this.children.map(child => child.cloneNode?.(true) || child));
    return node;
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  setAttribute(name, value) { this[name] = String(value); }
  getAttribute(name) { return this[name] ?? null; }
  removeAttribute(name) { delete this[name]; }
  querySelector(selector) {
    assert(selector.startsWith(".") && !selector.includes(" "), `Unsupported fixture selector: ${selector}`);
    const name = selector.slice(1);
    for (const child of this.children) {
      if (child.classes?.has(name)) return child;
      const descendant = child.querySelector?.(selector);
      if (descendant) return descendant;
    }
    return null;
  }
  querySelectorAll() { return []; }
  getContext() { return null; }
  remove() {}
}
function el(spec, attrs = {}, children = []) {
  if (Array.isArray(attrs)) { children = attrs; attrs = {}; }
  const node = new Element(spec), { style, ...rest } = attrs;
  Object.assign(node, rest); if (style) Object.assign(node.style, style); node.append(children); return node;
}
function find(test, node = panel) { return node?.dataset?.test === test ? node : node?.children.map((child) => find(test, child)).find(Boolean); }
function nextButton(node = panel) { return node.classes?.has("rc-next") ? node : node.children?.map(nextButton).find(Boolean); }
const settle = async () => { for (let i = 0; i < 80; i++) await Promise.resolve(); };
async function frame(time) { now = time; const waiting = [...frames.values()]; frames.clear(); for (const fn of waiting) fn(now); await settle(); }
const bench = el("div.bench");
const mocks = {
  "core/util.js": { el, sleep: async () => {}, clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)), rand: (lo, hi) => (lo + hi) / 2, pick: (pool) => pool[0] },
  "core/ui.js": { countdown: async () => {}, imageReady: async () => true, modal: async () => null, flash() {}, shake() {} },
  "core/state.js": { state: { flags: {} }, hasAffinity, cleanCoalStock, config: { statEffectColors: true } }, // cleanCoalStock: 炭の在庫（COAL01・core/coal-stock.js が読む）
  "core/audio.js": { SE: new Proxy({}, { get: () => () => {} }), startBubbling() {} },
  "core/stats.js": { tier01: () => 0, step: () => 1 },
  "craft/score.js": { computeShisha: () => assert.fail("大会の試喫以外で提供時の採点をしない") },
  "craft/session.js": { craftBeatDelay: () => null, waitBenchReady: async () => {}, explainTutorialStep: async () => true, benchRoot: () => bench, scoreStep() {}, setBenchTemperature() {}, setBenchDraw() {}, failBench() {}, setBenchLeaf() {}, dockBenchLeaf() {}, strainBench() {}, pauseBenchTemperature() {}, craftTest: { auto: null }, stepPanel: id => (panel = el("div.panel", { dataset: { step: id } })), refreshBench() {}, setBenchRankProgress() {}, tickerSay() {}, reactAudience() {}, setPlayerMental() {}, presentBenchResult: () => ({ evaluation: { mark: "○", tone: "warm" }, hasAudience: false }) },
  "craft/art.js": { ...craftArt, artImg: () => el("img"), artHeight: () => 80, mixColor: () => "" },
  "craft/digital-clock.js": { buildDigitalClock: () => ({ root: el("output"), update() {} }) },
  "craft/mental.js": { buildMentalTrace: () => ({ root: el("div"), update: () => "steady", hit: () => "shaken", recoverStep: () => "unsteady" }) },
  "craft/smoke-art.js": { smokeUrl: () => "" },
};
const context = vm.createContext({ Math, Promise, console, Set, AbortController, performance: { now: () => now },
  window: { addEventListener() {}, removeEventListener() {} },
  navigator: { getGamepads: () => [] }, requestAnimationFrame: (fn) => { const id = ++frameId; frames.set(id, fn); return id; }, cancelAnimationFrame: (id) => frames.delete(id), setTimeout() {} });
const mods = new Map(), pending = new Map();
function load(url) {
  if (!pending.has(url.href)) pending.set(url.href, (async () => {
    const path = url.href.slice(jsRoot.href.length), values = mocks[path];
    const mod = values ? new vm.SyntheticModule(Object.keys(values), function () { for (const [key, value] of Object.entries(values)) this.setExport(key, value); }, { context, identifier: url.href })
      : new vm.SourceTextModule(await fs.readFile(url, "utf8"), { context, identifier: url.href });
    mods.set(url.href, mod); return mod;
  })());
  return pending.get(url.href);
}
// Node自身に依存グラフをリンクさせる。共有依存を途中で重複リンクしない。
const link = (specifier, ref) => load(new URL(specifier, ref.identifier));
const heatModule = await load(new URL("craft/heat.js", jsRoot)); await heatModule.link(link); await heatModule.evaluate();
const heatLogic = mods.get(new URL("craft/heat_logic.js", jsRoot).href).namespace;
const steamModule = await load(new URL("craft/steam.js", jsRoot)); await steamModule.link(link); await steamModule.evaluate();
const { conditionForRatio } = mods.get(new URL("core/condition.js", jsRoot).href).namespace;
for (const [ratio, health] of [[1, "green"], [.5001, "green"], [.5, "yellow"], [.2501, "yellow"], [.25, "red"], [0, "red"]]) {
  assert.equal(conditionForRatio(ratio).health, health);
}
async function heat(ratio, delay, mode = "tournament") {
  now = 1000; frames.clear();
  const cs = { mode, condition: conditionForRatio(ratio), equip: {} };
  const running = heatModule.namespace.runHeat(cs); await settle();
  // 全炭を同じ速度で焼き、それぞれ取り頃に入ってから同じ秒数だけ待って取る。
  // CRN09: 同じ秒に抽選された炭も、取り頃の開き始めは HEAT_TUNING.readyGap ずつ後ろへずれる。
  for (let i = 0; i < 3; i++) {
    await frame(1000 + (5.8 * (mode === "tutorial" ? 1.25 : 1) + i * heatLogic.HEAT_TUNING.readyGap + delay) * 1000);
    const coal = find(`coal-${i}`);
    const showedCue = coal.classList.contains("pikan");
    for (const fn of coal.listeners.pointerdown) fn({ preventDefault() {} });
    assert.equal(showedCue, coal.dataset.phase === "just");
    assert(!coal.classList.contains("pikan"), "The cue ends when the coal is picked");
  }
  await settle(); nextButton().onclick(); await running; return cs.heat;
}
const yellow = await heat(.5, .4), red = await heat(.25, .4);
assert.equal(yellow.just, 3); assert.equal(yellow.score, 100);
assert.equal(yellow.manualJusts, 3);
assert.equal(red.just, 0); assert.equal(red.score, 80); assert(red.burnRisk > yellow.burnRisk);
const greenLate = await heat(.51, .55), yellowLate = await heat(.5, .55);
assert.equal(greenLate.just, 3); assert.equal(yellowLate.just, 0); assert(greenLate.aromaRetention > yellowLate.aromaRetention);
assert.equal((await heat(.25, .65, "tutorial")).just, 3, "Low stamina affected the introductory lesson");

// 全6状態の閾値は従来どおり。新しい英字評価はその状態から派生する。
for (const [time, phase, rating, score] of [[.349, "raw", "MISS", 15], [.35, "early", "MISS", 45],
  [.7, "pre", "GOOD", 78], [1, "just", "PERFECT", 100], [1.5, "hot", "GOOD", 80], [1.8, "over", "MISS", 68]]) {
  const result = heatLogic.evaluateCoalTiming(time, 1, .5);
  assert.equal(result.phase, phase); assert.equal(result.rating, rating); assert.equal(result.score, score);
}
// 同じ入力でもフラッシュからは0.02秒後、会心の中心からは0.23秒前。
for (const [time, text] of [[.92, "0.08秒前"], [1, "0.00秒"], [1.02, "0.02秒後"], [1.61, "0.61秒後"]]) {
  const timing = heatLogic.evaluateCoalTiming(time, 1, .5);
  assert.equal(heatLogic.formatFlashTime(timing.flashSeconds), text);
  assert.equal(timing.errorSeconds, time - 1.25);
}
assert.equal(heatLogic.formatFlashTime(heatLogic.evaluateCoalTiming(2, 1, .5, { automatic: true }).flashSeconds), "自動");
assert.equal(heatLogic.formatTimingError(-.08), "0.08秒早い");
assert.equal(heatLogic.formatTimingError(.35), "0.35秒遅い");
assert.equal(heatLogic.formatTimingError(-.0001), "0.00秒（ほぼ一致）");
assert.equal(heatLogic.formatTimingError(0), "0.00秒（ほぼ一致）");

// 最後の描画は適温前でも、実際の入力がジャストなら誤差・採点ともジャスト。
now = 1000; frames.clear();
const timingCs = { mode: "tournament", craftVersion: "sakurai", condition: conditionForRatio(1), equip: {} };
const timingRun = heatModule.namespace.runHeat(timingCs); await settle();
await frame(6700); // 経過5.7秒。炭のジャスト開始は5.8秒。
assert.equal(find("coal-0").dataset.phase, "pre");
assert(!find("coal-0").classList.contains("pikan"));
const justWidth = .5 * conditionForRatio(1).window, ideal = 5.8 + justWidth / 2;
const delays = [-.08, .35, -.35];
for (let i = 0; i < 3; i++) {
  // RAFを挟まず入力時刻だけ変える。CRN09: 炭 i の取り頃は readyGap×i 秒あとに開く。
  now = 1000 + (ideal + i * heatLogic.HEAT_TUNING.readyGap + delays[i]) * 1000;
  for (const fn of find(`coal-${i}`).listeners.pointerdown) fn({ preventDefault() {} });
  assert.match(find(`coal-timing-${i}`).children[1].text, /\d+\.\d{2}秒/);
}
await settle();
assert.deepEqual(Array.from(timingCs.heat.picks), ["just", "hot", "pre"]);
assert.equal(timingCs.heat.timings[0].rating, "PERFECT");
assert.match(find("coal-timing-0").children[0].text, /EXCELLENT/);
assert(Math.abs(timingCs.heat.timings[0].errorSeconds + .08) < 1e-12);
assert.equal(timingCs.heat.score, Math.round((100 + 80 + 78) / 3));
assert.equal(timingCs.heat.timingAccuracy, timingCs.heat.score);
assert(Math.abs(timingCs.heat.meanAbsoluteError - .26) < 1e-12);
assert.equal(find("step-summary").children[0].text, "工程点：86点 ／ 取り頃：1/3個");
assert.match(find("step-summary").children[1].text, /EXCELLENT/);
const frozen = JSON.stringify(timingCs.heat.timings);
for (const fn of find("coal-0").listeners.pointerdown) fn({ preventDefault() {} });
await frame(now + 2000); assert.equal(JSON.stringify(timingCs.heat.timings), frozen);
nextButton().onclick(); await timingRun;

// 灰になった炭の自動取り出しにも、遅れ・MISS・最終集計を残す。
// 併せて全6フェイズのレイヤー不透明度（オレンジ発光がジャストでピーク、白灰は後段）とスタンプ文言を確認。
assert.deepEqual(
  Object.fromEntries(Object.entries(heatLogic.HEAT_GRADES).map(([k, v]) => [k, [v.label, v.stamp]])),
  {
    raw: ["生焼け", "黒い面だらけ"],
    early: ["焼けムラ", "黒い面残り"],
    pre: ["焼け上がり前", "オレンジが広がる"],
    just: ["ジャスト", "オレンジに焼け上がる"],
    hot: ["ひと息遅れ", "白い灰がまわる"],
    over: ["待ちすぎ", "炭が減る"],
  },
);
now = 1000; frames.clear();
const expiredCs = { mode: "tournament", equip: {} };
// CRN09: 最後の炭の取り頃は 5.8＋readyGap×2 秒。その1.75倍を過ぎると灰になって落ちる。
const expiredRun = heatModule.namespace.runHeat(expiredCs); await settle();
const coal0 = find("coal-0");
const layers = () => Object.fromEntries(["--red", "--hot", "--dust", "--ash", "--white"].map(k => [k, Number(coal0.style.getPropertyValue(k) || 0)]));
const tj0 = (heatLogic.HEAT_TUNING.readyRange[0] + heatLogic.HEAT_TUNING.readyRange[1]) / 2, jw0 = 0.5 / tj0;
await frame(1000 + tj0 * 0.2 * 1000); // raw
assert.equal(coal0.dataset.phase, "raw");
assert(!coal0.classList.contains("pikan"));
assert(layers()["--red"] > 0 && layers()["--red"] < 0.5 && layers()["--hot"] === 0 && layers()["--ash"] === 0);
await frame(1000 + tj0 * 0.6 * 1000); // early
assert.equal(coal0.dataset.phase, "early");
assert(!coal0.classList.contains("pikan"));
assert.equal(layers()["--red"], 1);
assert.equal(layers()["--hot"], 0);
await frame(1000 + tj0 * 0.85 * 1000); // pre: オレンジが広がる
assert.equal(coal0.dataset.phase, "pre");
assert(!coal0.classList.contains("pikan"));
assert(layers()["--hot"] > 0.5 && layers()["--hot"] < 0.9 && layers()["--dust"] === 0 && layers()["--ash"] === 0 && layers()["--white"] === 0);
await frame(1000 + tj0 * 1000 + 1); // just 開始直後: オレンジ発光がピーク＋合図開始
assert.equal(coal0.dataset.phase, "just");
assert(coal0.classList.contains("pikan"));
assert.deepEqual(layers(), { "--red": 1, "--hot": 1, "--dust": 0, "--ash": 0, "--white": 0 });
await frame(1000 + tj0 * (1 + jw0 * 0.9) * 1000); // just 終盤: c-hot ピーク維持、c-dust はうっすら、c-ash/c-white は 0
assert.equal(coal0.dataset.phase, "just");
assert(coal0.classList.contains("pikan"));
assert.equal(layers()["--hot"], 1);
assert(layers()["--dust"] > 0 && layers()["--dust"] <= 0.2);
assert.equal(layers()["--ash"], 0);
assert.equal(layers()["--white"], 0);
await frame(1000 + tj0 * (1 + jw0 + 0.24) * 1000); // hot 終盤: 白い灰がまわる
assert.equal(coal0.dataset.phase, "hot");
assert(!coal0.classList.contains("pikan"));
assert.equal(layers()["--dust"], 1);
assert.equal(layers()["--ash"], 1);
assert.equal(layers()["--white"], 0);
await frame(1000 + tj0 * (1 + jw0 + 0.48) * 1000); // over: 全面が白い灰に覆われる
assert.equal(coal0.dataset.phase, "over");
assert(!coal0.classList.contains("pikan"));
assert.equal(layers()["--white"], 1);
await frame(1000 + 1.8 * (5.8 + 2 * heatLogic.HEAT_TUNING.readyGap) * 1000); await settle();
assert.equal(expiredCs.heat.over, 3);
assert(expiredCs.heat.timings.every((timing) => timing.automatic && timing.errorSeconds > 0 && timing.rating === "MISS"));
assert.equal(expiredCs.heat.manualJusts, 0);
assert.equal(expiredCs.heat.timingAccuracy, 14);
assert.equal(find("step-summary").children[0].text, "工程点：14点 ／ 取り頃：0/3個");
nextButton().onclick(); await expiredRun;
console.log("[coal timing] PASS: unchanged thresholds, ideal window center, live two-decimal early/late errors, input-time sampling, frozen per-coal results, separate score and window counts, and auto removal");
async function steam(ratio) {
  now = 1000; frames.clear(); spawned = 0;
  const cs = { mode: "tournament", condition: conditionForRatio(ratio), steamMin: 3 };
  let error;
  const running = steamModule.namespace.runSteamDodge(cs); running.catch(e => { error = e; }); await settle();
  for (let t = 1050; t <= 10100; t += 50) await frame(t);
  await settle(); if (error) throw error;
  const count = spawned; nextButton().onclick(); await running;
  return { count, hits: cs.steam.hits, score: cs.steam.score };
}
const steamGreen = await steam(.51), steamYellow = await steam(.5), steamRed = await steam(.25);
assert(steamGreen.count < steamYellow.count, "Good condition did not ease distractions");
assert(steamRed.count > steamYellow.count, "Low stamina did not increase distractions");
// 扇状・横なぎの重なりは無敵時間に吸収されるため、被弾数の大小は固定しない。
// 同じ9秒の入力で体力による発生密度の差を確認し、実際の接触も起きていることを確認。
assert(steamRed.hits > 0 && steamGreen.hits > 0);
assert(steamRed.hits <= 10 && steamGreen.hits <= 10, "Invulnerability did not limit overlapping hits");
console.log("[stamina] PASS: exact color boundaries, same heat timing changes real charcoal quality, green benefit, red penalty, lesson protection, real distraction density and overlapping-hit protection");
