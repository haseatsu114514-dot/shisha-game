// #5659: 第3章の外出で接客した本人が、その日の通常の在店客（居合わせ）で重ねて出ないことの回帰検査。
// 外出の確定（ch3-outing-progress.js の recordChapterThreeOuting）が「今日会った人」を残し、
// daily/roamers.js の抽選が本人だけをその日外す。別の日・他の人は変えない。
// node remake/test/ch3_outing_roamer_dup.mjs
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
Object.assign(state, { chapter: 3, day: 4, slot: 1, phase: "daily" });
state.met = { steve: true, volk: true, ayatori: true, mashiro: true };

const { roamerPlan, addRoamerSpots, addRoamerShops } = await import("../js/daily/roamers.js");
const { recordChapterThreeOuting, outingMetToday, OUTING_MET_DAY_FLAG } = await import("../js/chapters/ch3-outing-progress.js");

// 東京の店の形だけを借りた最小スポット（定休日は本物と同じ: 煙幕3・Smoke & Glory 4・鉄の煙1。day%7 で判定）
const tokyoSpots = [
  { id: "ch3_tokyo_mukai", region: "tokyo", place: "mukai" },
  { id: "ch3_tokyo_enmaku", region: "tokyo", place: "enmaku", closedOn: 3 },
  { id: "ch3_tokyo_steve", region: "tokyo", place: "steve", closedOn: 4 },
  { id: "ch3_tokyo_volk", region: "tokyo", place: "volk", closedOn: 1 },
];
addRoamerSpots(() => tokyoSpots);
addRoamerShops(() => tokyoSpots);

function plans(day) {
  const found = [];
  state.day = day;
  for (let slot = 0; slot <= 1; slot++) for (let seed = 0; seed < 4096; seed++) {
    Object.assign(state, { slot, seed });
    const plan = roamerPlan();
    if (plan) found.push(plan);
  }
  return found;
}

// DAY4（スティーブの店の定休日）: 接客前はスティーブがよその店に居合わせる
const before = plans(4);
assert(before.some(plan => plan.id === "steve"), "接客前はスティーブが居合わせる");
assert(before.some(plan => plan.id !== "steve"), "他の人も居合わせる");

// mukaiでスティーブを迎えた（外出の確定）後は、その日はスティーブだけが居合わせから外れる
recordChapterThreeOuting(state, "mukai_steve", 1);
assert.equal(state.flags[OUTING_MET_DAY_FLAG]?.steve, "3:4");
assert(outingMetToday(state, "steve"));
assert(!outingMetToday(state, "volk"));
const after = plans(4);
assert(after.every(plan => plan.id !== "steve"), "接客したその日はスティーブが重ねて出ない");
assert(after.some(plan => plan.id !== "steve"), "他の人はその日も出る（本人だけを外す）");

// 相手のいない外出（公園）では印は付かない
delete state.flags[OUTING_MET_DAY_FLAG];
recordChapterThreeOuting(state, "park_walk", 1);
assert(!state.flags[OUTING_MET_DAY_FLAG], "相手のいない外出では印を付けない");

// 別の日（次の定休日 DAY11）になれば、スティーブはまた居合わせる
recordChapterThreeOuting(state, "mukai_steve", 1); // 印は DAY4 のまま
assert(plans(11).some(plan => plan.id === "steve"), "別の日はスティーブがまた居合わせる");

console.log("[ch3-outing-roamer-dup] PASS: outing host is not planned as a roamer on the same day");
