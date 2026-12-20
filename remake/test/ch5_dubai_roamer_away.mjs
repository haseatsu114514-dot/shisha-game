// #5578: 第5章ドバイで本人がよその店（路地裏のカフェ）へ居合わせに出ている時間帯は、
// 本人の行き先（シェイクの屋敷・屋敷の中庭）でも会えないことの回帰検査。
// 地図の在店表示（spot-people.js）は外出中の人を本人の行き先から外すので、会話側も合わせる。
// 外出先で会う通常の居合わせ会話と、外出していない時間帯の通常訪問は変えない。
// node remake/test/ch5_dubai_roamer_away.mjs
import assert from "node:assert/strict";

const fakeEl = () => ({
  style: {}, dataset: {}, children: [],
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  append() {}, appendChild() {}, remove() {}, addEventListener() {}, setAttribute() {},
  querySelector: () => fakeEl(), querySelectorAll: () => [],
});
globalThis.document ||= {
  addEventListener() {}, querySelector: () => fakeEl(), querySelectorAll: () => [],
  createElement: () => fakeEl(), body: fakeEl(),
};
globalThis.window ||= { addEventListener() {} };
globalThis.Node ||= class {};
globalThis.requestAnimationFrame ||= () => 0;
const memory = () => {
  const store = new Map();
  return { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
};
globalThis.localStorage ||= memory();

const core = await import("../js/core/state.js");
core.setState(core.newState());
const state = core.state;
Object.assign(state, { chapter: 5, day: 50, slot: 0, phase: "daily" });
state.flags._ch2_region = "dubai";
state.met = { da_silva: true, sheikh: true, master_hookah: true };

const { layers } = await import("../js/core/ui.js");
layers.toasts = fakeEl(); // toast の受け皿（初期化前の最小スタブ）
const dubai = await import("../js/chapters/ch5-dubai.js");
const { roamerPlan, addRoamerSpots, ROAM_DAY_FLAG } = await import("../js/daily/roamers.js");
const { spotPeople } = await import("../js/daily/spot-people.js");
addRoamerSpots(dubai.chapterFiveDubaiRoamerSpots);

const courtyard = dubai.DUBAI_SPOTS.find(spot => spot.id === "ch5_dubai_taiyo");
const residence = dubai.DUBAI_SPOTS.find(spot => spot.id === "ch5_dubai_sheikh");
const alley = dubai.DUBAI_SPOTS.find(spot => spot.id === "ch5_dubai_alley");
assert(courtyard && residence && alley);
for (const id of ["ch5_dubai_souq", "ch5_dubai_alley"]) {
  const pin = dubai.dubaiMapSpot(dubai.DUBAI_SPOTS.find(spot => spot.id === id));
  assert.deepEqual(pin.visitTarget, { key: id, place: id });
}

// 種を走査して「その人が路地裏のカフェへ出ている（地図に出る回）」時間帯を探す
function findAway(who) {
  for (let slot = 0; slot <= 1; slot++) for (let seed = 0; seed < 1024; seed++) {
    Object.assign(state, { slot, seed });
    delete state.flags[ROAM_DAY_FLAG];
    const plan = roamerPlan();
    if (plan && plan.id === who && plan.spotId === alley.id && !plan.hidden) return { slot, seed };
  }
  return null;
}

for (const [who, home] of [["da_silva", courtyard], ["sheikh", residence]]) {
  const found = findAway(who);
  assert(found, `${who} が路地裏のカフェへ出る時間帯が見つかる`);
  Object.assign(state, found);
  // 地図: 本人の行き先には出ず、外出先に出る（従来どおり）
  assert(!spotPeople(home).some(person => person.id === who), `${who}: 外出中は本人の行き先の在店に出ない`);
  assert(spotPeople(alley).some(person => person.id === who), `${who}: 外出先の在店に出る`);
  // 行き先側: 外出中と判定され、タップしても会話は進まず行動も使わない
  assert.equal(dubai.dubaiHostAway(home), true, `${who}: dubaiHostAway が外出中を返す`);
  assert.equal(dubai.dubaiMapSpot(home).visitTarget, null, "外出中は交流の予告を出さない");
  assert.equal(dubai.dubaiBondHasNew(home), false, `${who}: 外出中は「！」を出さない`);
  const talksBefore = JSON.stringify(state.flags._ch5_dubai_talks || {});
  const result = await dubai.performDubaiSpot(home, {});
  assert.equal(result.used, false, `${who}: 外出中に本人の行き先を訪ねても行動を使わない`);
  assert.equal(JSON.stringify(state.flags._ch5_dubai_talks || {}), talksBefore, `${who}: 小会話の巡回が進まない`);
  // その日に外出先で会った後は、本人の行き先へ戻れる（外出はその時間帯だけ）
  state.flags[ROAM_DAY_FLAG] = { [who]: `${state.chapter}:${state.day}` };
  assert.equal(dubai.dubaiMapSpot(home).visitTarget, undefined, "戻ったら通常の人物判定を使う");
  assert.equal(dubai.dubaiHostAway(home), false, `${who}: 会った後は外出扱いにしない`);
}

// ♥5の締めくくりは行動だけを使う。未読の間は体力と通常の交流EXPを予告しない。
const { DB } = await import("../js/core/data.js");
const { DUBAI_BOND_STORIES } = await import("../js/core/affinity-stages.js");
const { DUBAI_BOND_FINALES, recordDubaiBondRead } = await import("../js/chapters/dubai-bonds.js");
for (const home of [courtyard, residence]) {
  const who = home.charId;
  state.affinity[who] = 100;
  DB.dialogues[DUBAI_BOND_FINALES[who]] = { lines: [{}] };
  for (const { scene } of DUBAI_BOND_STORIES[who]) recordDubaiBondRead(state, scene);
  const pin = dubai.dubaiMapSpot(home);
  assert.deepEqual([pin.hasNew(), pin.stamina, pin.visitTarget], [true, 0, null]);
  state.finales[who] = { route: "friend" };
  assert.equal(dubai.dubaiMapSpot(home).stamina, home.stamina);
  assert.equal(dubai.dubaiMapSpot(home).visitTarget, undefined);
}

console.log("ch5_dubai_roamer_away: ok");
