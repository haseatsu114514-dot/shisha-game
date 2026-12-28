// パッキースロット: 図柄が揃ったら経験値（#1281 オーナー指示 2026-10-30）。経験値のしくみが無効なら従来の能力P。
// node --experimental-vm-modules remake/test/slot_exp.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const root = new URL("../js/", import.meta.url);
const storage = new Map();
const context = vm.createContext({ Math, Map, Set, JSON, console, setTimeout: () => 0, clearTimeout() {},
  localStorage: { setItem: (k, v) => storage.set(k, String(v)), getItem: (k) => storage.get(k) ?? null, removeItem: (k) => storage.delete(k) } });
const noop = () => {};
const mocks = {
  "core/util.js": { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), el: noop, sleep: noop },
  "core/ui.js": { layers: {}, gainCard: noop, toast: noop },
  "core/data.js": { DB: {}, faceIconUrl: noop, loadLoverEvents: noop },
  "core/audio.js": { SE: {}, silenceBgm: () => noop },
};
const modules = new Map();
async function load(url) {
  if (modules.has(url.href)) return modules.get(url.href);
  const path = url.href.slice(root.href.length), values = mocks[path];
  const mod = values ? new vm.SyntheticModule(Object.keys(values), function () {
    for (const [k, v] of Object.entries(values)) this.setExport(k, v);
  }, { context, identifier: url.href }) : new vm.SourceTextModule(fs.readFileSync(url, "utf8"), { context, identifier: url.href });
  modules.set(url.href, mod); return mod;
}
const reelModule = await load(new URL("daily/reel.js", root));
await reelModule.link((specifier, parent) => load(new URL(specifier, parent.identifier)));
await reelModule.evaluate();
const reel = reelModule.namespace;
const ns = (p) => modules.get(new URL(p, root).href).namespace;
const core = ns("core/state.js"), growth = ns("core/growth.js"), { on } = ns("core/bus.js");
const { addStamina, paidAction } = ns("core/stats.js");
const plain = (v) => JSON.parse(JSON.stringify(v));
const rawGains = [];
on("stat-raw", (v) => rawGains.push(v));
const levels = [];
on("level-up", (v) => levels.push(v));

function fresh() {
  core.newGame();
  Object.assign(core.state, { phase: "daily", chapter: 1, day: 3 });
  Object.assign(core.state.reel, { installed: true, introDone: true, seed: 12345 });
}
// 同じシードで回したときの役の列（報酬のしくみに関係なく同じであること）
function rolls(n) {
  fresh();
  for (let i = 0; i < n; i++) reel.onAction({ spent: 1 });
  return { roles: core.state.reel.pending.map((r) => `${r.role}:${r.overlap || ""}:${r.stops.join(",")}`), note: plain(core.state.reel.note) };
}

// 1) ?growth=0 で旧しくみに戻した時: 今までどおり能力P、経験値は作らない（通常プレイの既定は盤が有効。SBD97）
assert.equal(growth.growthEnabled(), true, "既定は有効");
growth.setGrowthPreview(false);
assert.equal(growth.growthEnabled(), false);
const offRun = rolls(60);
const base = plain(core.state.stats);
assert.equal(core.state.growth, undefined, "無効なら growth を作らない");
assert.ok(core.state.reel.pending.every((r) => r.applied === false && r.expMode === false && r.got === undefined));
core.state.reel.pending.forEach(reel.applyReward);
const offStats = plain(core.state.stats);
assert.equal(core.state.growth, undefined, "無効なら growth を作らない");
assert.ok(core.state.reel.pending.some((r) => r.got > 0), "無効なら能力Pが入る");

// 2) 有効: 役・出目・ノートは同じ、能力は伸びず、揃った役の分だけ経験値
growth.setGrowthPreview(true);
assert.equal(growth.growthEnabled(), true);
const onRun = rolls(60);
assert.deepEqual(onRun.roles, offRun.roles, "役・出目は報酬のしくみで変わらない");
assert.deepEqual(onRun.note, offRun.note, "ノートの記録も同じ");
assert.deepEqual(plain(core.state.stats), base, "有効なら能力Pは足さない");
assert.notDeepEqual(offStats, base, "（比較）無効のときは伸びていた");
const pending = core.state.reel.pending;
assert.equal(core.state.growth, undefined, "演出前は経験値が入らない");
assert.ok(pending.every((r) => r.applied === false && r.expMode === true && r.xp === undefined));
let sum = 0;
for (const r of pending) {
  reel.applyReward(r);
  const role = r.overlap || r.role;
  assert.equal(r.got, 0);
  const want = r.quiet ? 0 : growth.slotExpForLevel(role, 1); // すべてLv.1のときに抽選
  assert.equal(r.xp, want, `${role} の経験値`);
  sum += r.xp;
}
assert.ok(sum > 0, "当たりがあれば経験値が入る");
assert.equal(core.state.growth.xp, sum, "経験値は適用の時点で一度だけ入る");
assert.equal(core.state.growth.today.learned.pakki_slot, sum, "今日学んだことにスロットとして載る");
assert.equal(growth.SLOT_EXP.miss, undefined);
assert.equal(growth.SLOT_EXP.replay, undefined);

