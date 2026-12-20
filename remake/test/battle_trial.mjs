// ライバルとの1対1のバトルの、地図の入口の試作（Issue #5161・daily/battle-trial.js）を、ブラウザ無しで確かめる。
// ?battle=1 の時だけ出ること・解禁の条件（店での約束と中間準備の講評）・押せない日の理由・NEW の印。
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

// 入り切り（本体入りで通常は出す。URL で切って、この端末に覚える）
{
  assert.equal(M.battleTrialOn("?battle=0", null), false, "保存を使えなくても URL で切れる");
  const storage = memory();
  assert.equal(M.battleTrialOn("", storage), true, "何もしなければ出る");
  assert.equal(M.battleTrialOn("?battle=0", storage), false);
  assert.equal(M.battleTrialOn("?look=vertical", storage), false, "切ったら覚えている");
  assert.equal(M.battleTrialOn("?look=vertical&battle=1", storage), true);
  assert.equal(M.battleTrialOn("", storage), true, "入れ直したら覚えている");
}

const core = await import("../js/core/state.js");
const { chapterThreeScenes } = await import("../js/chapters/ch3-scenes.js");
const introduced = { _ch1_mid: { naruMatch: true, feedbackRead: true } };
const save = ({ chapter = 1, day = 8, flags = introduced, promised = ["naru"] } = {}) => ({
  chapter, day, flags: { ...flags, _battle_promises: Object.fromEntries(promised.map(id => [id, true])) },
});
const pin = (id, extra = {}) => ({ id, people: [{ name: { naru: "なる", adam: "アダム", minto: "みんと", ch2_ageha: "あげは" }[id] || "？？？", role: "owner" }], ...extra });
const entry = (s, p, storage = memory()) => M.battleEntry(s, p, { on: true, storage });

// 入口を切っていれば、どの店にも出ない
assert.equal(M.battleEntry(save(), pin("naru"), { on: false, storage: memory() }), null);

// 約束と講評はどちらが先でもよい。中間準備を延期した場合は日付だけでは開かない。
for (const day of [6, 7, 8, 12]) {
  assert.equal(entry(save({ day, flags: {} }), pin("naru")), null);
  assert.equal(entry(save({ day, flags: { _ch1_mid: { naruMatch: true, practiceDone: true } } }), pin("naru")), null);
  assert.equal(entry(save({ day, flags: {}, promised: ["adam"] }), pin("adam")), null);
}
assert(entry(save({ day: 7 }), pin("naru")).enabled);
assert(entry(save({ flags: { _ev_midcheck: true } }), pin("naru")).enabled, "旧版の中間準備を完了");
const noPromises = { ...save({ promised: [] }), visits: { naru: 8, adam: 1 }, affinity: { naru: 66, adam: 20 } };
assert.equal(entry(noPromises, pin("naru")), null, "本編の対戦だけでは店の約束にならない");
assert.equal(entry(noPromises, pin("adam")), null, "訪問数・♥だけでは解放しない");
assert.equal(entry(save({ chapter: 2, promised: ["ageha"] }), pin("ch2_rei")), null);
for (const id of ["ayatori", "steve", "volk", "sheikh", "master_hookah", "dr_charcoal"]) {
  const rival = pin("encounter", { people: [{ role: "guest", id, name: id }] });
  const s = save({ chapter: 5 });
  assert.equal(entry(s, rival), null);
  s.met = { [id]: true };
  assert.equal(entry(s, rival).charId, id);
  assert.equal(entry(s, rival).enabled, true);
  assert.equal(entry(s, { ...rival, people: [] }), null);
}
// 太陽は FESTA・中庭とも話し相手。過去に対戦した保存でも VS を出さない。
for (const [chapter, spot] of [[4, "ch4_dubai_festa"], [5, "ch5_dubai_taiyo"]]) {
  const s = save({ chapter, promised: ["da_silva"] });
  const taiyo = { role: "guest", id: "da_silva", name: "太陽" };
  s.met = { da_silva: true, sheikh: true };
  s.flags._battle_chapter_wins = { da_silva: 4 };
  assert.equal(entry(s, pin(spot, { people: [taiyo] })), null);
  assert.equal(M.battleUnlocked(s, "da_silva"), false);
  assert.equal(M.battleBeatenThisChapter(s, "da_silva"), false);
  assert.equal(entry(s, pin(spot, { people: [taiyo, { id: "sheikh" }] })).charId, "sheikh");
}
const adam = entry(save({ promised: ["adam"] }), pin("adam"));
assert.deepEqual({ charId: adam.charId, name: adam.name, enabled: adam.enabled, fresh: adam.fresh }, { charId: "adam", name: "アダム", enabled: true, fresh: true });
assert.equal(entry(save({ chapter: 2, day: 16, flags: {}, promised: ["ageha"] }), pin("ch2_ageha"))?.charId, "ageha");

