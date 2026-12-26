// node remake/test/ngplus_cycle_start.mjs
// NG+（Issue #1228）: 周回開始・グループ選択・U2/U4 接続口（設計書 §2・§3・§8）。
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: k => { store.delete(k); },
  clear: () => store.clear(),
};
globalThis.sessionStorage ??= globalThis.localStorage;

const core = await import("../js/core/state.js");
const { newState, newGame, setState, save, SAVE_KEY } = core;
const { buildCarryPackage, KEEPSAKE_ORIGINS } = await import("../js/core/carry.js");
const { startNextCycle, difficultyEvidence, confirmRunDifficulty, isNextCycleUnlocked } = await import("../js/core/cycle-start.js");
const { CYCLE_META_KEY, CYCLE_META_VERSION } = await import("../js/core/cycle-meta.js");
const { maxStamina } = await import("../js/core/stats.js");
const { MAX_MONEY } = await import("../js/core/rules.js");
const { readGalleryProgress, GALLERY_PROGRESS_KEY } = await import("../js/core/gallery-progress.js");
const initial = newState();
const allGroups = { stats: true, money: true, items: true, knowledge: true };

// ---------------------------------------------------------------- A. 引き継ぎとリセット
const previous = newState();
Object.assign(previous, {
  chapter: 5, phase: "cleared", day: 20, stamina: 1, money: 2_000_000,
  stats: { technique: 71, sense: 62, guts: 85, charm: 54, insight: 43 },
  statXp: { technique: 0.7, guts: 0.2 },
  affinity: { minto: 99 }, affinityCarry: { minto: 0.5 }, loveCarry: { minto: 0.5 },
  lovers: ["minto"], loveLevel: { minto: 5 }, lovePts: { minto: 50 },
  loverSince: { minto: { chapter: 2, day: 3 } }, lastDate: { minto: 19 },
  loverEventsSeen: ["minto_1"], finales: { minto: { route: "lover" } },
  met: { minto: true }, romance: { minto: 3 }, story: { minto: 10 }, guilt: 4,
  romanceChoices: { choice: { char: "minto", value: 1 } }, friendHangouts: { minto: 2 },
  owned: [...initial.owned, "suyaki_minto", "hagal_80beat"],
  equip: { ...initial.equip, bowl: "suyaki_minto" },
  keepsakes: ["ryuji_purikura", "minto_first_cheki", "unclassified_souvenir"],
  flags: { _ch5_cleared: true, _gym_member: true, _gym_stamina: 5, _motion_seen_intro: true, _confession_go: true },
  flavors: ["mint"], flavorStock: { mint: 120 }, flavorMastery: { mint: 36 },
  flavorLessons: ["mint_lesson"], ownRecipes: [{ id: "own_1", name: "夜更かし", mix: { mint: 12 }, day: 3 }], best: { drill: 2 },
  goods: [{ name: "小物", sell: 100 }], kuji: { bronze: { drawn: 2, order: [1, 0] } },
});
previous.reel.count = 42;
previous.trpg.owned = ["scenario"];
setState(previous);
save();
assert.ok(readGalleryProgress().clearedChapters.includes(5));
const galleryBefore = localStorage.getItem(GALLERY_PROGRESS_KEY);
const previousBefore = structuredClone(previous);
const pkg = buildCarryPackage(previous);
const pkgBefore = structuredClone(pkg);
let notified;
const next = startNextCycle(pkg, { fromCycle: 1, onCycleStarted: value => {
  assert.equal(core.state.cycle, 2);
  assert.equal(core.state.cycleId, value.cycleId);
  assert.equal(core.state.stamina, maxStamina());
  notified = value;
} });
assert.strictEqual(core.state, next);
assert.equal(next.cycle, 2);
assert.notEqual(next.cycleId, previous.cycleId);
assert.deepEqual(next.stats, pkg.stats);
assert.deepEqual(next.cycleStartStats, pkg.stats);
assert.deepEqual(next.statsAtChapterStart, pkg.stats);
assert.notStrictEqual(next.cycleStartStats, next.stats);
assert.notStrictEqual(next.statsAtChapterStart, next.cycleStartStats);
for (const key of ["affinity", "affinityCarry", "loveCarry", "lovers", "loveLevel", "lovePts",
  "loverSince", "lastDate", "loverEventsSeen", "finales", "met", "romance", "story", "guilt",
  "romanceChoices", "friendHangouts", "chapter", "phase", "day", "tournament"]) {
  assert.deepEqual(next[key], initial[key], `初期値へ戻る: ${key}`);
}
assert.equal(next.money, pkg.money);
assert.ok(next.money <= MAX_MONEY);
// 好感度の締めくくりでもらった専用ハガルは引き継ぎ、装備したまま始まる（台帳 NGC01）
assert.ok(next.owned.includes("suyaki_minto"));
assert.equal(next.equip.bowl, "suyaki_minto");
assert.ok(Object.values(next.equip).every(id => next.owned.includes(id)));
assert.deepEqual(next.keepsakes, pkg.keepsakes);
assert.ok(next.keepsakes.every(id => KEEPSAKE_ORIGINS[id] && KEEPSAKE_ORIGINS[id] !== "person"));
// サクッとジムの会員とジムで上がった体力の上限は持ち越さない（#5577）
assert.deepEqual(next.flags, { _motion_seen_intro: true });
assert.equal(next.stamina, maxStamina());
assert.ok(next.stamina > initial.stamina, "引き継いだ根性が最大体力へ反映される");
assert.deepEqual(next.carryOptions, { groups: allGroups });
assert.deepEqual(notified, { cycle: 2, cycleId: next.cycleId, cycleStartStats: pkg.stats });
assert.deepEqual(JSON.parse(localStorage.getItem(SAVE_KEY)), next);
assert.equal(localStorage.getItem(GALLERY_PROGRESS_KEY), galleryBefore);
assert.ok(readGalleryProgress().clearedChapters.includes(5));
assert.deepEqual(previous, previousBefore);
assert.deepEqual(pkg, pkgBefore);
for (const key of Object.keys(pkg)) {
  // equip だけは §3.4-3 の既定装備への復旧を上で検証済み。
  if (key !== "equip") assert.deepEqual(next[key], pkg[key], `パッケージを加工しない: ${key}`);
  if (pkg[key] && typeof pkg[key] === "object") assert.notStrictEqual(next[key], pkg[key]);
}
next.goods[0].sell = 1;
next.stats.guts = 1;
assert.deepEqual(pkg, pkgBefore, "深い参照も共有しない");