// 説明は初期import時でなく、開いた時のモードを使う。旧説明の配列は書き換えない。
const legacyGuide = plain(reel.GUIDE);
for (const preview of [false, true, false]) {
  growth.setGrowthPreview(preview);
  const tiles = reel.guideTiles();
  const help = tiles.map((g) => `${g.head} ${g.body}`).join("\n");
  if (preview) {
    assert.match(help, /チェリー・ベル・ボーナスで経験値/);
    assert.match(help, /ハズレ・リプレイはなし/);
    assert.doesNotMatch(help, /能力は少し伸びる/);
  } else assert.deepEqual(plain(tiles), legacyGuide);
  for (const g of tiles) assert([...g.body].length <= 40, `遊び方は短く: ${g.body}`);
  assert.deepEqual(plain(reel.GUIDE), legacyGuide, "モード切替で旧説明を変更しない");
}

// 各役・チェリー重複・リプレイ連鎖の上乗せ。抽選時のLv別報酬を保存してLOAD後に使う。
const bonusByRole = { miss: 0, replay: 0, cherry: .25, bell: .5, reg: 1, big: 2, rare: 2, freeze: 3 };
const rewardFor = r => ({ miss: 0, replay: 0, cherry: 10, bell: 15, reg: 90, big: 130, rare: 130, freeze: 200 })[r.overlap || r.role];
const pointsByRole = { miss: 1, replay: 1, cherry: 2, bell: 3, reg: 16, big: 24, rare: 24, freeze: 36 };
const cases = [...Object.keys(bonusByRole).map((role) => [role, null]), ["cherry", "reg"], ["cherry", "big"]];
const rewardSnapshot = () => plain({ stats: core.state.stats, statXp: core.state.statXp,
  xp: core.state.growth?.xp || 0, hidane: core.state.growth?.hidane || null,
  count: core.state.reel.count, pending: core.state.reel.pending, note: core.state.reel.note });
