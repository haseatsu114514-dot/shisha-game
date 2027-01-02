// 本番の穴開けをVM/仮想時計で操作し、配置の選択・完成条件・熱への接続を検証。
// 針は開けるまで同じ目印に戻り、判定は時間窓（EXCELLENT ±45ms／GOOD ±85ms／OK ±120ms）、
// 穴スコアはタイミング70%＋押下時間の中央値偏差によるサイズ安定30%、加速は連続成功中だけ。
// node --experimental-vm-modules remake/test/foil_holes.mjs
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import { artHeight } from "../js/craft/art.js";
const craftRoot = new URL("../js/craft/", import.meta.url);
let now = 1000, nextFrame = 1, frames = new Map(), keymap = null, panel = null, automated = null;
const stamps = [], delayed = [], results = [], visualHoles = [], ranks = [];
const seCalls = [], seArgs = [];
const winListeners = {};
const fakeWindow = { addEventListener: (type, fn) => (winListeners[type] ||= []).push(fn), removeEventListener: (type, fn) => { winListeners[type] = (winListeners[type] || []).filter((f) => f !== fn); } };
const winFire = (type, event) => (winListeners[type] || []).slice().forEach((fn) => fn({ preventDefault() {}, ...event }));
class Element {
  constructor(spec) { const [tag, ...classes] = spec.split("."); this.tag = tag; this.classes = new Set(classes); this.children = []; this.listeners = {}; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.disabled = false;
    this.classList = { add: (...v) => v.forEach((c) => this.classes.add(c)), remove: (...v) => v.forEach(c => this.classes.delete(c)), toggle: (c, yes) => yes ? this.classes.add(c) : this.classes.delete(c) };
  }
  get childElementCount() { return this.children.length; }
  append(...children) { for (const child of children.flat().filter(Boolean)) this.children.push(child); }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  setAttribute(name, value) { this[name] = String(value); }
  click() { if (!this.disabled) for (const fn of this.listeners.click || []) fn({ preventDefault() {} }); }
  querySelector(tag) { for (const child of this.children) { if (child.tag === tag) return child; const found = child.querySelector?.(tag); if (found) return found; } return null; }
}
function el(spec, attrs = {}, children = []) { if (Array.isArray(attrs)) { children = attrs; attrs = {}; } const n = new Element(spec); Object.assign(n, attrs); n.append(children); return n; }
const find = (test, node = panel) => node?.dataset?.test === test ? node : node?.children?.map((child) => find(test, child)).find(Boolean);
function fire(test, type = "click") { const node = find(test); assert(node, test); for (const fn of node.listeners[type] || []) fn({ preventDefault() {} }); }
const settle = async () => { for (let i = 0; i < 80; i++) await Promise.resolve(); };
async function frame(time) { now = time; const waiting = [...frames.values()]; frames.clear(); for (const callback of waiting) callback(now); await settle(); }
const growthSkills = new Set();
const values = {
  "growth-effects.js": { useGrowthInsurance: () => false, growthCritical: () => false, settleGrowthPhase: (_s,_cs,_key,result) => result?.score, growthPerks: () => null, growthSkill: (_s,id) => growthSkills.has(id), growthFeature: () => false, growthLesson: () => false, LESSON_TUNING: {}, growthCraftCondition: (_s,_m,c) => c, SKILL_TUNING: {holesSeconds:6} },
  "util.js": { el, sleep: async () => {}, clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)), rand: (lo) => lo },
  "ui.js": { countdown: async () => {} },
  "data.js": { DB: { flavorById: {} } },
  "state.js": { state: null },
  "effect-visual.js": { effectBadge: () => null, effectLine: () => null, effectVisible: () => false, senseBand: () => null, effectTier: () => 0 },
  "art.js": { artImg: () => el("div.art"), artHeight },
  "steps.js": { stepVent: async () => { throw new Error("Foil drill must not enter the vent step"); } },
  "audio.js": { SE: Object.fromEntries(["foilPunch", "perfect", "good", "miss", "just", "whoosh"].map((name) => [name, (...args) => { seCalls.push(name); seArgs.push([name, ...args]); }])) },
  "session.js": { benchRoot: () => null, waitBenchReady: async () => {}, explainTutorialStep: async () => true, stepPanel: () => { panel ||= new Element("div.panel"); panel.replaceChildren(); return panel; }, refreshBench: () => {}, tickerSay: () => {}, reactAudience: () => {}, scoreStep: () => {},
    setBenchRankProgress: (_cs, live) => ranks.push(live), setBenchHoleAction: (cs, event) => visualHoles.push({ cs, ...event }) },
  "common.js": { timingLabel: () => { throw new Error("Foil drill must not score charcoal"); },
    gradeOf: (score) => score >= 90 ? "S" : score >= 80 ? "A" : score >= 65 ? "B" : score >= 50 ? "C" : "D", autoSkill: () => automated,
    skill: { slow: () => 1, window: () => 1 }, resultCard: async (_, data) => results.push(data), keys: (map) => { keymap = map; return () => { keymap = null; }; }, popStamp: (_, text, kind) => stamps.push({ text, kind }) },
};
const context = vm.createContext({ Math, Promise, console, window: fakeWindow, performance: { now: () => now },
  requestAnimationFrame: (fn) => { const id = nextFrame++; frames.set(id, fn); return id; }, cancelAnimationFrame: (id) => frames.delete(id), setTimeout: (fn) => delayed.push(fn) });
