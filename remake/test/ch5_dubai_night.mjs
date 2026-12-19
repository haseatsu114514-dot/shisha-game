// #5667: 第5章ドバイ滞在中の夜に、地元用の帰宅場面（remake_homecoming_*）と自宅の寝室が出る件の回帰検査。
// calendar.js は flags._home_tonight が立っていれば帰宅場面を再生しない。東京の tokyoNight() は立てるが
// dubaiNight() は立てていなかったため、客間の背景へ切り替えた後に帰宅場面が続いた。
// ここでは dubaiNight() が _home_tonight を立てて true を返すことだけを、DOMスタブで確認する。
// node remake/test/ch5_dubai_night.mjs
import assert from "node:assert/strict";

const el = () => ({
  style: {}, dataset: {}, children: [],
  classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
  append() {}, appendChild(c) { return c; }, remove() {}, removeChild(c) { return c; },
  querySelector() { return el(); }, querySelectorAll() { return []; },
  setAttribute() {}, getAttribute() { return null; }, addEventListener() {}, removeEventListener() {},
  getBoundingClientRect() { return { width: 0, height: 0, top: 0, left: 0 }; },
});
globalThis.document ||= {
  addEventListener() {}, querySelector() { return el(); }, querySelectorAll() { return []; },
  createElement() { return el(); }, getElementById() { return el(); }, body: el(), documentElement: el(),
};
globalThis.window ||= { addEventListener() {}, innerWidth: 390, innerHeight: 844 };
globalThis.Node ||= class {};
globalThis.Element ||= class {};
globalThis.HTMLElement ||= class {};
globalThis.Image ||= class { constructor() { this.complete = true; } };
globalThis.requestAnimationFrame ||= (f) => setTimeout(f, 0);
const memory = () => {
  const store = new Map();
  return { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
};
globalThis.localStorage ||= memory();

const core = await import("../js/core/state.js");
core.setState(core.newState());
const state = core.state;
Object.assign(state, { chapter: 5, day: 40, slot: 1 });
state.flags._ch2_region = "dubai";

const ui = await import("../js/core/ui.js");
for (const k of ["bg", "fx", "wipe", "vn", "hud", "map", "modal", "toast", "menu", "screen", "stage", "weather", "curtain", "lime", "phone"]) ui.layers[k] = el();

const dubai = await import("../js/chapters/ch5-dubai.js");
assert.equal(state.flags._home_tonight, undefined, "前提: 夜の処理の前は旗が立っていない");
const result = await dubai.dubaiNight();
assert.equal(result, true, "dubaiNight は屋敷に泊まる夜として true を返す");
assert.equal(state.flags._home_tonight, true, "ドバイの夜は _home_tonight を立て、地元用の帰宅場面を再生させない");

console.log("ch5_dubai_night: ok");