for (const preview of [false, true]) for (const [role, overlap] of cases) {
  growth.setGrowthPreview(preview); fresh(); rawGains.length = 0;
  core.state.reel.lock = { count: 0, role, overlap, cue: "green" };
  const statsBefore = plain(core.state.stats), statXpBefore = plain(core.state.statXp);
  const { spent, xp } = await paidAction(() => addStamina(-10), { exp: { key: "cafe", place: "cafe" } });
  assert.equal(xp, preview ? 70 : 0, "初訪問と行動の実獲得EXP");
  assert(spent > 0);
  reel.onAction({ spent, xp });
  const committed = rewardSnapshot();
  assert.equal(committed.pending[0].role, role); assert.equal(committed.pending[0].overlap, overlap);
  assert.equal(committed.xp, xp, "演出までは行動分のみ");
  assert.deepEqual(committed.stats, statsBefore);
  assert.deepEqual(committed.statXp, statXpBefore);
  assert.deepEqual(rawGains, []);
  assert.ok(committed.pending.every((r) => r.applied === false && r.expMode === preview && r.slotXp === (preview ? rewardFor(r) : undefined) && r.actionXp === undefined));

  // 未適用のまま保存・読込し、適用前に成長モードを切り替える。
  assert(core.save());
  assert(core.load());
  growth.setGrowthPreview(!preview);
  reel.onAction({ spent: 0 });
  assert.deepEqual(rewardSnapshot(), committed, "保存・読込・モード切替で再抽選や先払いをしない");
  const results = core.state.reel.pending;
  if (role === "replay") assert(results.length > 1, "リプレイの再遊技は維持");
  const expectedXp = results.reduce((n, r) => n + rewardFor(r), xp);
  const expectedPoints = results.reduce((n, r) => n + pointsByRole[r.role] + (r.overlap ? pointsByRole[r.overlap] : 0), 0);
  results.forEach(reel.applyReward);
  const applied = rewardSnapshot();
  assert.ok(results.every((r) => r.applied === true));
  const settled = applied.note;
  const counters = ({ history, lastAction, gallery, periods, ...counts }) => counts;
  assert.deepEqual(counters(settled), counters(committed.note));
  assert.deepEqual(settled.lastAction.map(h => h.role), plain(results.map(r => r.role)));
  for (const r of results) {
    const period = settled.periods[r.period];
    assert.deepEqual(counters(period), counters(committed.note.periods[r.period]));
    for (const stats of [period, settled]) {
      const entry = stats.lastAction.find(h => h.spin === r.spin);
      assert.equal(entry.effect, r.effect);
      assert.equal(entry.xp ?? entry.got, preview ? r.xp : r.got);
      if (entry.kind) assert.equal(stats.history[0].spin, r.spin);
    }
    if (r.effect) assert.equal(settled.gallery[r.effect].count, 1);
  }
  assert.equal(applied.count, committed.count);
  if (preview) {
    assert.equal(core.state.growth?.xp || 0, expectedXp, `${role}/${overlap}: 経験値は一度だけ`);
    assert.deepEqual(plain(core.state.stats), statsBefore, "旧能力の直接加算なし");
    assert.deepEqual(plain(core.state.statXp), statXpBefore, "旧能力の端数も変えない");
    assert.deepEqual(rawGains, [], "旧能力の通知も発火しない");
    for (const r of results) {
      assert.equal(r.xp, rewardFor(r));
      assert.equal(r.got, 0);
      assert.equal(r.target, undefined);
    }
    assert.equal(core.state.growth?.earned || 0, 0, "スロットでも火種を発行しない");
  } else {
    assert.equal(core.state.growth, undefined);
    const gained = Object.values(core.state.stats).reduce((a, b) => a + b, 0)
      - Object.values(statsBefore).reduce((a, b) => a + b, 0);
    assert.equal(gained, expectedPoints, `${role}/${overlap}: 旧報酬は維持`);
    for (const r of results) assert.equal(r.xp, undefined);
  }
  // 適用直後・保留の除去直前で中断しても、保存された分は二度入らない。
  results.forEach(reel.applyReward);
  assert.deepEqual(rewardSnapshot(), applied);
  assert(core.load()); // applyReward が保存した値をそのまま読む
  core.state.reel.pending.forEach(reel.applyReward);
  assert.deepEqual(rewardSnapshot(), applied, "適用済みの保留はリロード後も二重付与しない");

  if (role === "bell") {
    // 適用済みの旧セーブは、保存時モードや旧schemaの有無にかかわらず現物の報酬を保持する。
    const old = JSON.parse(storage.get(core.SAVE_KEY));
    if (!preview) old.schema = 21;
    for (const r of old.reel.pending) { delete r.applied; delete r.expMode; }
    storage.set(core.SAVE_KEY, JSON.stringify(old));
    assert(core.load());
    assert.ok(core.state.reel.pending.every((r) => r.applied === true));
    const migrated = rewardSnapshot();
    assert.deepEqual(migrated.pending, old.reel.pending.map((r) => ({ ...r, applied: true })));
    core.state.reel.pending.forEach(reel.applyReward);
    assert.deepEqual(rewardSnapshot(), migrated, "旧形式の報酬を二重付与しない");
    for (const k of ["stats", "statXp", "xp", "hidane", "count", "note"]) assert.deepEqual(migrated[k], applied[k]);
  }
}

// 上限直前は残りだけ、上限到達後は0。能力Pへ戻さず、同じpendingを保持する。
growth.setGrowthPreview(true); fresh();
growth.gainExp(growth.totalExpFor(growth.MAX_LEVEL) - 5, { silent: true });
const atCapStats = plain(core.state.stats), atCapStatXp = plain(core.state.statXp);
for (const expected of [5, 0]) {
  core.state.reel.lock = { count: core.state.reel.count, role: "bell", overlap: null, cue: "green" };
  const before = core.state.growth.xp;
  reel.onAction({ spent: 1, xp: 70 });
  const r = core.state.reel.pending.at(-1);
  assert.equal(core.state.growth.xp, before);
  reel.applyReward(r);
  assert.equal(r.xp, expected);
  assert.equal(r.got, 0);
  assert.equal(core.state.growth.xp, growth.totalExpFor(growth.MAX_LEVEL));
  assert.deepEqual(plain(core.state.stats), atCapStats);
  assert.deepEqual(plain(core.state.statXp), atCapStatXp);
}

