// 自分で組んだ一台に名前をつけて、レシピ帳に残す（RCP01・#5265）: 名前の整え方・保存と壊れた件・書いた順・聞く条件・
// 魂の一台の選択・香りの記憶・メモ魔・周回・葉の改名。
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.document = { addEventListener() {}, querySelector() { return null; } };
globalThis.window = {};
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const data = name => JSON.parse(fs.readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"))[name];
const { DB } = await import("../js/core/data.js");
DB.flavors = data("flavors"); DB.flavorById = Object.fromEntries(DB.flavors.map(f => [f.id, f])); DB.recipes = data("recipes");
const core = await import("../js/core/state.js");
const own = await import("../js/core/own-recipes.js");
const { asksOwnName, recipeMix } = await import("../js/daily/home-shisha.js");
const { plainOwnName, ownMixText } = await import("../js/daily/own-recipe.js");
const { evaluateMix } = await import("../js/craft/steps.js");
const { bonusOf } = await import("../js/craft/score.js");
const { growthCraftMemo, growthRecallOptions, homeTrials, rememberGrowthCraft, rememberHomeTrial } = await import("../js/core/growth-memory.js");
const growth = await import("../js/core/growth.js");
const { buildCarryPackage } = await import("../js/core/carry.js");
growth.setGrowthPreview(true);
const F = DB.flavorById;

// 名前: 1行・16字まで。タグはただの文字のまま（表示は textContent）。空白だけなら空
assert.equal(own.cleanOwnName("  夜更かし\n の　一杯 "), "夜更かし の 一杯");
assert.equal(own.cleanOwnName("あ".repeat(40)), "あ".repeat(16));
assert.equal(own.cleanOwnName("😀".repeat(20)), "😀".repeat(16), "surrogate pairs are not split");
assert.equal(own.cleanOwnName("\u202Eabc\u0007"), "abc");
assert.equal(own.cleanOwnName("<b>強</b>"), "<b>強</b>");
for (const empty of ["", "　 ", null, undefined]) assert.equal(own.cleanOwnName(empty), "");
assert.equal(plainOwnName({ mint: 4, orange: 8 }), "オレンジとミント");
assert(Array.from(plainOwnName({ double_apple: 4, grapefruit: 4, passion_fruit: 4 })).length <= own.OWN_NAME_MAX);
assert.equal(ownMixText({ mint: 4, orange: 8 }), "オレンジ 8g・ミント 4g");
assert.deepEqual(own.ownRatio({ orange: 8, mint: 4 }), { orange: 2, mint: 1 });
assert.deepEqual(own.ownRatio({ orange: 7, mint: 5 }), { orange: 7, mint: 5 });

// 保存の形が見る12gは、家の一服の量と同じ
const { HOME_GRAMS } = await import("../js/craft/mix-ratio.js");
const { isOwnMix } = await import("../js/core/recipe-book.js");
assert.deepEqual([HOME_GRAMS - 1, HOME_GRAMS, HOME_GRAMS + 1].map(g => isOwnMix({ mint: g })), [false, true, false]);

// 残す・同じ一杯は二つ残さない・12gでない物は残さない。LOADしても変わらない
{
  const s = core.newGame(); s.day = 6;
  const first = own.addOwnRecipe(s, { name: "宿題の夜", mix: { lemon: 7, vanilla: 5 } });
  assert.deepEqual(first, { id: "own_1", name: "宿題の夜", mix: { lemon: 7, vanilla: 5 }, day: 6 });
  assert.equal(own.addOwnRecipe(s, { name: "別の名前", mix: { vanilla: 5, lemon: 7 } }), null);
  assert.equal(own.addOwnRecipe(s, { name: "軽い", mix: { lemon: 6 } }), null);
  assert.equal(own.addOwnRecipe(s, { name: " ", mix: { lemon: 6, mint: 6 } }), null);
  own.addOwnRecipe(s, { name: "二杯目", mix: { lemon: 6, mint: 6 } });
  core.save(); core.load();
  assert.deepEqual(own.ownRecipes(core.state, F).map(r => [r.id, r.name]), [["own_1", "宿題の夜"], ["own_2", "二杯目"]]);
  assert.ok(!own.renameOwnRecipe(core.state, "own_1", ""), "空の名前には変えない");
  assert.equal(own.renameOwnRecipe(core.state, "own_1", "冬休みの夜").name, "冬休みの夜");
  assert.equal(own.removeOwnRecipe(core.state, "own_2"), true);
  assert.equal(own.removeOwnRecipe(core.state, "own_2"), false);
  assert.equal(own.addOwnRecipe(core.state, { name: "三杯目", mix: { lemon: 4, mint: 8 } }).id, "own_2");
}

// 魂の一台の印は、名前の変更・保存・周回に追従する。一台を選び直すと旧レシピには印が残らない。
{
  const s = core.newGame();
  const first = own.addOwnRecipe(s, { name: "帰り道", mix: { orange: 8, mint: 4 } });
  assert.equal(own.soulRecipe(s, F), null);
  assert.equal(own.setSoulRecipe(s, first.id), true);
  const next = own.addOwnRecipe(s, { name: "月明かり", mix: { mint: 5, lemon: 7 } });
  for (const id of [undefined, "", "own_999", DB.recipes[0].id]) assert.equal(own.setSoulRecipe(s, id), false);
  assert.equal(own.soulRecipe(s, F).id, first.id);
  assert.equal(own.setSoulRecipe(s, next.id), true);
  assert.equal(Object.hasOwn(s.ownRecipes[0], "soul"), false);
  own.renameOwnRecipe(s, next.id, "三日月");
  core.save(); core.load();
  const loaded = core.state;
  assert.deepEqual(own.soulRecipe(loaded, F), { ...next, name: "三日月", soul: true });
  assert.deepEqual(own.soulRecipe(buildCarryPackage(loaded), F), own.soulRecipe(loaded, F));
  assert.equal(own.setSoulRecipe(loaded, null), true);
  assert.equal(own.soulRecipe(loaded, F), null);
  assert.equal(own.setSoulRecipe(loaded, first.id), true);
  own.removeOwnRecipe(loaded, first.id);
  assert.equal(own.soulRecipe(loaded, F), null);
}

// 壊れた保存は、その件だけ落とす。無い葉の件は保存に残し、画面には出さない
{
  const ok = { id: "own_3", name: "残る", mix: { mint: 12 }, day: 2 };
  const selected = { ...ok, soul: true }, other = { ...ok, id: "own_4", mix: { lemon: 12 } };
  assert.deepEqual(own.sanitizeOwnRecipes([{ ...selected, name: "" }, selected, { ...other, soul: true }]), [selected, other]);
  for (const soul of [false, 1, "true", null]) assert.deepEqual(own.sanitizeOwnRecipes([{ ...ok, soul }]), [ok]);
  assert.equal(own.soulRecipe({ ownRecipes: [{ ...selected, mix: { gone_leaf: 12 } }] }, F), null);
  assert.deepEqual(own.sanitizeOwnRecipes([null, 5, { ...ok, id: "x" }, { ...ok, name: "" }, { ...ok, mix: { mint: 11 } }, { ...ok, mix: { mint: 12.5 } }, { ...ok, after: 3 }, ok]), [ok], "前の版の並び順の値（after）は落とす");
  for (const broken of [undefined, null, {}, "x"]) assert.deepEqual(own.sanitizeOwnRecipes(broken), []);
  assert.deepEqual(own.ownRecipes({ ownRecipes: [{ ...ok, mix: { gone_leaf: 12 } }] }, F), []);
  const old = JSON.parse(JSON.stringify(core.newGame())); delete old.ownRecipes;
  store.set("old-save", JSON.stringify(old));
  assert.deepEqual(core.readSlotMigrated("old-save").ownRecipes, [], "導入前の保存は空から始める");
  const full = { ownRecipes: [] };
  for (let i = 0; i < own.OWN_RECIPE_MAX; i++) full.ownRecipes.push({ ...ok, id: `own_${i + 1}`, mix: { [`leaf_${i}`]: 12 } });
  assert.equal(own.addOwnRecipe(full, { name: "あふれ", mix: { mint: 12 } }), null);
}

// 聞くのは、自分で2種類以上を組んだ、まだ名前の無い一杯だけ。同じ配合をまた作っても聞き直さない
{
  const s = core.newGame(); Object.assign(s, { chapter: 1, day: 6 });
  const result = (mix, more = {}) => ({ mix, again: false, info: evaluateMix({ mode: "home", mix, equip: {} }), ...more });
  const mine = { lemon: 7, vanilla: 5 };
  assert.equal(asksOwnName(result(mine), s), true);
  assert.equal(asksOwnName(result(mine), s, { fromBook: true }), false);
  assert.equal(asksOwnName(result(mine, { again: true }), s), false);
  assert.equal(asksOwnName(result({ lemon: 12 }), s), false);
  assert.equal(asksOwnName(null, s), false);
  // サンプルレシピと同じ配合になっても、自分で組んだ一杯なら同じように聞く（RCE08）
  const sample = DB.recipes.find(x => x.leaf === "blueberry" && x.flavors.length === 2);
  s.flavors.push(...sample.flavors);
  assert.equal(asksOwnName(result(recipeMix(sample, { owned: sample.flavors, stockOf: () => 99 })), s), true);
  own.addOwnRecipe(s, { name: "宿題の夜", mix: mine });
  assert.equal(asksOwnName(result(mine), s), false);
  Object.assign(s, { chapter: 2, day: 9 }); s.flags._ch2_taste_distant = true;
  assert.equal(asksOwnName(result({ lemon: 6, vanilla: 6 }), s), false, "味が遠い間は聞かない");
}

// 採点は、名前をつけても変わらない
{
  const s = core.newGame(), mix = { orange: 8, mint: 4 };
  const before = evaluateMix({ mode: "tournament", mix, equip: {} });
  own.addOwnRecipe(s, { name: "帰り道", mix });
  assert.deepEqual(evaluateMix({ mode: "tournament", mix, equip: {} }), before);
  assert.equal(before.score, 90);
  assert.equal(own.ownRecipeWithLeaves(s, { orange: 1, mint: 1 }, F).name, "帰り道");
  assert.equal(own.ownRecipeWithLeaves(s, { orange: 1, mint: 1, lemon: 1 }, F), null);
}

// 「魂の一台」だけが完成時に総合＋1。材料の順や、決定後の選び直し・再評価には左右されない。
{
  const s = core.newGame(), mix = { lemon: 8, mint: 4 };
  const chosen = own.addOwnRecipe(s, { name: "宵待ちレモン", mix });
  own.addOwnRecipe(s, { name: "月と林檎", mix: { double_apple: 8, mint: 4 } });
  const session = { mode: "tournament", chapter: 1, equip: {}, pullDone: true, pull: {} };
  const judge = (mix, extra = {}) => evaluateMix({ ...session, mix, ...extra });
  assert.equal(judge(mix).soulName, undefined);
  own.setSoulRecipe(s, chosen.id);
  const info = judge({ mint: 4, lemon: 8, orange: 0 });
  assert.equal(info.soulName, chosen.name);
  assert.equal(info.score, 90, "配合点そのものは動かさない");
  assert.equal(judge({ mint: 5, lemon: 7 }).soulName, undefined);
  assert.equal(judge(mix, { mode: "tutorial" }).soulName, undefined);
  assert.equal(judge(mix, { tournamentFormat: { grams: 10 } }).soulName, undefined);
  for (const [grams, lemon] of [[10, 7], [15, 10], [20, 13]]) {
    const resized = judge({ lemon, mint: grams - lemon }, { tournamentFormat: { grams } });
    assert.equal(resized.soulId, chosen.id, `${grams}gの規定量で端数まで再現`);
  }
  const craft = { ...session, mix, mixInfo: info };
  const bonus = cs => bonusOf(cs).bonus - bonusOf({ ...cs, mixInfo: {} }).bonus;
  assert.equal(bonus(craft), 1);
  assert.equal(bonus({ ...craft, pullDone: false }), 0);
  assert.equal(bonus({ ...craft, failed: "burnt" }), 0);
  assert.equal(bonus({ ...craft, pull: { failed: "cold" } }), 0);
  growth.ensureGrowth(s).nodes = ["K02", "K21"];
  assert.equal(growthRecallOptions(s, F, ["mint", "lemon", "double_apple"])[0].id, chosen.id);
  own.setSoulRecipe(s, null);
  assert.equal(judge(mix).soulName, undefined);
  assert.equal(bonus(JSON.parse(JSON.stringify(craft))), 1, "確定した配合をロードしても一度だけ");
  const ring = pull => bonusOf({ ...craft, pull }).bonus - bonusOf(session).bonus;
  assert.equal(ring({ smokeRings: 3 }), 1.5, "離れたジャストは一重");
  assert.equal(ring({ smokeRings: 3, doubleRing: true }), 2, "何度決めても双煙リングは1点まで");
}

// レシピ帳: 名前をつけた一台が名前で並び、同じ配合の「家の試作」とは重ねない
{
  const s = core.newGame(), mix = { orange: 8, mint: 4 };
  growth.ensureGrowth(s).nodes = ["K02"];
  rememberHomeTrial(s, mix, F);
  const recall = () => growthRecallOptions(s, F, ["orange", "mint"]).map(o => o.name);
  assert.deepEqual(recall(), [`家の試作 DAY ${s.day}`]);
  own.addOwnRecipe(s, { name: "帰り道", mix });
  assert.deepEqual(recall(), ["帰り道"]);
  assert.deepEqual(growthRecallOptions(s, F, ["orange"]), [], "使えない葉の一台は出さない");
}

// 家の試作は、名前の有無に関わらず銘柄と量を持ち、直近の3件だけを残す。レシピ帳には、今使える葉だけの配合が並ぶ
{
  const s = core.newGame(), trials = () => homeTrials(s, F), recall = allowed => growthRecallOptions(s, F, allowed);
  const first = { mint: 2, lemon: 10 };
  for (const [i, mix] of [first, { peach: 9, mint: 3 }, { lemon: 10, cool_mint: 2 }, { lemon: 10, mint: 2 }, { lemon: 8, lime: 3, mint: 1 }].entries()) {
    s.day = i + 1;
    rememberHomeTrial(s, mix, F);
  }
  assert.deepEqual(trials().map(t => t.day), [5, 4, 3]);
  assert.deepEqual(trials()[1].mix, first);
  const { growthRules } = await import("../js/core/growth-mode.js");
  growthRules.mode = "board";
  assert.deepEqual(recall(["mint", "lemon"]), [], "旧盤はK02未習得なら出ない");
  growthRules.mode = "level";
  assert.deepEqual(recall(["mint", "lemon"]).map(o => o.mix), [first], "本編では習得前からレシピ帳を使える");
  growth.ensureGrowth(s).nodes = ["K02"];
  s.flavors = ["mint", "lemon"];
  assert.deepEqual(recall(["mint", "lemon"]).map(o => o.mix), [first], "サンプルレシピは並ばない");
  assert.deepEqual(recall(["cool_mint", "lemon"]).map(o => o.mix), [{ lemon: 10, cool_mint: 2 }]);
  s.growth.memory.lastMix = first;
  assert.deepEqual(recall(["mint", "lemon"]).map(o => o.id), ["last"]);
  s.growth.memory.homeTrials = [{ day: 1, mix: { unknown: 12 } }, { day: 2, mix: { lemon: 13 } }, null];
  assert.deepEqual(trials(), []);
}

// 技を選ばずに配合する。前回と同じ銘柄なら順番や分量を変えても有効。
{
  const s = core.newGame();
  const { rememberGrowthMix } = await import("../js/core/growth-memory.js");
  const g = growth.ensureGrowth(s);
  rememberGrowthMix(s, { lemon: 8, mint: 4 });
  const judge = (mix, more) => evaluateMix({ mode: "practice", mix, equip: {}, ...more });
  const varied = { mint: 6, lemon: 6 };
  assert.equal(judge(varied).score, 90);
  g.nodes = ["K02"];
  assert.equal(judge(varied).score, 92);
  assert.equal(judge(varied, { mode: "tutorial" }).score, 90);
  assert.equal(judge({ lemon: 8, cool_mint: 4 }).score, 90);
  assert.equal(judge({ lemon: 4, mint: 4, orange: 4 }).score, 90);
  assert.equal(judge({ mint: 12 }).score, 90);
  assert.equal(judge(varied, { previousLeaves: [] }).score, 90, "再集計時にも制作開始時の履歴を使う");
  const masteryAtStart = { mint: 60 };
  g.nodes = ["M-S2"];
  assert.equal(judge({ mint: 12, lemon: 0 }, { masteryAtStart }).score, 94);
  assert.equal(judge({ mint: 12 }, { masteryAtStart, mode: "tutorial" }).score, 90);
  assert.equal(judge(varied, { masteryAtStart, singleStyle: true }).score, 90);
  const { steamDamageMult } = await import("../js/craft/flavor-life.js");
  const extra = seconds => steamDamageMult({ mode: "practice", steamSeconds: seconds });
  assert.equal(extra(600), 1.5);
  g.nodes = ["K18"];
  assert.deepEqual([480, 540, 600].map(extra), [1, 1.125, 1.25]);
  assert.equal(steamDamageMult({ mode: "tutorial", steamSeconds: 600 }), 1.5);
}

// ブレンドノート（K24）: 名前をつけた一杯と同じ葉の一台は、その一杯に点と前回との差を残す。ほかは「名前のない一台」
{
  const s = core.newGame();
  growth.ensureGrowth(s).nodes = ["K24"];
  const entry = own.addOwnRecipe(s, { name: "帰り道", mix: { orange: 8, mint: 4 } });
  const craft = (mix, total) => ({ mode: "practice", pullDone: true, careHistory: [{}, {}], mix, total });
  assert.equal(rememberGrowthCraft(s, craft({ orange: 7, mint: 5 }, 81), F), true);
  assert.equal(rememberGrowthCraft(s, craft({ orange: 8, mint: 4 }, 84), F), true);
  assert.equal(rememberGrowthCraft(s, craft({ peach: 12 }, 70), F), true);
  assert.deepEqual([growthCraftMemo(s, entry.id).total, growthCraftMemo(s, entry.id).previousTotal, growthCraftMemo(s, "_free").total], [84, 81, 70]);
}

// 周回: 自分の一杯を持ち越す（別の複製）
{
  const s = core.newGame(); own.addOwnRecipe(s, { name: "帰り道", mix: { orange: 8, mint: 4 } });
  const pkg = buildCarryPackage(s);
  assert.deepEqual(pkg.ownRecipes, s.ownRecipes);
  assert.notEqual(pkg.ownRecipes, s.ownRecipes);
}

// 銘柄の統合（旧IDの葉）は、自分の一杯の配合にも届く
{
  const { RETIRED_FLAVOR_IDS } = await import("../js/core/flavor-mastery.js");
  const [oldId, newId] = Object.entries(RETIRED_FLAVOR_IDS)[0] || [];
  if (oldId) {
    const s = core.newGame(); s.ownRecipes = [{ id: "own_1", name: "昔の葉", mix: { [oldId]: 8, lemon: 4 }, day: 1 }];
    core.migrateFlavorIds(s);
    assert.deepEqual(s.ownRecipes[0].mix, { lemon: 4, [newId]: 8 });
  }
}
console.log("[own recipes] PASS: names, save/load, broken entries, when to ask, signature scoring, recall, craft memo, NG+ carry, leaf migration");
