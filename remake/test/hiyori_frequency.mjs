// Run the production encounter path over multiple save seeds and shop visits.
// node --experimental-vm-modules remake/test/hiyori_frequency.mjs
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
const root = new URL("../../", import.meta.url);
const hiyori = JSON.parse(await fs.readFile(new URL("data/dialogue/hiyori.json", root), "utf8"));
const DB = { hiyori, dialogues: Object.fromEntries(hiyori.dialogues.map(d => [d.dialogue_id, d])) };
const state = {}, played = [];
let saves = 0;
const context = vm.createContext({ Math, Set, Promise, console });
const mocks = {
  "core/data.js": { DB },
  "core/state.js": { state, save: () => saves++ },
  "core/stats.js": { AFFINITY_RANK_PTS: [0, 9, 20, 33, 48, 66], setStoryAffinityCap() {}, releaseStoryAffinity: () => 0, affinityGateWaiting: () => false, gainAffinity: (id, n) => { state.affinity[id] = (state.affinity[id] || 0) + n; }, affinityLevel: () => 3, ensureAffinityLevel: (id, level) => { const target = [0, 9, 20, 33, 48, 66][level]; if (!id || !Number.isInteger(level) || !(target > 0) || state.lovers.includes(id)) return 0; const before = state.affinity[id] || 0; state.affinity[id] = Math.max(before, target); return state.affinity[id] - before; }, releaseHiyoriAffinity: () => {}, addMoney() {}, addStamina() {} },
  "vn/engine.js": { play: async id => played.push(id), isPlaying: () => false },
  "daily/bonds.js": { afterStory: async () => {}, hiyoriQuestionReady: () => false, playHiyoriQuestion: async () => false, finaleAtVisit: () => false, playFinale: async () => false },
  "daily/spots.js": { allSpots: () => shops, isClosed: spot => spot.closedOn === state.day % 7, isUnlocked: spot => !spot.locked, shortNormalVisit: () => false },
  "daily/spot-hours.js": { rioUnavailable: () => state.slot === 1 ? "" : "夜から" },
  "daily/hiyori-axe.js": { hiyoriAxeAffordable: () => false, playHiyoriAxeSequence: async () => false, axeThrowExposed: () => false },
};
const modules = new Map();
async function load(name) {
  if (modules.has(name)) return modules.get(name);
  const mod = mocks[name]
    ? new vm.SyntheticModule(Object.keys(mocks[name]), function () {
      for (const [key, value] of Object.entries(mocks[name])) this.setExport(key, value);
    }, { context, identifier: name })
    : new vm.SourceTextModule(await fs.readFile(new URL(`remake/js/${name}`, root), "utf8"), { context, identifier: name });
  modules.set(name, mod);
  await mod.link(specifier => load(new URL(specifier, `https://test/${name}`).pathname.slice(1)));
  return mod;
}
const mod = await load("daily/hiyori.js"); await mod.evaluate();
const { visitHiyoriAtShop, meetHiyoriAtTonari, playHiyoriEvent, hiyoriShopLocation, hiyoriShopEncounterDue } = mod.namespace;
const shops = [{ id: "naru", kind: "rival" }, { id: "adam", kind: "rival" },
  { id: "minto", kind: "rival" }, { id: "shop", kind: "shop" }, { id: "c_station", kind: "spot" }];