// 3) 行動に章倍率が入った状態で保存する。別章でも再度掛けず、精算日の記録に載る。
fresh();
core.state.chapter = 3;
const chapterAction = await paidAction(() => addStamina(-10), { exp: { key: "cafe", place: "cafe" } });
assert.equal(chapterAction.xp, 105);
const g = core.state.growth, beforeHidane = g.hidane.any;
levels.length = 0;
core.state.reel.lock = { count: 0, role: "big", overlap: null, cue: "green" };
reel.onAction(chapterAction);
const big = core.state.reel.pending[0];
assert.equal(g.xp, chapterAction.xp);
assert.equal(g.level, 1);
assert.equal(g.hidane.any, beforeHidane);
assert.equal(levels.length, 0);
Object.assign(core.state, { chapter: 5, day: 4 });
g.today = { xp: 0, learned: {}, gifts: [] };
growth.setGrowthPreview(false);
reel.applyReward(big);
assert.equal(big.xp, 130);
assert.equal(g.today.learned.pakki_slot, big.xp);
assert.equal(levels.length, 1);
assert.equal(g.level, growth.levelForExp(g.xp));
assert.equal(g.hidane.any, beforeHidane, "確定済みの精算でも火種が増えない");
assert.equal(g.level, 2);
reel.applyReward(big);
assert.equal(levels.length, 1);
growth.setGrowthPreview(true);
assert.equal(growth.awardSlotExp("miss"), 0);

fresh();
core.state.reel.lock = { count: 0, role: "reg", overlap: null, cue: "green" };
reel.onAction({ spent: 1, xp: 0 });
const zero = core.state.reel.pending[0];
assert(core.save());
assert(core.load());
assert.equal(zero.slotXp, 90, "経験値0の行動もLv別報酬を保存");
const loadedZero = core.state.reel.pending[0];
reel.applyReward(loadedZero);
assert.equal(loadedZero.xp, 90, "行動EXPにかかわらず同じREG報酬");
assert.equal(core.state.growth.xp, 90);

// 旧倍率の抽選済み結果は当時の額で精算し、記録していなかった演出は埋めない。
for (const [role, overlap] of cases) for (const actionXp of [0, 70, undefined]) {
  fresh();
  const pending = { n: 1, applied: false, expMode: true, actionXp, role, overlap };
  core.state.reel.pending.push(pending);
  assert(core.save()); assert(core.load());
  const [saved] = core.state.reel.pending;
  reel.applyReward(saved);
  const key = overlap || role;
  const expected = actionXp == null ? growth.SLOT_EXP[key] || 0 : Math.round(actionXp * bonusByRole[key]);
  assert.equal(saved.xp, expected);
  reel.applyReward(saved);
  assert.equal(core.state.growth?.xp || 0, expected);
  assert.deepEqual(plain(core.state.reel.note), {});
}
for (const [level, amount] of [[1,130],[10,130],[11,145],[20,145],[21,160],[30,160],[31,175],[60,175],[61,190],[98,190]]) {
  fresh();
  if (level > 1) growth.gainExp(growth.totalExpFor(level), { silent: true });
  core.state.reel.lock = { count: 0, role: "big" };
  reel.onAction({ spent: 1, xp: 9999 });
  const [r] = core.state.reel.pending;
  assert.equal(r.slotXp, amount);
  assert.equal(growth.slotExpForLevel("rare", level), amount);
  assert.equal(r.level, level);
  assert.equal(r.spin, 1);
  assert.equal(r.period, core.state.reel.settingDraws ?? 0);
  growth.gainExp(750, { silent: true });
  assert(core.save()); assert(core.load());
  assert.equal(core.state.reel.pending[0].slotXp, amount);
}


