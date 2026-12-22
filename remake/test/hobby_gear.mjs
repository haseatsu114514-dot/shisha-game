// VOL07（#2273・#1904）: ミニゲームの自分の道具。一度だけ買えて、SAVE/LOADで二重購入・二重効果にならない。
// 効き目は小さく、何が変わるかは数値で決まっている（斧の照準針×0.9・DJの▶判定の幅+¼拍・TRPGの盛り上がり1～3から）。
// node --experimental-vm-modules remake/test/hobby_gear.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const store = new Map();
globalThis.localStorage ||= { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };

const core = await import("../js/core/state.js");
const gear = await import("../js/core/hobby-gear.js");
const { axeEffect, HOUSE_AXE, PERSONAL_AXES } = await import("../js/minigames/axe-equipment.js");
const dj = await import("../previews/dj/model.mjs");
const { djUrl } = await import("../js/minigames/dj.js");
const { TrpgSession, HEAT } = await import("../js/trpg/session.js");
const { SETS } = await import("../previews/dj/tracks.mjs");
const { buildCarryPackage } = await import("../js/core/carry.js");

// 1. 品目: どの店で・何章から・いくら・何が変わるか。
const { HOBBY_GEAR } = gear;
assert.deepEqual(Object.keys(HOBBY_GEAR).sort(), ["gear_dice", "gear_dice_2", "gear_dice_3", "gear_hatchet", "gear_hatchet_balanced", "gear_hatchet_precision", "gear_headphones"]);
const expect = { gear_hatchet: ["axe_bar", 1, 5000], gear_hatchet_balanced: ["axe_bar", 1, 9000], gear_hatchet_precision: ["axe_bar", 1, 15000], gear_dice: ["trpg_bar", 2, 1000], gear_dice_2: ["trpg_bar", 2, 3000], gear_dice_3: ["trpg_bar", 2, 10000], gear_headphones: ["club", 3, 20000] };
for (const [id, [venue, chapter, price]] of Object.entries(expect)) {
  const g = HOBBY_GEAR[id];
  assert.deepEqual([g.venue, g.chapterMin, g.price], [venue, chapter, price], id);
  assert(g.name && g.short && g.effect && g.description, `${id} の表示文`);
}
const equipment = JSON.parse(fs.readFileSync(new URL("../../data/equipment.json", import.meta.url), "utf8")).equipment;
for (const id of Object.keys(HOBBY_GEAR)) assert(!equipment.some(e => e.id === id), `${id} はシーシャの機材一覧・売却に混ざらない`);

// 2. 購入: 章が早い・お金が足りないと買えない。一度だけ。SAVE/LOADで1つのまま。
let s = core.newGame();
Object.assign(s, { chapter: 1, money: 20000 });
assert.equal(gear.gearStatus(s, "gear_dice").reason, "chapter", "ダイスは第2章のボドゲカフェから");
assert.equal(gear.buyGear(s, "gear_dice"), false);
assert.equal(gear.buyGear(s, "gear_hatchet"), true);
assert.equal(s.money, 15000);
assert.equal(gear.buyGear(s, "gear_hatchet"), false, "二度目は買えない");
assert.equal(s.money, 15000, "二度目でお金は減らない");
assert.equal(gear.gearStatus(s, "gear_hatchet").reason, "owned");
core.save(); s = core.load(); core.setState(s);
assert.equal(s.owned.filter(id => id === "gear_hatchet").length, 1);
assert.equal(gear.ownsGear(s, "gear_hatchet"), true);
assert.equal(gear.buyGear(s, "gear_hatchet"), false, "LOAD後も買い直せない");
// 柚ヶ谷では帰りの電車賃を残す（Dr.fookah と同じ spendableMoney）。
s = core.newGame();
Object.assign(s, { chapter: 2, money: 1199, flags: { _ch2_region: "widehanga", _ch2_preparation_started: true } });
assert.equal(gear.gearStatus(s, "gear_dice").reason, "money", "帰りの200円を残すと1,000円に届かない");
s.money = 15000;
assert.equal(gear.buyGear(s, "gear_dice_2"), false, "途中からは買えない");
assert.equal(gear.buyGear(s, "gear_dice_3"), false);
assert.equal(s.money, 15000);
s.money = 1200;
assert.equal(gear.buyGear(s, "gear_dice"), true);
assert.equal(s.money, 200);
// 機材ではないので、Dr.fookah の機材一覧や制作の選択肢には出ない（DB.equipById に無い）。周回では購入品として引き継ぐ。
const carried = buildCarryPackage(s);
assert(carried.owned.includes("gear_dice"), "周回でも購入品として残る");

