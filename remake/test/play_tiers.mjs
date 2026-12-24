// ミニゲームの三段階（#3779・core/play-tiers.js）: 解放・クリア記録・旧保存の取り込み・上級初クリアの経験値。
import assert from "node:assert/strict";
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) };
const core = await import("../js/core/state.js");
const growth = await import("../js/core/growth.js");
const { on } = await import("../js/core/bus.js");
const { PLAY_REWARDS } = await import("../js/core/growth-board-data.js");
const { buildCarryPackage } = await import("../js/core/carry.js");
const T = await import("../js/core/play-tiers.js");

// 段の名前と、上級クリアの報酬はゲームごとに1つ（120 EXP）
assert.deepEqual(T.TIERS, ["easy", "normal", "hard"]);
assert.deepEqual(Object.values(T.TIER_LABEL), ["初級", "中級", "上級"]);
for (const game of Object.keys(T.TIER_GAMES)) {
  const rewards = PLAY_REWARDS.filter(r => r.game === game && r.tier);
  assert.equal(rewards.length, 1, `${game}: one tier reward`);
  assert.equal(rewards[0].id, `${game}-hard`);
  assert.equal(rewards[0].tier, "hard");
  const s = core.newState();
  T.recordTierClear(s, game, "hard");
  assert.deepEqual(growth.claimPlayRewards(growth.newGrowth(), s).map(r => r.xp), [120]);
}
assert(!T.TIER_GAMES.trpg, "TRPG has no three tiers");
assert(!T.TIER_GAMES.ichidai, "the card game is on hold");

// 解放: 初級は最初から、上の段は下の段のクリアで
{
  const s = core.newState();
  assert.deepEqual(T.openTiers(s, "desert"), ["easy"]);
  assert.equal(T.defaultTier(s, "desert"), "easy");
  assert.deepEqual(T.recordTierClear(s, "desert", "easy"), ["easy"]);
  assert.deepEqual(T.openTiers(s, "desert"), ["easy", "normal"]);
  assert.deepEqual(T.recordTierClear(s, "desert", "easy"), [], "same clear twice adds nothing");
  assert.equal(T.defaultTier(s, "desert"), "normal", "the highest open tier by default");
  assert(T.rememberTier(s, "desert", "easy"));
  assert.equal(T.defaultTier(s, "desert"), "easy", "the last chosen tier comes back");
  assert.deepEqual(T.recordTierClear(s, "desert", "normal"), ["normal"]);
  assert.deepEqual(T.openTiers(s, "desert"), ["easy", "normal", "hard"]);
  // 上の段のクリアは下の段もクリア済みに数える
  const jump = core.newState();
  assert.deepEqual(T.recordTierClear(jump, "axe", "hard"), ["easy", "normal", "hard"]);
  assert.equal(T.tierLine(jump, "axe"), "初級✓ 中級✓ 上級✓ · 上級クリア済み");
  assert.equal(T.tierLine(core.newState(), "axe"), "初級— 中級— 上級— · 上級初クリアで経験値");
  // 知らない段・知らないゲームは記録しない
  assert.deepEqual(T.recordTierClear(s, "trpg", "hard"), []);
  assert.deepEqual(T.recordTierClear(s, "desert", "secret"), []);
  assert.equal(T.tierUnlockNote("desert", ["easy"]), "初級をクリア。中級が開いた。");
  assert.equal(T.tierUnlockNote("desert", ["normal", "hard"]), "サンドボードの上級をクリア！");
  assert.equal(T.tierUnlockNote("desert", []), null);
}