// 役・演出・告知を抽選時に固定。精算の前後で再開し、実際の出目・上乗せと図鑑の一回性を確認。
for (const [seed, role, effect, pres] of [
  [15, "big", "", "pre"], [73, "big", "", "beat"], [87, "reg", "", "sync"],
  [332, "big", "reverse", "reverse"], [573, "big", "diagonal", "beat"], [758, "big", "lock", "lock"],
]) {
  fresh();
  Object.assign(core.state.reel, { setting: 3, seed, settingSince: { chapter: 1, day: 3 } });
  reel.onAction({ spent: 10 });
  assert(core.save()); assert(core.load());
  const [result] = core.state.reel.pending;
  assert.deepEqual([result.role, result.effect, result.pres], [role, effect, pres]);
  reel.applyReward(result);
  assert(core.load());
  const { note, pending, settingDraws } = core.state.reel;
  reel.applyReward(pending[0]);
  const hit = note.history[0];
  assert.deepEqual(plain(hit.line), role === "reg" ? [0, 0, 3] : effect === "diagonal" ? [1, 0, 1] : [0, 0, 2]);
  assert.deepEqual(plain(hit.stops), ["pre", "lock"].includes(pres) ? null
    : pres === "reverse" ? [0, 0, 2] : plain(result.stops));
  assert.equal(note.lastAction.length, 1);
  assert.equal(note.periods[settingDraws].history[0].xp, core.state.growth.xp);
  assert.equal(hit.xp, role === "big" ? 130 : 90);
  assert.equal(note.gallery?.[effect]?.count ?? 0, effect ? 1 : 0);
}

// LOAD後の前回分が行動中に精算されても、そのEXPは今回の基準に混ぜない。
fresh();
core.state.reel.lock = { count: 0, role: "reg", overlap: null, cue: "green" };
reel.onAction({ spent: 1, xp: 30 });
assert(core.save());
assert(core.load());
const previous = core.state.reel.pending[0];
const nextAction = await paidAction(() => {
  addStamina(-10);
  reel.applyReward(previous);
}, { exp: { key: "cafe", place: "cafe" } });
assert.equal(nextAction.xp, 70);
assert.equal(core.state.growth.xp, 160);

// 旧成長の対象は抽選時点で固定し、スロットの加算は次の対象選択に混ぜない。
growth.setGrowthPreview(false); fresh();
const { gainStat } = ns("core/stats.js");
gainStat("sense", 2, { silent: true });
core.state.reel.lock = { count: 0, role: "bell", overlap: null, cue: "green" };
reel.onAction({ spent: 1 });
const bell = core.state.reel.pending[0];
assert.equal(bell.target, "sense");
gainStat("guts", 1, { silent: true });
reel.applyReward(bell);
assert.equal(bell.target, "sense");
reel.onAction({ spent: 1 });
assert.equal(core.state.reel.pending[1].target, "guts");
const forced = { ...bell, applied: false, n: -1 };
core.state.reel.pending.push(forced);
const beforeForce = rewardSnapshot();
reel.applyReward(forced);
assert.deepEqual(rewardSnapshot(), beforeForce, "演出用の偽造結果は報酬対象外");

// 4) 平均の量（1章30回転で約510、SPEC 1.4 のスロット分 約2割）
growth.setGrowthPreview(true);
let total = 0;
for (let seed = 1; seed <= 200; seed++) {
  core.newGame(); Object.assign(core.state, { phase: "daily", chapter: 1, day: 3 });
  Object.assign(core.state.reel, { installed: true, introDone: true, seed: seed * 7919 });
  for (let i = 0; i < 30; i++) reel.onAction({ spent: 1 });
  core.state.reel.pending.forEach(reel.applyReward);
  total += core.state.growth.xp;
}
const avg = total / 200;
assert.ok(avg > 400 && avg < 650, `1章30回転の平均 ${avg}`);

// 通常起動。旧Lv.20の進捗半分、配分した能力と先取りした技、交流と未使用の火種を持つ保存。
const old = core.newGame();
Object.assign(old.stats, { technique: 80, sense: 60, guts: 90, charm: 70, insight: 100 });
const oldStats = plain(old.stats);
old.growth = { xp: 4900, level: 20, boardVersion: 17, nodes: ["B1","K17","K08","M-B4"],
  hidane: { any: 6, body: 3 }, earned: 36, paid: { B1: { any: 1 } }, respec: { status: "open" } };
