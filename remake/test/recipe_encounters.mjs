// 日常・スポットで通常発見のレシピを知る会話（ひらめき・人づて・他の店で訊く。RCE01）。
// データの約束（data/recipes.json の meet・data/dialogue/recipe_encounters.json）と、出る条件・頻度・記帳・周回の扱い。
// node remake/test/recipe_encounters.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { MEET_CALM_LINES, MEET_DAY_FLAG, MEET_FIRST_DAY, MEET_GAP_DAYS, calmVisit, meetRecipes, meetSceneId,
  recipeEncounterAt, recipeEncounterScenes, visitSnapshot } from "../js/daily/recipe-encounters-model.js";
import { completeRecipeNote, recipeMeetNote, recipeMeetRead } from "../js/core/recipe-book.js";
import { classifyFlag, flagVerdict, buildCarryPackage } from "../js/core/carry.js";

const root = new URL("../../", import.meta.url);
const text = rel => fs.readFileSync(new URL(rel, root), "utf8");
const read = rel => JSON.parse(text(rel));
const recipes = read("data/recipes.json").recipes;
const flavors = read("data/flavors.json").flavors;
const characters = (() => { const raw = read("data/characters.json"); return Array.isArray(raw) ? raw : raw.characters || Object.values(raw); })();
const characterIds = new Set(characters.map(c => c?.id).filter(Boolean));
const scenes = Object.fromEntries(read("data/dialogue/recipe_encounters.json").dialogues.map(d => [d.dialogue_id, d]));
const meets = meetRecipes(recipes);
const recipe = id => recipes.find(r => r.id === id);

// ---------------------------------------------------------------- A. データの約束
assert.deepEqual(recipeEncounterScenes(recipes).sort(), Object.keys(scenes).sort(), "台本と定義が一対一");
assert.deepEqual(recipes.filter(r => r.meet && r.tier !== "discovery").map(r => r.id), [], "通常発見のレシピだけ");
const own = recipes.filter(r => r.tier === "discovery" && !r.meet);
assert.ok(own.length >= 5, `自力の発見だけで見つかるレシピを残す（今は${own.length}件）`);
for (const kind of ["idea", "told", "ask"]) assert.ok(meets.filter(r => r.meet.kind === kind).length >= 4, `${kind} が4件以上`);
for (const chapter of [1, 2, 3, 4, 5]) {
  assert.ok(meets.filter(r => r.meet.chapters[0] === chapter || r.meet.chapters.includes(chapter)).length >= 4, `第${chapter}章で読める会話が4件以上`);
}

const sources = [...fs.readdirSync(new URL("remake/js/chapters/", root)).map(f => `remake/js/chapters/${f}`), "remake/js/daily/spots.js", "data/dialogue/samechan.json",
  "remake/js/core/city-locations.js"].map(text).join("\n");
const CITY_SHOPS = { ch2_ageha: "ageha", ch2_kumicho: "kumicho", ch2_rei: "kuraudo" }; // PREPARATION_SPOTS の id（`ch2_${stop.id}`。クラウドの店は shopId）
const spotKnown = id => id === "tonari_seat" || sources.includes(`id: "${id}"`) || sources.includes(`"id": "${id}"`)
  || !!CITY_SHOPS[id] && sources.includes(`"${CITY_SHOPS[id]}"`);
// 台詞で葉を呼ぶ名前（銘柄の接頭辞を外した名前）
const leafNames = id => flavors.filter(f => (f.family || f.id) === id).map(f => String(f.short_name || f.name).split(" ").pop());
const KANJI = { 1: "一", 2: "二", 3: "三", 4: "四", 5: "五", 6: "六", 7: "七", 8: "八", 10: "十", 20: "二十" };
const width = t => [...t].reduce((n, c) => n + (c.charCodeAt(0) < 128 ? .5 : 1), 0);