function reset(seed = 0, flags = { _hiyori_meeting_done: true, _hiyori_sumi_message_done: true,
  _hiyori_message_delivered: true, _hiyori_cracks_done: true, _hiyori_clockout_done: true }) {
  Object.keys(state).forEach(k => delete state[k]);
  Object.assign(state, { seed, chapter: 1, day: 1, slot: 1, flags: { ...flags },
    contacts: [], met: { hiyori: true }, story: {}, affinity: {}, lovers: [], finales: {}, loveLevel: {} });
  played.length = 0; saves = 0;
}
// A single shop per time slot; first meetings cover all eligible shops over save seeds.
const firstLocations = new Set();
for (let seed = 0; seed < 500; seed++) {
  reset(seed, {}); state.slot = 1;
  const before = JSON.stringify(state), location = hiyoriShopLocation();
  assert(location); firstLocations.add(location);
  assert.equal(shops.filter(hiyoriShopEncounterDue).length, 1);
  assert.equal(JSON.stringify(state), before); assert.equal(saves, 0);
  const other = shops.find(s => s.id !== location);
  assert(!await visitHiyoriAtShop(other));
  assert(await visitHiyoriAtShop(shops.find(s => s.id === location)));
  assert.equal(state.flags._hiyori_meeting_shop, location);
  assert.equal(hiyoriShopLocation(), null);
  state.day++; assert.equal(hiyoriShopLocation(), null, "Report must precede relay");
  assert(await meetHiyoriAtTonari());
}
const eligibleShops = shops.filter(s => s.id !== "shop");
assert.deepEqual([...firstLocations].sort(), eligibleShops.map(s => s.id).sort());
assert(!firstLocations.has("shop"), "Dr.fookah showroom must never be chosen for first meeting");
// Night-only first encounter, with one guaranteed opportunity in each pair of nights.
const firstNights = new Set(), newGameLocations = new Set();
for (let seed = 0; seed < 200; seed++) {
  reset(seed, { _axe_bar_rumor_done: true });
  Object.assign(state, { phase: "daily", day: 5, met: {} });
  assert.equal(hiyoriShopLocation(), null, "No formal meeting before the sighting");
  Object.assign(state.flags, { _axe_bar_sighting_done: true, _axe_bar_sighting_day: 5, _axe_bar_sighting_chapter: 1 });
  assert.equal(hiyoriShopLocation(), null, "No formal meeting on the same day as the sighting");
  const schedule = [];
  for (const day of [6, 7, 8, 9]) {
    Object.assign(state, { day, slot: 0 });
    assert.equal(hiyoriShopLocation(), null);
    state.slot = 1;
    schedule.push(hiyoriShopLocation());
  }
  const [first, retry] = [schedule.slice(0, 2), schedule.slice(2)];
  assert.equal(first.filter(Boolean).length, 1);
  assert.equal(retry.filter(Boolean).length, 1);
  const offset = first.findIndex(Boolean);
  firstNights.add(6 + offset);
  newGameLocations.add(first[offset]);
  Object.assign(state, { day: 8 + offset, chapter: 2, slot: 1 });
  const before = JSON.stringify(state), location = hiyoriShopLocation();
  assert(location && location !== "shop", "A missed first meeting remains available in Chapter 2");
  assert.equal(shops.filter(hiyoriShopEncounterDue).length, 1);
  assert.equal(JSON.stringify(state), before);
  Object.assign(state, JSON.parse(before));
  assert.equal(hiyoriShopLocation(), location, "Reload preserves the night and shop");
  assert.equal(saves, 0);
  const shop = shops.find(s => s.id === location);
  state.slot = 0;
  assert(!await visitHiyoriAtShop(shop, { scheduledSpot: location }));
  state.slot = 1;
  assert(await visitHiyoriAtShop(shop));
  assert.equal(state.flags._hiyori_meeting_shop, location);
  assert.equal(hiyoriShopLocation(), null);
}
assert.deepEqual([...firstNights].sort(), [6, 7]);
assert.deepEqual([...newGameLocations].sort(), eligibleShops.map(s => s.id).sort());