const mods = new Map();
function moduleFor(url) {
  if (!mods.has(url.href)) {
    const stub = values[url.pathname.split("/").at(-1)];
    const options = { context, identifier: url.href };
    const mod = stub ? new vm.SyntheticModule(Object.keys(stub), function () {
      for (const [key, value] of Object.entries(stub)) this.setExport(key, value);
    }, options) : fs.readFile(url, "utf8").then(source => new vm.SourceTextModule(source, options));
    mods.set(url.href, mod);
  }
  return mods.get(url.href);
}
async function load(name) {
  const mod = await moduleFor(new URL(name, craftRoot));
  if (mod.status === "unlinked") await mod.link((specifier, parent) => moduleFor(new URL(specifier, parent.identifier)));
  return mod;
}
const holesModule = await load("holes.js"); await holesModule.evaluate();
const holes = holesModule.namespace, logic = (await load("holes_logic.js")).namespace;
const templates = (await load("holes_templates.js")).namespace;
const conditionsModule = await load("conditions.js"); await conditionsModule.evaluate();
const conditions = conditionsModule.namespace;
function rings(counts = [12, 0], error = 0) { return logic.RINGS.map((ring, i) => ({ ...ring, taken: Array.from({ length: ring.targets }, (_, k) => k < (counts[i] || 0)), extra: 0,
  holes: Array.from({ length: counts[i] || 0 }, (_, k) => ({ a: k * Math.PI * 2 / counts[i], d: error })) })); }
const tally = { perfect: 0, good: 0, miss: 0, tooClose: 0, blank: 12 };
// 未入力の目印は MISS として分母に残る: 外周だけ開けた一枚は、タイミング・サイズとも半分になる。
const sparse = holes.evaluate(rings(), tally, 1, 11), full = holes.evaluate(rings([12, 12]), { ...tally, blank: 0 }, 1, 11);
assert.equal(sparse.score, 50); assert.equal(full.score, 100); assert(sparse.minimumComplete);
assert.equal(holes.evaluate(rings([12, 0], 6), tally, 1, 11).precision, .2, "unpressed targets count as MISS in the timing average");
assert.equal(holes.evaluate(rings([12, 12], 6), tally, 1, 11).precision, .4, "all OK is a timing score of 40");
assert.equal(holes.evaluate(rings([0, 0]), tally, 1, 11).score, 0); assert(!holes.evaluate(rings([11, 0]), tally, 1, 11).minimumComplete);
// 同じ24目印・同じ残り時間でも、浅い穴が混じるほど得点が落ちる（浅い穴はサイズ0点固定）。
const depthLayout = (shallow) => [{ ...logic.RINGS[0], targets: 24, taken: new Array(24).fill(true),
  holes: Array.from({ length: 24 }, (_, k) => ({ a: k * Math.PI * 2 / 24, d: 0,
    size: k < shallow ? logic.HOLE_SIZES.shallow : logic.HOLE_SIZES.small })) }];
assert.equal(holes.evaluate(depthLayout(0), tally, 1, 11).score, 100);
assert.equal(holes.evaluate(depthLayout(1), { ...tally, shallow: 1 }, 1, 11).score, 99);
assert(holes.evaluate(depthLayout(2), { ...tally, shallow: 2 }, 1, 11).score < 99);
// 判定は各目印の理想時刻が基準。最初の穴の失敗は後続に影響しない（旧・相対基準の廃止）。
const judged = (list) => [{ ...logic.RINGS[0], targets: list.length, taken: list.map(() => true),
  holes: list.map((judge, k) => ({ a: k * Math.PI * 2 / list.length, d: 0, size: 1, judge, dur: .18 })) }];
assert.equal(holes.evaluate(judged(Array(24).fill("EXCELLENT")), tally, 1, 11).score, 100);
assert.equal(holes.evaluate(judged([...Array(12).fill("EXCELLENT"), ...Array(12).fill("GOOD")]), tally, 1, 11).timingScore, 90);
assert.equal(holes.evaluate(judged(Array(24).fill("GOOD")), tally, 1, 11).score, 86, "all GOOD with stable size is 86 (FB)");
assert.equal(holes.evaluate(judged(Array(24).fill("EXCELLENT")), tally, 1, 11).judges.miss, 0);
const wrapped = rings(); wrapped[0].holes.forEach((hole, i) => hole.a += Math.PI * 2 * (i % 3 - 1));
assert(Math.abs(holes.evaluate(wrapped, tally, 1, 11).evenness - 1) < 1e-12);
assert(Math.abs(logic.circularAngleDistance(-0.01, Math.PI * 6 + 0.01) - 0.02) < 1e-12);
// 時間窓・針の移動・リズムの基礎定数。
assert.equal(logic.NEEDLE.sweep, .8); assert.equal(logic.NEEDLE.rest, .2);
assert.equal(logic.judgeTiming(45), "EXCELLENT"); assert.equal(logic.judgeTiming(-45), "EXCELLENT");
assert.equal(logic.judgeTiming(46), "GOOD"); assert.equal(logic.judgeTiming(85), "GOOD");
assert.equal(logic.judgeTiming(86), "OK"); assert.equal(logic.judgeTiming(120), "OK");
assert.equal(logic.judgeTiming(121), "MISS"); assert.equal(logic.judgeTiming(Number.NaN), "MISS");
assert.equal(logic.rhythmBonusForCombo(0), 0); assert.equal(logic.rhythmBonusForCombo(3), .04);
assert.equal(logic.rhythmBonusForCombo(6), .08); assert.equal(logic.rhythmBonusForCombo(12), .16);
assert.equal(logic.rhythmBonusForCombo(30), .16);
for (const targets of [6, 12, 18, 24]) {
  const arc = Math.min(Math.PI / 12, Math.PI / targets);
  const at = seconds => logic.needleSweep(seconds, targets, 1, .8);
  assert.equal(at(0).offset, -arc);
  assert.equal(at(.4).offset, 0);
  assert.equal(at(.9).offset, arc);
  assert(at(.9).resting);
  assert.equal(at(1).offset, -arc);
  assert.equal(at(1.4).errMs, 0);
  assert.equal(at(90.4).errMs, 0);
}
for (const [combo, speed] of [[0, 1], [2, 1], [3, 1.04], [6, 1.08], [9, 1.12], [12, 1.16], [23, 1.16]]) {
  const duration = logic.sweepDuration(1.3, combo);
  assert.equal(duration, .8 * 1.3 / speed);
  assert.equal(logic.needleSweep(duration / 2, 18, 1.3, duration).errMs, 0);
  const second = logic.needleSweep(duration + .26 + .52, 18, 1.3, duration);
  assert(second.retry);
  assert.equal(second.errMs, 0, "a passed marker returns at the original speed");
}
assert(Math.abs(logic.holeVisualRadius("small", 7) - 5.88) < 1e-9);
assert(Math.abs(logic.holeVisualRadius("large", 7) - 6.86) < 1e-9, "visual radius is capped at 98% of the standard radius");
assert(Math.abs(logic.holeVisualRadius("shallow", 7, 4) - 7 * .84 * Math.sqrt(.18 / .84)) < 1e-9);