for (const r of meets) {
  const { meet } = r;
  assert.ok(["idea", "told", "ask"].includes(meet.kind), r.id);
  assert.ok(meet.chapters.length && meet.chapters.every(c => [1, 2, 3, 4, 5].includes(c)), `${r.id}: 章`);
  assert.ok(meet.at.length && meet.at.every(spotKnown), `${r.id}: 行き先 ${meet.at.filter(id => !spotKnown(id))}`);
  assert.ok(!meet.person || characterIds.has(meet.person), `${r.id}: 人物 ${meet.person}`);
  assert.ok(meet.kind === "idea" || meet.person || !/に聞いた/.test(meet.origin), `${r.id}: 名前を書くなら面識を条件にする`);
  assert.ok(meet.origin && width(meet.origin) <= 24 && !meet.origin.endsWith("。"), `${r.id}: ${meet.origin}`);
  for (const id of r.flavors) {
    const min = Math.min(...flavors.filter(f => (f.family || f.id) === id && !f.not_for_sale).map(f => f.chapter_min || 1));
    assert.ok(min <= meet.chapters[0], `${r.id}: ${id} は第${meet.chapters[0]}章で未発売`);
  }
  // 第1章の課題レモン・第3章の課題チョコレートを使う一台は、その章で教えない
  if (meet.chapters.includes(1)) assert.ok(!r.flavors.includes("lemon"), r.id);
  if (meet.chapters.includes(3)) assert.ok(!r.flavors.includes("chocolate"), r.id);

  const scene = scenes[meetSceneId(r)];
  const all = [...scene.lines, ...Object.values(scene.branches || {}).flat()];
  const notes = all.filter(l => l.type === "note");
  assert.deepEqual(notes.map(l => l.note_id), [recipeMeetNote(r)], `${r.id}: 記帳の印は一つ`);
  assert.equal(scene.lines.at(-1), notes[0], `${r.id}: 読み終えた時に記帳する`);
  assert.ok(!all.some(l => l.type === "apply" || l.stats || l.affinity || l.money), `${r.id}: 報酬を付けない`);
  const spoken = all.filter(l => typeof l.text === "string");
  assert.ok(spoken.length <= 14, `${r.id}: 短い会話`);
  for (const line of spoken) {
    assert.ok(width(line.text) <= 48 && !line.text.includes("\n"), `${r.id}: ${line.text}`);
    if (line.speaker) assert.ok(!/。[）]?$/.test(line.text), `${r.id}: ${line.text}`);
    assert.ok(!/大会|審査|本番|決勝|優勝/.test(line.text), `${r.id}: 大会の前後どちらでも読む: ${line.text}`);
    if (meet.numb && ["", "hajime"].includes(line.speaker) && !line.text.startsWith("「")) {
      assert.ok(!/匂い|香り|味|甘|酸っぱ|苦/.test(line.text), `${r.id}: 味の不調の間も読む: ${line.text}`);
    }
  }
  // 会話で聞いた葉と割合が、レシピ帳に載るものと同じ
  const told = spoken.map(l => l.text).join("／");
  for (const id of r.flavors) assert.ok(leafNames(id).some(name => told.includes(name)), `${r.id}: 葉の名前 ${id}`);
  const even = r.flavors.every(id => r.ratio[id] === r.ratio[r.flavors[0]]);
  if (even) assert.match(told, /半分ずつ|同じだけ/, `${r.id}: 等分`);
  else for (const id of r.flavors) assert.ok(told.includes(KANJI[r.ratio[id]]), `${r.id}: ${id} ${r.ratio[id]}`);
}

