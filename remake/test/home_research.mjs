// 寝る前の家シーシャの研究（HSN04〜08・2026-12-04）: レシピの割合の目安・見つける／近い／組み合わせは合う・研究ノート・メモの時系列。
// node remake/test/home_research.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { completeRecipeNote, recipeMemoAfter, restoreSocialRecipes, sceneRecipeNote } from "../js/core/recipe-book.js";

globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const store = new Map();
globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const { DB } = await import("../js/core/data.js");
const { newGame, readSlotMigrated } = await import("../js/core/state.js");
const research = await import("../js/daily/home-research.js");
const home = await import("../js/daily/home-shisha.js");
const rig = await import("../js/daily/home-rig.js");
const { evaluateMix, isTournamentFlavorLegal } = await import("../js/craft/steps.js");
const { captureImpression, mixFinish } = await import("../js/craft/mix-impression.js");
const { temperatureBands } = await import("../js/craft/temperature-model.js");

const read = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const flavors = read("../../data/flavors.json").flavors;
DB.flavors = flavors;
DB.flavorById = Object.fromEntries(flavors.map((f) => [f.id, f]));
DB.equipment = read("../../data/equipment.json").equipment;
DB.equipById = Object.fromEntries(DB.equipment.map((e) => [e.id, e]));
DB.recipes = read("../../data/recipes.json").recipes;
DB.dialogues = {};
const recipe = (id) => DB.recipes.find((r) => r.id === id);
const widthOf = (text) => [...text].reduce((sum, ch) => sum + (/[\x20-\x7e]/.test(ch) ? 0.5 : 1), 0);

// データ（HSN07・HSN08）: 氷レモネードは没。どのレシピも割合の目安を持ち、12gで目安どおりに作れて、家で見つかる。
assert(!DB.recipes.some((r) => r.id === "ice_lemonade"), "ice_lemonade is dropped");
const keys = new Set();
for (const r of DB.recipes) {
  assert(r.ratio && typeof r.ratio === "object", `${r.id}: ratio`);
  assert.deepEqual(Object.keys(r.ratio).sort(), [...r.flavors].sort(), `${r.id}: ratio keys must match flavors`);
  for (const v of Object.values(r.ratio)) assert(Number.isInteger(v) && v > 0, `${r.id}: ratio values are positive integers`);
  const key = [...r.flavors].sort().join("+");
  assert(!keys.has(key), `${r.id}: each family set belongs to one recipe`);
  keys.add(key);
  // レシピ帳から作る配合（12g）は、その場で見つかる配合になっている
  const mix = Object.fromEntries(r.flavors.map((f) => [f, 0]));
  const made = home.recipeMix(r, { stockOf: () => 99, owned: r.flavors });
  assert(made, `${r.id}: can be made with 12g`);
  assert.equal(Object.values(made).reduce((a, b) => a + b, 0), home.HOME_GRAMS);
  Object.assign(mix, made);
  assert.equal(research.ratioFit(r, mix).level, "found", `${r.id}: recipe-book mix is on the ratio ${JSON.stringify(mix)}`);
  assert.equal(research.recipeForMix(mix)?.id, r.id);
}

