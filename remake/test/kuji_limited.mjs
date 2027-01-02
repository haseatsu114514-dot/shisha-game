// KJ05: 第5章の限定台くじ（g20000）と、くじ限定の台3種・くじ券。
// データの約束（性能は店で一番伸びる台と同じ・店で売らない）、重複→このくじ1回分のくじ券、くじ券で引く（どのくじにも1枚500円分）、SAVE/LOAD、
// #2455（育成報酬を付けない・心得の盤／大会／エンディング／進行の条件から参照しない）を確かめる。
// くじ券は NG+ へ持ち越す（GCH25）。限定の台・箱の扱いは ngplus_carry.mjs・ngplus_cycle_start.mjs が確かめる。
// node remake/test/kuji_limited.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const store = new Map();
globalThis.localStorage ||= { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };

const root = new URL("../../", import.meta.url);
const readText = file => fs.readFileSync(new URL(file, root), "utf8");
const readJson = file => JSON.parse(readText(file));
const kuji = readJson("data/kuji.json");
const equipmentList = readJson("data/equipment.json").equipment;
const equipment = Object.fromEntries(equipmentList.map(e => [e.id, e]));
const flavors = Object.fromEntries(readJson("data/flavors.json").flavors.map(f => [f.id, f]));
const { KUJI_LIMITED_GRADES, KUJI_ONLY_EQUIPMENT, KUJI_TICKET_MAX, KUJI_TICKET_HARD_MAX, kujiTicketsPerDraw } = await import("../js/core/rules.js");

const { DB } = await import("../js/core/data.js");
const { closeSumiRigLoan, equippedRigId, rigChoices, rigStage } = await import("../js/core/home-rig-pick.js");
DB.flavors = Object.values(flavors);
DB.flavorById = flavors;
DB.equipment = equipmentList;
DB.equipById = equipment;
DB.recipes = readJson("data/recipes.json").recipes;
DB.dialogues = {};
DB.kuji = kuji;
const core = await import("../js/core/state.js");
const { buildCarryPackage } = await import("../js/core/carry.js");
const tickets = await import("../js/daily/kuji-tickets.js");
const { forSale } = await import("../js/daily/shop.js");
const rig = await import("../js/daily/home-rig.js");
const home = await import("../js/daily/home-shisha.js");
const coalStock = await import("../js/core/coal-stock.js");
const { RAMUNE, giveRamune } = await import("../js/core/ramune.js");
const { TOOL_SKINS, MOUTHPIECES, BOND_MOUTHPIECE_BY_ID, ownsSkin, nextToolSkin, claimSkin, equipSkin, equippedSkin } = await import("../js/core/tool-skins.js");
const growth = await import("../js/core/growth.js");

// ---------------------------------------------------------------- 1. 限定台くじのデータ
const limitedIds = Object.entries(kuji.grades).filter(([, g]) => g.limited).map(([id]) => id);
assert.deepEqual(limitedIds, ["g20000"], "限定台くじは1つ");
assert.deepEqual(KUJI_LIMITED_GRADES, limitedIds, "rules.js の一覧と data/kuji.json が一致");
assert(!Object.values(kuji.legacyGrades).some(g => g.limited), "旧箱に限定台くじは無い");
const g = { id: "g20000", ...kuji.grades.g20000 };
const shopTop = Math.max(...Object.values(kuji.grades).filter(x => !x.limited).map(x => x.price));
assert.equal(g.chapterMin, 5, "第5章から");
assert(g.price > shopTop, `いちばん高いくじ（${g.price} > ${shopTop}）`);
assert.equal(kuji.meta.version, 18);
assert.deepEqual(Object.fromEntries(Object.entries(kuji.grades).map(([id, grade]) => [id, grade.price])),
  { g1000: 500, g3000: 1000, g5000: 3000, g10000: 5000, g20000: 20000 }, "値上げは限定台くじだけ");
assert.equal(g.label, "限定台くじ（1回20,000円）");
const bonusById = { lotos_plus: 20, flare_amaburst: 20, dense_flat_charcoal: 30, dense_cube_charcoal: 30 };
for (const grade of Object.values(kuji.grades)) for (const p of [...grade.prizes, ...grade.extraB, grade.lastOne]) {
  const bonus = !grade.limited || p.type === "skin" ? 0 : p.rank === "B" ? 20 : p.rank === "A" ? bonusById[p.equipId] || 0 : 0;
  assert.equal(p.bonusTickets ?? 0, bonus, `${p.name}: くじ券の付く賞と枚数`);
}
assert.deepEqual(g.prizes.filter(p => p.rank === "A" && p.bonusTickets).map(p => p.equipId).sort(), Object.keys(bonusById).sort());
assert.deepEqual(g.prizes.filter(p => p.rank === "B").map(p => [p.type, p.count, p.bonusTickets]),
  [...Array(3).fill(["flavor", 1, 20]), ...Array(3).fill(["skin", 1, undefined])], "券は葉のセットだけに付く");
assert.deepEqual(g.prizes.filter(p => coalStock.isCoal(p.equipId)).map(p => [p.count, p.boxes]), [[1, 3], [1, 3]]);
assert(g.boxSize >= 20 && g.boxSize <= 50, "箱の枚数は既存の箱と同じ幅");
assert.equal(g.prizes.reduce((n, p) => n + p.count, 0), g.boxSize);
assert.equal(g.lastOne.secret, true);

// くじ限定の台: ちょうど3種。S賞はその3種だけで、ほかの箱・ラストワン賞には入れない。
const onlyIds = equipmentList.filter(e => e.kuji_only).map(e => e.id);
assert.equal(onlyIds.length, 3, "くじ限定の台は3種");
assert.deepEqual([...KUJI_ONLY_EQUIPMENT].sort(), [...onlyIds].sort(), "rules.js の一覧と data/equipment.json が一致");
const sPrizes = g.prizes.filter(p => p.rank === "S");
assert.deepEqual(sPrizes.map(p => p.equipId).sort(), [...onlyIds].sort(), "S賞はくじ限定の台3種");
assert(sPrizes.every(p => p.count === 1 && p.type === "stand"));
assert([...g.prizes.filter(p => p.rank !== "S"), ...g.extraB, g.lastOne].every(p => !onlyIds.includes(p.equipId)));
for (const [section, grades] of Object.entries({ grades: kuji.grades, legacyGrades: kuji.legacyGrades })) for (const [id, other] of Object.entries(grades)) {
  if (section === "grades" && id === g.id) continue;
  for (const p of [...other.prizes, ...(other.extraB || []), other.lastOne].filter(Boolean)) assert(!onlyIds.includes(p.equipId), `${section}.${id} に限定の台を入れない`);
}

