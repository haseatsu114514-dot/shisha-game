// COAL01〜06（2026-12-04 オーナー「家シーシャや大会では炭を消費する」）: 炭は1箱ずつ買って個数で減る消耗品。
// 1箱の個数・始めの在庫・前のセーブの移行・家シーシャの作りパートの3個・大会の支給・くじの箱・周回の持ち越しを確かめる。
// node remake/test/coal_stock.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const store = new Map();
globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const { DB } = await import("../js/core/data.js");
const core = await import("../js/core/state.js");
const read = (name) => JSON.parse(fs.readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"));
DB.flavors = read("flavors").flavors;
DB.flavorById = Object.fromEntries(DB.flavors.map((f) => [f.id, f]));
DB.equipment = read("equipment").equipment;
DB.equipById = Object.fromEntries(DB.equipment.map((e) => [e.id, e]));
DB.recipes = read("recipes").recipes;
DB.ngMixes = [];
DB.dialogues = {};

const coal = await import("../js/core/coal-stock.js");
const { COAL_BOX_PIECES, HOME_SHISHA_COALS, SUPPLIED_COAL, COAL_STOCK_MAX } = await import("../js/core/rules.js");
const home = await import("../js/daily/home-shisha.js");
const rig = await import("../js/daily/home-rig.js");
const { buildCarryPackage, STATE_KEY_RULES } = await import("../js/core/carry.js");
const { forSale, newRelease } = await import("../js/daily/shop.js");

// 1. 1箱の個数は実物の1kg箱の半分（COAL03）。炭は4種で、どれも売れない消耗品（COAL04）。
assert.deepEqual({ ...COAL_BOX_PIECES }, { flat_charcoal: 54, cube_charcoal: 36, dense_flat_charcoal: 54, dense_cube_charcoal: 36 });
assert.equal(HOME_SHISHA_COALS, 3, "家シーシャの作りパートは3個");
assert.equal(SUPPLIED_COAL, "flat_charcoal", "大会の支給はランクの低いフラット炭");
const charcoals = DB.equipment.filter((e) => e.type === "charcoal" && !e.deprecated).map((e) => e.id).sort();
assert.deepEqual(charcoals, Object.keys(COAL_BOX_PIECES).sort(), "equipment.json の炭と1箱の個数の表が一致する");
for (const id of charcoals) {
  const e = DB.equipById[id];
  assert(e.unsellable && !e.sell_price, `${id} は売れない`);
  assert.equal(e.buy_price, id.startsWith("dense_") ? 2000 : 1000, `${id} の1箱の値段`);
}
// PRO は第3章から全部の Dr.fookah（地元の1階も）に並び、第3章の間だけ「新発売」（COAL05）。
for (const id of ["dense_flat_charcoal", "dense_cube_charcoal"]) {
  const e = DB.equipById[id];
  assert(e.name.endsWith("PRO"), `${id} の名前は PRO`);
  for (const [stock, current, sold] of [[1, 2, false], [2, 2, false], [1, 3, true], [3, 3, true], [1, 5, true], [4, 4, true]]) {
    assert.equal(forSale(e, stock, current), sold, `${id}: 品揃え${stock}・第${current}章`);
  }
  assert.equal(newRelease(e, 3), true, `${id}: 第3章は新発売`);
  assert.equal(newRelease(e, 4), false, `${id}: 第4章からは新発売と出さない`);
}
// ハガルなど他の機材は今までどおり、その店の品揃えの章で決まる
assert.equal(forSale(DB.equipById.lotos_plus, 1, 5), false, "炭以外は地元の1階に並べない");

// 2. 始めの在庫はフラット炭1箱。持ち物の札に残りの個数が出る。
let s = core.newGame();
assert.deepEqual({ ...s.coalStock }, { flat_charcoal: 54 });
assert(s.owned.includes("flat_charcoal"));
assert.equal(coal.coalTotal(s), 54);
assert.equal(coal.coalChipText(DB.equipById.flat_charcoal, s), "フラット炭 54個");
assert.equal(coal.coalChipText(DB.equipById.lotos_hagal, s), DB.equipById.lotos_hagal.name, "炭以外は名前だけ");

// 3. 在庫の出し入れ。箱を足すと持ち物にも入り、使うと減って0個で消える。上限で止まる。
assert.equal(coal.addCoalBoxes("dense_cube_charcoal", 2, s), 72);
assert.equal(coal.coalStock("dense_cube_charcoal", s), 72);
assert(s.owned.includes("dense_cube_charcoal"), "初めての炭は持ち物に入る");
assert.equal(coal.addCoalBoxes("lotos_hagal", 1, s), 0, "炭でない物は足さない");
assert.equal(coal.addCoalBoxes("flat_charcoal", 0, s), 0);
assert.equal(coal.useCoals("dense_cube_charcoal", 70, s), 70);
assert.equal(coal.useCoals("dense_cube_charcoal", 5, s), 2, "残りの分しか使えない");
assert.equal(s.coalStock.dense_cube_charcoal, undefined, "0個になったら消える");
assert.deepEqual(coal.coalsInStock(s), ["flat_charcoal"]);
assert.equal(coal.addCoalBoxes("flat_charcoal", 999, s) + 54, COAL_STOCK_MAX, "上限で止まる");
assert.deepEqual(core.cleanCoalStock({ flat_charcoal: 5.5, cube_charcoal: -1, bogus: 9, dense_flat_charcoal: 3 }), { dense_flat_charcoal: 3 }, "知らないID・小数・負は捨てる");
assert.deepEqual(core.cleanCoalStock(null), {});
assert.deepEqual(core.cleanCoalStock([1, 2]), {});

// 4. 家シーシャの作りパートは3個。一種類を3個そろえて使う。足りなければ何も使わない。
s = core.newGame();
s.coalStock = { flat_charcoal: 1, cube_charcoal: 1, dense_flat_charcoal: 5 };
s.equip.charcoal = "dense_flat_charcoal";
assert.deepEqual(coal.useHomeCoals(s), { dense_flat_charcoal: 3 });
assert.deepEqual({ ...s.coalStock }, { flat_charcoal: 1, cube_charcoal: 1, dense_flat_charcoal: 2 });
assert.equal(coal.homeCoalsReady(s), false, "別の種類を合計して3個にしない");
s.coalStock = { cube_charcoal: 4 };
assert.equal(coal.useHomeCoals(s), null, "別の形の炭で代替しない");
s.coalStock.flat_charcoal = 3;
s.equip.charcoal = "cube_charcoal";
assert.deepEqual(coal.useHomeCoals(s), { cube_charcoal: 3 });
assert.deepEqual(s.coalStock, { flat_charcoal: 3, cube_charcoal: 1 });
s.coalStock = { dense_cube_charcoal: 2 };
assert.equal(coal.useHomeCoals(s), null, "2個では作りパートに進めない");
assert.deepEqual({ ...s.coalStock }, { dense_cube_charcoal: 2 }, "足りない時は減らさない");

// 5. 葉だけで一服できる。作りパートを選んだ時だけ、炭3個を確認して使う。
s = core.newGame();
s.owned.push(rig.SUMI_RIG);
s.flavorStock = { lemon: 50, mint: 50 };
s.owned.push("lemon", "mint");
const craft = { craft: true };
const offered = home.homeShishaOffer(s, craft);
assert(offered, "炭も葉もあれば作りパートを選べる");
s.coalStock = { flat_charcoal: 2 };
assert.deepEqual(home.homeShishaOffer(s), offered, "炭が2個でも葉だけなら選べる");
assert.equal(home.homeShishaOffer(s, craft), null, "炭が2個では作りパートは選べない");
const beforeRefusal = JSON.stringify(s);
assert.equal(home.applyHomeShisha({ lemon: 9, mint: 3 }, offered, s, craft), null, "確認後に炭が減ったら開始しない");
assert.equal(JSON.stringify(s), beforeRefusal, "作れない時は消費も成長もない");
s.coalStock = { flat_charcoal: 4 };
assert.deepEqual(home.homeShishaOffer(s, craft), offered);
const result = home.applyHomeShisha({ lemon: 9, mint: 3 }, offered, s, craft);
assert(result, "炭が3個あれば作れる");
assert.deepEqual(result.coals, { flat_charcoal: 3 }, "使った炭の内訳");
assert.deepEqual({ ...s.coalStock }, { flat_charcoal: 1 });
assert.deepEqual(s.flavorMastery, {}, "作りパートは完成まで熟練度を保留する");
s.day++;
assert(home.homeShishaOffer(s));
assert(home.applyHomeShisha({ lemon: 9, mint: 3 }, offered, s));
assert.deepEqual({ ...s.coalStock }, { flat_charcoal: 1 }, "葉だけの一服では炭を使わない");
assert.deepEqual(s.flavorMastery, { lemon: 4.5, mint: 1.5 });
s.day++;
s.flavorStock = {};
assert.equal(home.homeShishaOffer(s), null, "葉が無い夜は聞かない");

// 6. 大会: 置く炭・交換する炭を手持ちから1個ずつ使い、足りない分は同じ形の通常炭（在庫は減らない）。
s = core.newGame();
s.coalStock = { dense_cube_charcoal: 2 };
assert.deepEqual(coal.useTournamentCoals(["dense_cube_charcoal", "dense_cube_charcoal", "dense_cube_charcoal"], s),
  { types: Array(3).fill("cube_charcoal"), supplied: 3 });
assert.deepEqual({ ...s.coalStock }, { dense_cube_charcoal: 2 });
assert.deepEqual(coal.useTournamentCoals(["cube_charcoal"], s), { types: ["cube_charcoal"], supplied: 1 }, "不足しても一台の形は変えない");
assert.deepEqual(coal.useTournamentCoals([], s), { types: [], supplied: 0 });

// 7. 前のセーブ（スキーマ31まで）: 持っていた炭は1種類につき1箱分の個数。持っていなかった炭は0個。
assert(core.SCHEMA >= 32);
const old = core.newGame();
old.schema = 31;
delete old.coalStock;
old.owned = ["silicone_bowl", "lotos_hagal", "flat_charcoal", "cube_charcoal", "dense_flat_charcoal"];
localStorage.setItem(core.SAVE_KEY, JSON.stringify(old));
assert(core.load(), "前のセーブを読める");
assert.deepEqual({ ...core.state.coalStock }, { flat_charcoal: 54, cube_charcoal: 36, dense_flat_charcoal: 54 });
const noCoal = core.newGame();
noCoal.schema = 31;
delete noCoal.coalStock;
noCoal.owned = ["silicone_bowl", "lotos_hagal"];
localStorage.setItem(core.SAVE_KEY, JSON.stringify(noCoal));
assert(core.load());
assert.deepEqual({ ...core.state.coalStock }, {}, "炭を持っていなかったセーブは0個（大会では支給される）");
// 今のセーブは読み直しても在庫を作り直さない（壊れた値だけ捨てる）
const now = core.newGame();
now.coalStock = { flat_charcoal: 7, cube_charcoal: "x" };
localStorage.setItem(core.SAVE_KEY, JSON.stringify(now));
assert(core.load());
assert.deepEqual({ ...core.state.coalStock }, { flat_charcoal: 7 });

// 8. 周回（NG+）: 葉の在庫と同じく持ち越す。
assert.equal(STATE_KEY_RULES.coalStock?.verdict, "carry");
const carried = core.newGame();
carried.coalStock = { cube_charcoal: 12, dense_flat_charcoal: 40 };
assert.deepEqual({ ...buildCarryPackage(carried).coalStock }, { cube_charcoal: 12, dense_flat_charcoal: 40 });

// 9. くじの炭の箱（COAL06）: 箱の数を持ち、PRO は第3章のくじから。
const kuji = read("kuji");
for (const [id, g] of Object.entries(kuji.grades)) for (const p of g.prizes.filter((x) => coal.isCoal(x.equipId))) {
  assert(Number.isInteger(p.boxes) && p.boxes > 0, `${id}「${p.name}」: 箱の数`);
  assert((DB.equipById[p.equipId].chapter_min || 1) <= g.chapterMin, `${id}「${p.name}」: 店に並ぶ前の炭を出さない`);
}
assert(Object.values(kuji.grades).every((g) => g.prizes.some((p) => coal.isCoal(p.equipId))), "どのくじにも炭の箱が入る");

console.log("[coal stock] PASS: box sizes, starting stock, migration, home leaf-only and craft (3 coals), tournament supply, NG+ carry, kuji boxes");