// ---------------------------------------------------------------- B. グループオフと装備の境界
const disabled = startNextCycle(pkg, { fromCycle: 1, groups: { stats: false, money: false } });
assert.deepEqual(disabled.stats, initial.stats);
assert.deepEqual(disabled.statXp, initial.statXp);
assert.deepEqual(disabled.cycleStartStats, initial.stats);
assert.deepEqual(disabled.statsAtChapterStart, initial.stats);
assert.equal(disabled.money, initial.money);
assert.deepEqual(disabled.carryOptions.groups, { ...allGroups, stats: false, money: false });
assert.deepEqual(difficultyEvidence(disabled), { cycle: 2, carryStats: false });
const allOff = startNextCycle(pkg, { fromCycle: 1, groups: { stats: false, money: false, items: false, knowledge: false } });
for (const key of ["owned", "equip", "goods", "kuji", "trpg", "flavorStock", "keepsakes",
  "flavors", "flavorMastery", "flavorLessons", "ownRecipes", "best"]) assert.deepEqual(allOff[key], initial[key]);
assert.equal(allOff.reel.count, 0);
assert.deepEqual(allOff.flags, pkg.flags, "全グループオフでも carry flags は残る");
const noDefault = startNextCycle({ ...pkg, owned: ["hagal_80beat"], equip: { bowl: "missing", extra: "missing" } }, { fromCycle: 1 });
assert.deepEqual(noDefault.equip, {});
assert.equal(startNextCycle({ ...pkg, money: MAX_MONEY + 1 }, { fromCycle: 1 }).money, MAX_MONEY);

// ---------------------------------------------------------------- C. 難易度接続（決定的な時計・乱数で state 全体を比較）
assert.equal(confirmRunDifficulty(initial), 0);
assert.deepEqual(difficultyEvidence(initial), { cycle: 1, carryStats: false });
const realNow = Date.now;
const realRandom = Math.random;
try {
  Date.now = () => 123456789;
  Math.random = () => 0.5;
  const withoutSpy = structuredClone(startNextCycle(pkg, { fromCycle: 1 }));
  let calls = 0;
  const withSpy = startNextCycle(pkg, { fromCycle: 1, difficultyForRun: (s, evidence) => {
    calls++;
    assert.strictEqual(s, core.state);
    assert.equal(s.stamina, maxStamina());
    assert.deepEqual(evidence, { cycle: 2, carryStats: true });
    return 0;
  } });
  assert.equal(calls, 1);
  assert.deepEqual(withSpy, withoutSpy);
  assert.deepEqual(difficultyEvidence(withSpy), { cycle: 2, carryStats: true });
  assert.equal(confirmRunDifficulty(withSpy, () => 7), 7);
} finally {
  Date.now = realNow;
  Math.random = realRandom;
}