// 公開ミックスから採った組は、比率がいくつあっても一組一名。少量の葉も再現時に落とさない。
const added = DB.recipes.filter(r => r.id.startsWith("mix_"));
const { DUBAI_FLAVORS, releasedFlavor } = await import("../js/daily/shop.js");
const onSale = DUBAI_FLAVORS.filter(id => releasedFlavor(id, 4));
assert.equal(added.length, 326);
assert.equal(new Set(DB.recipes.map(r => r.name)).size, DB.recipes.length);
assert.equal(added.filter(r => r.inspiration).length, 18);
assert.equal(added.filter(r => r.occasion).length, 4);
assert.equal(added.flatMap(r => [r.ratio, ...(r.variations || [])]).length, 374);
for (const r of added) {
  assert.equal(r.flavors.every(id => flavors.some(f => (f.family || f.id) === id && f.leaf !== "dark")), true);
  for (const [variation, ratio] of [r.ratio, ...(r.variations || [])].entries()) {
    assert.deepEqual(Object.keys(ratio), r.flavors);
    assert(Object.values(ratio).every(n => Number.isInteger(n) && n > 0));
    const s = { day: 8, recipes: {}, flags: {} };
    let entry;
    // 製品版の採用分（tier あり）だけが家で見つかる。保管分は比率が合っても記帳も気づきもしない（#5265）。
    // 場面解禁が先の story は、解禁前なのでここでは見つからない（解禁後の発見は個別の検査で見る）。
    if (r.tier && r.tier !== "sample" && !(r.scene_unlock && !r.free_discovery)) {
      assert.equal(research.settleResearch(s, ratio).recipe, r);
      entry = s.recipes[r.id];
      assert.equal(entry.variation ?? 0, variation);
    } else if (!r.tier || r.tier === "sample") {
      // 保管分と入門用の3件は、比率が合っても家では記帳も気づきもしない（入門用は最初から本で見られる）。
      assert.equal(research.settleResearch(s, ratio), null, `${r.id}: archived/sample recipes are not discovered`);
      assert.deepEqual(s.recipes, {});
      assert.equal(s.flags[research.RESEARCH_FLAG], undefined);
      entry = { variation }; // 再現の検査は発見とは別に、その比率の版で見る
    }
    const replay = home.recipeMix(r, { owned: onSale, stockOf: () => 99, entry });
    assert(replay, `${r.id}: 店で買える葉で再現できる`);
    if (r.id === "mix_008") assert(replay.strawberry > 0 && !replay.afsahr_strawberry, "いちごの酸っぱい顔は市販のAH苺で再現できる");
    assert.equal(Object.keys(replay).length, r.flavors.length);
    assert.equal(Object.values(replay).reduce((n, g) => n + g), 12);
    assert.equal(research.ratioFit({ ratio }, replay).level, "found", r.id);
  }
}

// 寄り道と交流は、一場面を読み終えたときだけ対応する一台が加わる。
const scenes = ["ch1_spots", "ch1_events", "ch2_city", "ch2_deliveries", "ch3_tokyo_daily", "ch4_dubai_daily"];
const finalNotes = scenes.flatMap(file => read(`../../data/dialogue/${file}.json`).dialogues)
  .map(scene => scene.lines.at(-1)).filter(line => line?.type === "note" && line.note_id.startsWith("recipe_scene_mix_"));
const memories = added.filter(r => r.inspiration || r.occasion);
assert.deepEqual(finalNotes.map(line => line.note_id).sort(), memories.map(sceneRecipeNote).sort());
for (const r of memories) {
  assert(r.free_discovery && r.memo);
  const s = { flags: {}, recipes: {}, day: 5 };
  assert.equal(completeRecipeNote(s, r, sceneRecipeNote(r)), r);
  assert.equal(completeRecipeNote(s, r, sceneRecipeNote(r), 6), null);
  assert.deepEqual(s.recipes[r.id], { day: 5, memory: true });
}

