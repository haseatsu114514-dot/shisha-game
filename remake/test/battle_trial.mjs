// ライバルとの1対1のバトルの地図の入口（Issue #5161・daily/battle-trial.js）を、ブラウザ無しで確かめる。
// 解禁の条件・複数の相手・入店と独立した受付・押せない日の理由・NEW の印。
// 実際の札のボタンは縦画面の地図（looks/vertical/map.js）。
// node remake/test/battle_trial.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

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
for (const [id, chapter] of Object.entries({ ayatori: 3, steve: 3, volk: 3, sheikh: 5, master_hookah: 4, da_silva: 4 })) {
  const rival = pin("encounter", { people: [{ role: "guest", id, name: id }] });
  const s = { ...save({ chapter }), affinity: { [id]: 20 } };
  assert.equal(entry(s, rival), null);
  s.met = { [id]: true };
  assert.equal(entry({ ...s, chapter: chapter - 1 }, rival), null, "面識があっても先の章の対戦はまだ出さない");
  assert.equal(entry({ ...s, affinity: { [id]: 19 } }, rival), null, "顔合わせだけでは誘わない");
  const old = { ...s, affinity: {}, flags: { _battle_wins: { [id]: true } } };
  assert(entry(old, rival).needsPromise, "旧版で対戦済みの人は好感度を待たずに誘える。約束は読んでから");
  assert.equal(entry({ ...old, chapter: chapter - 1 }, rival), null);
  assert.equal(entry(s, rival).charId, id);
  assert.equal(entry(s, rival).enabled, true);
  assert.equal(entry(s, rival).needsPromise, true);
  assert.equal(s.flags._battle_promises[id], undefined, "地図を見ただけでは約束を記録しない");
  s.flags._battle_promises[id] = true;
  assert.equal(entry(s, rival).needsPromise, false, "約束済みなら直ちに再戦できる");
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

// ライバルの店でなければ出ない・まだ地図で開いていない店にも出ない
assert.equal(entry(save(), { id: "tonari", people: [] }), null);
assert.equal(entry(save(), pin("naru", { locked: true })), null);

// 先に在店している一人が、挑める別の一人を上書きしない。勝利記録も別々。
{
  const s = { ...save({ chapter: 3 }), met: { steve: true, ayatori: true }, affinity: { steve: 20, ayatori: 33 } };
  const p = pin("ch3_tokyo_enmaku", { people: [
    { role: "owner", id: "ayatori", name: "綾取" }, { role: "guest", id: "steve", name: "スティーブ" },
  ] });
  assert.deepEqual(M.battleEntries(s, p).map(v => v.charId), ["ayatori", "steve"]);
  s.flags._battle_chapter_wins = { ayatori: 3 };
  assert.equal(entry(s, p).charId, "steve");
  assert.deepEqual(M.battleEntries(s, p).map(v => v.enabled), [false, true]);
  const host = save({ chapter: 2, promised: ["minto", "ageha"] });
  host.met = { ageha: true };
  const guests = pin("minto");
  guests.people.push({ role: "guest", id: "ageha", name: "あげは" });
  assert.deepEqual(M.battleEntries(host, guests).map(v => v.charId), ["minto", "ageha"]);
}

// 実際の地図が参照する在店・開店判定で確かめる。博士の記録と王煙楼は相席抽選のない日にも選べる。
{
  const { DB, realName } = await import("../js/core/data.js");
  const cast = JSON.parse(fs.readFileSync(new URL("../../data/characters.json", import.meta.url)));
  DB.characters = Object.fromEntries(cast.map(c => [c.id, c]));
  const { spotPeople } = await import("../js/daily/spot-people.js");
  const { spotById } = await import("../js/daily/spots.js");
  const { spotAvailability } = await import("../js/daily/spot-access.js");
  const { destinationType } = await import("../js/daily/map.js");
  const { chapterFiveHomeSpots, chapterFiveCitySpots, chapterFiveTokyoSpots, chapterFiveDubaiSpots } = await import("../js/chapters/ch5-daily.js");
  const { BATTLE_ROSTER } = await import("../js/core/battle-roster.js");
  const s = core.newGame();
  Object.assign(s, { day: 8, phase: "daily", slot: 0, money: 0 });
  Object.assign(s.flags, introduced, { _battle_promises: { naru: true } });
  Object.assign(s.met, { naru: true, dr_charcoal: true, master_hookah: true, sheikh: true });
  localStorage.setItem("suien_roamers", "off");
  const naru = spotById("naru");
  const checkAccess = () => entry(s, {
    id: naru.id, people: spotPeople(naru), off: !spotAvailability(naru).ok,
    battleBlocked: !spotAvailability(naru, { battle: true }).ok,
  });
  assert.equal(spotAvailability(naru).tag, "お金が足りない");
  assert.equal(checkAccess().enabled, true);
  s.visitedDay.naru = s.day;
  assert.equal(spotAvailability(naru).tag, "今日はもう行った");
  assert.equal(checkAccess().enabled, true);
  assert.equal(spotAvailability(naru, { battle: true, visitBlock: () => ({ ok: false }) }).ok, false);
  s.day = 10;
  assert.equal(checkAccess().enabled, false, "定休日には挑めない");
  assert.equal(checkAccess().name, "なる", "定休日で在店表示がなくても対戦相手の名前を出す");
  for (const chapter of [1, 2, 3, 4]) {
    s.chapter = chapter;
    const p = pin("naru", { people: [{ role: "guest", id: "dr_charcoal", name: "チャコール博士" }] });
    assert.deepEqual(M.battleEntries(s, p).map(v => v.charId), ["naru"], "博士の相席を対戦にしない");
  }
  Object.assign(s, { chapter: 5, day: 99 });
  const category = spot => destinationType(spot, false, true);
  const at = spot => entry(s, { id: spot.id, category: category(spot), people: spotPeople(spot) });
  const tonari = chapterFiveHomeSpots().find(v => v.id === "tonari");
  assert.equal(category(tonari), "shisha");
  const doctor = at(tonari);
  assert.equal(doctor.charId, "dr_charcoal");
  assert.equal(doctor.name, "チャコール博士");
  assert(doctor.enabled && doctor.needsPromise);
  s.flags._ch2_region = "tokyo";
  s.affinity.sheikh = 66;
  const airport = chapterFiveTokyoSpots().find(v => v.id === "ch5_to_dubai");
  assert.equal(category(airport), "flight");
  assert.equal(spotPeople(airport)[0].id, "sheikh");
  assert.equal(at(airport), null, "東京から渡航前に屋敷のシェイクとは戦えない");
  s.flags._ch2_region = "dubai";
  const dubai = chapterFiveDubaiSpots();
  assert.equal(at(dubai.find(v => v.id === "ch5_dubai_sheikh")).charId, "sheikh");
  const alley = dubai.find(v => v.id === "ch5_dubai_alley");
  assert.equal(category(alley), "shisha");
  const wang = at(alley);
  assert.equal(wang.charId, "master_hookah");
  assert.equal(wang.name, "王煙楼");
  assert(wang.enabled && wang.needsPromise);
  const together = { id: alley.id, people: [{ id: "master_hookah", role: "guest", name: wang.name }] };
  assert.equal(M.battleEntries(s, together).length, 1);
  delete s.met.master_hookah;
  delete s.met.dr_charcoal;
  s.flags._ch4 = { read: { ch4_wang_reception: true } };
  s.flags._ch5 = { read: { ch5_opening: true } };
  assert.equal(at(alley).charId, "master_hookah");
  assert.equal(at(tonari).charId, "dr_charcoal");

  // 帰国後の各地域で、在店の抽選に頼らず全員と勝負できる。1週間の営業時間を調べる。
  for (const id of BATTLE_ROSTER) {
    s.met[id] = true;
    if (id !== "dr_charcoal") s.affinity[id] = 20;
  }
  for (const id of Object.values(M.BATTLE_SHOPS)) s.flags._battle_promises[id] = true;
  const found = new Set();
  const regions = { home: chapterFiveHomeSpots, widehanga: chapterFiveCitySpots, tokyo: chapterFiveTokyoSpots, dubai: chapterFiveDubaiSpots };
  for (const [region, spots] of Object.entries(regions)) {
    s.flags._ch2_region = region;
    for (s.day = 99; s.day < 106; s.day++) for (s.slot = 0; s.slot < 2; s.slot++) {
      for (const spot of spots()) {
        if (!spotAvailability(spot, { battle: true }).ok) continue;
        const e = at(spot);
        if (e?.enabled) {
          assert.equal(e.name, realName(e.charId));
          found.add(e.charId);
        }
      }
    }
  }
  assert.deepEqual(found, new Set(BATTLE_ROSTER));
  localStorage.removeItem("suien_roamers");
}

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