// ---------------------------------------------------------------- D. fromCycle の優先順位とメタ層の解放判定
assert.equal(startNextCycle({ ...pkg, fromCycle: 4 }, { fromCycle: 2 }).cycle, 5);
assert.equal(startNextCycle(pkg, { fromCycle: 2 }).cycle, 3);
assert.equal(startNextCycle(pkg).cycle, 4);
setState(null);
assert.equal(startNextCycle(pkg).cycle, 2);
localStorage.removeItem(CYCLE_META_KEY);
assert.ok(readGalleryProgress().clearedChapters.includes(5));
assert.equal(isNextCycleUnlocked(), false, "第5章クリアだけでは解放しない");
localStorage.setItem(CYCLE_META_KEY, JSON.stringify({ version: CYCLE_META_VERSION, unlocked: false }));
assert.equal(isNextCycleUnlocked(), false);
localStorage.setItem(CYCLE_META_KEY, JSON.stringify({ version: CYCLE_META_VERSION, unlocked: true }));
assert.equal(isNextCycleUnlocked(), true);
localStorage.setItem(CYCLE_META_KEY, JSON.stringify({ version: CYCLE_META_VERSION, unlocked: "true" }));
assert.equal(isNextCycleUnlocked(), false, "真偽値 true 以外は解放しない");
localStorage.setItem(CYCLE_META_KEY, JSON.stringify({ version: CYCLE_META_VERSION + 1, unlocked: true }));
assert.equal(isNextCycleUnlocked(), false, "未対応 version は採用しない");
localStorage.setItem(CYCLE_META_KEY, "{broken json");
assert.equal(isNextCycleUnlocked(), false, "壊れた保存は解放しない");
localStorage.removeItem(CYCLE_META_KEY);

// ---------------------------------------------------------------- E. 1周目への無影響（§3.3）
for (const fresh of [newState(), newGame()]) {
  assert.equal(fresh.cycle, 1);
  assert.equal(fresh.carryOptions, null);
  assert.deepEqual(fresh.stats, initial.stats);
  assert.deepEqual(fresh.cycleStartStats, initial.stats);
  assert.equal(fresh.money, 30000);
}
assert.ok(readGalleryProgress().clearedChapters.includes(5));
console.log("ngplus cycle start: PASS (carry/reset, groups, equipment, save/gallery, difficulty hooks, cycle source, first run)");

// 恋人EXPは通常プレイでも保存。盤の公開・能力の変更と切り離し、previewと同じ台帳を引き継ぐ。
const growth = await import("../js/core/growth.js");
const { awardLoverSceneExp } = await import("../js/core/lover-rewards.js");
growth.setGrowthPreview(false);
newGame(); core.state.lovers = ["rio"];
const abilityBefore = structuredClone(core.state.stats);
assert.equal(awardLoverSceneExp("lover_rio_lv1", core.state), 20);
assert.equal(awardLoverSceneExp("lover_rio_lv1", core.state), 0);
assert.equal(growth.gainExp(100), 0, "他のEXP源を先行公開しない");
assert.equal(growth.awardSlotExp("big"), 0);
assert.equal(growth.settleGrowth(), null);
assert.equal(core.state.growth.level, 1); assert.equal(growth.hidaneTotal(), 0);
const held = structuredClone(core.state.growth);
save(); newGame(); core.load();
assert.deepEqual(core.state.growth, held);
assert.equal(awardLoverSceneExp("lover_rio_lv1", core.state), 0, "保存後も一度だけ");
growth.setGrowthPreview(true);
assert.deepEqual(core.state.growth, held, "previewへ切り替えるだけでは加算・精算しない");
assert.equal(awardLoverSceneExp("lover_rio_lv1", core.state), 0);
growth.gainExp(300);
growth.settleGrowth();
const settled = structuredClone(core.state.growth);
assert.equal(settled.xp, 320); assert.equal(settled.level, 2);
growth.setGrowthPreview(false);
assert.deepEqual(core.state.growth, settled, "通常へ戻しても失わない");
assert.equal(awardLoverSceneExp("lover_rio_lv2", core.state), 20);
assert.equal(growth.settleGrowth(), null, "通常プレイで火種を配らない");
assert.deepEqual(core.state.stats, abilityBefore);
assert.equal(core.state.growth.xp, 340);
core.state.growth.fresh.counts.rio = 4;
core.state.growth.firsts.people.push("rio");
core.state.growth.gifted.rio = true;
const expSource = structuredClone(core.state), expPackage = buildCarryPackage(core.state);
assert.deepEqual(core.state, expSource, "引継ぎ抽出で元セーブを変えない");
assert.equal(expPackage.flags._lover_exp_lover_rio_lv1, undefined);
assert.deepEqual(expPackage.growth.fresh, { chapter: 1, counts: {} });
assert.deepEqual(expPackage.growth.firsts, { people: [], places: [] });
assert.deepEqual(expPackage.growth.gifted, {});
const nextExp = startNextCycle(expPackage);
assert.equal(nextExp.growth.xp, 340); assert.equal(nextExp.growth.settledXp, 320);
assert.equal(nextExp.growth.level, 2); assert.equal(nextExp.growth.today.xp, 20);
assert.deepEqual(nextExp.growth.hidane, settled.hidane);
assert.deepEqual(nextExp.lovers, []);
assert.notStrictEqual(nextExp.growth, expPackage.growth);
assert.notStrictEqual(nextExp.growth.hidane, expPackage.growth.hidane);
nextExp.lovers = ["rio"];
assert.equal(awardLoverSceneExp("lover_rio_lv1", nextExp), 20, "新しい周回で実際に読むと再獲得");
assert.equal(expPackage.growth.xp, 340);
save(); newGame(); core.load();
assert.equal(core.state.growth.xp, 360);
growth.setGrowthPreview(true);
assert.equal(awardLoverSceneExp("lover_rio_lv1", core.state), 0);
const resettled = growth.settleGrowth();
assert.equal(resettled.to, resettled.from); assert.deepEqual(core.state.growth.hidane, settled.hidane);
growth.setGrowthPreview(false);
assert.equal(startNextCycle(expPackage, { groups: { stats: false } }).growth, undefined);
assert.equal(startNextCycle(buildCarryPackage(newState())).growth, undefined, "旧セーブに成長台帳を捏造しない");
console.log("lover EXP: PASS (normal awards, preview switch, save/load, NG+ carry/reset, no duplicate settlement or ability gains)");