// 性能は店で一番伸びる台（職人仕立ての特注台）と同じ。店では売らず、売れない。絵は台ごとの専用絵（2026-11-11 採用・#3336）。
const shopStands = equipmentList.filter(e => e.type === "homeware" && !e.not_for_sale);
const best = shopStands.reduce((a, b) => (b.home_xp || 0) > (a.home_xp || 0) ? b : a);
assert.equal(best.id, "stand_custom", "店で一番伸びる台");
const NOT_PERFORMANCE = new Set(["id", "name", "description", "value", "art", "chapter_min", "buy_price", "sell_price", "price",
  "unsellable", "not_for_sale", "kuji_only", "base"]);
const shopArt = fs.readFileSync(new URL("remake/js/daily/shop-equipment-art.js", root), "utf8");
const names = new Set(equipmentList.filter(e => !e.kuji_only).map(e => e.name));
for (const id of onlyIds) {
  const e = equipment[id];
  assert.equal(e.base, best.id, `${id}: 元の台は店で一番伸びる台`);
  for (const key of new Set([...Object.keys(best), ...Object.keys(e)])) {
    if (!NOT_PERFORMANCE.has(key)) assert.deepEqual(e[key], best[key], `${id}.${key}: 性能は ${best.id} と同じ`);
  }
  assert.equal(rig.homeRigXp(id), rig.homeRigXp(best.id), `${id}: 家シーシャの経験値も同じ`);
  assert(e.not_for_sale && e.unsellable && e.buy_price === 0 && e.sell_price === 0 && e.price === 0, `${id}: 店で売らず、売れない`);
  for (const stock of [1, 2, 3, 4, 5, 99]) assert.equal(forSale(e, stock), false, `${id}: 品揃え${stock}の店に並ばない`);
  assert.equal(e.chapter_min, 5);
  assert.equal(e.art, id, `${id}: 台ごとの専用絵（元の台の絵を借りない）`);
  assert.match(shopArt, new RegExp(`"${id}": \\{ url: new URL\\("\\.\\./\\.\\./img/shop/equipment-v2/${id}\\.webp"`), `${id}: 店とくじの札に専用絵を出す`);
  assert(fs.existsSync(new URL(`remake/img/shop/equipment-v2/${id}.webp`, root)), `${id}: 専用絵の WebP がある`);
  assert(!names.has(e.name), `${id}: 名前が既存の品と重ならない`);
  const prize = sPrizes.find(p => p.equipId === id);
  assert.equal(prize.name, e.name);
  assert.equal(prize.sell, best.sell_price, `${id}: 景品評価＝元の台の中古評価（非売品の数え方）`);
}
assert.deepEqual(equipmentList.filter(e => e.kuji_only).map(e => e.name), ["MELTY PUFF柄の特注台", "橙須限定色の特注台", "名入れの特注台（逢縁）"]);
// 取りやめたドバイの葉（DBS03）は入れない。ほかの景品は店にある品だけ（kuji_tiers.mjs が参照先を確かめる）。
for (const p of [...g.prizes, ...g.extraB, g.lastOne]) for (const id of [p.flavorId, ...(p.flavors || []).map(f => f.id)].filter(Boolean)) {
  assert(!["absal_double_apple", "absal_mint", "dobaj_double_apple", "dobaj_mint"].includes(id), `${p.name}: ドバイの葉を入れない`);
  assert(flavors[id]?.price > 0, `${p.name}: ${id} は店の葉`);
}

// 家シーシャ: 限定の台だけを持っていれば、それを使い、地の文は元の特注台のもの。
let s = core.newGame();
s.owned.push("stand_custom_engraved");
assert.deepEqual([rig.homeRig().id, rig.homeRig().xp], ["stand_custom_engraved", 9]);
assert.match(home.homeShishaDialogue({ mix: { lemon: 12 } }, rig.homeRig(), () => 0).lines[0].text, /特注の台/);

// ---------------------------------------------------------------- 2. くじ券の出し入れ
const T = tickets;
assert.equal(T.kujiTickets({}), 0);
for (const bad of [-3, 1.5, "2", null, NaN]) assert.equal(T.kujiTickets({ kujiTickets: bad }), 0, `壊れた値 ${bad} は0枚`);
let w = { kujiTickets: 0 };
assert.equal(T.grantKujiTickets(1, "kuji_dupe", w), 1);
assert.equal(w.kujiTickets, 1);
for (const [n, reason] of [[0, "x"], [-1, "x"], [1.5, "x"], ["1", "x"], [1, ""], [1, undefined]]) {
  assert.equal(T.grantKujiTickets(n, reason, w), 0, `渡さない: ${n} ${reason}`);
  assert.equal(w.kujiTickets, 1);
}
assert.equal(T.grantKujiTickets(KUJI_TICKET_MAX + 500, "delivery", w), KUJI_TICKET_MAX - 1, "上限を超える分は渡さない");
assert.equal(w.kujiTickets, KUJI_TICKET_MAX);
assert.equal(T.grantKujiTickets(1, "delivery", w), 0);
// 旧券の換算で上限を超えた残高（#4775）: 数える・使うはそのまま。渡す処理では切り下げも追加もしない
w = { kujiTickets: 1200 };
assert.equal(T.kujiTickets(w), 1200, "換算分は上限を超えても数える");
assert.equal(T.grantKujiTickets(20, "kuji_dupe", w), 0, "上限以上では追加しない");
assert.equal(w.kujiTickets, 1200, "渡す処理で残高を上限まで切り下げない");
assert.equal(T.spendKujiTickets(200, w), true);
assert.equal(w.kujiTickets, 1000, "支払いは換算分から使える");
assert.equal(T.kujiTickets({ kujiTickets: KUJI_TICKET_HARD_MAX + 500 }), KUJI_TICKET_HARD_MAX, "保存上の上限より上は数えない");
w = { kujiTickets: 6 };
assert.equal(T.spendKujiTickets(2, w), true);
assert.equal(w.kujiTickets, 4);
assert.equal(T.spendKujiTickets(6, w), false, "足りなければ使わない");
assert.equal(w.kujiTickets, 4, "足りない時は減らさない");
for (const bad of [0, -1, 1.5, "1"]) assert.equal(T.spendKujiTickets(bad, w), false, `使う枚数 ${bad} は受け付けない`);
assert.equal(T.spendKujiTickets(4, w), true);
assert.equal(T.spendKujiTickets(1, w), false, "0枚では使えない");
assert.equal(w.kujiTickets, 0, "0枚より下にしない");
w = { kujiTickets: -4 };
assert.equal(T.spendKujiTickets(1, w), false);
assert.equal(T.kujiTickets(w), 0);
// 1回の値段の500円ごとに1枚（GCH25）
assert.deepEqual([500, 1000, 3000, 5000, 10000, 20000, 750, 0].map(kujiTicketsPerDraw), [1, 2, 6, 10, 20, 40, 2, 1]);
// 既定はゲームの state。第5章の寄り道（出張シーシャ・店めぐり帳）はこの形で呼ぶ。
s = core.newGame();
assert.equal(s.kujiTickets, 0, "新しいゲームは0枚");
assert.equal(T.grantKujiTickets(2, "delivery"), 2);
assert.equal(core.state.kujiTickets, 2);