// 新しい種類は定義の追加と永続フラグで解放でき、0穴のリングは生成しない。
const future = { id: "future-sparse", counts: { outer: 12, middle: 0 }, unlockFlag: "met_teacher" };
assert.equal(templates.availableHoleTemplates({}, [...templates.HOLE_TEMPLATES, future]).length, 3);
assert.equal(templates.availableHoleTemplates({ met_teacher: true }, [...templates.HOLE_TEMPLATES, future]).length, 4);
assert.equal(templates.availableHoleTemplates({ _hole_outer24_unlocked: true }).length, 4);
assert.equal(templates.DEFAULT_HOLE_TEMPLATE, "outer12-middle12");
assert.equal(templates.ringsForTemplate(future).length, 1);
const templateResults = templates.HOLE_TEMPLATES.map((template) => {
  const rs = templates.ringsForTemplate(template).map((ring) => ({ ...ring, taken: new Array(ring.targets).fill(true),
    holes: Array.from({ length: ring.targets }, (_, k) => ({ a: k * Math.PI * 2 / ring.targets, d: 0 })) }));
  const result = holes.evaluate(rs, tally, 1, 11);
  assert.equal(result.score, full.score); assert.equal(result.total, Object.values(template.counts).reduce((sum, count) => sum + count, 0));
  assert(logic.templateComplete(rs)); return result;
});
// 並びは吸いの軽い順（2026-12-09）。外周だけの24穴と、外周＋中周の24穴を名前で引く
const resultOf = (id) => templateResults[templates.HOLE_TEMPLATES.findIndex((template) => template.id === id)];
const outerOnly = { holes: resultOf("outer24"), steamSeconds: 480 }, mixed = { holes: resultOf("outer12-middle12"), steamSeconds: 480 };
assert(logic.foilHeatProfile(outerOnly.holes).stability > logic.foilHeatProfile(mixed.holes).stability);
assert(Math.abs(conditions.heatDelta(outerOnly, .1)) < Math.abs(conditions.heatDelta(mixed, .1)));
assert(conditions.temperatureAfterSteam(outerOnly) < conditions.temperatureAfterSteam(mixed));
const few = { ...outerOnly, holes: sparse };
const airy = { ...mixed, holes: resultOf(templates.LIGHT_HOLE_TEMPLATE) };
assert.deepEqual([airy.holes.outer, airy.holes.middle, airy.holes.inner], [18, 12, 6]);
assert(conditions.temperatureAfterSteam(few) > conditions.temperatureAfterSteam(mixed));
assert(conditions.temperatureAfterSteam(airy) < conditions.temperatureAfterSteam(mixed));
assert(conditions.heatDelta(few, .1) > conditions.heatDelta(outerOnly, .1));
assert(conditions.heatDelta(few, -.1) > conditions.heatDelta(outerOnly, -.1));
assert(conditions.careCoolingRate(few) < conditions.careCoolingRate(outerOnly));
const bigger = { ...few, holes: { ...few.holes, holeSizes: { large: 12 } } };
assert(conditions.temperatureAfterSteam(bigger) < conditions.temperatureAfterSteam(few));
assert.equal(logic.foilHeatProfile({ skipped: true, total: 0 }).retention, 1);
assert.equal(logic.foilHeatProfile(undefined).retention, 1);
assert.equal(logic.foilHeatProfile(outerOnly.holes).stability, 4);
assert.equal(logic.foilHeatProfile(mixed.holes).stability, 0);
assert.equal(logic.foilHeatProfile({ ...few.holes, skipped: true }).stability, 0);
const model = (await load("temperature-model.js")).namespace;
assert.equal(model.equipSpecOf("hagal_80beat").bowlType, "phunnel");
assert.equal(model.equipSpecOf("silicone_bowl").bowlType, "phunnel");
assert.equal(model.equipSpecOf("suyaki_samechan").bowlType, "straight");
assert.equal(model.equipSpecOf("rokuro_hira").bowlType, "straight");
assert.equal(model.equipSpecOf("rokuro_hira_phunnel").bowlType, "phunnel");
assert(conditions.heatDelta({ ...outerOnly, environment: { rainy: true } }, .1) < conditions.heatDelta(outerOnly, .1));
assert.equal(conditions.heatDelta({ ...outerOnly, environment: { rainy: true } }, -.1), conditions.heatDelta(outerOnly, -.1));

async function start(auto = null, templateId = "outer24", mode = "drill", preparation = undefined, choose = true, extra = {}) {
  now = 1000; automated = auto; panel = null; keymap = null; frames.clear(); stamps.length = 0; delayed.length = 0; results.length = 0; visualHoles.length = 0;
  ranks.length = 0;
  const cs = { mode, holes: null, holeTemplateId: templateId, preparation, ...extra };
  const running = holes.runHoles(cs); await settle();
  if (!auto && choose) {
    assert(find("hole-preview")); assert.equal(frames.size, 0); assert.equal(keymap, null);
    if (!preparation?.previous) assert.equal(find("hole-reuse"), undefined);
    fire(`hole-template-${templateId}`); fire("hole-start"); await settle();
  }
  seCalls.length = 0;
  return { cs, running };
}
// 離した時刻を起点に、次の目印に重なる時刻を独立に計算する。
const idealAt = (combo = 0, slow = 1) => (now - 1000) / 1000 + .4 * slow / (1 + Math.min(.16, .04 * Math.floor(combo / 3)));
async function pressDownAt(gameSec) {
  const target = 1000 + gameSec * 1000;
  if (target > now) await frame(target);
  const index = stamps.length;
  fire("hole-punch", "pointerdown");
  return index;
}
async function releaseAfter(holdMs) { now += holdMs; fire("hole-punch", "pointerup"); await settle(); }
async function punchAt(gameSec, holdMs = 180) { const index = await pressDownAt(gameSec); await releaseAfter(holdMs); return stamps[index]; }
async function punchRing(targets, { hold = 180, err = 0, slow = 1, combo = 0 } = {}) {
  const count = visualHoles.length;
  for (let j = 0; j < targets; j++) {
    await punchAt(idealAt(combo, slow) + err / 1000, hold);
    combo = hold >= 70 && Math.abs(err) <= logic.TIMING_WINDOWS_MS.good ? combo + 1 : 0;
    assert.equal(visualHoles.length, count + j + 1);
    assert.equal(visualHoles.at(-1).dots.length, count + j + 1);
  }
}
// リングが埋まると、少し間を置いて次のリング（最後なら結果）へ自動で進む。その間を1つ進める。
async function advance() { const fn = delayed.shift(); assert(fn, "ring advance must be scheduled"); fn(); await settle(); }

