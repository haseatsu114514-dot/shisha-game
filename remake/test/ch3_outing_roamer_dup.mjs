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

// 話だけ・店番の行動の後に会う時は、書き出しの「一服を終えると」だけを合わせる（#5659 追加分）。来客は消さない
const { roamerLeadText } = await import("../js/daily/roamers.js");
const { TOKYO_OUTINGS } = await import("../js/chapters/ch3-outing-progress.js");
const leadOf = id => TOKYO_OUTINGS.find(outing => outing.id === id)?.roamLead;
assert.equal(leadOf("enmaku_notes"), "talk", "開店前の煙幕で話すだけの回");
assert.equal(leadOf("enmaku_answer"), "talk", "洞吹に答えを返すだけの回");
assert.equal(leadOf("mukai_steve"), "work", "スティーブを迎える回は店番");
for (const id of ["enmaku_visit", "steve_visit", "volk_visit", "steve_timer"]) assert.equal(leadOf(id), undefined, `${id}: 一服する回は今の書き出しのまま`);
assert.equal(roamerLeadText("一服を終えると、窓際の席に、口ひげの異国の人が一人で座っていた。", "talk"),
  "話を終えると、窓際の席に、口ひげの異国の人が一人で座っていた。");
assert.equal(roamerLeadText("一服を終えて顔を上げると、奥の席に、柄シャツの大きな背中があった。スティーブだ。", "work"),
  "店番を終えて顔を上げると、奥の席に、柄シャツの大きな背中があった。スティーブだ。");
assert.equal(roamerLeadText("一服の終わりごろ、隣の席にヴォルクさんが座った。ノートは、もう開いている。", "talk"),
  "話の終わりごろ、隣の席にヴォルクさんが座った。ノートは、もう開いている。");
assert.equal(roamerLeadText("一服を終えると、窓際の席で、ヴォルクさんが温度計を見ていた。", null), "一服を終えると、窓際の席で、ヴォルクさんが温度計を見ていた。", "一服した後は変えない");
assert.equal(roamerLeadText("今夜は早く閉めた。外が、急に冷えた", "talk"), "今夜は早く閉めた。外が、急に冷えた", "決まった言い回しの他は変えない");
// 実際の台本: 東京で居合わせる人の会話は、差し替えた後にはじめ自身の一服を前提にした地の文・台詞が残らない
const fs = await import("node:fs");
const roaming = JSON.parse(fs.readFileSync(new URL("../../data/dialogue/roaming_guests.json", import.meta.url)));
const tokyo = roaming.dialogues.filter(scene => /^roam_(volk|ayatori|steve|mashiro|emil)_/.test(scene.dialogue_id));
assert(tokyo.length >= 20, "東京の居合わせの会話を読む");
for (const lead of ["talk", "work"]) for (const scene of tokyo) {
  const lines = [scene.lines || [], ...Object.values(scene.branches || {})].flat().filter(line => !line.type);
  const own = lines.filter(line => !line.speaker || line.speaker === "hajime").map(line => roamerLeadText(line.text, lead));
  assert(!own.some(text => /一服を終え|一服の終わり|ホースを置く|も、ここで一服/.test(text)), `${scene.dialogue_id} (${lead}): 一服の書き出しが残らない`);
}

console.log("[ch3-outing-roamer-dup] PASS: outing host is not planned as a roamer on the same day; talk/work leads swap the opening line");