// ---------------------------------------------------------------- 3. 実際の kuji.js: 重複はこのくじ1回分のくじ券、くじ券で引く
const source = readText("remake/js/daily/kuji.js");
const pick = (re, label) => { const m = source.match(re)?.[0]; assert(m, `kuji.js の ${label} が見つかる`); return m; };
const grantSource = pick(/^const duplicateCash = [\s\S]*?^function grant\(prize, price = 0\) \{[\s\S]*?^\}\n/m, "duplicateCash と grant()");
const takeSource = pick(/^function takeTicket\(g, box, pay = "money"\) \{[\s\S]*?^\}\n/m, "takeTicket()");
const { rotateB } = await import("../js/daily/kuji-luck.js");
const dupeSource = pick(/^const withDupe = [^\n]*\n/m, "withDupe");
const drawSource = pick(/^async function draw\(g, box, pay = "money", count = 1\) \{[\s\S]*?^\}\n/m, "draw()");
const ticketSource = readText("remake/js/daily/kuji-tickets.js").replace(/^import .*;\s*$/gm, "").replace(/\bexport /g, "");
function setup({ owned = [], money = 0, tickets = 0 } = {}) {
  const ctx = {
    DB: { equipById: equipment }, KUJI_TICKET_MAX, KUJI_TICKET_HARD_MAX, kujiTicketsPerDraw, FLAVOR_BOX_GRAMS: 50, saves: 0,
    closeSumiRigLoan, claimFirstB: growth.claimFirstB, RAMUNE, giveRamune, nextToolSkin, claimSkin, ownsSkin,
    state: { flags: {}, owned: [...owned], goods: [], flavorStock: {}, money, kujiTickets: tickets, day: 7 },
    TOOL_SKINS, MOUTHPIECES, BOND_MOUTHPIECE_BY_ID, skinSetDescription: p => p.desc,
    displayName: () => "？？？", // まだ誰にも会っていない（B賞のマウスピースは柄の名前のまま出る）
    addMoney(n) { ctx.state.money += n; },
    addFlavorStock(id, grams) { ctx.state.flavorStock[id] = (ctx.state.flavorStock[id] || 0) + grams; },
    // 炭の箱（COAL06）は本物の在庫の出し入れで、この ctx の state に足す
    isCoal: coalStock.isCoal, addCoalBoxes: (id, boxes) => coalStock.addCoalBoxes(id, boxes, ctx.state),
    addCoalPieces: (id, pieces) => coalStock.addCoalPieces(id, pieces, ctx.state),
    spendableMoney: st => st.money,
    settleGrowth() { return { claimed: [] }; }, // 限定の台くじを引き切っても経験値は出ない
    save() { ctx.saves += 1; },
    // 1回引く画面の流れ（draw）。演出（reveal）が始まった時点の保存回数を控える
    reveals: [], noted: prize => prize, machineOf: () => ({}), async reveal() { ctx.reveals.push(ctx.saves); },
  };
  vm.runInNewContext(`${ticketSource}${grantSource}${dupeSource}${takeSource}${drawSource}this.grant = grant; this.withDupe = withDupe; this.takeTicket = takeTicket; this.draw = draw;`, ctx);
  return ctx;
}
const melty = sPrizes.find(p => p.equipId === "stand_custom_melty");
let t = setup({ money: 1000 });
assert.equal(t.grant(melty), null, "初めての限定の台は持ち物へ");
assert.deepEqual([...t.state.owned], ["stand_custom_melty"]);
const dupe = t.grant(melty, g.price);
assert.deepEqual({ ...dupe }, { dupTicket: 40 }, "持っている限定の台は、このくじ1回分のくじ券（20,000円＝40枚）");
assert.equal(t.state.money, 1000, "お金にしない");
assert.equal(t.state.kujiTickets, 40);
assert.deepEqual([...t.state.owned], ["stand_custom_melty"], "同じ台を二つ持たない");
const card = t.withDupe(melty, dupe);
assert.equal(card.dupTicket, 40);
assert.equal(card.dupCash, undefined);
assert.equal(t.withDupe(melty, null), melty);
assert.equal(t.withDupe(melty, 7000).dupCash, 7000, "ほかの品は従来どおり買い取り額");
t = setup({ owned: ["stand_custom_tosu"], tickets: KUJI_TICKET_MAX });
assert.deepEqual({ ...t.grant(sPrizes.find(p => p.equipId === "stand_custom_tosu"), g.price) }, { dupTicket: 0 }, "上限ならくじ券は増えない");
assert.equal(t.state.kujiTickets, KUJI_TICKET_MAX);
assert.equal(t.state.money, 0, "上限でもお金にしない");
t = setup({ owned: ["stand_walnut"] });
assert.equal(t.grant(g.prizes.find(p => p.equipId === "stand_walnut"), g.price), 50000, "限定台くじの店の台は従来どおり中古買い取り額");
assert.equal(t.state.kujiTickets, 0);