// 押した穴は演出側が勝手に消さない。実穴として残り、次の目印へ進む。
let probe = await start();
await punchAt(idealAt()); await punchAt(idealAt(1));
assert.deepEqual(ranks.map(s => [s.progress, s.score]), [[1/24, 70], [1/24, 100], [2/24, 85], [2/24, 100]]);
assert.equal(visualHoles.length, 2); assert.equal(visualHoles.at(-1).dots.length, 2);
assert.deepEqual(visualHoles.at(-1).target, visualHoles.at(-1).dots.at(-1));
assert.equal(visualHoles.at(-1).cs, probe.cs); assert.equal(probe.cs.holes, null);
// 初回の軽めの注文で現状が「普通」なら、中心入り36穴へ案内する（レッスンは針が1.3倍ゆっくり）。
const firstOrder = await start(null, "outer12", "tutorial", undefined, false, { onboarding: true, orderDraw: "軽い" });
assert(find("hole-start").disabled);
fire("hole-template-outer12-middle16-inner8");
assert.equal(find("hole-start").disabled, false);
fire("hole-start"); await settle();
await punchRing(18, { slow: 1.3 });
await advance();
await punchRing(12, { slow: 1.3 });
await advance();
await punchRing(6, { slow: 1.3 });
await advance();
await firstOrder.running;
assert.equal(firstOrder.cs.holes.total, 36);

// 水と詰め方ですでに軽いときは、普通の穴配置で進める。
const lightOrder = await start(null, "outer12-middle12", "tutorial", undefined, false, {
  onboarding: true, orderDraw: "軽い", water: .46,
});
assert.equal(find("hole-start").disabled, false);
assert.equal(find(`hole-template-${templates.LIGHT_HOLE_TEMPLATE}`).dataset.recommended, "false");
fire("hole-start"); await settle();
await punchRing(12, { slow: 1.3 });
await advance();
await punchRing(12, { slow: 1.3 });
await advance();
await lightOrder.running;
assert.equal(lightOrder.cs.holes.total, 24);

// 外周24穴: 選択前は時計が動かず、未完成ではクリック・Enterの全経路を拒否。
let active = await start(); assert.match(find("hole-depth-hint").text, /同じ長さで押し続けると/);
// リニューアル: 「次のリングへ」「穴あけを終えて結果へ」のボタンと Enter の終了は無い
assert.equal(find("hole-done"), undefined); assert.equal(find("hole-next"), undefined); assert.equal(keymap.Enter, undefined);
await settle(); assert.equal(active.cs.holes, null); assert.equal(results.length, 0); assert.equal(delayed.length, 0);
await punchRing(24); assert(find("hole-punch").disabled); assert.equal(delayed.length, 1, "the finished foil schedules one step to the result");
assert.equal(visualHoles.length, 24); assert.equal(visualHoles.at(-1).dots.length, 24);
assert.equal(seCalls.filter(id => id === "foilPunch").length, 24, "each real hole has one quiet material sound");
assert.equal(seCalls.filter(id => id === "perfect").length, 1, "a ring gets one closing sound");
assert(!seCalls.includes("good") && !seCalls.includes("miss"), "per-hole judgement sounds do not cover the material sound");
assert(Math.abs(visualHoles[0].target[0] - logic.RINGS[0].r) < 1e-9); assert(Math.abs(visualHoles[0].target[1]) < 1e-9);
// 完成後の連打で余分な穴や自動送りを増やさない。
const stampCount = stamps.length; for (let i = 0; i < 5; i++) fire("hole-punch", "pointerdown"); assert.equal(stamps.length, stampCount); assert.equal(delayed.length, 1);
assert.equal(visualHoles.length, 24, "Disabled input added a visual hole");
const completedTime = panel.querySelector("b").style.width;
await frame(now + 60000);
assert.equal(panel.querySelector("b").style.width, completedTime, "completed foil timer kept running");
assert.equal(active.cs.holes, null); assert.equal(results.length, 0);
await advance(); await active.running;
assert.equal(active.cs.holes.templateId, "outer24"); assert.equal(active.cs.holes.outer, 24);
assert.equal(active.cs.holes.middle, 0); assert.equal(active.cs.holes.total, 24); assert(active.cs.holes.minimumComplete);
assert(stamps.some((stamp) => stamp.text === "EXCELLENT"));
// 外周12＋中周12: 外周だけでは終わらず、リングが埋まると中周へ自動で進む。中周は初速から。
active = await start(null, "outer12-middle12"); await punchRing(12);
assert(find("hole-punch").disabled, "a finished ring takes no more punches");
await advance(); assert.equal(active.cs.holes, null); assert(!find("hole-punch").disabled);
await punchRing(12);
const mixedTime = panel.querySelector("b").style.width;
await frame(now + 60000); assert.equal(panel.querySelector("b").style.width, mixedTime);
assert.equal(active.cs.holes, null); await advance(); await active.running;
assert.equal(active.cs.holes.templateId, "outer12-middle12"); assert.equal(active.cs.holes.outer, 12);
assert.equal(active.cs.holes.middle, 12); assert.equal(active.cs.holes.grade, "S");
// 全目印を OK（+120ms）で開けてもリングは完成し、穴は実穴として残る。精度は理想時刻基準で40点。
active = await start(null, "outer12-middle12", "rehearsal", {});
await punchRing(12, { err: 120 });
await advance();
await punchRing(12, { err: 120 });
assert(stamps.some((stamp) => stamp.text === "OK"));
assert.equal(visualHoles.length, 24);
assert.equal(visualHoles.at(-1).dots.length, 24);
await advance(); await active.running;
const roughResult = active.cs.holes;
assert.equal(roughResult.tally.perfect + roughResult.tally.good, 0);
assert.equal(roughResult.tally.rough, 24);
assert.equal(roughResult.tally.miss, 0); assert.equal(roughResult.tally.tooClose, 0);
assert.equal(roughResult.outer, 12); assert.equal(roughResult.middle, 12);
assert.equal(roughResult.total, 24); assert.equal(roughResult.dots.length, 24);
assert.equal(roughResult.judges.ok, 24); assert.equal(roughResult.precision, .4);
assert.equal(roughResult.score, 58, "all OK with stable size: 40*.7 + 100*.3");
const detail = results.at(-1).lines.join("\n");
assert.match(detail, /目印の達成：24\/24か所/);
assert.match(detail, /判定：EXCELLENT 0・GOOD 0・OK 24・MISS 0/);
assert.match(detail, /実際に開いた穴：外周 12・中周 12（計 24 穴）/);