let encounters = 0, absent = 0;
for (let seed = 0; seed < 100; seed++) {
  reset(seed);
  for (let day = 1; day <= 14; day++) for (let slot = 0; slot < 2; slot++) {
    Object.assign(state, { day, slot });
    const before = JSON.stringify(state), location = hiyoriShopLocation();
    assert.equal(hiyoriShopLocation(), location);
    if (slot === 0) assert.equal(location, null, "Repeat encounters are also night-only");
    assert.equal(JSON.stringify(state), before);
    assert(shops.filter(hiyoriShopEncounterDue).length <= 1);
    if (!location) { absent++; continue; }
    assert.notEqual(location, "shop", "Showroom must never be chosen during relay/cracks/repeat");
    const other = shops.find(s => s.id !== location);
    assert(!await visitHiyoriAtShop(other));
    assert(await visitHiyoriAtShop(shops.find(s => s.id === location)));
    encounters++;
    const saved = JSON.stringify(state), savedCount = saves;
    assert(!await visitHiyoriAtShop(other));
    assert.equal(hiyoriShopLocation(), null); assert.equal(JSON.stringify(state), saved);
    assert.equal(saves, savedCount);
  }
}
assert(encounters > 500 && absent > 500, "Both encounter and absent slots must be exercised");
// A store action may change meeting/unlock/consultation state; keep the entry-time schedule.
reset(131, {}); state.slot = 1;
const planned = hiyoriShopLocation();
shops.find(s => s.id === planned).locked = true;
assert(await visitHiyoriAtShop(shops.find(s => s.id === planned), { scheduledSpot: planned }));
delete shops.find(s => s.id === planned).locked;
// Closure, locks, showroom ineligibility and accepted invitations override spontaneous appearances.
reset(131, {}); state.slot = 1;
const scheduled = shops.find(s => s.id === hiyoriShopLocation());
scheduled.locked = true; assert.notEqual(hiyoriShopLocation(), scheduled.id); delete scheduled.locked;
scheduled.closedOn = state.day % 7; assert.notEqual(hiyoriShopLocation(), scheduled.id); delete scheduled.closedOn;
state.visitedDay = { [scheduled.id]: state.day }; assert.notEqual(hiyoriShopLocation(), scheduled.id); state.visitedDay = {};
state.slot = 0; assert.equal(hiyoriShopLocation(), null);
state.slot = 1; assert.notEqual(hiyoriShopLocation(), "shop");
assert(!mod.namespace.hiyoriShopEligible({ id: "shop", kind: "shop" }));
assert(!await visitHiyoriAtShop({ id: "shop", kind: "shop" }, { scheduledSpot: "shop" }));
state.pendingInvite = { sender: "hiyori", event: "__hiyori_shop__", day: state.day };
assert.equal(hiyoriShopLocation(), null); delete state.pendingInvite;
state.chapter = 3; assert.equal(hiyoriShopLocation(), null);
// Follow the displayed schedule to the actual relay and cracks; no read/reward injection.
reset(131, { _hiyori_meeting_done: true, _hiyori_sumi_message_done: true });
for (let day = 1; day <= 14 && !state.flags._hiyori_cracks_done; day++) {
  state.day = day; const id = hiyoriShopLocation();
  if (id) await visitHiyoriAtShop(shops.find(s => s.id === id));
}
assert(state.flags._hiyori_message_delivered && state.flags._hiyori_cracks_done);
assert(await playHiyoriEvent("tonari_return"));
const reward = state.affinity.hiyori; assert(!await playHiyoriEvent("tonari_return"));
assert.equal(state.affinity.hiyori, reward);
assert(await meetHiyoriAtTonari()); assert(state.flags._hiyori_tonari_followup_done);
assert.equal(hiyoriShopLocation(), null, "The next tonari meeting must not also appear at another shop");
assert(!state.flags._hiyori_real_self_known);
// RMC06: 第5章も、tonariでの再会より前なら第1・2章と同じ道筋で進む。スミさんの話はtonariの「スミさんと話す」
// （chapters/ch5-shops.js）が読み、その後は地元の夜の店で相席する。出会い・東京にいる間・再会の後は、ここでは出さない。
reset(131, { _hiyori_meeting_done: true });
state.chapter = 5;
const { hiyoriChapterFiveSumiTalkDue, hiyoriChapterFiveShopsOpen, setHiyoriChapterFiveShops } = mod.namespace;
// 第5章の地元の地図に出ている店（chapters/ch5-daily.js が登録する）。会っていない人の店（ここでは minto）は地図に無い
setHiyoriChapterFiveShops(() => shops.filter(s => s.id !== "minto"));
const hiyoriEventStatusOf = (await load("core/hiyori-route.js")).namespace.hiyoriEventStatus;
assert.equal(hiyoriShopLocation(), null, "Chapter 5 seats wait for Sumi's talk");
assert(hiyoriChapterFiveSumiTalkDue() && hiyoriChapterFiveShopsOpen());
assert(!await meetHiyoriAtTonari(), "Chapter 5 tonari visits leave Sumi's talk to the tonari menu");
assert(await playHiyoriEvent("sumi_message"));
assert(!hiyoriChapterFiveSumiTalkDue());
for (let day = 1; day <= 30 && !state.flags._hiyori_clockout_done; day++) {
  state.day = day; const id = hiyoriShopLocation();
  assert.equal(hiyoriShopLocation(), id, "the night and shop do not change on re-read");
  if (id) {
    assert(!["shop", "minto"].includes(id), "only seatable shops on the Chapter 5 map");
    assert(await visitHiyoriAtShop(shops.find(s => s.id === id)));
  }
}
assert.deepEqual(played.slice(0, 4), ["hiyori_sumi_message", "hiyori_shop_message", "hiyori_cracks", "hiyori_clockout"],
  "relay, cracks and clockout continue in Chapter 5 in the Chapter 1-2 order");