// 判定の境界: ピーチ3：ミント1（12g で 9:3）。1g ずれまでは見つかる、2g ずれは「もう少し」、それより遠いと組み合わせだけ。
const peach = recipe("peach_sorbet");
const level = (p, m) => research.ratioFit(peach, { peach: p, mint: m })?.level;
for (const [p, m] of [[9, 3], [8, 4], [10, 2]]) assert.equal(level(p, m), "found", `peach ${p} / mint ${m}`);
for (const [p, m] of [[7, 5], [11, 1]]) assert.equal(level(p, m), "near", `peach ${p} / mint ${m}`);
for (const [p, m] of [[6, 6], [3, 9]]) assert.equal(level(p, m), "pair", `peach ${p} / mint ${m}`);
assert.equal(research.ratioFit(peach, { peach: 7, mint: 5 }).short, "peach");
assert.equal(research.ratioFit(peach, { peach: 7, mint: 5 }).long, "mint");
assert.equal(research.ratioFit(peach, { peach: 11, mint: 1 }).short, "mint");
assert.equal(research.ratioFit(peach, { peach: 9, mint: 3 }).short, null);
assert.equal(research.ratioFit(peach, { peach: 12 }), null, "a missing family is not on the ratio");
// 同じ系統の銘柄は合算（ミント1g＋クールミント2g）。別の葉が混ざると組み合わせが違う
assert.equal(research.ratioFit(peach, { peach: 9, mint: 1, cool_mint: 2 }).level, "found");
assert.equal(research.recipeForMix({ peach: 8, mint: 3, vanilla: 1 }), null);
assert.equal(research.recipeForMix({ peach: 12 }), null);
assert.equal(research.recipeForMix({}), null);
// 三種: マンゴー2：ピーチ2：ミント1（12g で 5:5:2）
const summer = recipe("melty_summer");
assert.equal(research.ratioFit(summer, { mango: 5, peach: 5, mint: 2 }).level, "found");
assert.equal(research.ratioFit(summer, { mango: 6, peach: 3, mint: 3 }).level, "near");
assert.equal(research.ratioFit(summer, { mango: 6, peach: 3, mint: 3 }).short, "peach");
assert.equal(research.ratioFit(summer, { mango: 2, peach: 2, mint: 8 }).level, "pair");
// 黄金比とは別。家での判定は配合の点を動かさない
newGame();
assert.equal(evaluateMix({ mode: "home", mix: { peach: 9, mint: 3 }, equip: { bowl: "silicone_bowl" } }).golden, null);

// 総量や銘柄ではなく、各系統の割合が目安から±10ポイント以内なら制作・家・大会で同時に成立。
for (const [mix, found] of [
  [{ peach: 13, mint: 7 }, true], [{ peach: 17, mint: 3 }, true],
  [{ peach: 7.8, mint: .1, nightside_blast_mint: 4.1 }, true], [{ peach: 10.2, mint: 1.8 }, true],
  [{ peach: .85, mint: .05, cool_mint: .1 }, true], [{ peach: .851, mint: .049, cool_mint: .1 }, false],
  [{ peach: 12.99, mint: 7.01 }, false], [{ peach: 17.01, mint: 2.99 }, false],
  [{ peach: 9, mint: 3, lemon: .1 }, false], [{ peach: 9, mint: 3, lemon: 0 }, true],
]) {
  const s = newGame(), expected = found ? peach.id : undefined;
  const info = evaluateMix({ mode: "practice", mix, equip: {} });
  assert.equal(info.recipe?.id, expected, JSON.stringify(mix));
  assert.equal(info.score, 90);
  assert.deepEqual(s.recipes, {}, "preview does not record a recipe");
  assert.equal(research.discoverRecipe(s, mix, { via: "tournament" })?.id, expected);
  assert.equal(research.settleResearch(newGame(), mix)?.level === "found", found);
}
assert.equal(research.ratioFit(peach, { peach: 9, mint: 3, lemon: .1 }), null);
assert.equal(research.ratioFit(summer, { mango: 5, peach: 3, mint: 2 }).level, "found");
assert.equal(research.ratioFit(summer, { mango: 4.9, peach: 2.9, mint: 2.2 }).level, "near");

// 4系統のうち、目安が10%未満の葉も必要。少量でも最大のずれを丸めずに判定する。
{
  const hidden = recipe("my_own_bowl");
  const tiny = { cardamom: .01, dragonfruit: .62, vanilla: .37, black_tea: .2 };
  assert.equal(research.ratioFit(hidden, tiny).level, "found"); // ドラゴンフルーツがちょうど+10ポイント
  assert.equal(research.ratioFit(hidden, { ...tiny, dragonfruit: .621, vanilla: .369 }).level, "near");
  assert.equal(research.ratioFit(hidden, { ...tiny, cardamom: 0, dragonfruit: .6, vanilla: .4 }), null);
}

