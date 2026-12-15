// ライバルとの1対1バトルの本体（Issue #5239）: 基準点・勝敗判定・勝利の記録。
// 実制作とVS演出はブラウザ側の話なので、ここでは判定と記録の純粋な部分だけを見る。
import assert from "node:assert/strict";

globalThis.localStorage ||= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.window ||= globalThis;
globalThis.document ||= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {}, remove() {} } }) };

const M = await import("../js/daily/rival-battle.js");

const atLevel = (level, chapter = 1) => ({ growth: { level }, chapter, flags: {} });
const craft = (score) => ({ holes: { score }, heat: { score }, careHistory: [{ score }, { score }] });

// 基準点: なるは本編の一台勝負の74。レベルに合わせて少しずつ上がる。知らない相手は null。
assert.equal(M.rivalBaseline("naru", atLevel(5)), 74);
assert.equal(M.rivalBaseline("naru", atLevel(1)), 69);
assert.equal(M.rivalBaseline("naru", atLevel(20)), 92);
assert.equal(M.rivalBaseline("dr_charcoal", atLevel(5)), 87);
assert.equal(M.rivalBaseline("shisha_9000", atLevel(5)), null, "シーシャ9000は対象外");
assert.equal(M.rivalBaseline("nobody", atLevel(5)), null);

// 勝敗判定: 基準点を比べ、同点なら挑戦者の勝ち
assert.equal(M.judgeRivalBattle(craft(90), { craftQuality: 90 }, "naru", atLevel(5)).result, "win");
for (const rival of Object.keys(M.RIVAL_BATTLE_BASE)) {
  const s = atLevel(5), base = M.rivalBaseline(rival, s);
  for (const [diff, expected] of [[-1, "lose"], [0, "win"], [1, "win"]]) {
    assert.equal(M.judgeRivalBattle(craft(base + diff), { craftQuality: base + diff }, rival, s).result, expected);
  }
}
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
  assert.equal(M.recordBattleWin(null, "volk"), false);
  assert.equal(M.recordBattleWin(s, ""), false);
}

// 結果の場面: 店主6人には相手の声があり、その他は地の文だけ
{
  const naru = M.rivalBattleResultLines("naru", "win");
  assert.equal(naru[0].speaker, "naru");
  const volk = M.rivalBattleResultLines("volk", "win");
  assert.equal(volk.length, 1);
  assert.equal(volk[0].speaker, undefined);
  assert.ok(M.rivalBattleResultLines("naru", "lose").length >= 1);
}

console.log("rival battle: PASS (level-scaled baselines, win/lose judging, _battle_wins + chapter win recording, result lines)");