// くじ券で引く: 1回の値段の500円ごとに1枚減り（20,000円の限定台くじは40枚）、お金は動かない。足りなければ引かない。
// くじ券はどのくじにも使える（GCH25）。お金で引くのは従来どおり。
const boxOf = (grade, first) => {
  const order = grade.prizes.flatMap((p, i) => Array(p.count).fill(i));
  const at = grade.prizes.findIndex(p => p === first || p.equipId === first);
  if (at >= 0) { order.splice(order.indexOf(at), 1); order.unshift(at); }
  return { order, drawn: 0, emptyDay: null, version: kuji.meta.version, prizes: structuredClone(grade.prizes), lastOne: structuredClone(grade.lastOne) };
};
assert.equal(g.price, 20000, "限定台くじは1回20,000円");
t = setup({ money: 50000, tickets: 41 });
let box = boxOf(g, "stand_custom_engraved");
let got = t.takeTicket(g, box, "ticket");
assert.equal(got.prize.equipId, "stand_custom_engraved");
{
  const player = { ...t.state, flags: structuredClone(t.state.flags), owned: ["home_rig_pro", ...t.state.owned], equip: { rig: "home_rig_pro" } };
  assert.equal(rigStage(got.prize.equipId).stage, 3);
  assert(equipSkin(player, "rig", got.prize.equipId), "当選直後からⅠ型でも限定仕上げを使える");
  assert.equal(equippedRigId(player), "home_rig_pro");
  assert.equal(rig.homeRigXp(equippedRigId(player)), 7.5);
  assert.equal(equippedSkin(player, "rig").id, got.prize.equipId);
  assert.deepEqual(rigChoices(player), ["home_rig_pro", got.prize.equipId]);
  player.owned.push("stand_custom", "stand_walnut", "stand_stainless", "stand_custom_tosu");
  assert.deepEqual(rigChoices(player), ["home_rig_pro", "stand_stainless", "stand_walnut", "stand_custom"]);
  player.equip.rig = "stand_custom_tosu";
  assert.equal(rigChoices(player).at(-1), player.equip.rig, "同じ型の中では装備中の現物を優先する");
  assert.equal(equippedSkin(player, "rig").id, got.prize.equipId, "型の変更後も指定した外観を保つ");
}
assert.equal(got.prize.firstSRamune, "totemo_sugoi_ramune", "名入れの台を最初に引いても特典を受け取れる");
assert(!g.aSkins.some(id => ownsSkin(t.state, id)), "S賞にはA賞の色は付かない");
assert.equal(box.drawn, 1);
assert.equal(t.state.kujiTickets, 1, "くじ券を40枚使った");
assert.equal(t.state.money, 50000, "お金は使わない");
// 保存は1回分を引く処理の中ではなく、引いたあと演出の前にまとめて行う（#4767: draw / drawMany）
assert.equal(t.saves, 0, "1回分を引く処理の中では保存しない");
assert.equal(t.takeTicket(g, box, "ticket"), undefined, "40枚に足りなければ引けない");
assert.equal(box.drawn, 1);
assert.equal(t.state.kujiTickets, 1, "足りない時は減らさない");
assert.equal(t.state.money, 50000);
const other = { id: "g3000", ...kuji.grades.g3000 }, otherBox = boxOf(other, other.prizes.find(p => p.rank === "B"));
assert.equal(other.price, 1000);
got = t.takeTicket(other, otherBox, "ticket");
assert.equal(got, undefined, "1,000円のくじは2枚。1枚では引けない");
assert.equal(t.state.flags._kuji_tool_skins, undefined, "券が足りないとスキンも増えない");
t.state.kujiTickets = 3;
got = t.takeTicket(other, otherBox, "ticket");
assert(got, "くじ券はほかのくじにも使える");
assert.equal(otherBox.drawn, 1);
assert.deepEqual(got.prize.firstB, { fire: 0, xp: 40 }, "通常くじの初B賞は券でも特典を受け取れる");
assert.equal(got.prize.bMouthpiece, undefined, "券で引いたB賞にもマウスピースは付かない");
assert.equal(t.state.flags._kuji_tool_skins, undefined);
assert(!other.aSkins.some(id => ownsSkin(t.state, id)), "B賞にはA賞の色は付かない");
assert.equal(t.state.kujiTickets, 1, "1,000円のくじは2枚使う");
assert.equal(t.state.money, 50000, "ほかのくじでもお金は使わない");
// 画面で1回引く（draw）: 引いたら、結果の演出より先に1回保存する（結果を見てからのロードでは変わらない）
const d = setup({ money: 50000, tickets: 40 }), drawnBox = boxOf(g, "stand_custom_melty");
await d.draw(g, drawnBox, "ticket");
assert.equal(drawnBox.drawn, 1);
assert.equal(d.state.kujiTickets, 0, "くじ券を40枚使った");
assert.equal(d.saves, 1, "引いたら1回保存");
assert.equal(d.state.flags._sumi_rig_returned, true, "卓上台を借りる前の当選でも、以後借りない");
assert.deepEqual([...d.reveals], [1], "保存してから演出");
await d.draw(g, drawnBox, "ticket");
assert.equal(d.saves, 1, "くじ券が足りず引けなければ保存しない");
assert.deepEqual([...d.reveals], [1], "引けなければ演出も無い");
// 引き途中の旧箱は、その箱の値段で数える
const oldBox = { ...boxOf(other, other.prizes.find(p => p.rank === "B")), version: 12, price: 500 };
const oldB = t.takeTicket(other, oldBox, "ticket");
assert(oldB, "1回500円の旧箱は1枚");
assert.equal(oldB.prize.rank, "B");
assert.equal(oldB.prize.firstB, undefined, "同じ店のB賞特典は箱が変わっても受け取り済み");
assert.equal(oldB.prize.bMouthpiece, undefined, "旧箱でもB賞にマウスピースは付かない");
assert.equal(t.state.flags._kuji_tool_skins, undefined);
assert.equal(t.state.kujiTickets, 0);
t.state.kujiTickets = 1;
got = t.takeTicket(g, box);
assert(got, "お金で引ける");
assert.equal(t.state.money, 30000, "1回20,000円");
assert.equal(t.state.kujiTickets, 1, "お金で引いてもくじ券は減らない");
// 引き切った箱にはくじ券を使わない。
box.drawn = box.order.length;
t.state.kujiTickets = 40;
assert.equal(t.takeTicket(g, box, "ticket"), undefined);
assert.equal(t.state.kujiTickets, 40);