// 第4章の自由課題。同じ出来なら、自作・発見前・記帳済みのいずれも同じ配合点で満点まで届く。
{
  const s = newGame();
  s.chapter = 4;
  const sorbet = { peach: 9, mint: 3 };
  const original = { peach: 8, mint: 3, vanilla: 1 };
  function checkFinish(mix, expectedRecipe) {
    const cs = { mode: "tournament", mix, equip: {}, pullDone: true };
    cs.mixInfo = evaluateMix(cs);
    assert.equal(cs.mixInfo.regOk, true);
    assert.equal(cs.mixInfo.recipe?.id, expectedRecipe);
    assert.equal(cs.mixInfo.score, 90);
    const { center } = temperatureBands(cs);
    cs.pull = { score: 80, temp: center, inZone: true };
    cs.pull.impression = captureImpression(cs, cs.pull);
    assert.equal(mixFinish(cs).mixScore, 94);
    cs.careHistory = [100, 100].map(score => ({ ...cs.pull, score }));
    assert.equal(mixFinish(cs).mixScore, 100);
  }
  checkFinish(original, undefined);
  checkFinish(sorbet, peach.id);
  assert.deepEqual(s.recipes, {});
  assert.equal(research.discoverRecipe(s, sorbet, { via: "tournament" }), peach);
  checkFinish(sorbet, peach.id);
  checkFinish(original, undefined);
}

// 仮レシピからの移行でも、すでに記帳したID・入手日・経路でレシピ帳を引ける。
{
  const entries = { south_breeze: { day: 3, home: true }, peach_afternoon: { day: 7, tournament: true }, moonlit_duet: { day: 9 } };
  localStorage.setItem("old-recipes", JSON.stringify({ ...newGame(), schema: 33, recipes: entries }));
  const migrated = readSlotMigrated("old-recipes");
  assert.deepEqual(migrated.recipes, entries);
  for (const id of Object.keys(entries)) {
    const r = recipe(id);
    const mix = home.recipeMix(r, { stockOf: () => 12, owned: r.flavors });
    assert.equal(research.ratioFit(r, mix).level, "found");
    assert.equal(research.settleResearch(migrated, mix), null);
  }
  assert.deepEqual(migrated.recipes, entries);
}

// 成長で呼び出す既知レシピを12gに換算しても、すべての目安が成立する。
{
  const growth = await import("../js/core/growth.js");
  const { growthRecallOptions } = await import("../js/core/growth-memory.js");
  const s = newGame();
  growth.ensureGrowth(s).nodes = ["K02"];
  s.recipes = Object.fromEntries(DB.recipes.map(r => [r.id, { day: 1 }]));
  // 家用のほか、各大会までに発売された葉だけで作れる組の目安も整数gで再現する。
  for (const [chapter, weight] of [[0, undefined], [1, 10], [2, 15], [3, 20], [4, 20]]) {
    const allowed = Object.keys(DB.flavorById).filter(id => !chapter || isTournamentFlavorLegal(id, chapter));
    const families = new Set(allowed.map(id => DB.flavorById[id].family || id));
    const options = growthRecallOptions(s, DB.recipes, DB.flavorById, allowed, weight);
    assert.equal(options.length, DB.recipes.filter(r => r.flavors.every(f => families.has(f))).length);
    for (const { id, mix } of options) {
      assert.equal(Object.values(mix).reduce((a, b) => a + b, 0), weight ?? 12);
      assert(Object.values(mix).every(g => Number.isInteger(g) && g >= 1));
      assert.equal(evaluateMix({ mode: "practice", mix, equip: {} }).recipe?.id, id, id);
    }
  }
}

