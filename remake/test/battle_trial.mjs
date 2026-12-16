// ライバル戦の地図の入口（通常表示・端末ごとの切替・約束と講評・押せない日の理由・NEW の印）。
// 実際の札のボタンは縦画面の地図（looks/vertical/map.js）。
// node remake/test/battle_trial.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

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
for (const id of ["ayatori", "steve", "volk", "sheikh", "master_hookah", "da_silva", "dr_charcoal"]) {
  const rival = pin("encounter", { people: [{ role: "guest", id, name: id }] });
  const s = save({ chapter: 5 });
  assert.equal(entry(s, rival), null);
  s.met = { [id]: true };
  assert.equal(entry(s, rival).charId, id);
  assert.equal(entry(s, rival).enabled, true);
  assert.equal(entry(s, { ...rival, people: [] }), null);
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
const promises = Object.fromEntries(JSON.parse(readFileSync(new URL("../../data/dialogue/ch1_bonds.json", import.meta.url))).dialogues
  .filter(scene => scene.dialogue_id?.startsWith("battle_promise_")).map(scene => [scene.dialogue_id, scene]));
for (const [spotId, who] of Object.entries({
  ch3_tokyo_enmaku: "ayatori", ch3_tokyo_steve: "steve", ch3_tokyo_volk: "volk",
  ch4_dubai_festa: "da_silva", ch4_dubai_longlong: "master_hookah",
  ch5_tokyo_saku: "ayatori", ch5_tokyo_steve: "steve", ch5_tokyo_volk: "volk",
  ch5_dubai_sheikh: "sheikh", ch5_dubai_taiyo: "da_silva", ch5_dubai_longlong: "master_hookah",
  ch5_doctor_lab: "dr_charcoal",
})) assert.equal(M.BATTLE_SHOPS[spotId], who, `${spotId} の入口`);
{
  const stage = { chapter: 3, flags: { _battle_visit_talks: { ch3_tokyo_enmaku: 1 } } };
  assert.equal(M.battlePromiseAtVisit(stage, "ch3_tokyo_enmaku", 1, promises), null, "♥だけでは誘わない");
  assert.equal(M.battlePromiseAtVisit({ ...stage, flags: {} }, "ch3_tokyo_enmaku", 2, promises), null, "店の固有会話が必要");
  assert.equal(M.battlePromiseAtVisit(stage, "ch3_tokyo_enmaku", 2, promises)?.charId, "ayatori");
  const old = { chapter: 3, flags: { _ch3_outings: { mukai_steve: 3 } } };
  assert.equal(M.battlePromiseAtVisit(old, "ch3_tokyo_steve", 2, promises), null, "mukaiでの接客は別");
  old.flags._ch3_outings.steve_timer = 1;
  assert.equal(M.battlePromiseAtVisit(old, "ch3_tokyo_steve", 2, promises)?.charId, "steve");
  const sheikh = { chapter: 5, flags: { _battle_visit_talks: { ch5_dubai_sheikh: 1 } } };
  assert.equal(M.battlePromiseAtVisit(sheikh, "ch5_dubai_sheikh", 2, promises), null, "三度目の邂逅前は誘わない");
  sheikh.flags._ch4 = { read: { ch4_stranger_third: true } };
  assert.equal(M.battlePromiseAtVisit(sheikh, "ch5_dubai_sheikh", 2, promises)?.charId, "sheikh");
  const doctor = { chapter: 5, flags: { _ch5: { read: { ch5_opening: true } } } };
  assert.equal(M.battleUnlocked(doctor, "dr_charcoal"), true, "挑戦状で博士のVSを解放");
  assert.equal(entry(doctor, pin("ch5_doctor_lab"))?.charId, "dr_charcoal");
  assert.equal(M.battlePromiseAtVisit(doctor, "ch5_doctor_lab", 5, promises), null, "博士は♥を条件にしない");
  const daily = await import("../js/chapters/ch5-daily.js");
  const s = core.newGame();
  Object.assign(s, { chapter: 5, phase: "daily", day: 60 });
  s.flags._ch5 = { part: "free", startDay: 60, read: {} };
  const lab = () => daily.chapterFiveHomeSpots().find(spot => spot.id === "ch5_doctor_lab");
  assert.equal(lab(), undefined, "挑戦状の前に博士の札は出ない");
  s.flags._ch5.read.ch5_opening = true;
  assert.equal(entry(s, lab())?.enabled, true);
  assert.equal(s.flags._ch5_match_scheduled, undefined, "決戦日は決めない");
}

// ライバルの店でなければ出ない・まだ地図で開いていない店にも出ない
assert.equal(entry(save(), { id: "tonari", people: [] }), null);
assert.equal(entry(save(), pin("naru", { locked: true })), null);
assert.equal(entry(save(), pin("naru", { guide: true })), null, "配達案内中には対戦に入らない");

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