// 初回S賞のラムネは店ごとに1個。同じ種類のラムネでも別の店なら受け取れる。
{
  const test = setup({ money: 100000, owned: ["stand_walnut"] });
  for (const id of ["g1000", "g3000", "g5000", "g10000"]) {
    const grade = { id, ...kuji.grades[id] };
    const pack = boxOf(grade, grade.prizes.find(p => p.rank === "C"));
    const stock = test.state.ramuneStock?.sugoi_ramune || 0;
    assert.equal(test.takeTicket(grade, pack).prize.firstSRamune, undefined, `${id}: C賞には付かない`);
    assert.equal(test.state.ramuneStock?.sugoi_ramune || 0, stock);
    const before = test.state.money;
    const prize = test.takeTicket(grade, pack).prize;
    assert.equal(prize.rank, "S");
    assert.equal(prize.firstSRamune, grade.firstSRamune, id);
    assert.equal(test.state.ramuneStock?.sugoi_ramune || 0, stock + (grade.firstSRamune ? 1 : 0), id);
    if (id === "g5000") {
      assert.equal(prize.dupCash, 50000, "所持済みでも初回特典と買い取り額の両方を受け取れる");
      assert.equal(test.state.money, before - grade.price + 50000);
    }
    assert.deepEqual(pack.prizes, grade.prizes, "初回特典は箱の控えに残さない");
    const next = boxOf(rotateB(grade, 1), prize.equipId);
    const again = test.takeTicket(grade, next).prize;
    assert.equal(again.rank, "S");
    assert.equal(again.firstSRamune, undefined, `${id}: 補充後は再び受け取れない`);
  }
  assert.deepEqual(test.state.ramuneStock, { sugoi_ramune: 2 });
  assert.deepEqual({ ...test.state.flags._kuji_s_ramune }, { g5000: true, g10000: true });
}
// 限定台3種のうち初回だけ。重複時のくじ券とラムネは両方受け取れる。
{
  const test = setup({ money: 2 * g.price, owned: [melty.equipId] });
  const pack = boxOf(g, melty);
  assert.equal(test.takeTicket(g, pack, "ticket"), undefined, "券が足りなければ特典も未受取のまま");
  test.state.kujiTickets = 40;
  const first = test.takeTicket(g, pack, "ticket").prize;
  assert.equal(first.dupTicket, 40);
  assert.equal(test.state.kujiTickets, 40);
  assert.equal(first.firstSRamune, "totemo_sugoi_ramune");
  for (const p of sPrizes.filter(p => p !== melty)) {
    const next = test.takeTicket(g, pack).prize;
    assert.equal(next.equipId, p.equipId);
    assert.equal(next.firstSRamune, undefined, "別の限定台でも2個目は受け取れない");
  }
  assert.deepEqual(test.state.ramuneStock, { totemo_sugoi_ramune: 1 });
  assert.deepEqual({ ...test.state.flags._kuji_s_ramune }, { g20000: true });
  assert.deepEqual(pack.prizes, g.prizes);
}

// 新箱ではセットが独立したA賞。機材を引いても色は付かず、セットを引いても機材や券は付かない。
for (const [id, data] of Object.entries(kuji.grades)) {
  const grade = { id, ...data };
  assert.equal(grade.prizes.filter(p => p.rank === "A" && p.type === "skin").length, 4, `${id}: A賞のスキンは4組`);
  for (const p of grade.prizes.filter(p => p.rank === "A")) {
    const test = setup({ money: grade.price });
    const pack = boxOf(grade, p);
    const { prize, extras } = test.takeTicket(grade, pack);
    assert.equal(prize.rank, "A");
    assert.equal(prize.name, p.name);
    assert.equal(prize.aSkin, undefined);
    assert.equal(prize.aSkinSet, undefined);
    assert.equal(prize.bMouthpiece, undefined);
    assert.equal(extras.length, 0);
    assert.equal(pack.drawn, 1);
    assert.deepEqual(pack.prizes, grade.prizes);
    if (p.type === "skin") {
      const ids = p.mouthpieceId ? [p.skinId, p.mouthpieceId] : [p.skinId];
      assert.deepEqual(Object.keys(test.state.flags._kuji_tool_skins.unlocked).sort(), ids.sort());
      for (const tool of ["hose", "tongs"]) {
        assert.equal(equippedSkin(test.state, tool), null, "当選だけでは装備を変えない");
        assert(equipSkin(test.state, tool, p.skinId), `${p.name}: どちらの道具にも使える`);
        assert.equal(equippedSkin(test.state, tool).id, p.skinId);
      }
      assert.equal(equippedSkin(test.state, "mouthpiece"), null);
      assert.deepEqual(test.state.owned, []);
      assert.equal(test.state.kujiTickets, 0);
      assert.equal(test.state.money, 0);
    } else {
      assert(test.state.owned.includes(p.equipId), p.name);
      assert.equal(test.state.flags._kuji_tool_skins, undefined, `${id}: 機材のA賞に色は付かない`);
    }
  }
}