old.affinity.adam = ns("core/stats.js").AFFINITY_RANK_PTS[5];
core.save(); assert(core.load());
const upgraded = core.state.growth;
assert.equal(upgraded.level, 20);
assert.deepEqual(plain(core.state.stats), oldStats, "移行元の5能力は記録を壊さない");
for (const key of Object.keys(oldStats)) {
  assert.equal(ns("core/stats.js").step(key), 1);
  assert.equal(ns("core/stats.js").tier01(key), 0, "旧能力の補正をレベルに重ねない");
}
assert.equal(upgraded.xp, growth.totalExpFor(20) + growth.expToNext(20) / 2);
assert.equal(upgraded.earned, 0);
assert.equal(upgraded.respec, null);
assert(!upgraded.nodes.includes("B1") && ["K17", "K08", "M-B4", "M-S2", "K21"].every(id => upgraded.nodes.includes(id)));
assert(!ns("core/growth-effects.js").growthCritical(core.state, 15, 100), "旧K08はLv.99まで会心幅を変えない");
assert.equal(ns("core/level-skills.js").knownLevelSkills(upgraded).find(skill => skill.id === "K08").name, "疲れ知らず");
const savedXp = upgraded.xp;
core.save(); assert(core.load()); assert.equal(core.state.growth.xp, savedXp, "移行は1回だけ");
const migrated = core.state.growth;
migrated.level = 43;
migrated.xp = growth.totalExpFor(44) - 1;
growth.gainExp(1, { silent: true });
assert.equal(migrated.xp, growth.totalExpFor(44) + 100);
growth.settleGrowth();
assert.equal(migrated.today.learned.review, 100, "先取り済みの技を復習した時だけ一度加算");
for (let level = 1; level < 99; level++) {
  const next = growth.totalExpFor(level) + growth.expToNext(level);
  assert.equal(growth.totalExpFor(level + 1), next);
  assert.equal(growth.levelForExp(next - 1), level);
  assert.equal(growth.levelForExp(next), level + 1);
}
assert.equal(growth.levelForExp(growth.totalExpFor(99) + 1), 99);
ns("core/growth-mode.js").growthRules.mode = "board";
const { growthCritical: boardCritical } = ns("core/growth-effects.js");
modules.clear();
// 旧試遊リンク・旧端末設定の組み合わせでも、本編の成長規則を使う。
context.localStorage.setItem("suien_growth_preview", "0");
Object.assign(context, { location: { search: "?growth=0&trial=skills" }, URLSearchParams });
const trial = await load(new URL("core/growth.js", root));
await trial.link((spec, parent) => load(new URL(spec, parent.identifier)));
await trial.evaluate();
const trialGrowth = trial.namespace, trialStats = ns("core/stats.js");
const { levelRewards, nextLevelSkill } = ns("core/level-skills.js");
const { growthPerks, growthFeature, growthCritical, useGrowthInsurance } = ns("core/growth-effects.js");
const gradual = ns("core/state.js").newGame();
assert.equal(trialGrowth.growthEnabled(), true);
assert.equal(trialGrowth.ensureGrowth(gradual).level, 1);
const milestones = { 50: "K16", 60: "K09", 70: "K11", 80: "K12", 90: "K22", 99: "K08" };
const counts = { ...growthPerks(gradual) };
assert.equal(Object.keys(counts).length, 17);
assert(Object.values(counts).every(value => value === 0));
for (let lv = 2; lv <= trialGrowth.MAX_LEVEL; lv++) {
  const { skills, stats } = levelRewards(lv - 1, lv);
  assert(skills.length === 1 && !stats.length || !skills.length && stats.length === 2, `Lv.${lv}は技1つか能力2つ`);
  if (lv >= 50) assert.equal(skills[0]?.id, milestones[lv], `Lv.${lv}の節目の技`);
  if (lv === 99) assert.equal(skills[0].name, "無我の境地");
  const before = growthPerks(gradual), max = trialStats.maxStamina(), stamina = gradual.stamina;
  trialGrowth.gainExp(trialGrowth.totalExpFor(lv) - gradual.growth.xp, { silent: true });
  assert.equal(gradual.growth.level, lv);
  if (skills.length) assert(gradual.growth.nodes.includes(skills[0].id));
  assert.equal(growthFeature(gradual, "insurance"), lv >= 40);
  if (lv === 40) {
    assert.deepEqual([skills[0].id, skills[0].name], ["K10", "本番の心得"]);
    const craft = { mode: "tournament" };
    assert(useGrowthInsurance(gradual, craft, "burnt"));
    assert(!useGrowthInsurance(gradual, craft, "leaf"), "保険は大会の一台で一度だけ");
  }
  if (lv === 50) assert.equal(gradual.growth.nodes.length, 25);
  if (lv >= 5) {
    const edge = lv === 99 ? 20 : 10;
    assert(growthCritical(gradual, -edge, 100), `Lv.${lv}の会心範囲内`);
    assert(!growthCritical(gradual, edge + 1, 100), `Lv.${lv}の会心範囲外`);
  }
  const after = growthPerks(gradual);
  const increased = Object.keys(counts).filter(key => after[key] > before[key]);
  assert.deepEqual(increased.sort(), Array.from(stats, item => item.key).sort(), `Lv.${lv}の予告と実効値`);
  if (lv === 98) assert.deepEqual(increased, ["heat", "pull"]);
  for (const key of increased) counts[key]++;
  const ranks = Object.values(counts);
  assert(Math.max(...ranks) - Math.min(...ranks) <= 1, `Lv.${lv}時点で伸びの偏りは1回以内`);
  assert.equal(growthFeature(gradual, "omen"), counts.heat >= 2);
  if (lv === 4) {
    assert.equal(trialStats.maxStamina() - max, 12);
    assert.equal(gradual.stamina, stamina, "上限だけ増え、現在の体力は回復しない");
    assert.equal(after.pull - before.pull, 7, "吸い出しのジャスト帯＋7%");
    assert(!gradual.growth.nodes.includes("K15"));
  }
  if (lv === 5) {
    assert.equal(skills[0].name, "会心の一服");
    assert(gradual.growth.nodes.includes("K15"));
  }
}
const allRewards = levelRewards(1, trialGrowth.MAX_LEVEL);
assert(Object.values(counts).every(n => n === 8), "全17項目が8回ずつ成長");
assert.equal(allRewards.stats.length, 17);
assert.equal(allRewards.skills.length, 30);
assert.equal(gradual.growth.nodes.length, 30);
assert.equal(new Set(gradual.growth.nodes).size, 30);
for (const opts of [{ tutorial: true }, { automatic: true }]) assert(!growthCritical(gradual, 0, 100, opts));
assert(boardCritical(gradual, 10, 100) && !boardCritical(gradual, 11, 100), "移行前の盤ではK08取得済みでも中央2割");
const instant = ns("core/state.js").newGame();
trialGrowth.gainExp(trialGrowth.totalExpFor(trialGrowth.MAX_LEVEL), { silent: true });
assert.equal(trialGrowth.gainExp(1000, { silent: true }), 0, "上限後は経験値が増えない");
assert.equal(nextLevelSkill(instant.growth.level), undefined);
assert.equal(instant.growth.milestones.at(-1), 99);
assert(growthCritical(instant, 20, 100), "飛び級でも無我の境地が有効");
assert.deepEqual(growthPerks(instant), growthPerks(gradual));
assert.deepEqual([...instant.growth.nodes].sort(), [...gradual.growth.nodes].sort(), "飛び級でも同じ能力・技を一度ずつ獲得");

