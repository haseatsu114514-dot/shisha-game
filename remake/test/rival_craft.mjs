// 一台勝負の制作仕様を、本番とリハーサルの指定葉・提供相手から分離する。
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.document = { addEventListener() {} };
globalThis.window = {};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { DB } = await import("../js/core/data.js");
const { setState } = await import("../js/core/state.js");
const { evaluateMix, mixFlavorIds, regulationFor } = await import("../js/craft/steps.js");
const { craftContext, craftMode, craftModeNote } = await import("../js/craft/context.js");
const { rigModelName } = await import("../js/looks/vertical/craft/rig-model.js");
for (const name of ["flavors", "equipment", "recipes"]) {
  DB[name] = JSON.parse(fs.readFileSync(new URL(`../../data/${name}.json`, import.meta.url)))[name];
}
DB.flavorById = Object.fromEntries(DB.flavors.map(x => [x.id, x]));
DB.equipById = Object.fromEntries(DB.equipment.map(x => [x.id, x]));

const s = {
  chapter: 1, cycle: 1, day: 3, stamina: 100,
  stats: { technique: 10, sense: 10, guts: 10, charm: 10, insight: 10 },
  equip: {}, owned: [], flavorMastery: {},
  flavorStock: { orange: 2, lime: 8, afsahr_strawberry: 10, nightside_earlgrey: 1 },
  flags: { _prep_flavor: "peach" },
};
setState(s);
const battle = {
  mode: "rehearsal", practiceKind: "rival_battle", rival: { who: "naru" },
  mix: { mint: 6, lemon: 6 }, equip: s.equip,
};
const rehearsal = { ...battle, practiceKind: "rehearsal", rival: null };
const tournament = { ...rehearsal, mode: "tournament", practiceKind: null };
const staples = ["lemon", "mint", "double_apple", "blueberry", "vanilla"];
for (s.chapter = 1; s.chapter <= 5; s.chapter++) {
  battle.chapter = rehearsal.chapter = tournament.chapter = s.chapter;
  assert.equal(regulationFor(battle), null);
  assert.equal(evaluateMix(battle).regOk, true);
  const leaves = mixFlavorIds(battle);
  for (const id of [...staples, "orange"]) assert.ok(leaves.includes(id), id);
  assert.equal(leaves.includes("peach"), false);
  assert.equal(leaves.includes("nightside_earlgrey"), false);
  assert.equal(leaves.includes("lime"), s.chapter >= 3);
  assert.equal(leaves.includes("afsahr_strawberry"), s.chapter > 2);
  if (s.chapter === 2) {
    s.flags._ch2_strawberry_sample_given = true;
    assert.ok(mixFlavorIds(battle).includes("afsahr_strawberry"));
    delete s.flags._ch2_strawberry_sample_given;
  }
  if (s.chapter === 5) {
    for (const cs of [tournament, rehearsal]) {
      assert.ok(regulationFor(cs).exact);
      assert.equal(evaluateMix(cs).regOk, false);
    }
  }
}
assert.equal(craftContext(battle).recipient, "常連の3人");
assert.match(craftContext({ ...battle, rival: { who: "dr_charcoal" } }).summary, /博士の記録/);
assert.equal(craftContext(rehearsal).recipient, "自分");
assert.equal(craftMode(battle, {}), "RIVAL BATTLE");
assert.equal(craftModeNote(battle, {}), "一台勝負");
assert.equal(rigModelName(battle), "pro");
assert.equal(rigModelName(rehearsal), null);
console.log("rival_craft OK");
