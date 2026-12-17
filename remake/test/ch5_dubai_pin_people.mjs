// #5666: 東京の「ドバイへ（飛行機）」移動ピンにシェイクが在店扱いで出て、VS勝負まで開けてしまう件の回帰検査。
// 切符の送り主はその場に居ない。移動ピンでは在店と勝負を出さず、飛行機・切符の案内（label/desc）は残す。
// 到着先（ドバイの屋敷の札）ではシェイクの在店と正規の勝負を維持する。
// node remake/test/ch5_dubai_pin_people.mjs
import assert from "node:assert/strict";

globalThis.document ||= { addEventListener() {}, querySelector() { return null; }, createElement() { return { style: {}, classList: { add() {} }, append() {} }; } };
globalThis.window ||= {};
const memory = () => {
  const store = new Map();
  return { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
};
globalThis.localStorage ||= memory();

const core = await import("../js/core/state.js");
core.setState(core.newState());
const state = core.state;
Object.assign(state, { chapter: 5, day: 40, slot: 0 });
state.met = { sheikh: true };

const dubai = await import("../js/chapters/ch5-dubai.js");
const { spotPeople } = await import("../js/daily/spot-people.js");
const { battleEntry } = await import("../js/daily/battle-trial.js");
const entryFor = (spot) => battleEntry(state, { id: spot.id, people: spotPeople(spot) }, { on: true, storage: memory() });

// 東京（出発前）: 移動ピンにシェイクは出ない。案内は残る。
state.flags._ch2_region = "tokyo";
const pin = dubai.chapterFiveDubaiPin();
assert.equal(pin.id, "ch5_to_dubai");
assert.equal(pin.face, undefined, "移動ピンに face（在店人物）を付けない");
assert.match(pin.label, /ドバイへ/);
assert.match(pin.desc, /切符/);
assert.deepEqual(spotPeople(pin), [], "東京の移動ピンに在店人物を出さない");
assert.equal(entryFor(pin), null, "東京の移動ピンからシェイクのVS勝負を開けない");

// ドバイ到着後: 屋敷の札ではシェイクが店主として出て、正規の勝負も開ける。
state.flags._ch2_region = "dubai";
const residence = dubai.DUBAI_SPOTS.find((spot) => spot.face === "sheikh");
assert(residence, "ドバイ側にシェイクの居場所（屋敷の札）が残っている");
const people = spotPeople(residence);
assert(people.some((person) => person.id === "sheikh" && person.role === "owner" && person.known), "屋敷ではシェイクが在店に出る");
assert.equal(entryFor(residence)?.charId, "sheikh", "到着先での正規対戦は維持する");

console.log("ch5_dubai_pin_people: ok");