// 2対1で発見したら、等量の代表例より先に、その人の比でレシピ帳から復元する。
{
  const { growthRecallOptions } = await import("../js/core/growth-memory.js");
  const s = newGame();
  const mix = { double_apple: 8, lychee: 4 };
  const named = research.discoverRecipe(s, mix, { via: "tournament", day: 4 });
  assert.equal(named.id, "mix_001");
  assert.equal(research.settleResearch(s, { double_apple: 6, lychee: 6 }), null);
  localStorage.setItem("ratio-recipe", JSON.stringify(s));
  const saved = readSlotMigrated("ratio-recipe");
  const entry = saved.recipes[named.id];
  assert.deepEqual(entry, { day: 4, tournament: true, variation: 1 });
  assert.deepEqual(home.recipeMix(named, { entry, owned: named.flavors, stockOf: () => 10 }), mix);
  (await import("../js/core/growth.js")).ensureGrowth(saved).nodes = ["K02"];
  assert.deepEqual(growthRecallOptions(saved, DB.recipes, DB.flavorById, Object.keys(mix))[0].mix, mix);
}

// 名前の有無にかかわらず、試作は銘柄と量を保持。香りの記憶で使える葉だけが候補になる。
{
  const { homeTrials, rememberHomeTrial, growthRecallOptions } = await import("../js/core/growth-memory.js");
  const { ensureGrowth } = await import("../js/core/growth.js");
  const s = newGame(), flavors = DB.flavorById;
  const trials = () => homeTrials(s, flavors);
  const recall = allowed => growthRecallOptions(s, DB.recipes, flavors, allowed);
  assert.deepEqual(trials(), []);
  const original = { mint: 2, lemon: 10 };
  for (const [i, mix] of [original, { peach: 9, mint: 3 }, { lemon: 10, cool_mint: 2 }, { lemon: 10, mint: 2 }, { lemon: 8, lime: 3, mint: 1 }].entries()) {
    s.day = i + 1;
    rememberHomeTrial(s, mix, flavors);
  }
  assert.deepEqual(trials().map(t => t.day), [5, 4, 3]);
  assert.deepEqual(trials()[1].mix, original);
  assert.deepEqual(recall(["mint", "lemon"]), []);
  ensureGrowth(s).nodes = ["K02"];
  assert.deepEqual(recall(["mint", "lemon"]).map(o => o.mix), [original]);
  assert.deepEqual(recall(["cool_mint", "lemon"]).map(o => o.mix), [{ lemon: 10, cool_mint: 2 }]);
  s.growth.memory.lastMix = original;
  assert.deepEqual(recall(["mint", "lemon"]).map(o => o.id), ["last"]);
  assert.deepEqual(s.recipes, {});
  s.growth.memory.homeTrials = [{ day: 1, mix: { unknown: 12 } }, { day: 2, mix: { lemon: 13 } }, null];
  assert.deepEqual(trials(), []);
}