// 既存のダイスが1段目。上位品に買い替えても最初のダイスの来店会話が残る。
assert.equal(gear.diceTier({ owned: ["gear_dice"] }), 1);
for (const [id, price, tier] of [["gear_dice_2", 3000, 2], ["gear_dice_3", 10000, 3]]) {
  s.money = price + 199;
  assert.equal(gear.buyGear(s, id), false);
  assert.equal(gear.diceTier(s), tier - 1);
  assert.equal(s.money, price + 199);
  s.money++;
  assert(gear.buyGear(s, id));
  assert.equal(s.money, 200);
  core.save(); s = core.load(); core.setState(s);
  assert.deepEqual(s.owned.filter(g => g.startsWith("gear_dice")), [id]);
  assert.equal(gear.diceTier(s), tier);
  assert.equal(gear.diceTier(buildCarryPackage(s)), tier);
  assert(gear.ownsGear(s, "gear_dice"));
  s.money = 20000;
  assert.equal(gear.buyGear(s, id), false);
  assert.equal(gear.buyGear(s, "gear_dice"), false);
  assert.equal(s.money, 20000);
}

// 上位斧も同じ購入処理・SAVE/LOAD・周回の購入品経路。旧マイ斧は交換・返金しない。
for (const id of ["gear_hatchet_balanced", "gear_hatchet_precision"]) {
  s = core.newGame();
  Object.assign(s, { chapter: 1, money: HOBBY_GEAR[id].price - 1 });
  s.owned.push("gear_hatchet");
  assert.equal(gear.buyGear(s, id), false, "不足時は購入しない");
  s.money++;
  assert.equal(gear.buyGear(s, id), true);
  assert.equal(s.money, 0);
  assert(s.owned.includes("gear_hatchet"), "旧購入品は交換しない");
  core.save(); s = core.load(); core.setState(s);
  assert.equal(s.owned.filter(item => item === id).length, 1);
  assert.equal(gear.buyGear(s, id), false);
  assert.equal(s.money, 0, "旧購入者への未承認の返金をしない");
  assert(buildCarryPackage(s).owned.includes(id));
}

// 3. 投げる前、個人の斧は横と縦の照準の針を緩める。
assert.equal(gear.AXE_STEADY, 0.9);
assert.equal(HOUSE_AXE.steady, 1);
assert.deepEqual(PERSONAL_AXES.map(axe => axe.steady), [.9, .8, .7]);
for (const [axe, percent] of PERSONAL_AXES.map((axe, i) => [axe, (i + 1) * 10]))
  assert.match(axeEffect(axe), new RegExp(`照準の針が ${percent}% ゆっくり`));