let seatNight = null;
for (let day = 31; day < 90 && !seatNight; day++) { state.day = day; if (hiyoriShopLocation()) seatNight = day; }
assert(seatNight, "ordinary seats continue until the reunion");
state.slot = 0; assert.equal(hiyoriShopLocation(), null, "Chapter 5 seats are night-only"); state.slot = 1;
state.flags._ch2_region = "tokyo"; assert.equal(hiyoriShopLocation(), null, "not while staying in Tokyo");
state.flags._ch2_region = "home"; assert(hiyoriShopLocation());
state.met = {}; assert.equal(hiyoriShopLocation(), null, "no first meeting in Chapter 5"); state.met = { hiyori: true };
assert.equal(hiyoriEventStatusOf("tonari_return"), "ready", "the reunion invitation can arrive in Chapter 5");
assert(await playHiyoriEvent("tonari_return"));
assert.equal(hiyoriShopLocation(), null, "after the reunion, the night tonari seat (RMC04) and roamers take over");
assert(!hiyoriChapterFiveShopsOpen());
// #1434 決定B: feelings_spoken は第1〜3・5章で仕事の相談の読了後・恋人・絆Lv2の時だけ。デート後の入口（calendar.js）から一度だけ。
reset(7, { _hiyori_work_talk_done: true });
assert(!await playHiyoriEvent("feelings_spoken"), "not before becoming lovers");
state.lovers = ["hiyori"]; state.loveLevel = { hiyori: 1 };
assert(!await playHiyoriEvent("feelings_spoken"), "bond Lv2 is required");
state.loveLevel.hiyori = 2; state.chapter = 4;
assert(!await playHiyoriEvent("feelings_spoken"), "no date on the Dubai trip");
state.chapter = 2;
const affinityBefore = JSON.stringify(state.affinity);
assert(await playHiyoriEvent("feelings_spoken"));
assert.deepEqual(played, ["hiyori_feelings_spoken"]); assert.equal(state.flags._hiyori_feelings_spoken, true);
assert.equal(JSON.stringify(state.affinity), affinityBefore, "the scene itself grants no affinity");
assert(!await playHiyoriEvent("feelings_spoken"), "read once");
state.chapter = 5;
assert(!await playHiyoriEvent("feelings_spoken"), "returning home does not repeat a completed scene");
reset(7, { _hiyori_work_talk_done: true });
Object.assign(state, { chapter: 5, lovers: ["hiyori"], loveLevel: { hiyori: 2 } });
assert(await playHiyoriEvent("feelings_spoken"), "a late relationship can still reach the date scene");
assert(!await playHiyoriEvent("feelings_spoken"));
assert.deepEqual(played, ["hiyori_feelings_spoken"]);
console.log("[hiyori schedule] PASS", JSON.stringify({ firstLocations: [...firstLocations], encounters, absent }));