// 延期の無かった古い進行だけ、DAY8以降を救済。中間準備や約束の既読は作らない。
for (const schema of [11, 12, core.SCHEMA]) {
  const old = { ...core.newState(), schema, day: 8, chapter: 1, flags: {} };
  localStorage.setItem(core.SAVE_KEY, JSON.stringify(old));
  const loaded = core.load();
  assert.equal(M.battleIntroduced(loaded), schema === 11);
  assert.equal(loaded.flags._ev_midcheck, undefined);
  assert.equal(entry(loaded, pin("naru")), null);
  core.save();
  assert.equal(M.battleIntroduced(core.load()), schema === 11);
}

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

for (const routeVersion of [1, 3]) {
  const s = save({ chapter: 3, flags: { _ch2_taste_distant: true, _ch3_intro: { routeVersion } } });
  s.flags._ch3_intro.stage = chapterThreeScenes(s).findIndex(scene => scene.id === "ch3_taste_return");
  assert.equal(entry(s, pin("naru")).enabled, false);
  s.flags._ch3_intro.stage++;
  assert.equal(entry(s, pin("naru")).enabled, true);
  s.chapter = 4;
  const shut = entry(s, pin("naru", { off: true, status: "本日臨時休業" }));
  assert.equal(shut.enabled, false);
  assert.equal(shut.reason, "本日臨時休業");
}

// 勝つと、その章ではその相手に再挑戦できない（第5章は消費しない）
{
  const beaten = save({ flags: { ...introduced, _battle_chapter_wins: { naru: 1 } } });
  const locked = entry(beaten, pin("naru"));
  assert.deepEqual({ enabled: locked.enabled, reason: locked.reason }, { enabled: false, reason: "この章では勝負済み" });
  assert.equal(M.battleBeatenThisChapter(beaten, "naru"), true);
  assert.equal(M.battleBeatenThisChapter({ ...beaten, chapter: 2 }, "naru"), false, "次の章ではまた挑める");
  const ch5 = save({ chapter: 5, flags: { ...introduced, _battle_chapter_wins: { naru: 5 } } });
  assert.equal(M.battleBeatenThisChapter(ch5, "naru"), false, "第5章は勝っても消費しない");
  assert.equal(entry(ch5, pin("naru")).enabled, true);
  assert.equal(entry(save({ flags: { ...introduced, _battle_chapter_wins: { adam: 1 } }, promised: ["naru", "adam"] }), pin("naru")).enabled, true, "ほかの相手の勝利は響かない");
}

// NEW の印は、一度押したら消える（保存は変えない）
{
  const storage = memory();
  const s = save();
  const before = JSON.stringify(s);
  assert.equal(entry(s, pin("naru"), storage).fresh, true);
  M.markBattleSeen("naru", storage);
  M.markBattleSeen("naru", storage);
  assert.equal(entry(s, pin("naru"), storage).fresh, false);
  assert.equal(entry(save({ promised: ["minto"] }), pin("minto"), storage).fresh, true, "ほかの店の NEW は残る");
  assert.equal(JSON.stringify(s), before, "保存は読むだけ");
}

console.log("battle_trial: ok");