// 研究ノート: ヒントを聞いた一台だけ、近い・組み合わせを研究ノートへ（実際に詰めた銘柄の名前で）。見つけたらレシピ帳に載り、ノートから消える。
{
  const s = newGame(); s.day = 5;
  const hear = (id) => { s.flags[`_note_${recipe(id).hint_note}`] = true; };
  assert.equal(research.settleResearch(s, { lemon: 12 }), null, "no recipe for a single leaf");
  assert.equal(research.settleResearch(s, { lemon: 7, lime: 5 }), null, "nobody has hinted at it yet");
  assert.equal(s.flags[research.RESEARCH_FLAG], undefined);
  hear("lime_second_puff"); hear("luqaimat");
  const near = research.settleResearch(s, { ice_lemon: 7, lime: 5 });
  assert.deepEqual([near.level, near.recipe.id, near.short, near.long], ["near", "lime_second_puff", "ice_lemon", "lime"]);
  assert.deepEqual(s.flags[research.RESEARCH_FLAG].lime_second_puff, { level: "near", short: "ice_lemon", long: "lime", mix: { ice_lemon: 7, lime: 5 }, day: 5 });
  assert.deepEqual(s.recipes, {}, "near does not add the recipe");
  const pair = research.settleResearch(s, { honey: 2, cardamom: 10 });
  assert.equal(pair.level, "pair");
  assert.deepEqual(research.researchNotes(s).map((n) => [n.id, n.level]), [["lime_second_puff", "near"], ["luqaimat", "pair"]]);
  s.day = 6;
  const found = research.settleResearch(s, { lemon: 9, lime: 3 });
  assert.deepEqual([found.level, found.recipe.id, found.hinted], ["found", "lime_second_puff", true]);
  assert.deepEqual(s.recipes.lime_second_puff, { day: 6, home: true });
  assert.deepEqual(Object.keys(s.flags[research.RESEARCH_FLAG]), ["luqaimat"]);
  assert.equal(research.settleResearch(s, { lemon: 9, lime: 3 }), null, "a recipe already in the book is not researched again");
  assert.deepEqual(s.recipes.lime_second_puff, { day: 6, home: true }, "the discovery day stays");
  assert.equal(research.settleResearch(s, recipe("luqaimat").ratio).level, "found");
  assert.equal(s.flags[research.RESEARCH_FLAG], undefined, "an empty notebook leaves no flag");
  // 壊れた保存・知らないID・載ったレシピ・旧セーブの通常発見の気づきは読まない（保存は直さない）
  s.flags[research.RESEARCH_FLAG] = { secret_probe: { level: "near" }, lime_second_puff: { level: "near" }, sumi_basic: { level: "near" }, berry_milk: { level: "odd" } };
  assert.deepEqual(research.researchNotes(s), []);
  s.flags[research.RESEARCH_FLAG] = "broken";
  assert.deepEqual(research.researchNotes(s), []);
}

// 自分で組む人を誘導しない（RCP03）: ヒントの無いレシピは、どの配合でも「見つけた」以外の気づきを返さず、保存にも残さない。
{
  const s = newGame();
  const hinted = DB.recipes.filter((r) => r.tier && (r.find || r.scene_unlock === "research"));
  assert.deepEqual(hinted.map((r) => r.id).sort(), ["festa_punch", "lime_second_puff", "luqaimat", "lychee_jasmine_tea", "my_own_bowl", "russian_tea", "weekend_citron"]);
  for (const r of DB.recipes.filter((x) => x.tier && x.flavors.length === 2)) {
    for (let g = 1; g < 12; g++) {
      const result = research.settleResearch(s, { [r.flavors[0]]: g, [r.flavors[1]]: 12 - g });
      assert(!result || result.level === "found" && result.hinted === false, `${r.id} ${g}g`);
    }
  }
  assert.equal(s.flags[research.RESEARCH_FLAG], undefined);
}

// メモの時系列: 家で先に見つけた一台は、まだ聞いていない人のメモ（「アダム直伝」など）を出さない。聞いた後・店の記録はそのまま。
{
  const s = newGame();
  s.recipes = { apple_pie: { day: 3, home: true }, berry_milk: { day: 3, home: true }, melty_summer: { day: 4, home: true }, peach_sorbet: { day: 1 } };
  assert.equal(research.recipeMemoKnown(s, recipe("apple_pie")), false);
  s.flags[`_note_${recipe("apple_pie").hint_note}`] = true;
  assert.equal(research.recipeMemoKnown(s, recipe("apple_pie")), true);
  assert.equal(research.recipeMemoKnown(s, recipe("berry_milk")), true, "an idea memo does not name who taught it");
  assert.equal(research.recipeMemoKnown(s, recipe("melty_summer")), false, "made with Ageha: hidden until her story");
  s.flags._note_idea_melty_summer = true;
  assert.equal(research.recipeMemoKnown(s, recipe("melty_summer")), true);
  assert.equal(research.recipeMemoKnown(s, recipe("peach_sorbet")), true, "an old-save entry keeps its memo");
}