// 前回の24穴をそのまま使う場合は、穴径・位置・判定・時間を保って押し直さずに進む。
const savedFoil = JSON.parse(JSON.stringify(active.cs.preparation.foil));
const previous = { foil: savedFoil };
active = await start(null, "outer12-middle12", "rehearsal", { previous }, false);
fire("hole-reuse"); fire("hole-start"); await active.running;
assert.deepEqual(active.cs.holes, roughResult);
assert.equal(seCalls.filter(id => id === "foilPunch").length, 0);
assert.equal(keymap, null);

// 配合画面で一括呼び出し済みなら、穴の選択が有効な状態で開く。中周の1穴だけ開け直せる。
active = await start(null, "outer12-middle12", "rehearsal", { previous, reuseFoil: true }, false);
assert.equal(find("hole-reuse")["aria-pressed"], "true");
fire("hole-reuse-middle-2");
assert.equal(find("hole-reuse-middle-2")["aria-pressed"], "true");
fire("hole-start"); await settle();
// 開け直す中周2番だけを見送った後、同じ目印を狙い直す。
await frame(now + 1000);
assert.equal(delayed.length, 0);
await punchAt(idealAt(), 50); await advance(); await active.running;
assert.equal(seCalls.filter(id => id === "foilPunch").length, 1);
const editedFoil = active.cs.preparation.foil;
assert(Math.abs(editedFoil.elapsed - (savedFoil.elapsed * 23 / 24 + (now - 1000) / 1000)) < 1e-10);
assert.equal(active.cs.holes.total, 24);
assert.equal(active.cs.holes.tally.shallow, 1);
assert.equal(active.cs.holes.tally.rough, 23);
assert.equal(editedFoil.rings[1].holes[2].size, logic.HOLE_SIZES.shallow);
assert.equal(JSON.stringify(editedFoil.rings[0]), JSON.stringify(savedFoil.rings[0]));
assert.equal(JSON.stringify(editedFoil.rings[1].holes.filter(hole => hole.k !== 2)),
  JSON.stringify(savedFoil.rings[1].holes.filter(hole => hole.k !== 2)));
assert.equal(savedFoil.rings[1].holes[2].size, logic.HOLE_SIZES.small);

// 二群に分かれた標準穴を大穴に替えると中央値が移動する。合言葉では従来の式を維持。
{
  for (const [versus, roomMatch] of [[false, false], [true, true], [true, false]]) {
    const score = replace => {
      const times = Array(24).fill(71).fill(251, 12);
      if (replace) times[23] = 340;
      const rs = [{ id: "outer", weight: 1, targets: 24, taken: Array(24).fill(true),
        holes: times.map((ms, k) => ({ a: k * Math.PI / 12, durationMs: ms,
          depth: logic.pressDepth(ms / 1000, 1.08), judge: "EXCELLENT" })) }];
      const result = holes.evaluate(rs, {}, 1, 11, roomMatch, versus);
      assert.equal(result.score, logic.liveFoilProgress(rs, 1, null, roomMatch, versus).score);
      return result.score;
    };
    assert.deepEqual([score(false), score(true)], roomMatch ? [79, 86] : versus ? [85, 83] : [79, 83]);
  }
}
// 空打ちや見送りでは、同じ目印・完成予想・穴数を維持する。
active = await start(null, "outer24");
panel.drawGauge = {};
now += 600; // フレームを回さず、窓の外で押す
fire("hole-punch", "pointerdown");
assert.equal(stamps.at(-1).text, "空打ち");
const feedback = find("hole-feedback").dataset;
assert.equal(feedback.timing, "LATE");
await releaseAfter(100);
const firstMarker = panel.craftStep.markers;
await frame(now + 3000);
assert.equal(visualHoles.length, 0);
assert.equal(ranks.length, 0);
assert.equal(panel.craftStep.markers, firstMarker);
assert.equal(feedback.planned, "24");
assert.equal(delayed.length, 0);
const goodStamp = await punchAt(idealAt() + .07);
assert.equal(goodStamp.text, "GOOD");
assert.deepEqual([feedback.timing, feedback.depth, feedback.combo], ["GOOD", "small", "1"]);
assert.equal(panel.drawGauge.forecast, 0);
const current = panel.drawGauge.current;
const nextMarker = panel.craftStep.markers;
await frame(now + 2000);
assert.equal(panel.craftStep.markers, nextMarker);
assert.equal(feedback.combo, "0");
assert.equal(panel.drawGauge.current, current);
assert.equal(panel.drawGauge.forecast, 0);
assert.equal(ranks.length, 2);
await punchRing(23);
assert.equal(panel.drawGauge.forecast, null);
assert.equal(panel.drawGauge.current, 0);
assert.deepEqual(stamps.at(-1), { text: "DONE", kind: "just" });
assert.equal(seCalls.filter(id => id === "perfect").length, 1);
await advance(); await active.running;
assert.equal(active.cs.holes.judges.miss, 0);
assert.equal(active.cs.holes.judges.good, 1);
assert.equal(active.cs.holes.judges.excellent, 23);
assert.equal(active.cs.holes.total, 24);
assert.equal(active.cs.holes.tally.blank, 1);
assert.equal(active.cs.holes.score, 99);