const player = ns("core/state.js").newGame();
trialGrowth.awardSlotExp("freeze", { actionXp: 675 });
assert.equal(player.growth.level, 10);
assert(player.growth.nodes.includes("K15") && player.growth.nodes.includes("K24"));
assert.equal(player.flags._sumi_attack_learned, true);
const xpBefore = player.growth.xp;
for (const { who, id } of ns("core/growth-board-data.js").LESSONS.filter(l => l.rival || l.need === 5)) {
  player.met[who] = true;
  player.affinity[who] = trialStats.AFFINITY_RANK_PTS[5] - 1;
  assert(!player.growth.nodes.includes(id), who);
  trialStats.gainAffinity(who, 5, { source: "lime", onGain() {} });
  assert(player.growth.learned.includes(id), `${who} は対戦なしで♥5になった時点で習得`);
}
trialGrowth.settleGrowth();
assert.equal(player.growth.xp, xpBefore);
assert.equal(player.growth.earned, 0);
assert.deepEqual(plain(player.growth.hidane), { any: 0, body: 0, sense: 0, wisdom: 0 });
for (const ids of [player.growth.nodes, player.growth.learned]) assert.equal(new Set(ids).size, ids.length);

// 遊びの達成済み記録を一括精算。章倍率なし、各条件につき一度だけ。
const { recordTierClear, TIER_GAMES } = ns("core/play-tiers.js");
const { PLAY_MASTERY, recordPlayMastery } = ns("core/play-mastery.js");
const games = ns("core/state.js").newGame(), gameGrowth = trialGrowth.ensureGrowth(games);
Object.assign(games, { chapter: 5, dj: { bestRank: "A" } });
recordPlayMastery(games, "dj", { set: 1, rank: "A" }, "set1");
assert.equal(gameGrowth.xp, 60);
recordPlayMastery(games, "dj", { set: 2, rank: "A" }, "set2");
assert.equal(gameGrowth.xp, 60 + 90, "2セット目は達人分だけ");
games.flags._ch4_camel = { plays: 1 };
recordPlayMastery(games, "camel", { completed: true }, "race1");
assert.equal(gameGrowth.xp, 210, "達人の進捗が変わらない初完走も即時精算");
assert.equal(gameGrowth.level, 2);
games.desert = { bestRank: "A" };
games.trpg = { cleared: { "mist-kingdom": { stars: 3 } } };
Object.assign(games.flags, { _axe_bar_records: { league: { best: { total: 62, maximum: 100 } } },
  _tetsuko_time: { affection: 100 } });