// 盤の成長は旧能力へ加算したまま周回し、章報酬の台帳だけを毎周作り直す。
// 工程入力・♥5への到達を省いた保存fixture。通しプレイ／操作バランスの証明とは分ける。
{
  const owner = core.newGame();
  owner.lovers = ["noor"];
  assert.equal(awardLoverSceneExp("lover_noor_lv1", owner), 20);
  assert.equal(awardLoverSceneExp("lover_noor_lv1", owner), 0);
  owner.flags._ch5_noor_lover_welcome = true;
  assert.equal(awardLoverSceneExp("ch5_noor_lover_welcome", owner), 0, "旧セーブの読了済み場面を再加算しない");
  assert.equal(awardLoverSceneExp("ch5_noor_lover_night", owner), 20);
  assert.equal(awardLoverSceneExp("ch5_noor_lover_night", owner), 0);
  assert.equal(buildCarryPackage(owner).flags._lover_exp_ch5_noor_lover_night, undefined);
}
// 本編。引継ぎ時点のレベルで補正を固定し、周回中に稼いだ分では相手を強めない。
growth.setGrowthPreview(true);
{
  const { difficultyForRun } = await import("../js/core/ngplus-difficulty.js");
  const from = newGame();
  growth.gainExp(growth.totalExpFor(50), { silent: true });
  const pkg = buildCarryPackage(from);
  const second = startNextCycle(pkg, { fromCycle: 1 });
  assert.equal(second.growth.level, 50);
  assert.equal(second.carryOptions.startLevel, 50);
  assert(second.growth.nodes.includes("K16"));
  assert.equal(confirmRunDifficulty(second, difficultyForRun), 0.5);
  growth.gainExp(5000, { silent: true });
  assert(second.growth.level > 50);
  assert.equal(confirmRunDifficulty(second, difficultyForRun), 0.5);
  const clean = startNextCycle(pkg, { fromCycle: 1, groups: { stats: false } });
  assert.equal(confirmRunDifficulty(clean, difficultyForRun), 0);
  assert(!clean.growth?.nodes.includes("K16"));
}
// 以下は移行元の版での支払・旧補正・相談待ち保存の復元。
await import("./legacy-board.mjs");
const effects = await import("../js/core/growth-effects.js");
newGame();
growth.setGrowthPreview(true);
for (const key of core.STAT_KEYS) core.state.stats[key] = 100;
const boardGrowth = growth.ensureGrowth();
Object.assign(boardGrowth, {
  nodes: ["B1", "K20", "K18", "M-B4", "M-S1"],
  learned: ["M-B4", "M-S1"],
  paid: { B1: { any: 1 }, K20: { body: 2 }, K18: { any: 4 }, "M-B4": {}, "M-S1": {} },
  hidane: { any: 5, body: 0, sense: 0, wisdom: 0 }, earned: 12, ringsOpen: 5,
  partyLast: ["ayatori", "mashiro"],
});
const rawStats = structuredClone(core.state.stats);
const retainedBoard = structuredClone({ nodes: boardGrowth.nodes, learned: boardGrowth.learned, paid: boardGrowth.paid });
const finishedCup = { pullDone: true, careHistory: [{ score: 60 }, { score: 70 }],
  heat: { score: 95 }, steam: { score: 80 }, holes: { score: 90 }, stats: { craftQuality: 85 } };