// ---------------------------------------------------------------- B. 出る条件と頻度
const fresh = (chapter, day, extra = {}) => ({ chapter, day, slot: 0, phase: "daily", flags: {}, met: {}, recipes: {}, ...extra });
const at = (s, place, options) => recipeEncounterAt(s, place, recipes, options)?.id || null;
{
  const s = fresh(1, MEET_FIRST_DAY);
  assert.equal(at({ ...s, day: MEET_FIRST_DAY - 1 }, "rest"), null, "地図に慣れるまでは出ない");
  assert.equal(at(s, "rest"), "mix_048");
  assert.equal(at(s, "c_station"), null, "客席の噂の店には重ねない");
  assert.equal(at(s, "tonari"), null, "店番の後には出ない");
  assert.equal(at(s, "naru"), null, "会っていない人には訊かない");
  s.met.naru = true;
  assert.equal(at(s, "naru"), "mix_050");
  assert.equal(at({ ...s, phase: "tournament" }, "naru"), null);
  assert.equal(at({ ...s, recipes: { mix_050: { day: 2, home: true } } }, "naru"), null, "先に自分で見つけた一台は訊かない");
  assert.equal(at({ ...s, chapter: 3 }, "naru"), null, "その章の行き先だけ");
  // 味の不調の間: 匂い・味を言う会話は出ず、訊くだけの会話は出る
  const two = fresh(2, 24, { met: { naru: true, ageha: true } });
  assert.equal(at(two, "naru", { numb: true }), null);
  assert.equal(at(two, "ch2_ageha", { numb: true }), "mix_325");
  // 昼だけの会話
  assert.equal(at(fresh(3, 44), "ch3_tokyo_park"), "mix_075");
  assert.equal(at(fresh(3, 44, { slot: 1 }), "ch3_tokyo_park"), null);
}
{
  // 間隔: 読んだ日から3日は、どの場所でも出ない
  const s = fresh(1, 6, { met: { naru: true, adam: true, minto: true } });
  s.flags[MEET_DAY_FLAG] = 6;
  for (let d = 6; d < 6 + MEET_GAP_DAYS; d++) assert.equal(at({ ...s, day: d }, "adam"), null, `DAY${d}`);
  assert.equal(at({ ...s, day: 6 + MEET_GAP_DAYS }, "adam"), "mix_001");
  assert.equal(at({ ...s, flags: { [MEET_DAY_FLAG]: "x" } }, "adam"), "mix_001", "壊れた値で止まらない");
  assert.equal(at({ ...s, flags: { [MEET_DAY_FLAG]: 90 } }, "adam"), "mix_001", "日付が戻っていても止まらない");
}
{
  // 毎日いちばん出やすく通っても、第1章（DAY4〜13）で4件まで
  const s = fresh(1, 1, { met: Object.fromEntries(["naru", "adam", "minto", "sumi"].map(id => [id, true])) });
  let read = 0;
  for (s.day = 1; s.day <= 13; s.day++) for (const place of ["rest", "choizap", "cafe", "naru", "adam", "minto", "tonari_seat"]) {
    const found = recipeEncounterAt(s, place, recipes);
    if (!found) continue;
    completeRecipeNote(s, found, recipeMeetNote(found));
    s.flags[MEET_DAY_FLAG] = s.day;
    read++;
  }
  assert.equal(read, 4, "3日に一度");
}
{
  // 続けて読む来店: 二度目以降の場所・短い会話だけ・この来店でレシピが増えていない
  const s = fresh(1, 6, { recipes: { berry_milk: { day: 2 } } });
  const before = visitSnapshot(s, 100, true);
  assert.equal(calmVisit(s, before, 100 + MEET_CALM_LINES), true);
  assert.equal(calmVisit(s, before, 101 + MEET_CALM_LINES), false, "長い話の後には重ねない");
  assert.equal(calmVisit(s, visitSnapshot(s, 100, false), 101), false, "初めての場所では重ねない");
  s.recipes.mix_102 = { day: 6, memory: true };
  assert.equal(calmVisit(s, before, 101), false, "同じ来店で二つは覚えない");
  assert.equal(calmVisit(s, null, 1), false);
}
// 壊れた保存・知らない値
assert.equal(recipeEncounterAt(null, "rest", recipes), null);
assert.equal(recipeEncounterAt({ chapter: 1, phase: "daily", day: 9 }, "rest", recipes), null);
assert.equal(recipeEncounterAt(fresh(1, 9), null, recipes), null);
assert.equal(recipeEncounterAt(fresh(1, 9), "rest", null), null);

// ---------------------------------------------------------------- C. 記帳と周回
{
  const s = fresh(1, 9, { flags: { _home_research: { mix_048: { level: "near" }, mix_050: { level: "pair" } } } });
  assert.equal(completeRecipeNote(s, recipe("mix_048"), "recipe_meet_mix_048"), recipe("mix_048"));
  assert.equal(completeRecipeNote(s, recipe("mix_050"), "recipe_meet_mix_050"), recipe("mix_050"));
  assert.deepEqual(s.recipes, { mix_048: { day: 9, memory: true }, mix_050: { day: 9, social: true } }, "ひらめきは思い出・訊いた一台は交流");
  assert.equal(s.flags._home_research, undefined, "研究ノートの気づきも片付く");
  assert.equal(recipeMeetRead(s, recipe("mix_048")), true);
  assert.equal(recipeMeetRead(s, recipe("mix_001")), false);
  assert.equal(recipeMeetNote(recipe("sumi_basic")), null);
  assert.equal(completeRecipeNote(s, recipe("mix_048"), "recipe_meet_mix_048", 12), null);
  assert.equal(s.recipes.mix_048.day, 9, "入手日は変えない");

  assert.equal(classifyFlag(MEET_DAY_FLAG), "progression");
  assert.equal(flagVerdict(MEET_DAY_FLAG), "reset");
  const pkg = buildCarryPackage({ flags: { ...s.flags, [MEET_DAY_FLAG]: 9 }, recipes: s.recipes });
  assert.deepEqual(Object.keys(pkg.recipes).sort(), ["mix_048", "mix_050"], "レシピ帳は持ち越す");
  assert.ok(!(MEET_DAY_FLAG in pkg.flags) && !("_note_recipe_meet_mix_048" in pkg.flags));
  const next = fresh(1, 4, { met: { naru: true }, recipes: pkg.recipes, flags: pkg.flags });
  assert.equal(at(next, "rest"), null, "次の周回では、もう知っている一台の会話を繰り返さない");
}

console.log(`[recipe encounters] PASS: ${meets.length} scenes / ${own.length} recipes left to find alone (data contract, places, pacing, book, NG+)`);