// v12以前の引き途中の箱だけ、従来のA賞機材に1色ずつ付く。2色揃った後は再配布しない。
const skins = setup({ money: 100000 });
for (const [id, data] of Object.entries(kuji.grades)) {
  const grade = { id, ...data };
  const pack = boxOf(grade);
  pack.order.sort((a, b) => Number(pack.prizes[b].rank === "A") - Number(pack.prizes[a].rank === "A"));
  const v13 = setup({ money: grade.price });
  assert.equal(v13.takeTicket(grade, { ...pack, version: 13 }).prize.aSkin, undefined);
  assert.equal(v13.state.flags._kuji_tool_skins, undefined, "v13の機材には旧特典を付けない");
  pack.version = 12;
  for (const color of grade.aSkins) {
    assert.equal(nextToolSkin(skins.state, grade).id, color);
    assert.equal(ownsSkin(skins.state, color), false);
    const result = skins.takeTicket(grade, pack).prize;
    assert.equal(result.rank, "A");
    assert.equal(result.aSkin, color, id);
    assert.equal(ownsSkin(skins.state, color), true);
  }
  assert.equal(nextToolSkin(skins.state, grade), null);
  assert.equal(equippedSkin(skins.state, "hose"), null, "勝手に色を変えない");
  assert.equal(equippedSkin(skins.state, "tongs"), null);
  assert.deepEqual(pack.prizes, grade.prizes, "受け取った色は箱の控えに残さない");
  const again = skins.takeTicket(grade, pack).prize;
  assert.equal(again.rank, "A");
  assert.equal(again.aSkin, undefined, `${id}: 旧箱で別の機材を引いても3色目は付かない`);
}
assert.deepEqual(Object.keys(skins.state.flags._kuji_tool_skins.unlocked).sort(), Object.values(kuji.grades).flatMap(x => x.aSkins).sort());

// 全店のB賞を先に引き、A賞・B賞・C賞のスキンを1つずつ入手。補充後のB賞の葉では所持は変わらない。
const collection = setup({ money: 500000 });
const collected = new Set();
for (const [id, data] of Object.entries(kuji.grades)) {
  const grade = { id, ...data };
  assert.equal(grade.bMouthpieces, undefined);
  const pack = boxOf(grade);
  const priority = i => pack.prizes[i].rank === "B" ? 0 : pack.prizes[i].type === "skin" ? 1 : 2;
  pack.order.sort((a, b) => priority(a) - priority(b));
  while (priority(pack.order[pack.drawn]) < 2) {
    const p = pack.prizes[pack.order[pack.drawn]];
    const result = collection.takeTicket(grade, pack).prize;
    assert.equal(result.name, p.name);
    assert.equal(result.bMouthpiece, undefined);
    if (p.type === "skin") {
      for (const key of [p.skinId, p.mouthpieceId].filter(Boolean)) {
        assert(!collected.has(key), `${id}: ${key} は他の景品に入っていない`);
        collected.add(key);
        assert(ownsSkin(collection.state, key));
        assert.equal(claimSkin(collection.state, key), null, "同じスキンは2回受け取れない");
      }
    }
    assert.deepEqual(Object.keys(collection.state.flags._kuji_tool_skins?.unlocked || {}).sort(), [...collected].sort());
    assert.equal(equippedSkin(collection.state, "mouthpiece"), null, "装着は持ち物で選んでから");
  }
  assert.deepEqual(pack.prizes, grade.prizes, "特典を箱の控えに残さない");
  const refill = rotateB(grade, 1);
  const b = refill.prizes.find(p => p.rank === "B");
  const after = collection.takeTicket(grade, boxOf(refill, b)).prize;
  assert.equal(after.name, b.name);
  assert.equal(after.bMouthpiece, undefined);
  assert.deepEqual(Object.keys(collection.state.flags._kuji_tool_skins.unlocked).sort(), [...collected].sort());
}
assert.deepEqual([...collected].filter(key => MOUTHPIECES[key]).sort(),
  Object.keys(MOUTHPIECES).filter(key => key !== "gensho").sort(), "玄晶を除く全マウスピースをA・C賞で1回ずつ入手");
assert.deepEqual([...collected].filter(key => BOND_MOUTHPIECE_BY_ID[key]).sort(), Object.keys(BOND_MOUTHPIECE_BY_ID).sort(), "キャラの柄は全店のB賞で1回ずつ入手");

// 追加券は景品と同時に渡す。賞の定義や箱の控えには、今回だけの受取枚数を残さない。
const refill = rotateB(g, 1);
for (const prize of [...g.prizes, ...g.extraB].filter(p => p.bonusTickets)) {
  const test = setup({ money: 20000 });
  const pack = boxOf(g.extraB.includes(prize) ? refill : g, prize);
  const original = structuredClone(pack.prizes);
  const result = test.takeTicket(g, pack).prize;
  assert.equal(result.name, prize.name);
  assert.equal(result.firstSRamune, undefined, "追加券の付くA賞・B賞ではラムネを渡さない");
  assert.equal(result.aSkin, undefined, "追加券と色を重ねて渡さない");
  assert.deepEqual(test.state.ramuneStock || {}, {});
  assert.equal(test.state.money, 0);
  assert.equal(test.state.kujiTickets, prize.bonusTickets, prize.name);
  assert.equal(result.bonusReceived, prize.bonusTickets, prize.name);
  assert.deepEqual(pack.prizes, original);
  if (prize.type === "flavor") {
    for (const leaf of prize.flavors) assert.equal(test.state.flavorStock[leaf.id], leaf.grams);
  } else if (coalStock.isCoal(prize.equipId)) {
    assert.equal(coalStock.coalStock(prize.equipId, test.state), prize.boxes * coalStock.coalBoxPieces(prize.equipId));
  } else {
    assert.deepEqual(test.state.owned, [prize.equipId]);
  }
}
// 30枚付きの炭も、受け取った数と実際の残高が一致する。
for (const room of [0, 3, 30]) {
  const test = setup({ money: g.price, tickets: KUJI_TICKET_MAX - room });
  const id = "dense_cube_charcoal";
  const result = test.takeTicket(g, boxOf(g, id)).prize;
  assert.equal(result.bonusReceived, room);
  assert.equal(test.state.kujiTickets, KUJI_TICKET_MAX);
  assert.equal(coalStock.coalStock(id, test.state), 3 * coalStock.coalBoxPieces(id));
}
for (const id of ["lotos_plus", "flare_amaburst"]) {
  for (const room of [0, 3, 20]) {
    const test = setup({ money: 20000, tickets: KUJI_TICKET_MAX - room, owned: [id] });
    const result = test.takeTicket(g, boxOf(g, id)).prize;
    assert.equal(result.dupCash, equipment[id].sell_price, "重複時は通常の買い取り額も受け取る");
    assert.equal(result.aSkin, undefined, "機材の重複時も色は付かない");
    assert.equal(test.state.money, equipment[id].sell_price);
    assert.deepEqual(test.state.owned, [id]);
    assert.equal(test.state.kujiTickets, KUJI_TICKET_MAX);
    assert.equal(result.bonusReceived, room, "上限を超えず、結果の札には実際に増えた券だけを渡す");
  }
}
{
  const test = setup({ money: 19999, tickets: 39 }), pack = boxOf(g, "lotos_plus");
  assert.equal(test.takeTicket(g, pack, "ticket"), undefined, "当たる券は支払いに使えない");
  assert.equal(test.takeTicket(g, pack, "money"), undefined);
  assert.equal(pack.drawn, 0);
  assert.equal(test.state.money, 19999);
  assert.equal(test.state.kujiTickets, 39);
  assert(!g.aSkins.some(id => ownsSkin(test.state, id)), "支払いが成立しなければ解放しない");
  test.state.kujiTickets = 40;
  const result = test.takeTicket(g, pack, "ticket").prize;
  assert.equal(result.bonusReceived, 20);
  assert.equal(result.aSkin, undefined, "券で機材を引いても色は付かない");
  assert.equal(test.state.kujiTickets, 20, "券で引いても40枚を消費してから20枚を獲得");
  assert.equal(test.state.money, 19999);
}