// #5957: 穴あけ開始直後の吸い感は、水＋詰め方の引き継ぎ値から始まる（刺した分だけで数えると0穴=最重になる）。
// 浅い穴1つ（通り0.2）＋残り23目印を標準の小穴で数えると、現在値は (24-23.2)/8=0.1。
active = await start(null, "outer24");
panel.drawGauge = {};
await punchAt(idealAt(), 50);
assert(Math.abs(panel.drawGauge.current - 0.1) < 1e-9, `draw gauge must inherit water+pack at punch start, got ${panel.drawGauge.current}`);
assert(Math.abs(panel.drawGauge.forecast - 0.1) < 1e-9);
await punchRing(23);
await advance(); await active.running;
assert.equal(active.cs.holes.total, 24);

// VSは一刺しごとに予想が動いても、選択時の予想を結果まで覚えている。
active = await start(null, "outer24", "practice", undefined, true, { practiceKind: "versus", pack: "firm" });
assert.equal(active.cs.foilForecast, .375);
panel.drawGauge = {};
await punchAt(idealAt(), 50);
assert(panel.drawGauge.forecast > active.cs.foilForecast);
await punchRing(23);
await advance(); await active.running;
assert.equal(active.cs.foilForecast, .375);

// #5957: 描画が止まっている間（0.25秒以内）の押下は、最後に表示した針の位置で判定する。
// 目印に重なる瞬間までフレームを回し、そのまま200msフレームを止めて押すと、従来は現在時刻の再計算で空打ちになった。
active = await start(null, "outer24");
await frame(1000 + idealAt() * 1000);
now += 200;
const seenIndex = stamps.length;
fire("hole-punch", "pointerdown");
assert.notEqual(stamps[seenIndex]?.text, "空打ち", "a press within 0.25s of the last drawn frame is judged by the displayed needle");
await releaseAfter(180);
assert.equal(visualHoles.length, 1);
await punchRing(23);
await advance(); await active.running;
assert.equal(active.cs.holes.total, 24);
assert.equal(active.cs.holes.tally.blank, 0);

// 3連続から次の1穴に加速を反映。OKで元に戻り、また3連続で加速。中周には持ち越さない。
active = await start(null, "outer12-middle12", "rehearsal", {});
await punchRing(3);
assert(stamps.some(stamp => stamp.text === "3 COMBO / SPEED +4%"));
assert.equal(find("hole-feedback").dataset.combo, "3");
const offBeat = await punchAt(idealAt(3) + .12);
assert.equal(offBeat.text, "OK");
assert.equal(find("hole-feedback").dataset.combo, "0");
await punchRing(8);
assert.equal(stamps.filter(stamp => stamp.text === "3 COMBO / SPEED +4%").length, 2);
assert(stamps.some(stamp => stamp.text === "6 COMBO / SPEED +8%"));
await advance();
assert.equal(find("hole-feedback").dataset.combo, "0");
for (let j = 0; j < 12; j++) {
  const stamp = await punchAt(idealAt(j));
  assert.equal(stamp.text, "EXCELLENT", `middle target ${j}`);
}
await advance(); await active.running;
assert.equal(active.cs.holes.judges.excellent, 23);
assert.equal(active.cs.holes.manualJusts, 23);
assert.equal(active.cs.holes.judges.ok, 1);
assert.equal(active.cs.holes.score, 98, "23 EXCELLENT + 1 OK(40): (2300+40)/24*.7 + 30");

// 配置を再利用しても今回のキルショットには数えない。
const preciseFoil = active.cs.preparation.foil;
active = await start(null, "outer12-middle12", "rehearsal", { previous: { foil: preciseFoil } }, false);
fire("hole-reuse"); fire("hole-start"); await active.running;
assert.equal(active.cs.holes.judges.excellent, 23);
assert.equal(active.cs.holes.manualJusts, 0);
assert.equal(active.cs.holes.score, 98);

// 目安時間の後も、未入力なら外周先頭のまま。全穴を開けたときだけ進む。
active = await start(null, "outer12-middle12");
const waiting = panel.craftStep.markers;
await frame(35000);
assert.equal(panel.craftStep.markers, waiting);
assert.equal(waiting.length, 24);
assert.equal(stamps.length, 0);
assert.equal(delayed.length, 0);
assert(!seCalls.includes("perfect"));
assert(find("hole-plan").textContent.includes("穴あけは続けられます"));
assert(!find("hole-punch").disabled);
await punchRing(12);
assert(find("hole-punch").disabled);
await advance();
assert(find("hole-plan").textContent.includes("穴あけは続けられます"));
assert(!find("hole-punch").disabled);
await punchRing(12);
assert(find("hole-plan").textContent.includes("結果へ"));
assert(find("hole-punch").disabled);
assert.equal(active.cs.holes, null); await advance(); await active.running;
assert.equal(active.cs.holes.timeRatio, 0); assert.equal(results.at(-1).button, "確認して次の工程へ");
assert.equal(active.cs.holes.judges.miss, 0); assert.equal(active.cs.holes.total, 24);
assert.equal(active.cs.holes.score, 100);

// 最後の1穴で長時間放置。更新フレームなしで入力が先に届いても、同じ穴を初速で狙える。
active = await start();
await punchRing(23);
const lastMarker = panel.craftStep.markers;
const lastStart = (now - 1000) / 1000;
const restart = lastStart + .8 / 1.16 + .2 + 60;
now = 1000 + (restart + .4) * 1000;
assert.equal(lastMarker.length, 1);
assert.equal(delayed.length, 0);
assert(!seCalls.includes("perfect"));
fire("hole-punch", "pointerdown");
assert.equal(find("hole-feedback").dataset.combo, "0");
assert.equal(find("hole-feedback").dataset.timing, "EXCELLENT");
assert.equal(panel.craftStep.markers, lastMarker);
await releaseAfter(180);
assert.equal(delayed.length, 1);
await advance(); await active.running;
assert.equal(results.at(-1).button, "確認して次の工程へ");
assert(active.cs.holes.minimumComplete); assert.equal(active.cs.holes.total, 24); assert.equal(active.cs.holes.timeRatio, 0);
assert.equal(active.cs.holes.judges.miss, 0); assert.equal(active.cs.holes.score, 100);