const tournamentXp = [300, 375, 450, 525, 600], clearXp = [600, 750, 900, 1050, 1200];
const sceneXp = [20, 25, 30, 35, 40];
const boardSnapshot = () => ({ nodes: core.state.growth.nodes, learned: core.state.growth.learned, paid: core.state.growth.paid });
for (let cycle = 1; cycle <= 3; cycle++) {
  assert.equal(core.state.cycle, cycle);
  assert.deepEqual(core.state.stats, rawStats, "周回のたびに盤の恩恵を旧能力へ書き込まない");
  assert.deepEqual(boardSnapshot(), retainedBoard);
  assert.equal(maxStamina(), 172, "旧最大160＋B1の12。キルショットで体力は増えない");
  assert.equal(effects.growthPerks(core.state).charm, 10, "旧K20の開放・支払を人柄へ引き継ぐ（火種2のマスは＋10%。SBD112・SBD160）");
  assert.equal(effects.growthSkill(core.state, "K18"), true);
  assert.equal(effects.growthLesson(core.state, "M-S1"), true, "交流をやり直しても習得済み授業は有効");
  for (let chapter = 1; chapter <= 5; chapter++) {
    core.state.chapter = chapter;
    const before = structuredClone({ day: core.state.day, slot: core.state.slot, stamina: core.state.stamina,
      money: core.state.money, reel: core.state.reel, flavorStock: core.state.flavorStock });
    assert.equal(growth.awardSceneExp(`measurement_chapter_${chapter}`), sceneXp[chapter - 1]);
    assert.equal(growth.awardTournamentExp(1, finishedCup), tournamentXp[chapter - 1]);
    assert.equal(growth.awardChapterClearExp(), clearXp[chapter - 1]);
    const awarded = structuredClone(core.state.growth);
    save(); core.load();
    assert.equal(growth.awardSceneExp(`measurement_chapter_${chapter}`), 0);
    assert.equal(growth.awardTournamentExp(1, finishedCup), 0);
    assert.equal(growth.awardChapterClearExp(), 0);
    assert.deepEqual(core.state.growth, awarded, "再LOAD後の同章報酬はXPも火種も重複しない");
    assert.deepEqual({ day: core.state.day, slot: core.state.slot, stamina: core.state.stamina,
      money: core.state.money, reel: core.state.reel, flavorStock: core.state.flavorStock }, before);
  }
  growth.settleGrowth();
  const settledBoard = structuredClone(core.state.growth);
  const source = structuredClone(core.state), carryBoard = buildCarryPackage(core.state);
  assert.deepEqual(core.state, source, "引き継ぎの抽出は元セーブを変えない");
  assert.deepEqual(carryBoard.growth.chapterLog, {});
  assert.deepEqual(carryBoard.growth.tournamentXp, {});
  assert.deepEqual(carryBoard.growth.cleared, []);
  assert.deepEqual(carryBoard.growth.read, []);
  if (cycle === 3) break;
  startNextCycle(carryBoard);
  save(); core.load();
  assert.deepEqual(core.state.growth.hidane, settledBoard.hidane);
  assert.equal(core.state.growth.xp, settledBoard.xp);
  assert.equal(core.state.growth.earned, settledBoard.earned);
  assert.equal(core.state.growth.ringsOpen, 5);
  assert.deepEqual(core.state.growth.partyLast, ["ayatori", "mashiro"]);
  assert.deepEqual(core.state.growth.firsts, { people: [], places: [] });
  const beforeResettle = structuredClone(core.state.growth);
  growth.settleGrowth();
  assert.deepEqual(core.state.growth, beforeResettle, "新周回の再精算では火種を積み増さない");
}
growth.setGrowthPreview(false);
console.log("growth NG+: PASS (three cycles × five chapters, retained additive perks/lessons/payment, reward reset, SAVE/LOAD, unchanged resources)");

// 通常プレイでは旧5能力が10のままでも、周回開始時の盤に応じて大会の相手が強くなる。
{
  const { NODES, BOARD_TOTAL_COST } = await import("../js/core/growth-board-layout.js");
  const { difficultyForRun, liftRivalScore } = await import("../js/core/ngplus-difficulty.js");
  const difficulty = s => confirmRunDifficulty(s, difficultyForRun);
  growth.setGrowthPreview(true);
  const first = newState();
  first.growth = growth.newGrowth();
  first.growth.nodes = ["B1", "K20", "B1", "unknown"];
  assert.equal(difficulty(first), 0);
  const carried = buildCarryPackage(first);
  const second = startNextCycle(carried, { fromCycle: 1 });
  assert.deepEqual(second.cycleStartStats, initial.stats);
  const ratio = 3 / BOARD_TOTAL_COST; // B1は火種1、K20は2。重複と存在しないマスは除く。
  assert.equal(difficulty(second), ratio);
  second.growth.nodes = NODES.map(n => n.id);
  save(); core.load();
  assert.equal(difficulty(core.state), ratio, "周回中の成長・再読込では補正が変わらない");
  const full = startNextCycle(buildCarryPackage(core.state), { fromCycle: 2 });
  assert.equal(difficulty(full), 1);
  for (let chapter = 1; chapter <= 4; chapter++) {
    const rival = s => liftRivalScore(80, difficulty(s), chapter);
    assert(rival(first) < rival(second) && rival(second) < rival(full));
  }
  assert.equal(difficulty(startNextCycle(carried, { fromCycle: 1, groups: { stats: false } })), 0);
  for (const key of core.STAT_KEYS) carried.stats[key] = 55;
  assert.equal(difficulty(startNextCycle(carried, { fromCycle: 1 })), .5, "旧5能力の方が高ければそちらを使う");
  delete full.carryOptions.startBoardRatio;
  assert.equal(difficulty(full), 0, "開始時の記録が無い旧セーブは今の盤から補正を推定しない");
  growth.setGrowthPreview(false);
}