// 旧保存: 証明できる段だけを取り込む（ラクダの大会の3位以内・DJ のセットの B 以上・サンドボードの勝利＝今の中級）
{
  const old = core.newState();
  old.flags._camel_cups = { rookie: { qualified: true }, standard: { qualified: true, mastered: false }, expert: { qualified: false } };
  old.dj = { sets: { 1: { best: { rank: "B" } }, 2: { best: { rank: "C" } }, 3: { best: { rank: "A" } } }, bestRank: "A" };
  old.desert = { wins: 2, bestRank: "B" };
  T.syncPlayTiers(old);
  assert.deepEqual(T.tierRecord(old, "camel").cleared, ["easy", "normal"]);
  assert.deepEqual(T.tierRecord(old, "dj").cleared, ["easy", "normal", "hard"], "SET 3 at B or better proves the top tier");
  assert.deepEqual(T.tierRecord(old, "desert").cleared, ["easy", "normal"]);
  assert.deepEqual(T.tierRecord(old, "axe").cleared, []);
  const before = JSON.stringify(old.growth.playTiers);
  T.syncPlayTiers(old);
  assert.equal(JSON.stringify(old.growth.playTiers), before, "sync is idempotent");
  const fresh = core.newState();
  T.syncPlayTiers(fresh);
  assert.equal(fresh.growth?.playTiers, undefined, "nothing to import, nothing written (opening a menu must not change the save)");
  // 各ゲームの記録処理は、結果を記録したら（精算の取り込みより先に）recordTierClear で確定する。初めてのクリアの知らせが必ず出る
  fresh.desert = { wins: 1 };
  const seen = [];
  const off = on("play-tier", e => seen.push(e));
  assert.deepEqual(T.recordTierClear(fresh, "desert", "normal"), ["easy", "normal"]);
  off();
  assert.equal(seen.length, 1, "the first clear is announced");
  const after = JSON.stringify(fresh.growth.playTiers);
  T.syncPlayTiers(fresh);
  assert.equal(JSON.stringify(fresh.growth.playTiers), after, "a later import adds nothing");
}

// 上級初クリアの経験値はその場で一度だけ。保存／読込・周回でも重複せず、上限では記録だけ残す。
{
  const s = core.newState();
  core.setState(s);
  const g = growth.ensureGrowth();
  const gifts = [], notices = [];
  const offGift = on("vertical-reward", x => { if (x.kind === "minigame") gifts.push(x.xp); });
  const offNotice = on("notice", x => notices.push(x.text));
  const start = g.xp;
  T.recordTierClear(s, "desert", "normal");
  assert.equal(g.xp, start, "no tier reward below the top tier");
  T.recordTierClear(s, "desert", "hard");
  assert.equal(g.xp - start, 120, "one top-tier bonus");
  assert(g.rewards["desert-hard"]);
  assert(notices.includes("サンドボード 上級クリア"));
  T.recordTierClear(s, "desert", "hard");
  growth.settleGrowth();
  assert.equal(g.xp - start, 120, "never twice");
  core.save(); core.load();
  growth.settleGrowth();
  assert.equal(core.state.growth.xp - start, 120, "save/load does not pay again");
  const next = Object.assign(core.newState(), buildCarryPackage(core.state), { cycle: 2 });
  core.setState(next);
  growth.settleGrowth();
  assert.equal(next.growth.xp - start, 120, "NG+ keeps the record and the receipt");
  assert(T.tierCleared(next, "desert", "hard"), "tiers carry over with growth");
  assert.deepEqual(gifts, [120]);

  const capped = core.newState();
  core.setState(capped);
  const cg = growth.ensureGrowth();
  growth.gainExp(growth.totalExpFor(growth.MAX_LEVEL), { silent: true });
  T.recordTierClear(capped, "dj", "hard");
  assert(cg.rewards["dj-hard"], "the clear is still recorded as received");
  assert.equal(cg.xp, growth.totalExpFor(growth.MAX_LEVEL));
  assert.deepEqual(gifts, [120], "no XP notification at the cap");
  offGift(); offNotice();
}