// 目安時間を延ばす効果は、32秒を過ぎて実際に完成した一台で比較する。
async function finishAfterBudget(extra) {
  const panelRun = await start(null, "outer24", "tournament", undefined, true, extra);
  await frame(21000);
  await punchRing(24);
  await advance(); await panelRun.running;
  assert(now - 1000 > 32000 && now - 1000 < 38000);
  return panelRun.cs.holes.timeRatio;
}
assert.equal(await finishAfterBudget({}), 0);
assert(await finishAfterBudget({ retryAssist: true, retryAssistLevel: 2 }) > 0, "retry assist stretches the time budget");
// 両テンプレートの既存good/badフックを通す（good は満点、bad はそれ未満）。
for (const template of templates.HOLE_TEMPLATES) {
  const scores = [];
  for (const level of ["good", "bad"]) {
    active = await start(level, template.id); await active.running; assert(active.cs.holes.minimumComplete);
    assert.equal(active.cs.holes.manualJusts, 0);
    assert.equal(active.cs.holes.outer, template.counts.outer); assert.equal(active.cs.holes.middle, template.counts.middle); assert.equal(active.cs.holes.inner, template.counts.inner || 0);
    scores.push(active.cs.holes.score);
  }
  assert.equal(scores[0], 100, `${template.id} auto good is a perfect 100`);
  assert(scores[0] > scores[1], `${template.id} auto good beats auto bad`);
}
active = await start("bad", "outer24", "tournament", undefined, true, { condition: { slow: .82, window: .65 } });
await active.running;
assert.equal(active.cs.holes.total, 24, "不調の狭い判定でも自動操作が全穴を開ける");
growthSkills.add("K01");
assert(await finishAfterBudget({}) > 0, "段取り八分 (K01) stretches the 32s budget");
growthSkills.clear();
// 時間窓の境界（外周24穴）。押した瞬間のスタンプで判定を見る。
const timingCases = [[-45, "EXCELLENT"], [-46, "GOOD"], [0, "EXCELLENT"], [45, "EXCELLENT"], [46, "GOOD"], [85, "GOOD"], [86, "OK"], [120, "OK"]];
active = await start(null, "outer24");
let timingCombo = 0;
for (let j = 0; j < timingCases.length; j++) {
  const [err, expected] = timingCases[j];
  const stamp = await punchAt(idealAt(timingCombo) + err / 1000);
  timingCombo = expected === "OK" ? 0 : timingCombo + 1;
  assert.equal(stamp.text, expected, `outer24 target ${j} at ${err}ms`);
}
await punchRing(24 - timingCases.length);
await advance(); await active.running;
// 遅めの一刺しも次の目印の判定をずらさない。
assert.equal(active.cs.holes.judges.excellent, 19); assert.equal(active.cs.holes.judges.good, 3); assert.equal(active.cs.holes.judges.ok, 2);

// 押し加減の判定幅と穴径、押下時間の中央値によるサイズ安定。
assert.deepEqual(["shallow", "shallow", "small", "wide", "large"].map(String), [.05, .069, .1, .24, .30].map((t) => logic.pressDepth(t)));
assert.equal(logic.pressDepth(.3, 1.3), "small"); assert.equal(logic.pressDepth(.4, 1.3), "large");
assert.equal(logic.pressDepth(logic.pressLimit(1.3), 1.3), "large");
assert.equal(logic.pressDepth(.09, 1.3), "small"); assert.equal(logic.pressLimit(), .30);
const sized = (durs) => [{ targets: durs.length, holes: durs.map((dur) => ({ a: 0, d: 0, size: 1, dur })) }];
assert.equal(logic.holeSizeStability(sized([.15, .15, .15])), 1); assert.equal(logic.holeSizeStability(sized([.30, .30])), 1);
assert(logic.holeSizeStability(sized([.15, .27, .15, .27])) < logic.holeSizeStability(sized([.15, .15, .15, .27])));
assert.equal(logic.holeSizeStability([{ holes: [{ a: 0, d: 0 }] }]), 1, "legacy holes without a size count as standard");
assert.equal(logic.holeSizeStability([{ holes: [] }]), 0);
// 同じ操作の表示と音だけをそろえる。合言葉の従来のコンボと配点は維持。
for (const [roomMatch, sameBuild] of [[false, false], [true, false], [true, true]]) {
  const legacy = roomMatch && !sameBuild;
  const vs = await start(null, "outer24", "practice", undefined, true, { practiceKind: "versus", roomMatch, sameBuild });
  const firstSound = seArgs.length;
  for (let i = 0; i < 6; i++) {
    await pressDownAt(idealAt(legacy ? i : 0));
    await frame(now + 299.999);
    assert.equal(panel.craftStep.cursor.depth, "wide");
    assert.equal(panel.craftStep.cursor.pressed, .999);
    assert.equal(visualHoles.length, i);
    await frame(now + .002);
    assert.equal(visualHoles.length, i + 1);
    await releaseAfter(0);
    assert.equal(visualHoles.length, i + 1);
    assert.equal(find("hole-feedback").dataset.combo, String(legacy ? i + 1 : 0));
  }
  assert(panel.craftStep.holes.every(hole => !hole.good));
  await punchRing(18, { hold: 155, combo: legacy ? 6 : 0 });
  assert(panel.craftStep.holes.slice(6).every(hole => hole.good));
  await advance();
  await vs.running;
  assert.equal(vs.cs.holes.score, legacy ? 96 : 82);
  assert.equal(vs.cs.holes.timingScore, 100);
  assert.equal(seArgs.slice(firstSound).filter(([id, , versus]) => id === "foilPunch" && versus).length, 24);
  assert(!seArgs.slice(firstSound).some(([id]) => id === "perfect"));
  const more = await start(null, "outer12", "practice", undefined, true, { practiceKind: "versus", roomMatch, sameBuild });
  for (const [hold, depth, combo, good] of [[45, "shallow", 0, false], [270, "wide", 1, false], [155, "small", 2, true]]) {
    await punchAt(idealAt(), hold);
    const dot = panel.craftStep.holes.at(-1);
    assert.equal(dot.depth, depth);
    assert.equal(dot.good, good);
    assert.equal(find("hole-feedback").dataset.combo, String(combo));
  }
  await punchRing(9, { combo: 2 });
  await advance();
  await more.running;
}
const tallyMiss = { ...tally, miss: 9, tooClose: 9 };
assert.equal(holes.evaluate(rings([12, 0]), tallyMiss, 1, 11).sizeStab, .5, "size stability also divides by all targets: unpressed markers score 0 (FB)");