// 旧セーブの「灯したが相談がまだの授業」は、人のマスとして灯したその場で身についた扱いにする（SBD163）。
// 周回で好感度が0に戻っても効き目・点灯・支払は外さず、相談の会話は出さない。
const { NODE_BY_ID } = await import("../js/core/growth-board.js");
newGame(); growth.setGrowthPreview(true);
const pendingGrowth = growth.ensureGrowth();
Object.assign(pendingGrowth, {
  nodes: ["B1", "M-B4", "M-S6", "M-S1"], learned: ["M-S6"],
  paid: { B1: { any: 1 }, "M-B4": {}, "M-S6": {}, "M-S1": {} },
  hidane: { any: 2, body: 1, sense: 0, wisdom: 0 }, earned: 4,
});
assert.equal(NODE_BY_ID["M-B4"].kind, "lesson");
assert.equal(effects.growthLesson(core.state, "M-B4"), true, "灯してあれば好感度に関係なく効く");
growth.ensureGrowth();
assert.deepEqual([...core.state.growth.learned].sort(), ["M-B4", "M-S1", "M-S6"], "灯した人のマスは習得済みへそろえる");
const initialPending = structuredClone(core.state.growth);
for (const cycle of [2, 3, 4]) {
  startNextCycle(buildCarryPackage(core.state));
  assert.equal(core.state.cycle, cycle);
  assert.equal(core.state.affinity.hiyori || 0, 0);
  assert.deepEqual(core.state.growth.nodes, initialPending.nodes);
  assert.deepEqual(core.state.growth.paid, initialPending.paid);
  for (const id of ["M-B4", "M-S6", "M-S1"]) assert.equal(effects.growthLesson(core.state, id), true, `${id}: 次の周でも効く`);
  assert.deepEqual(growth.readyLessons("hiyori"), [], "相談の会話は出ない");
  assert.deepEqual(await growth.consultLessons("hiyori"), []);
  save(); core.load();
  assert.equal(effects.growthLesson(core.state, "M-B4"), true);
}
growth.setGrowthPreview(false);