// 旧保存のラクダ上級と中級認定は次の精算でまとめて受け取る
{
  const old = core.newState();
  old.flags._camel_cups = { rookie: { qualified: true }, standard: { qualified: true, mastered: true }, expert: { qualified: true } };
  core.setState(old);
  const g = growth.ensureGrowth();
  const start = g.xp;
  growth.settleGrowth();
  assert(g.rewards["camel-hard"]);
  assert.equal(g.xp - start, 120 + 90);
}
// てつこは肉球3つで60 EXP、肉球5つで120 EXP。どちらも一度だけ。
{
  assert(!T.TIER_GAMES.tetsuko, "てつこ has no tiers");
  assert(!PLAY_REWARDS.some(r => r.game === "tetsuko" && r.tier));
  const reward = PLAY_REWARDS.find(r => r.id === "tetsuko-heart");
  assert.equal(reward.affection, true);
  const tetsuko = await import("../js/minigames/tetsuko-model.js");
  assert.equal(growth.TETSUKO_AFFECTION_FULL, tetsuko.JOY_MAX, "growth's copy of the full-heart value matches the cat's model");
  assert(tetsuko.VISIT_JOY * 4 < tetsuko.JOY_MAX, "one visit cannot fill the bond (several visits are needed)");
  const bond = PLAY_REWARDS.find(r => r.id === "tetsuko-bond");
  assert.equal(bond.affection, 60);
  assert.deepEqual([bond.affection, growth.TETSUKO_AFFECTION_FULL], tetsuko.BOND_EMBERS, "growth's ember thresholds match the cat's model");
  assert.equal(PLAY_REWARDS.filter(r => r.game === "tetsuko" && r.affection).length, tetsuko.BOND_EMBERS.length);
  assert.equal(tetsuko.BOND_MARKS.filter(mark => mark === "ember").length, tetsuko.BOND_EMBERS.length, "the notebook shows one ember mark per ember reward");
  const { emit } = await import("../js/core/bus.js");
  const s = core.newState();
  core.setState(s);
  const g = growth.ensureGrowth();
  const start = g.xp;
  s.flags._tetsuko_time = { affection: bond.affection - 1 };
  growth.settleGrowth();
  assert(!g.rewards["tetsuko-bond"] && !g.rewards["tetsuko-heart"], "not before three paws");
  s.flags._tetsuko_time.affection = bond.affection;
  emit("tetsuko-hearts", { state: s, affection: bond.affection, full: false });
  assert(g.rewards["tetsuko-bond"], "the three-paw XP is settled on the spot");
  assert(!g.rewards["tetsuko-heart"], "not before five paws");
  assert.equal(g.xp - start, 60);
  s.flags._tetsuko_time.affection = growth.TETSUKO_AFFECTION_FULL - 1;
  growth.settleGrowth();
  assert(!g.rewards["tetsuko-heart"], "not before five paws");
  assert.equal(g.xp - start, 60);
  s.flags._tetsuko_time.affection = growth.TETSUKO_AFFECTION_FULL;
  emit("tetsuko-hearts", { state: s, affection: growth.TETSUKO_AFFECTION_FULL, full: true });
  assert(g.rewards["tetsuko-heart"], "settled on the spot");
  assert.equal(g.xp - start, 180);
  growth.settleGrowth();
  emit("tetsuko-hearts", { state: s, affection: growth.TETSUKO_AFFECTION_FULL, full: true });
  assert.equal(g.xp - start, 180, "never twice");
  // an old save that already had the bond (the hearts of the 2026-11-26 rules) gets both at the next settlement, once
  const old = core.newState();
  core.setState(old);
  const og = growth.ensureGrowth();
  const before = og.xp;
  old.flags._tetsuko_time = { affection: 70 };
  growth.settleGrowth();
  assert(og.rewards["tetsuko-bond"] && !og.rewards["tetsuko-heart"]);
  assert.equal(og.xp - before, 60);
}
// TRPG は最後の本の初クリアで120 EXP。ほかの本では出ない
{
  const finale = PLAY_REWARDS.find(r => r.id === "trpg-finale");
  const catalog = JSON.parse((await import("node:fs")).readFileSync(new URL("../../data/trpg_catalog.json", import.meta.url), "utf8"));
  const books = catalog.scenarios || catalog.books || Object.values(catalog).find(Array.isArray);
  assert.equal(books.find(b => b.finale)?.id, finale.scenario, "the reward follows the catalog's final book");
  const s = core.newState();
  core.setState(s);
  const g = growth.ensureGrowth();
  s.trpg.cleared = { "ordinary-cup": { stars: 1 } };
  const start = g.xp;
  growth.settleGrowth();
  assert(!g.rewards["trpg-finale"]);
  s.trpg.cleared[finale.scenario] = { ending: "together", stars: 0, firstEndingPlays: { bad: 1 } };
  growth.settleGrowth();
  assert(g.rewards["trpg-finale"]);
  assert.equal(g.xp - start, 120, "bad still earns the first clear bonus");
  s.trpg.cleared[finale.scenario].firstEndingPlays.normal = 2;
  growth.settleGrowth();
  assert.equal(g.xp - start, 120, "a new ending does not issue the finale bonus again");
}
// 2026-12-19 オーナー「解放条件とか書かなくていいや初級からやっていけばあくって分かるし」: 段の開き方の文（閉じた札の
// 「〇級クリアで開く」・段の決まりの一行）は持たない。開き方そのもの（ひとつ下の段のクリア）は上の検査のとおり
assert.equal(T.tierLockNote, undefined);
assert.equal(T.TIER_RULE_LINE, undefined);
assert.equal(T.PLAY_RULES, undefined);
assert.equal(T.tierUnlockNote("axe", ["easy"]), "初級をクリア。中級が開いた。", "開いた時の一言は残す");
console.log("play_tiers: ok");