gameGrowth.playMastery = Object.fromEntries(Object.keys(PLAY_MASTERY).map(id => [id, { done: true }]));
gameGrowth.playTiers = Object.fromEntries(Object.keys(TIER_GAMES).map(id => [id, { cleared: ["easy", "normal", "hard"] }]));
trialGrowth.settleGrowth();
// 最初の3件はLv.1。残り16件はまとめて精算する直前のLv.2で、1件ごとに丸める。
const gameXp = 210 + 4 * 61 + 5 * 91 + 7 * 122;
assert.equal(gameGrowth.today.learned.minigame, gameXp);
assert.equal(gameGrowth.level, trialGrowth.levelForExp(gameXp));
assert(gameGrowth.nodes.includes("K15"));
assert.equal(Object.keys(gameGrowth.rewards).length, 19);
trialGrowth.settleGrowth();
assert.equal(gameGrowth.xp, gameXp);
assert.equal(gameGrowth.earned, 0);

// 序盤の斧投げを後回しにしても、今のレベルで同じ区分の砂丘と同額になる。
for (const [level, chapter, expected] of [[3, 1, 62], [41, 4, 95], [55, 1, 108], [55, 5, 108]]) {
  const late = ns("core/state.js").newGame();
  trialGrowth.gainExp(trialGrowth.totalExpFor(level), { silent: true });
  late.chapter = chapter;
  late.flags._axe_bar_records = { league: { best: { total: 62, maximum: 100 } } };
  late.desert = { bestRank: "A" };
  const { claimed } = trialGrowth.settleGrowth();
  assert.deepEqual(plain(claimed.map(reward => reward.xp)), [expected, expected], `Lv.${level}・第${chapter}章`);
  trialGrowth.gainExp(1000, { silent: true });
  assert.equal(late.growth.today.learned.minigame, 2 * expected, "レベルが上がっても受取済みの差額は支給しない");
}

// 実際の段クリアはその場で反映。獲得経験値の補正は効き、スロットの元手にはならない。
const pottery = ns("core/state.js").newGame();
trialGrowth.gainExp(trialGrowth.totalExpFor(50), { silent: true });
pottery.chapter = 3;
recordTierClear(pottery, "rokuro", "normal");
const potteryXp = pottery.growth.xp;
assert.equal(potteryXp, trialGrowth.totalExpFor(50));
const potteryAction = await trialStats.paidAction(() => recordTierClear(pottery, "rokuro", "hard"));
assert.equal(potteryAction.xp, 0);
assert.equal(pottery.growth.xp - potteryXp, Math.round(193.5 * (1 + growthPerks(pottery).exp / 100)), "Lv.50の上級。補正後に一度だけ丸める");
assert.equal(pottery.growth.rewards["rokuro-hard"], true);
const capped = ns("core/state.js").newGame();
trialGrowth.gainExp(trialGrowth.totalExpFor(99) - 5, { silent: true });
recordTierClear(capped, "rokuro", "hard");
recordTierClear(capped, "axe", "hard");
assert.equal(capped.growth.xp, trialGrowth.totalExpFor(99));
assert.equal(capped.growth.today.learned.minigame, 5, "残り5EXPだけ受領し、上限後は加算なし");
assert.equal(capped.growth.rewards["axe-hard"], true);

// growthView は表示専用。章変更や♥5後の参照だけで state.growth / flags / owned を書き換えない。
const readonly = ns("core/state.js").newGame();
readonly.chapter = 3;
trialGrowth.ensureGrowth(readonly);
readonly.chapter = 5;
readonly.affinity.steve = trialStats.AFFINITY_RANK_PTS[5];
const beforeView = JSON.stringify(readonly);
const viewed = trialGrowth.growthView(readonly);
assert.equal(viewed.chapterStart.chapter, 5);
assert(viewed.nodes.includes("M-S5"));
assert.equal(JSON.stringify(readonly), beforeView, "growthView は参照元の状態を変更しない");

console.log(`[slot exp] PASS: level bands & legacy multipliers, all roles/overlaps/replay, mode switch, save/load and legacy migration, EXP cap, level-ups, fixed stat target, Lv.1 avg ${Math.round(avg)}/30 actions`);