// ---------------------------------------------------------------- KJ05: くじ限定の台・限定台くじの箱は次の周回へ持ち越さない。くじ券は持ち越す（GCH25）
{
  const { KUJI_ONLY_EQUIPMENT, KUJI_TICKET_HARD_MAX } = await import("../js/core/rules.js");
  const cur = newState();
  Object.assign(cur, { chapter: 5, phase: "cleared", kujiTickets: 6 });
  cur.flags._kuji_s_ramune = { g10000: true, g20000: true };
  cur.consumableEffects = { gum: { bonus: 10, remaining: 1 }, chai: { bonus: 20, remaining: 2 } };
  cur.ramuneStock = { sugoi_ramune: 1, on_jelly: 2 }; // 上位のラムネは使用済み
  cur.owned = [...cur.owned, "stand_custom", "stand_custom_melty", "stand_custom_engraved"];
  cur.equip.rig = "stand_custom";
  cur.kuji = { g10000: { order: [0, 1], drawn: 1, emptyDay: null }, g20000: { order: [0, 1, 2], drawn: 2, emptyDay: null } };
  setState(cur); save();
  const kujiPkg = buildCarryPackage(cur);
  const kujiNext = startNextCycle(kujiPkg, { fromCycle: 1 });
  assert.equal(kujiNext.kujiTickets, 6, "くじ券は持ち越す");
  assert.deepEqual(kujiNext.flags._kuji_s_ramune, cur.flags._kuji_s_ramune, "限定台の箱をリセットしても初回特典は復活しない");
  assert.deepEqual(kujiNext.ramuneStock, { sugoi_ramune: 1, on_jelly: 2 }, "使い残した消費アイテムだけを持ち越す");
  assert.deepEqual(kujiNext.consumableEffects, { gum: { bonus: 10, remaining: 1 }, chai: { bonus: 20, remaining: 2 } });
  assert.equal(kujiNext.flags._sumi_rig_returned, true, "自分の台を引き継ぐと卓上台を借りない");
  assert.ok(kujiNext.owned.includes("stand_custom"), "店で買える特注台は従来どおり持ち越す");
  assert.equal(kujiNext.equip.rig, "stand_custom", "持ち越す台の装備は保つ");
  for (const id of KUJI_ONLY_EQUIPMENT) assert.ok(!kujiNext.owned.includes(id), `${id} は持ち越さない`);
  assert.deepEqual(Object.keys(kujiNext.kuji), ["g10000"], "ほかのくじの箱は持ち越し、限定台くじの箱は作り直す");
  // 手で作った・古い形のパッケージでも持ち越さない
  const handMade = startNextCycle({ ...kujiPkg, owned: [...kujiPkg.owned, "stand_custom_tosu", "home_rig_set"],
    equip: { ...kujiPkg.equip, rig: "stand_custom_tosu" },
    kuji: { ...kujiPkg.kuji, g20000: { order: [0], drawn: 0, emptyDay: null } }, kujiTickets: 9 }, { fromCycle: 1 });
  assert.ok(!handMade.owned.includes("stand_custom_tosu"));
  assert(!handMade.owned.includes("home_rig_set"));
  assert(!Object.hasOwn(handMade.equip, "rig"), "持ち越せない台は自動選択に戻す");
  assert.ok(!("g20000" in handMade.kuji));
  assert.equal(handMade.kujiTickets, 9);
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  assert.equal(saved.kujiTickets, 9);
  assert.ok(!saved.owned.some(id => KUJI_ONLY_EQUIPMENT.includes(id)) && !("g20000" in saved.kuji), "保存にも残らない");
  // 持ち物を持ち越さない選択なら、くじ券も0枚から
  const emptyBag = startNextCycle(kujiPkg, { fromCycle: 1, groups: { items: false } });
  assert.equal(emptyBag.kujiTickets, 0);
  assert.deepEqual(emptyBag.ramuneStock, {});
  assert.deepEqual(emptyBag.consumableEffects, {});
  assert.deepEqual(emptyBag.flags._kuji_s_ramune, cur.flags._kuji_s_ramune, "持ち物を引き継がなくても初回特典は復活しない");
  // 壊れた枚数は0、上限より多い分は数えない
  for (const [raw, want] of [[-3, 0], [2.5, 0], ["4", 0], [1200, 1200], [5000, 5000], [KUJI_TICKET_HARD_MAX + 5000, KUJI_TICKET_HARD_MAX]]) {
    assert.equal(startNextCycle({ ...kujiPkg, kujiTickets: raw }, { fromCycle: 1 }).kujiTickets, want, `パッケージの枚数 ${raw}`);
  }
  // GCH25 より前のパッケージ: くじ券は入っておらず、無料券をくじごとの枚数で持つ。1枚500円分のくじ券に直して受け取る
  const { kujiTickets: _drop, ...oldPkg } = kujiPkg;
  const oldNext = startNextCycle({ ...oldPkg, kujiFree: { g1000: 2, g3000: 1, g10000: 1, nope: 4 } }, { fromCycle: 1 });
  assert.equal(oldNext.kujiTickets, 2 + 2 + 10, "昔の無料券はくじ券に直す");
  assert(!("kujiFree" in oldNext), "昔の無料券の形は残さない");
  assert.equal(startNextCycle({ ...oldPkg, kujiFree: { g1000: 2 } }, { fromCycle: 1, groups: { items: false } }).kujiTickets, 0);
}

// 外観の記録がなかった旧パッケージ。現物を持ち越さなくても、所持品に残る分だけ外観を解放する。
{
  const legacy = {
    owned: [...initial.owned, "stand_walnut", "ruby_straight", "home_rig_set"],
    equip: { ...initial.equip, rig: "stand_stainless" }, // 所持品にない装備履歴からは復元しない
    flags: { _kuji_tool_skins: { unlocked: { lilac: true }, hose: "lilac" } },
  };
  const before = structuredClone(legacy);
  for (const items of [false, true]) {
    startNextCycle(legacy, { fromCycle: 1, groups: { items } });
    const saved = core.load();
    assert.deepEqual(saved.flags._kuji_tool_skins, {
      unlocked: { lilac: true, stand_walnut: true, shitsuya: true }, hose: "lilac",
    });
    assert.deepEqual(saved.owned, items ? [...initial.owned, "stand_walnut", "ruby_straight"] : initial.owned);
    assert.deepEqual(saved.equip, initial.equip);
    assert.deepEqual(legacy, before, "元の引き継ぎデータには書き込まない");
  }
}
console.log("lit person squares NG+: PASS (legacy unconsulted lessons become learned, effects kept across cycles without hearts, no consult)");