// セットの片方だけを持つセーブで、機材→セットの順を保存・再開。セットは抽選順を飛ばさない。
{
  const test = setup();
  test.state = core.newGame();
  test.state.kujiTickets = 80;
  const initialCoal = coalStock.coalStock("flat_charcoal", test.state);
  const set = g.prizes.find(p => p.rank === "A" && p.type === "skin");
  claimSkin(test.state, set.mouthpieceId);
  equipSkin(test.state, "mouthpiece", set.mouthpieceId);
  const pack = test.state.kuji[g.id] = boxOf(g, set);
  const gear = pack.order.findIndex(i => pack.prizes[i].equipId === "celestial_phunnel");
  pack.order.unshift(...pack.order.splice(gear, 1));
  const first = test.takeTicket(g, pack, "ticket").prize;
  assert.equal(first.equipId, "celestial_phunnel");
  assert.equal(first.aSkin, undefined);
  assert(core.save({ force: true }));
  test.state = core.load();
  assert.deepEqual(test.state.kuji[g.id], pack);
  assert.equal(ownsSkin(test.state, set.skinId), false);
  const second = test.takeTicket(g, test.state.kuji[g.id], "ticket").prize;
  assert.equal(second.skinId, set.skinId);
  assert.equal(second.aSkin, undefined);
  assert(core.save({ force: true }));
  const loaded = core.load();
  assert.deepEqual(loaded.kuji[g.id], { ...pack, drawn: 2 });
  assert(ownsSkin(loaded, set.skinId));
  assert.equal(equippedSkin(loaded, "mouthpiece").id, set.mouthpieceId);
  assert.equal(equippedSkin(loaded, "hose"), null);
  assert.equal(loaded.kujiTickets, 0);
  assert.equal(coalStock.coalStock("flat_charcoal", loaded), initialCoal, "片方所持なら重複の炭に替えない");
}

// ---------------------------------------------------------------- 4. SAVE/LOAD: 周回の中ではくじ券・限定の台・箱・初回特典と道具の色を保つ。壊れた値は0
s = core.newGame();
Object.assign(s, { chapter: 5, kujiTickets: 3 });
s.ramuneStock = d.state.ramuneStock;
s.flags._kuji_s_ramune = d.state.flags._kuji_s_ramune;
s.flags._kuji_tool_skins = collection.state.flags._kuji_tool_skins;
assert.equal(equipSkin(s, "hose", g.aSkins[1]), true);
assert.equal(equipSkin(s, "tongs", other.aSkins[0]), true);
assert.equal(equipSkin(s, "mouthpiece", "regalia"), true);
s.owned.push("stand_custom_melty");
assert(equipSkin(s, "rig", "stand_custom_melty"));
s.kuji.g20000 = { order: [0, 1, 2], drawn: 1, emptyDay: null, prizes: [], lastOne: null };
core.save();
s = core.load();
assert.equal(s.kujiTickets, 3, "くじ券はSAVE/LOADで残る");
assert.deepEqual(s.ramuneStock, { totemo_sugoi_ramune: 1 });
assert.deepEqual(s.flags._kuji_s_ramune, { g20000: true }, "限定台くじの受取記録はSAVE/LOADで残る");
for (const grade of Object.values(kuji.grades)) assert(grade.aSkins.every(id => ownsSkin(s, id)));
assert.equal(equippedSkin(s, "hose").id, g.aSkins[1]);
assert.equal(equippedSkin(s, "tongs").id, other.aSkins[0]);
assert.equal(equippedSkin(s, "mouthpiece").id, "regalia");
assert.deepEqual(Object.keys(s.flags._kuji_tool_skins.unlocked).sort(), [...collected].sort(), "A・B・C賞の所持をすべて保存");
assert.equal(equippedSkin(s, "rig").id, "stand_custom_melty");
const beforeCarry = structuredClone(s.flags._kuji_tool_skins);
const carried = buildCarryPackage(s);
assert.deepEqual(carried.flags._kuji_tool_skins, {
  ...beforeCarry, unlocked: { ...beforeCarry.unlocked, stand_custom_melty: true },
}, "周回時に限定台の箱をリセットしても仕上げ・所持色・選択は引き継ぐ");
assert.deepEqual(s.flags._kuji_tool_skins, beforeCarry, "元のセーブは書き換えない");
assert(!carried.owned.includes("stand_custom_melty"));
assert.equal(equippedSkin(carried, "rig").id, "stand_custom_melty");
assert(s.owned.includes("stand_custom_melty"));
assert.equal(s.kuji.g20000.drawn, 1);
{
  const current = localStorage.getItem(core.SAVE_KEY);
  const old = { ...JSON.parse(current), schema: 30, kujiTickets: 1 };
  localStorage.setItem(core.SAVE_KEY, JSON.stringify(old));
  assert.equal(core.load().kujiTickets, 20, "旧限定券1枚は当時の1万円分。新価格で再評価しない");
  localStorage.setItem(core.SAVE_KEY, current);
}
for (const [raw, want] of [[-2, 0], ["5", 0], [2.5, 0], [500, 500], [1200, 1200], [KUJI_TICKET_HARD_MAX + 1, KUJI_TICKET_HARD_MAX], [undefined, 0]]) {
  const saved = JSON.parse(localStorage.getItem(core.SAVE_KEY));
  if (raw === undefined) delete saved.kujiTickets; else saved.kujiTickets = raw;
  localStorage.setItem(core.SAVE_KEY, JSON.stringify(saved));
  assert.equal(core.load().kujiTickets, want, `保存の値 ${raw} → ${want}`);
}

