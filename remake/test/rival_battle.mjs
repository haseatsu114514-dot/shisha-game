// ライバルとの1対1バトルの本体（Issue #5239）: 基準点・勝敗判定・勝利の記録。
// 実制作とVS演出はブラウザ側の話なので、ここでは判定と記録の純粋な部分だけを見る。
import assert from "node:assert/strict";

globalThis.localStorage ||= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.window ||= globalThis;
globalThis.document ||= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {}, remove() {} } }) };

const M = await import("../js/daily/rival-battle.js");
const { DB } = await import("../js/core/data.js");
const { temperatureBands } = await import("../js/craft/temperature-model.js");
const { startNaruFinish, recordNaruFinish, naruFinishRange } = await import("../js/core/naru-finish.js");
const { LESSON_TUNING } = await import("../js/core/growth-effects.js");

const atLevel = (level, chapter = 1) => ({ growth: { level }, chapter, flags: {} });
const craft = (score) => ({ holes: { score }, heat: { score }, careHistory: [{ score }, { score }] });

// 基準点: なるは本編の一台勝負の74。レベルに合わせて少しずつ上がる。知らない相手は null。
assert.equal(M.rivalBaseline("naru", atLevel(5)), 74);
assert.equal(M.rivalBaseline("naru", atLevel(1)), 69);
assert.equal(M.rivalBaseline("naru", atLevel(20)), 92);
assert.equal(M.rivalBaseline("dr_charcoal", atLevel(5)), 87);
assert.equal(M.rivalBaseline("shisha_9000", atLevel(5)), null, "シーシャ9000は対象外");
assert.equal(M.rivalBaseline("nobody", atLevel(5)), null);
assert.equal(M.rivalBaseline("da_silva", atLevel(5, 4)), null, "太陽は審査員で、個人戦の相手ではない");
assert.equal(M.judgeRivalBattle(craft(100), { craftQuality: 100 }, "da_silva", atLevel(5, 4)), null);

// 勝敗判定: 基準点±4が引き分け（なる戦と同じ幅）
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
  assert.equal(M.recordBattleWin(null, "volk"), false);
  assert.equal(M.recordBattleWin(s, ""), false);
  const before = structuredClone(s);
  assert.equal(M.recordBattleWin(s, "da_silva"), false);
  assert.deepEqual(s, before, "太陽の勝利記録を新たに作らず、他の相手の記録も変えない");
}

// 今回の配合と提供時の実温度だけを参照。調整や中断には出さず、制作・保存を変更しない。
{
  DB.flavorById = {
    mint: { short_name: "AH ミント" }, lemon: { short_name: "AH レモン" },
    rose: { name: "ローズ", category: "floral" }, jasmine: { name: "ジャスミン", category: "floral" },
  };
  const s = atLevel(5);
  const cs = { mode: "rehearsal", mix: { mint: 3, lemon: 9, rose: 0 }, pullDone: true };
  const before = structuredClone({ cs, s });
  const bands = temperatureBands(cs);
  const pull = temp => ({ ...cs, pull: { temp } });
  for (const who of Object.keys(M.RIVAL_BATTLE_BASE)) {
    assert.match(M.rivalBattleAside(who, "mix", cs, s), /レモン/);
    assert.equal(M.rivalBattleAside(who, "heat", cs, s), "");
    assert.equal(M.rivalBattleAside(who, "care1", pull(bands.center), s), "");
    for (const edge of bands.rainbow) assert.match(M.rivalBattleAside(who, "pull", pull(edge), s), /虹/);
    for (const edge of bands.nearRainbow) assert.match(M.rivalBattleAside(who, "pull", pull(edge), s), /金/);
    assert.equal(M.rivalBattleAside(who, "pull", pull(.1), s), "");
    assert.equal(M.rivalBattleAside(who, "pull", { ...pull(bands.center), failed: "burnt" }, s), "");
  }
  assert.deepEqual({ cs, s }, before);
  assert.equal(M.rivalBattleAside("naru", "mix", { ...cs, cancelled: true }, s), "");
  assert.equal(M.rivalBattleAside("naru", "mix", { mix: { missing: 12 } }, s), "");
  assert.equal(M.rivalBattleAside("naru", "pull", { ...pull(bands.center), pullDone: false }, s), "");

  // 技は覚えただけでは反応しない。実際にその一台で発動したときのみ。
  s.growth.nodes = ["M-S2", "M-B2", "M-W3", "M-W4", "M-S7"];
  const single = { mix: { mint: 0, lemon: 12 } };
  assert.doesNotMatch(M.rivalBattleAside("adam", "mix", single, s), /単体の美学/);
  assert.match(M.rivalBattleAside("adam", "mix", { ...single, singleStyle: true }, s), /単体の美学/);
  assert.match(M.rivalBattleAside("kuraudo", "mix", { mix: { rose: 6, jasmine: 6 } }, s), /花を重ね/);
  assert.match(M.rivalBattleAside("kumicho", "pull", { ...pull(bands.center), steam: { zeroSteam: true } }, s), /蒸らしなし/);
  assert.match(M.rivalBattleAside("master_hookah", "pull", { ...pull(bands.center), dragonStreak: LESSON_TUNING.dragonStreak }, s), /龍/);
  const finish = pull(naruFinishRange(bands).low);
  finish.pull.score = 90;
  startNaruFinish(finish, true);
  assert.doesNotMatch(M.rivalBattleAside("naru", "pull", finish, s), /焼き際/);
  assert.equal(recordNaruFinish(finish, bands), true);
  assert.match(M.rivalBattleAside("naru", "pull", finish, s), /焼き際/);
}

// 結果の場面: 店主6人には相手の声があり、その他は地の文だけ
{
  const naru = M.rivalBattleResultLines("naru", "win");
  assert.equal(naru[0].speaker, "naru");
  const volk = M.rivalBattleResultLines("volk", "win");
  assert.equal(volk.length, 1);
  assert.equal(volk[0].speaker, undefined);
  assert.ok(M.rivalBattleResultLines("naru", "lose").length >= 1);
  assert.ok(M.rivalBattleResultLines("naru", "draw").length >= 1);
}

// あげはの呼称（#5591）: 交際中かつ初デート lover_ageha_lv1 読了時のみ呼び捨て、それ以外は「あげはさん」
{
  const innerOf = (s) => M.rivalBattleResultLines("ageha", "win", s).find((l) => l.speaker === "hajime").text;
  assert.ok(innerOf({ lovers: ["ageha"], loverEventsSeen: ["lover_ageha_lv1"] }).includes("あげはに勝てた"));
  assert.ok(innerOf({ lovers: ["ageha"], loverEventsSeen: [] }).includes("あげはさんに勝てた"), "初デート前は維持");
  assert.ok(innerOf({ lovers: [], loverEventsSeen: ["lover_ageha_lv1"] }).includes("あげはさんに勝てた"), "交際中でなければ維持");
  assert.ok(innerOf({}).includes("あげはさんに勝てた"));
  assert.ok(innerOf(null).includes("あげはさんに勝てた"));
}

console.log("rival battle: PASS (level-scaled baselines, win/draw/lose judging, _battle_wins + chapter win recording, result lines)");