// #5593: v16の同じ保存を直接読む場合と、以前に作った引き継ぎデータから始める場合。
{
  const { BOARD_TOTAL_COST, lessonLock, lessonKnown, pathTo, lightNodes } = await import("../js/core/growth-board.js");
  growth.setGrowthPreview(true);
  const source = newGame();
  const old = growth.ensureGrowth(source);
  Object.assign(old, {
    boardVersion: 16, earned: 9, hidane: { any: 2, body: 0, sense: 0, wisdom: 0 },
    nodes: ["B1", "M-W1", "M-W2", "M-W6", "M-W6", "M-W4", "M-S5", "M-W9", "M-S1"],
    learned: ["M-W1", "M-W4", "M-S5", "M-W9", "M-S1"],
    paid: Object.fromEntries(["B1", "M-W1", "M-W6", "M-W4", "M-S5", "M-W9", "M-S1"].map(id => [id, { any: 1 }])),
  });
  old.paid["M-W2"] = {}; // 無料の時期に取得
  const legacyPackage = buildCarryPackage(source);
  const verify = s => {
    assert.deepEqual(s.growth.nodes, ["B1", "M-W4", "M-S5", "M-W9", "M-S1"]);
    assert.deepEqual(Object.keys(s.growth.paid), s.growth.nodes);
    assert.equal(s.growth.earned, 9);
    assert.equal(s.growth.hidane.any, 4);
    assert.equal(s.growth.legacyZeroSteam, true);
    assert.equal(s.growth.legacyPizzaNight, true);
    for (const flag of ["_coal_cube_learned", "_coal_four_unlocked", "_hole_outer24_unlocked", "_sumi_cardamom_learned"]) assert.equal(s.flags[flag], true, flag);
    assert.equal(s.owned.filter(id => id === "dr_kemuri_proto_hmd").length, 1);
  };
  save(); core.load();
  verify(core.state);
  growth.ensureGrowth(); save(); core.load();
  verify(core.state);
  for (const pkg of [legacyPackage, buildCarryPackage(core.state)]) {
    const next = startNextCycle(pkg, { groups: { items: false } });
    verify(next);
    assert.equal(next.carryOptions.startBoardRatio, 5 / BOARD_TOTAL_COST);
    assert(lessonKnown(NODE_BY_ID["M-B7"], next.growth, next), "真エンド後も会長のマスを開ける");
    growth.ensureGrowth(); verify(next);
  }
  const partial = growth.ensureGrowth(newGame());
  Object.assign(partial, { boardVersion: 16, learned: ["M-W9", "M-W9", "M-W6", "M-B4"], earned: 1, paid: { "M-W9": { any: 1 } } });
  save(); core.load();
  const repaired = growth.ensureGrowth();
  assert.deepEqual(repaired.nodes, ["M-W9", "M-B4"]);
  assert.deepEqual(repaired.learned, repaired.nodes);
  assert.deepEqual(repaired.paid["M-W9"], { any: 1 });
  assert.equal(repaired.hidane.any, 0);
  assert.equal(repaired.earned, 1);
  assert(core.state.flags._sumi_cardamom_learned);
  assert.equal(core.state.owned.filter(id => id === "dr_kemuri_proto_hmd").length, 1);
  const fresh = newGame(), g = growth.ensureGrowth();
  Object.assign(g.hidane, { any: 100, body: 4, wisdom: 4, sense: 4 });
  fresh.chapter = 4;
  fresh.met.noor = true;
  fresh.affinity.noor = 65;
  fresh.flags._battle_wins = { noor: true, kumicho: true, steve: true, dr_charcoal: true };
  const learn = id => lightNodes(pathTo(id, new Set(g.nodes)).path).some(n => n.id === id);
  assert(!learn("M-W10"), "勝負に勝ってもヌールの♥5が要る");
  fresh.affinity.noor = 66;
  assert(learn("M-W10"));
  for (const id of ["M-W4", "M-S5"]) {
    fresh.met[NODE_BY_ID[id].who] = true;
    assert(learn(id));
  }
  fresh.chapter = 5;
  for (const id of ["M-W9", "M-B7"]) {
    fresh.met[NODE_BY_ID[id].who] = true;
    assert(lessonLock(NODE_BY_ID[id], new Set()).clearReward && !learn(id), "会っただけ・勝利だけでは開かない");
  }
  fresh.flags._ch5_cleared = true;
  assert(learn("M-W9") && learn("M-B7"));
  save(); core.load();
  assert(!core.state.growth.legacyZeroSteam && !core.state.growth.legacyPizzaNight);
  assert.equal(core.state.owned.filter(id => id === "dr_kemuri_proto_hmd").length, 1);
  assert(!core.state.flags._coal_cube_learned);
}
console.log("PASS: v16 paid/free Sumi lessons, old package, single refund, No orphans, new unlock gates");