// ---------------------------------------------------------------- 5. #2455: 育成報酬を付けない・どの条件からも参照しない
{
  const emptied = grade => ({ order: [0, 0], drawn: 2, emptyDay: 9 });
  const g1 = growth.newGrowth();
  const limitedOnly = growth.claimPlayRewards(g1, { chapter: 5, flags: {}, trpg: { cleared: {} }, kuji: { g20000: emptied() } });
  assert.deepEqual(limitedOnly, [], "限定台くじを引き切っても経験値は無い");
  assert.equal(g1.xp, 0);
  assert(!Object.keys(g1.rewards).some(k => k.includes("g20000")), "受け取りの記録も作らない");
  const g2 = growth.newGrowth();
  const control = growth.claimPlayRewards(g2, { chapter: 5, flags: {}, trpg: { cleared: {} }, kuji: { g10000: emptied(), g20000: emptied() } });
  assert.deepEqual(control, [{ label: "くじのラストワン賞", grade: "g10000", xp: 60, parts: [] }], "通常くじの初回ラストワン賞だけに経験値を付ける");
  assert.equal(g2.xp, 60);
  assert.equal(g2.earned, 0);
  assert.deepEqual(growth.claimPlayRewards(g2, { chapter: 5, flags: {}, kuji: { g1000: emptied() } }), [], "別の店でも2回目は付けない");
  assert.equal(g2.xp, 60);
}
// 限定の台・限定台くじ・くじ券の参照は、くじや保存・周回、券の配布元など下記のファイルに限る。
// 心得の盤（growth-board-data.js）・大会・エンディング・進行・実績は参照しない。
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(new URL(dir, root), { withFileTypes: true })) {
    const rel = `${dir}${e.name}`;
    if (e.isDirectory()) { if (e.name !== "node_modules" && e.name !== "bundle") walk(`${rel}/`, out); }
    else if (/\.(js|mjs|json)$/.test(e.name)) out.push(rel);
  }
  return out;
};
const files = [...walk("remake/js/"), ...walk("remake/data/"), ...walk("data/")];
assert(files.length > 100, "走査が働いている");
const RULES = [
  // shop-equipment-art.js は tools/build_shop_equipment_art.py が作る絵の対応表（絵の場所だけで、性能・入手の判定は無い）
  // scene-art.js は自室に置く絵の対応（#3418。置く台の見た目だけで、性能・入手の判定は無い）
  // versus/duel-tools.js は水煙VSの選手が使う台の見た目（あげはの MELTY PUFF だけ。性能・入手の判定は無い）
  [new RegExp(`\\b(${[...onlyIds, "g20000"].join("|")})\\b`), ["data/equipment.json", "data/kuji.json", "remake/js/core/rules.js", "remake/js/daily/shop-equipment-art.js", "remake/js/core/scene-art.js", "remake/js/versus/duel-tools.js"]],
  [/\b(KUJI_LIMITED_GRADES|KUJI_ONLY_EQUIPMENT)\b/, ["remake/js/core/rules.js", "remake/js/core/carry.js", "remake/js/core/cycle-start.js", "remake/js/core/growth.js", "remake/js/core/growth-board-data.js"]],
  // くじ券を渡してよい所: アワードの報酬（core/award-rewards.js）・侠煙堂の合言葉（core/gift-code.js）・
  // Dr.fookah の買い物のサービス（daily/shop.js・GCH27）・
  // 第5章の出張シーシャの依頼（DLV・chapters/ch5-catering.js）と各地の店めぐり帳（MGR・chapters/ch5-shop-stamps.js）。
  // どれも火種は動かさない
  // dev/debug-kuji.js はデバッグ試遊の使い捨て state への付与と表示だけ（保存されず、本編の付与経路ではない）
  [/\b(kujiTickets|grantKujiTickets|KUJI_TICKET_MAX)\b|kuji-tickets\.js/, ["remake/js/core/rules.js", "remake/js/core/state.js", "remake/js/core/carry.js", "remake/js/core/cycle-start.js", "remake/js/daily/kuji-tickets.js", "remake/js/daily/kuji.js",
    "remake/js/core/award-rewards.js", "remake/js/core/gift-code.js", "remake/js/daily/shop.js", "remake/js/chapters/ch5-catering.js", "remake/js/chapters/ch5-shop-stamps.js", "remake/js/dev/debug-kuji.js"]],
  // 配布元で券を使うことはできない。消費はくじを引くときだけ。
  [/\bspendKujiTickets?\b/, ["remake/js/daily/kuji-tickets.js", "remake/js/daily/kuji.js"]],
  [/\bkuji_only\b/, ["data/equipment.json", "remake/js/daily/kuji.js", "remake/js/daily/shop.js"]],
];
for (const [re, allowed] of RULES) {
  const hits = files.filter(f => re.test(readText(f)));
  assert.deepEqual(hits.filter(f => !allowed.includes(f)), [], `${re} を参照してよいのは ${allowed.join("・")} だけ`);
}
// 心得の盤の定義には名前（説明の注記）しか出てこない。growth.js では「育成報酬を付けない」除外にだけ使う。
assert.doesNotMatch(readText("remake/js/core/growth-board-data.js").replace(/\/\*\*[\s\S]*?\*\//g, ""), /KUJI_LIMITED_GRADES|KUJI_ONLY_EQUIPMENT/);
const growthUses = readText("remake/js/core/growth.js").split("\n").filter(l => /KUJI_LIMITED_GRADES|KUJI_ONLY_EQUIPMENT/.test(l) && !/^\s*import /.test(l));
assert.deepEqual(growthUses.map(l => l.trim()), ["if (KUJI_LIMITED_GRADES.includes(grade)) continue;"], "growth.js は限定台くじを育成報酬から外すだけ");

console.log("[kuji limited] PASS: ch5 tier data, 3 kuji-only stands = top shop stand, dupe→ticket, ticket draw, save/load, no hidane / no references (#2455)");