// 思い出に出会うまで自由配合。隠しレシピは分岐を読んでから近い比率で発見する。
{
  const s = newGame();
  const hidden = recipe("my_own_bowl");
  const mix = { cardamom: 1, dragonfruit: 4, vanilla: 5, black_tea: 2 };
  assert.equal(evaluateMix({ mode: "tournament", mix, equip: {} }).recipe, null);
  assert.equal(research.settleResearch(s, mix), null);
  assert.equal(research.discoverRecipe(s, mix, { via: "tournament" }), null);
  assert.equal(completeRecipeNote(s, hidden, sceneRecipeNote(hidden)), null);
  assert.equal(s.recipes[hidden.id], undefined);
  assert.equal(research.settleResearch(s, mix)?.recipe.id, hidden.id);
  assert.equal(evaluateMix({ mode: "practice", mix, equip: {} }).score, 90);
  assert.equal(research.recipeMemoKnown(s, hidden), true);

  const rio = recipe("before_the_gate");
  assert.equal(research.settleResearch(s, rio.ratio), null);
  assert.equal(completeRecipeNote(s, rio, sceneRecipeNote(rio)), rio);
  const received = s.recipes[rio.id];
  s.day += 1;
  assert.equal(completeRecipeNote(s, rio, sceneRecipeNote(rio)), null);
  assert.equal(s.recipes[rio.id], received);

  const water = recipe("a_glass_of_water");
  s.flags._ch2_read_ch2_tsumugi_color = true;
  restoreSocialRecipes(s, DB.recipes);
  assert.deepEqual(s.recipes[water.id], { day: null, memory: true });
  assert.equal(recipeMemoAfter(s, water), "");
  completeRecipeNote(s, water, water.memo_after.note);
  assert.equal(recipeMemoAfter(s, water), "今日は、俺のほうから。");
}

// 一服の流れ: 見つけたら会話に一言、近い時は「もう少し○○を」。味が遠い章（第2章の味覚不調）は研究しない。
{
  let s = newGame(); Object.assign(s, { day: 7, slot: 2, stamina: 80 }); s.owned.push(rig.SUMI_RIG);
  s.flavorStock = { peach: 40, mint: 40, lemon: 40, lime: 40 };
  const text = (result) => home.homeShishaDialogue(result, rig.homeRig(), () => 0).lines.map((l) => l.text || "").join("\n");
  const own = home.applyHomeShisha({ peach: 7, mint: 5 }, rig.homeRig());
  assert.equal(own.research, null, "a mix of one's own is left alone");
  assert.doesNotMatch(text(own), /次は|多め|控えめ|名前/);
  s.day = 8; s.stamina = 80; s.coalStock = { flat_charcoal: 6 };
  s.flags[`_note_${recipe("lime_second_puff").hint_note}`] = true;
  const near = home.applyHomeShisha({ lemon: 7, lime: 5 }, rig.homeRig());
  assert.equal(near.research.level, "near");
  assert.match(text(near), /次はレモンを多めにしたら/);
  s.day = 9; s.stamina = 80; s.coalStock = { flat_charcoal: 6 };
  assert.match(text(home.applyHomeShisha({ lemon: 9, lime: 3 }, rig.homeRig())), /試したかったのは、この感じだ/);
  s.day = 10; s.stamina = 80; s.coalStock = { flat_charcoal: 6 };
  const found = home.applyHomeShisha({ peach: 9, mint: 3 }, rig.homeRig());
  assert.equal(found.research.level, "found");
  const lines = home.homeShishaDialogue(found, rig.homeRig(), () => 0).lines.filter((l) => typeof l.text === "string");
  assert(lines.some((l) => l.text.includes("「白桃ソルベ」")));
  assert(lines.some((l) => l.text === "（ピーチとミント。これ、もう名前があるのか）"));
  assert(!lines.some((l) => /これだ|まとまった|正解/.test(l.text)), "a find is a coincidence, not a right answer");
  assert.equal(lines.at(-1).text, "（この味の感触、覚えておこう。片付けたら今日は寝よう）", "the night still ends the same way");
  const distant = home.homeShishaDialogue(found, rig.homeRig(), () => 0, { distant: true }).lines.map((l) => l.text || "").join("\n");
  assert.doesNotMatch(distant, /白桃ソルベ|化けそう/);

  s = newGame(); Object.assign(s, { chapter: 2, day: 9, slot: 2, stamina: 80 }); s.owned.push(rig.SUMI_RIG);
  s.flags._ch2_taste_distant = true; s.flavorStock = { peach: 40, mint: 40 };
  assert.equal(home.applyHomeShisha({ peach: 9, mint: 3 }, rig.homeRig()).research, null);
  assert.deepEqual(s.recipes, {});
  assert.equal(s.flags[research.RESEARCH_FLAG], undefined);
}

