// 地図の一台勝負。採点の到達性は rival_judging、制作の独立性は rival_craft で検査する。
import assert from "node:assert/strict";
import { BATTLE_ROSTER } from "../js/core/battle-roster.js";
import { buildCarryPackage, classifyFlag } from "../js/core/carry.js";
import { newGame, save, load } from "../js/core/state.js";
import { BATTLE_SHOPS, battleBeatenThisChapter } from "../js/daily/battle-trial.js";
import { rivalRecord, rivalReward, recordRivalResult } from "../js/daily/rival-record.js";
import { rivalIntroLines, rivalTaunt, rivalComment, rivalBattleResultLines } from "../js/daily/rival-lines.js";

const memory = new Map();
globalThis.localStorage = {
  getItem: key => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: key => memory.delete(key),
};

const win = { result: "win", mine: 2, rival: 1, failed: false };
const loss = { result: "lose", mine: 1, rival: 2, failed: false };
const failed = { result: "lose", mine: 0, rival: 3, failed: true };
const s = Object.assign(newGame(), { chapter: 3, day: 31, phase: "daily" });
const mix = { mint: 2.5, lemon: 9.5, double_apple: 0 };
assert.equal(recordRivalResult(null, "volk", win), null);
for (const id of ["shisha_9000", "nobody", ""]) assert.equal(recordRivalResult(s, id, win), null);
assert.equal(recordRivalResult(s, "volk", { cancelled: true }), null);
assert.equal(s.flags._battle_records, undefined);
assert.equal(rivalRecord(s, "volk").played, false);
assert.equal(recordRivalResult(s, "volk", loss, mix).played, false);
mix.mint = 0;
assert.equal(s.flags._battle_wins?.volk, undefined);
assert.equal(battleBeatenThisChapter(s, "volk"), false);
assert.equal(rivalReward(s, "volk").first, true);
assert.equal(rivalReward(s, "volk").lesson, "Точность");
assert(save());
const loaded = load();
assert.deepEqual(rivalRecord(loaded, "volk"), {
  played: true, wins: 0, losses: 1,
  last: { chapter: 3, day: 31, mine: 1, rival: 2, failed: false, mix: { mint: 2.5, lemon: 9.5 } },
});
assert.equal(recordRivalResult(loaded, "volk", failed).losses, 1);
assert.equal(rivalRecord(loaded, "volk").last.failed, true);
assert.equal(recordRivalResult(loaded, "volk", win, mix).losses, 2);
assert.equal(loaded.flags._battle_wins.volk, true);
assert.equal(loaded.flags._battle_chapter_wins.volk, 3);
assert.equal(recordRivalResult(loaded, "volk", win, mix), null);
assert.equal(rivalRecord(loaded, "volk").wins, 1);
assert.equal(rivalReward(loaded, "volk").lesson, "");
loaded.chapter = 4;
assert.equal(rivalReward(loaded, "volk").base, 50);
assert.equal(recordRivalResult(loaded, "volk", win).wins, 1);
loaded.chapter = 5;
assert.equal(rivalReward(loaded, "volk").base, 10);
assert.equal(rivalReward(loaded, "adam").base, 50);
for (const n of [2, 3]) assert.equal(recordRivalResult(loaded, "volk", win).wins, n);
assert.equal(loaded.flags._battle_chapter_wins.volk, 4);
assert.equal(battleBeatenThisChapter(loaded, "volk"), false);
// 初版の勝利だけ残った保存からも戦績を引き継ぎ、初勝利の再付与を防ぐ。
loaded.flags._battle_wins.adam = true;
assert.equal(rivalReward(loaded, "adam").base, 10);
assert.equal(recordRivalResult(loaded, "adam", loss).wins, 1);
assert(save());
assert.equal(rivalRecord(load(), "adam").wins, 1);
const next = buildCarryPackage(loaded);
for (const key of ["_battle_wins", "_battle_records", "_battle_chapter_wins", "_battle_promises"]) {
  assert.equal(classifyFlag(key), "person");
  assert(!(key in next.flags));
}

const ch5 = { chapter: 5, flags: {} };
assert.equal(BATTLE_ROSTER.length, 13);
assert.equal(BATTLE_ROSTER.filter(id => rivalReward(ch5, id).lesson).length, 11);
assert.equal(rivalIntroLines("dr_charcoal", { chapter: 4 }).length, 0);
assert(rivalIntroLines("dr_charcoal", ch5).some(line => line.speaker === "sumi"));
for (const id of BATTLE_ROSTER) {
  const intro = rivalIntroLines(id, ch5);
  if (Object.values(BATTLE_SHOPS).includes(id)) assert.equal(intro.length, 0);
  else for (const speaker of [id, "hajime"]) assert(intro.some(line => line.speaker === speaker));
  assert(rivalTaunt(id, ch5));
  for (const step of ["mix", "heat", "pull"]) assert(rivalComment(id, step, {}));
  for (const outcome of ["win", "lose"]) {
    const lines = rivalBattleResultLines(id, outcome, ch5);
    assert(lines.some(line => line.speaker === id));
    assert(lines.some(line => line.speaker === "hajime"));
    const repeat = rivalBattleResultLines(id, outcome, ch5, { repeat: true });
    assert(repeat.some(line => line.speaker === id));
    assert.notDeepEqual(repeat, lines);
    assert.doesNotMatch([...intro, ...lines, ...repeat].map(line => line.text).join(""), /練習/);
  }
  assert(rivalBattleResultLines(id, "lose", ch5, { failed: true }).some(line => line.speaker === id));
}
const capped = { ...ch5, growth: { xp: 999999, level: 99 } };
assert.equal(rivalReward(capped, "adam").base, 0);
assert(rivalReward(capped, "adam").lesson);
localStorage.setItem("suien_growth_preview", "0");
assert.deepEqual(rivalReward(ch5, "adam"), { first: true, base: 0, lesson: "" });
console.log("rival battle: PASS (13 rivals, first/rematch dialogue, records, rewards, legacy wins, chapter limits and NG+)");
