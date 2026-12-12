// ライバルとの1対1のバトルの、地図の入口の試作（Issue #5161・daily/battle-trial.js）を、ブラウザ無しで確かめる。
// ?battle=1 の時だけ出ること・解禁の条件（DAY7 のなる戦の後、ほかは店に一度行ってから）・押せない日の理由・NEW の印。
// 実際の札のボタンは縦画面の地図（looks/vertical/map.js）。
// node remake/test/battle_trial.mjs
import assert from "node:assert/strict";

globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const memory = () => {
  const store = new Map();
  return { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
};
globalThis.localStorage ||= memory();

const M = await import("../js/daily/battle-trial.js");

// 試作の入り切り（URL で入れて、この端末に覚える）
{
  assert.equal(M.battleTrialOn("?battle=1", null), true, "保存を使えなくても URL で入れる");
  const storage = memory();
  assert.equal(M.battleTrialOn("", storage), false, "何もしなければ出ない");
  assert.equal(M.battleTrialOn("?look=vertical&battle=1", storage), true);
  assert.equal(M.battleTrialOn("?look=vertical", storage), true, "一度入れたら覚えている");
  assert.equal(M.battleTrialOn("?battle=0", storage), false);
  assert.equal(M.battleTrialOn("", storage), false, "切ったら出ない");
}

const save = ({ chapter = 1, day = 8, flags = {}, visits = {} } = {}) => ({ chapter, day, flags, visits });
const pin = (id, extra = {}) => ({ id, people: [{ name: { naru: "なる", adam: "アダム", minto: "みんと", ch2_ageha: "あげは" }[id] || "？？？", role: "owner" }], ...extra });
const entry = (s, p, storage = memory()) => M.battleEntry(s, p, { on: true, storage });

// 試作を切っていれば、どの店にも出ない
assert.equal(M.battleEntry(save(), pin("naru"), { on: false, storage: memory() }), null);

// 第1章: DAY7 のなる戦（#1089）より前は、バトルという遊びを知らないので出ない
assert.equal(entry(save({ day: 6 }), pin("naru")), null, "DAY6 はまだ");
assert.equal(entry(save({ day: 7 }), pin("naru")), null, "DAY7 の講評を読む前はまだ");
assert.equal(entry(save({ day: 7, flags: { _ch1_mid: { naruMatch: true, feedbackRead: true } } }), pin("naru"))?.enabled, true, "DAY7 の講評を読んだら解禁");
assert.equal(entry(save({ day: 8 }), pin("naru"))?.enabled, true, "DAY8 以降は解禁（旧版の中間準備の保存も）");

// なる以外は、店に客として一度行ってから
assert.equal(entry(save(), pin("adam")), null, "EDEN に行く前は出ない");
assert.equal(entry(save({ day: 5, visits: { adam: 1 } }), pin("adam")), null, "行っていても DAY7 より前は出ない");
const adam = entry(save({ visits: { adam: 1 } }), pin("adam"));
assert.deepEqual({ charId: adam.charId, name: adam.name, enabled: adam.enabled, fresh: adam.fresh }, { charId: "adam", name: "アダム", enabled: true, fresh: true });
assert.equal(entry(save({ chapter: 2, day: 16, visits: { ageha: 1 } }), pin("ch2_ageha"))?.charId, "ageha", "第2章の柚ヶ谷の店も");
assert.equal(entry(save(), pin("naru", { people: [{ role: "guest", name: "みんと" }] })).name, "", "居合わせた人を対戦相手として表示しない");
assert.equal(M.BATTLE_SHOPS.ch2_rei, "kuraudo", "クラウドの店のピンは ch2_rei");

// ライバルの店でなければ出ない・まだ地図で開いていない店にも出ない
assert.equal(entry(save(), { id: "tonari", people: [] }), null);
assert.equal(entry(save(), pin("naru", { locked: true })), null);

// 押せない日は、理由を一言
const closed = entry(save({ day: 10 }), pin("naru", { closed: true, status: "本日定休日", people: [] }));
assert.deepEqual({ enabled: closed.enabled, reason: closed.reason, name: closed.name }, { enabled: false, reason: "本日定休日", name: "" });
const distant = entry(save({ chapter: 2, day: 20, flags: { _ch2_taste_distant: true } }), pin("naru"));
assert.deepEqual({ enabled: distant.enabled, reason: distant.reason }, { enabled: false, reason: "今の舌じゃ、勝負にならない" }, "味覚不調の間は挑めない");

// NEW の印は、一度押したら消える（保存は変えない）
{
  const storage = memory();
  const s = save();
  const before = JSON.stringify(s);
  assert.equal(entry(s, pin("naru"), storage).fresh, true);
  M.markBattleSeen("naru", storage);
  M.markBattleSeen("naru", storage);
  assert.equal(entry(s, pin("naru"), storage).fresh, false);
  assert.equal(entry(save({ visits: { minto: 1 } }), pin("minto"), storage).fresh, true, "ほかの店の NEW は残る");
  assert.equal(JSON.stringify(s), before, "保存は読むだけ");
}

console.log("battle_trial: ok");