// 大会での発見（HSN10）: found だけ載せる（{ day, tournament: true }）。近い・遠いは何もしない。研究ノートの同じ一台は消す。
{
  const s = newGame(); s.day = 11;
  s.flags[research.RESEARCH_FLAG] = { peach_sorbet: { level: "near", short: "peach", long: "mint", mix: { peach: 7, mint: 5 }, day: 9 } };
  assert.equal(research.discoverRecipe(s, { peach: 7, mint: 5 }, { via: "tournament" }), null, "near is not a find");
  assert.equal(research.discoverRecipe(s, { peach: 12 }, { via: "tournament" }), null);
  assert.deepEqual(s.recipes, {});
  assert.equal(research.discoverRecipe(s, { peach: 10, cool_mint: 2 }, { via: "tournament" })?.id, "peach_sorbet");
  assert.deepEqual(s.recipes.peach_sorbet, { day: 11, tournament: true });
  assert.equal(s.flags[research.RESEARCH_FLAG], undefined, "the notebook entry for it is cleared");
  assert.equal(research.discoverRecipe(s, { peach: 9, mint: 3 }, { via: "tournament" }), null, "already in the book");
  assert.equal(research.selfFound(s.recipes.peach_sorbet), true);
  assert.equal(research.recipeMemoKnown(s, recipe("peach_sorbet")), false, "a tournament find hides who taught it until the hint");
  s.flags[`_note_${recipe("peach_sorbet").hint_note}`] = true;
  assert.equal(research.recipeMemoKnown(s, recipe("peach_sorbet")), true);
  assert.equal(research.selfFound({ day: 1 }), false);
}

// 一言は全角48字以内・手動改行なし（いちばん長い葉の名前で、すべてのレシピの3つの段を作る）
const longest = [...flavors].sort((a, b) => widthOf(String(b.short_name || b.name).split(" ").pop()) - widthOf(String(a.short_name || a.name).split(" ").pop()))[0].id;
for (const r of DB.recipes) {
  const mix = Object.fromEntries(r.flavors.map((f, i) => [i === 0 ? longest : f, 4]));
  for (const levelName of ["found", "near", "pair"]) {
    for (const extra of [{ short: longest }, { short: null, long: longest }]) {
      for (const line of [true, false].flatMap((hinted) => home.researchLines({ level: levelName, recipe: r, hinted, ...extra }, mix))) {
        assert(widthOf(line.text) <= 48, `${r.id}/${levelName}: ${line.text}`);
        assert(!line.text.includes("\n"));
        assert.equal(line.speaker, "hajime");
      }
    }
  }
}
assert.deepEqual(home.researchLines(null), []);

console.log("[home research] PASS: ratio data for every recipe, found/near/pair boundaries, family sums, notebook, memo timeline, taste-distant guard, tournament finds, 48-char lines");