// 400→470msなど、秒で差を取ると70msをわずかに下回る場合もコンボ成立。
active = await start(null, "outer12");
await punchRing(3, { hold: 70 });
assert.equal(find("hole-feedback").dataset.combo, "3");
await punchAt(idealAt(3), 69);
assert.equal(find("hole-feedback").dataset.combo, "0");
await punchRing(8);
await advance(); await active.running;
assert.equal(active.cs.holes.tally.shallow, 1);

// 浅い打ち込みも1穴として成立し、次の目印へ進む。押し時間で深さと大きさが変わる。
const keyupBefore = winListeners.keyup?.length || 0;
active = await start(null, "outer24");
await punchAt(idealAt(0), 50);
assert.equal(visualHoles.length, 1, "a shallow press should open one hole"); assert.equal(stamps.at(-1).text, "浅い穴 少し長く");
assert.equal(visualHoles[0].sizes[0], logic.HOLE_SIZES.shallow);
assert.equal(seCalls.filter((id) => id === "foilPunch").length, 1);
const lastPunch = () => seArgs.filter(([id]) => id === "foilPunch").at(-1)[1];
assert.equal(lastPunch().depth, "shallow", "#4874: the punch sound is told how deep the press was");
await punchAt(idealAt(0));
assert.deepEqual({ ...lastPunch() }, { depth: "small", kind: "perfect" }, "#4874: and whether it was EXCELLENT");
assert.equal(visualHoles.length, 2); assert.notDeepEqual(visualHoles[1].target, visualHoles[0].target, "the needle should move to the next marker");
assert.equal(stamps.at(-1).text, "EXCELLENT");
// 少し大きい穴は 240〜300ms。さらに押すと離さなくても大きい穴で自動確定する。
await punchAt(idealAt(1), 290); assert.deepEqual({ ...lastPunch() }, { depth: "wide", kind: "perfect" }); assert.equal(visualHoles.at(-1).sizes.at(-1), 1.35);
await pressDownAt(idealAt(2)); await frame(now + 299);
assert.equal(visualHoles.length, 3, "holding below the cap does not auto-pierce");
await frame(now + 1);
assert.equal(visualHoles.length, 4, "holding too long pierces by itself"); assert.equal(visualHoles.at(-1).sizes.at(-1), 1.7);
fire("hole-punch", "pointerup"); await settle(); assert.equal(visualHoles.length, 4, "release after an auto pierce added a hole");
// OK の一刺しも、その目印の穴として成立して次へ進む。
const okStamp = await punchAt(idealAt(3) + .12); assert.equal(okStamp.text, "OK");
await punchAt(idealAt(0)); assert.equal(visualHoles.length, 6);
// Space は押し始め（キーリピートは無視）、離して刺す。
await frame(1000 + Math.round(idealAt(1) * 1000)); // 時刻合わせだけして、押下はキーで行う
stamps.length = 0;
keymap[" "]({}); keymap[" "]({ repeat: true }); now += 180; winFire("keyup", { key: " " }); await settle();
assert.equal(visualHoles.length, 7); assert.equal(stamps.at(-1).text, "EXCELLENT");
await punchRing(17, { combo: 2 });
await advance(); await active.running;
const sizedResult = active.cs.holes;
assert.equal(sizedResult.total, 24); assert.equal(sizedResult.tally.shallow, 1);
assert.deepEqual({ ...sizedResult.holeSizes }, { small: 21, wide: 1, large: 1, shallow: 1 });
assert.equal(sizedResult.sizeStab, 2110 / 24 / 100);
// OK の一刺しを離してから次の針が動くため、次も中心から狙える。
assert.equal(sizedResult.score, 93, "one of the 23 EXCELLENT presses was held too long and earns only OK credit");
assert.match(results.at(-1).lines.join("\n"), /穴の大きさ：浅い 1・小 21・少し大きい 1・大きい 1/);
assert.match(results.at(-1).lines.join("\n"), /判定：EXCELLENT 23・GOOD 0・OK 1・MISS 0/);
assert.match(results.at(-1).lines.join("\n"), /目印の達成：24\/24か所/);
assert.equal(winListeners.keyup.length, keyupBefore, "finished foil left a keyup listener");

// 両周とも短いタップ（浅い穴）。タイミングが合っていてもサイズ0点で、穴スコアは70に留まる。
active = await start(null, "outer12-middle12", "tutorial");
await punchRing(12, { slow: 1.3, hold: 50 });
await advance();
await punchRing(12, { slow: 1.3, hold: 50 });
await advance();
await active.running;
assert.equal(active.cs.holes.tally.shallow, 24);
assert.equal(active.cs.holes.tally.rough, 0);
assert.equal(active.cs.holes.score, 70, "all EXCELLENT timing but all shallow: 100*.7 + 0*.3");
const shallowFeedback = results.at(-1);
assert.match(shallowFeedback.advice, /浅くなった 少し長く押してから離そう/);
assert.equal(shallowFeedback.summary[1], shallowFeedback.advice);
assert.equal(shallowFeedback.lines[0], shallowFeedback.advice);
assert.match(shallowFeedback.lines.join("\n"), /目印の達成：24\/24か所/);

console.log("[remake foil] PASS: template selection, repeatable aim, timing windows, streak speed-up and resets, median size stability, blank and late input, reuse, timeout continuation, and shared thermal response (redesign FB/P1)");
