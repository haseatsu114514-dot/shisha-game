// ライバルとの1対1バトルの本体（Issue #5239）: 基準点・勝敗判定・勝利の記録。
// 実画面以外の判定・記録・実際の経験値加算と、実制作中の制約を確認する。
import assert from "node:assert/strict";
import { wrapProblems } from "./text_wrap_rules.mjs";
import { paginate } from "../js/vn/text.js";

globalThis.localStorage ||= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.window ||= globalThis;
globalThis.document ||= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {}, remove() {} } }) };

const M = await import("../js/daily/rival-battle.js");
const core = await import("../js/core/state.js");
const { totalExpFor } = await import("../js/core/growth.js");
const { buildCarryPackage } = await import("../js/core/carry.js");
const { regulationFor } = await import("../js/craft/steps.js");
const { newSession, strainBench } = await import("../js/craft/session.js");
assert.equal(M.RIVAL_BATTLE_EXP, 40, "設計の基礎経験値");
assert.equal(Object.keys(M.RIVAL_MIX_NAMES).length, 13);
assert.equal(M.RIVAL_MIX_NAMES.adam, "ダブルアップル単");
assert.equal(M.RIVAL_MIX_NAMES.minto, "みんとのおかわりミント♡");
assert.equal(M.RIVAL_MIX_NAMES.kuraudo, "CASSIS MEMORIAL");
assert.deepEqual(Object.keys(M.RIVAL_MIX_NAMES).sort(), Object.keys(M.RIVAL_BATTLE_BASE).sort());

const atLevel = (level, chapter = 1) => ({ growth: { level }, chapter, flags: {} });
const craft = (score) => ({ holes: { score }, heat: { score }, careHistory: [{ score }, { score }] });

// 基準点: なるは本編の一台勝負の74。レベルに合わせて少しずつ上がる。知らない相手は null。
assert.equal(M.rivalBaseline("naru", atLevel(5)), 74);
assert.equal(M.rivalBaseline("naru", atLevel(1)), 69);
assert.equal(M.rivalBaseline("naru", atLevel(20)), 92);
assert.equal(M.rivalBaseline("dr_charcoal", atLevel(5)), 87);
assert.equal(M.rivalBaseline("shisha_9000", atLevel(5)), null, "シーシャ9000は対象外");
assert.equal(M.rivalBaseline("nobody", atLevel(5)), null);

// なる戦と同じく、差の絶対値が4未満なら引き分け。
for (const [score, result] of [[70, "lose"], [71, "draw"], [77, "draw"], [78, "win"]]) {
  assert.equal(M.judgeRivalBattle(craft(score), { craftQuality: score }, "naru", atLevel(5)).result, result);
}
assert.equal(M.judgeRivalBattle(craft(90), { craftQuality: 90 }, "naru", atLevel(5)).result, "win");
assert.equal(M.judgeRivalBattle(craft(72), { craftQuality: 72 }, "naru", atLevel(5)).result, "draw");
assert.equal(M.judgeRivalBattle(craft(60), { craftQuality: 60 }, "naru", atLevel(5)).result, "lose");
assert.equal(M.judgeRivalBattle({ failed: true }, null, "naru", atLevel(5)).result, "lose", "崩れた一台は負け");
assert.equal(M.judgeRivalBattle(null, null, "naru", atLevel(5)).result, "lose");
assert.equal(M.judgeRivalBattle(craft(90), { craftQuality: 90 }, "nobody", atLevel(5)), null);

// 勝利の記録: 盤の解放（_battle_wins）と、その章の枠（_battle_chapter_wins）
{
  const s = atLevel(5, 3);
  assert.equal(M.recordBattleWin(s, "volk"), true);
  assert.equal(s.flags._battle_wins.volk, true);
  assert.equal(s.flags._battle_chapter_wins.volk, 3);
  assert.equal(M.battleWinExpDue(s, "volk"), false);
  assert.equal(M.battleWinExpDue({ ...s, chapter: 4 }, "volk"), true);
  assert.equal(M.battleWinExpDue(atLevel(5, 5), "volk"), true);
  const fifth = atLevel(5, 5);
  M.recordBattleWin(fifth, "volk");
  assert.equal(M.battleWinExpDue(fifth, "volk"), false, "第5章で再勝利しても経験値は重複しない");
  assert.equal(M.recordBattleWin(null, "volk"), false);
  assert.equal(M.recordBattleWin(s, ""), false);
}

// 設計§1の43勝モデルを実際のgainExpと盤の初期状態で検算。各章の人数は設計上の仮定。
{
  const s = core.newGame();
  const opponents = Object.keys(M.RIVAL_BATTLE_BASE);
  for (const [chapter, count, amount] of [[1, 3, 40], [2, 6, 50], [3, 9, 60], [4, 12, 70], [5, 13, 80]]) {
    s.chapter = chapter;
    for (const who of opponents.slice(0, count)) {
      assert.equal(M.awardBattleWin(who), amount);
      assert.equal(M.awardBattleWin(who), 0, "同じ章・相手の2勝目は経験値なし");
    }
  }
  assert.equal(M.awardBattleWin("shisha_9000"), 0);
  assert.equal(s.growth.xp, 2840);
  assert.equal(totalExpFor(57), 19180);
  assert.equal(Object.keys(s.flags._battle_wins).length, 13);
  const next = buildCarryPackage(s);
  assert.equal(next.flags._battle_wins, undefined);
  assert.equal(next.flags._battle_chapter_wins, undefined);
  const cs = newSession("rehearsal");
  cs.practiceKind = "rival_battle";
  assert.equal(regulationFor(cs), null, "ライバル戦は配合自由");
  assert.equal(regulationFor({ mode: "tournament" }).exact, 12, "決戦では元の課題が残る");
  const stamina = s.stamina;
  assert.equal(strainBench(cs), true);
  assert.equal(cs.strain, 1);
  assert.equal(s.stamina, stamina, "一台の疲れが日常の体力を減らさない");
}

// 結果の場面: 13人全員に相手の声がある
{
  const naru = M.rivalBattleResultLines("naru", "win");
  assert.equal(naru[0].speaker, "naru");
  for (const who of Object.keys(M.RIVAL_BATTLE_BASE)) {
    for (const result of ["win", "lose", "draw"]) {
      const lines = M.rivalBattleResultLines(who, result);
      assert.equal(lines[0].speaker, who);
      for (const line of lines) assert.deepEqual(wrapProblems(line.text, paginate).problems, [], line.text);
    }
  }
  assert.ok(M.rivalBattleResultLines("naru", "lose").length >= 1);
  assert.ok(M.rivalBattleResultLines("naru", "draw").length >= 1);
}

console.log("rival battle: PASS (level-scaled baselines, win/draw/lose judging, _battle_wins + chapter win recording, result lines)");