// 4. DJ: ▶の判定の幅だけが前後¼拍広い（PERFECT ±½→±¾拍＝1.5倍）。音程・フェーダーの採点は同じ。
// 2026-11-20（#2456 §4・DJK01・DJK07）: 判定の幅は拍（120 BPM で PERFECT 250・GOOD 1000・OK 2000ms）。ヘッドホンは以前の +10ms から ¼拍（120 BPM で 125ms）へ。
assert.equal(gear.DJ_ALLOWANCE_BEATS, 0.25);
assert.equal(gear.DJ_ALLOWANCE_BEATS, dj.PHONES_ALLOWANCE, "本編とDJの画面で同じ値");
assert.match(gear.HOBBY_GEAR.gear_headphones.effect, /1\/4拍/);
assert.equal(dj.gradeOf(300), "GOOD");
assert.equal(dj.gradeOf(300, dj.PHONES_ALLOWANCE), "PERFECT");
assert.equal(dj.gradeOf(375, dj.PHONES_ALLOWANCE), "PERFECT", "¾拍まで");
assert.equal(dj.gradeOf(376, dj.PHONES_ALLOWANCE), "GOOD");
assert.equal(dj.gradeOf(-2100), "EARLY");
assert.equal(dj.gradeOf(-2100, dj.PHONES_ALLOWANCE), "OK");
assert.equal(dj.gradeOf(2126, dj.PHONES_ALLOWANCE), "LATE");
const base = { playMs: 1100, reached: 4, follow: .8 };
const plain = dj.scoreTransition(base), phones = dj.scoreTransition({ ...base, allowance: dj.PHONES_ALLOWANCE });
assert.deepEqual([plain.parts[0], plain.parts[2]], [phones.parts[0], phones.parts[2]], "音程・フェーダーの点は同じ");
assert.deepEqual([plain.parts[1], phones.parts[1]], [60, 85], "1100msの入りが GOOD 相当に");
assert.equal(dj.scoreTransition({ ...base, playMs: 20 }).total, dj.scoreTransition({ ...base, playMs: 20, allowance: dj.PHONES_ALLOWANCE }).total, "ぴったりの入りは同じ点");
assert.equal(dj.createSet(SETS[0]).allowance, 0);
assert.equal(dj.createSet(SETS[0], Math.random, { allowance: dj.PHONES_ALLOWANCE }).allowance, .25);
assert.equal(dj.createSet(SETS[0], Math.random, { allowance: 999 }).allowance, .5, "上限½拍");
assert.equal(new URL(djUrl(1, { phones: true })).searchParams.get("phones"), "1");
assert.equal(new URL(djUrl(1)).searchParams.get("phones"), null, "持っていなければ付けない");

// 5. TRPG: マイダイスは盛り上がり1～3から。ダイスは振らないので、同じseedの出目は変わらない。
const scenario = JSON.parse(fs.readFileSync(new URL("../../data/dialogue/trpg_ordinary.json", import.meta.url), "utf8"));
const plainTable = new TrpgSession(scenario, { seed: 42 }), diceTable = new TrpgSession(scenario, { seed: 42, warmStart: true });
plainTable.start(); diceTable.start();
assert.equal(plainTable.snapshot().heat, 0);
assert.equal(diceTable.snapshot().heat, 1);
assert.deepEqual(diceTable.snapshot().heatLog.at(-1), { amount: 1, reason: "マイダイスを卓に並べた", heat: 1, tier: 0 });
assert(1 < HEAT.tiers[0], "1では勢い（判定+4）はまだ付かない");
assert.equal(diceTable.snapshot().momentum, 0);
assert.deepEqual(Array.from({ length: 6 }, () => diceTable.die()), Array.from({ length: 6 }, () => plainTable.die()), "出目の並びは同じ");
assert.equal(new TrpgSession(scenario, { seed: 42, warmStart: "yes" }).warmStart, false);
for (const level of [1, 2, 3]) {
  const table = new TrpgSession(scenario, { seed: 42, warmStart: level });
  table.start();
  assert.equal(table.snapshot().heat, level, "効果を重ねない");
  assert.equal(table.snapshot().momentum, level === 3 ? 1 : 0, "盛り上がりの通常の閾値で勢いが付く");
  assert.equal(table.die(), new TrpgSession(scenario, { seed: 42 }).die());
}

console.log("PASS hobby gear: venues, one purchase across save/load, hatchet aim needle ×0.9, headphones ±¼ beat, dice start the table warm");
