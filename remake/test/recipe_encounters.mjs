// 日常・スポットで通常発見のレシピを知る会話（ひらめき・人づて・他の店で訊く。RCE01）と、家シーシャの途中のひらめき（RCE06）。
// データの約束（data/recipes.json の meet・data/dialogue/recipe_encounters.json）と、出る条件・頻度・記帳・周回の扱い。
// node remake/test/recipe_encounters.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { HOME_ANY_SCENES, HOME_IDEA_DAY_FLAG, HOME_IDEA_GAP_DAYS, MEET_CALM_LINES, MEET_DAY_FLAG, MEET_FIRST_DAY, MEET_GAP_DAYS, TASK_FAMILY,
  calmVisit, homeIdeaRecipes, homeIdeasFor, homeSceneId, meetRecipes, meetSceneId, recipeEncounterAt, recipeEncounterScenes, visitSnapshot } from "../js/daily/recipe-encounters-model.js";
import { completeRecipeNote, recipeHomeNote, recipeMeetNote, recipeMeetRead, recipeMetOrigin, recipeNoteOrigin } from "../js/core/recipe-book.js";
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
const homes = homeIdeaRecipes(recipes);
const recipe = id => recipes.find(r => r.id === id);

// ---------------------------------------------------------------- A. データの約束
assert.deepEqual(recipeEncounterScenes(recipes).sort(), Object.keys(scenes).sort(), "台本と定義が一対一");
assert.deepEqual(recipes.filter(r => r.meet && r.tier !== "discovery").map(r => r.id), [], "通常発見のレシピだけ");
const own = recipes.filter(r => r.tier === "discovery" && !r.meet);
assert.deepEqual(own.map(r => r.id), ["sumi_basic"], "スミさんの基本形は、はじめのひらめきにしない（自力の発見だけ）");
assert.ok(meets.filter(r => r.meet.kind === "idea").length >= 18 && homes.length >= 10, "ひらめきのきっかけをいろいろ用意する（RCE05・RCE06）");
for (const kind of ["idea", "told", "ask"]) assert.ok(meets.filter(r => r.meet.kind === kind).length >= 4, `${kind} が4件以上`);
for (const chapter of [1, 2, 3, 4, 5]) {
  assert.ok(meets.filter(r => r.meet.chapters[0] === chapter || r.meet.chapters.includes(chapter)).length >= 4, `第${chapter}章で読める会話が4件以上`);
}

const sources = [...fs.readdirSync(new URL("remake/js/chapters/", root)).map(f => `remake/js/chapters/${f}`), "remake/js/daily/spots.js", "data/dialogue/samechan.json",
  "remake/js/core/city-locations.js", "remake/js/core/cinema-discovery.js"].map(text).join("\n");
const CITY_SHOPS = { ch2_ageha: "ageha", ch2_kumicho: "kumicho", ch2_rei: "kuraudo" }; // PREPARATION_SPOTS の id（`ch2_${stop.id}`。クラウドの店は shopId）
const spotKnown = id => id === "tonari_seat" || sources.includes(`id: "${id}"`) || sources.includes(`"id": "${id}"`)
  || !!CITY_SHOPS[id] && sources.includes(`"${CITY_SHOPS[id]}"`);
// 台詞で葉を呼ぶ名前（銘柄の接頭辞を外した名前）
const leafNames = id => flavors.filter(f => (f.family || f.id) === id).map(f => String(f.short_name || f.name).split(" ").pop());
const KANJI = { 1: "一", 2: "二", 3: "三", 4: "四", 5: "五", 6: "六", 7: "七", 8: "八", 10: "十", 11: "十一", 12: "十二", 20: "二十" };
const minChapter = id => Math.min(...flavors.filter(f => (f.family || f.id) === id && !f.not_for_sale).map(f => f.chapter_min || 1));
// 会話で聞いた葉と割合が、レシピ帳に載るものと同じ
const tellsRatio = (r, lines) => {
  const told = lines.map(l => l.text).join("／");
  for (const id of r.flavors) assert.ok(leafNames(id).some(name => told.includes(name)), `${r.id}: 葉の名前 ${id}`);
  const even = r.flavors.every(id => r.ratio[id] === r.ratio[r.flavors[0]]);
  if (even) assert.match(told, /半分ずつ|同じだけ/, `${r.id}: 等分`);
  else for (const id of r.flavors) assert.ok(told.includes(KANJI[r.ratio[id]]), `${r.id}: ${id} ${r.ratio[id]}`);
};
const width = t => [...t].reduce((n, c) => n + (c.charCodeAt(0) < 128 ? .5 : 1), 0);

for (const r of meets) {
  const { meet } = r;
  assert.ok(["idea", "told", "ask"].includes(meet.kind), r.id);
  assert.ok(meet.chapters.length && meet.chapters.every(c => [1, 2, 3, 4, 5].includes(c)), `${r.id}: 章`);
  assert.ok(meet.at.length && meet.at.every(spotKnown), `${r.id}: 行き先 ${meet.at.filter(id => !spotKnown(id))}`);
  assert.ok(!meet.person || characterIds.has(meet.person), `${r.id}: 人物 ${meet.person}`);
  assert.ok(meet.kind === "idea" || meet.person || !/に聞いた/.test(meet.origin), `${r.id}: 名前を書くなら面識を条件にする`);
  assert.ok(meet.origin && width(meet.origin) <= 24 && !meet.origin.endsWith("。"), `${r.id}: ${meet.origin}`);
  for (const id of r.flavors) assert.ok(minChapter(id) <= meet.chapters[0], `${r.id}: ${id} は第${meet.chapters[0]}章で未発売`);
  // 各大会の課題の葉（第1章レモン・第2章ストロベリー・第3章チョコレート）を使う一台は、その章で教えない
  for (const chapter of meet.chapters) assert.ok(!r.flavors.includes(TASK_FAMILY[chapter]), `${r.id}: 第${chapter}章の課題の葉`);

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
  tellsRatio(r, spoken);
}
// 家シーシャの途中のひらめき: 今夜の台本に差し込むので短く。今夜の配合の良し悪しは言わない（RCP02・RCP03）
const LONGEST_LEAF = "スプリングウォーター";
for (const [id, r] of [...homes.map(r => [homeSceneId(r), r]), ...HOME_ANY_SCENES.map(id => [id, null])]) {
  const spoken = scenes[id].lines.filter(l => typeof l.text === "string");
  assert.equal(spoken.length, scenes[id].lines.length, `${id}: 台詞だけ。記帳は一晩を読み終えた時に learnHomeIdea が行う`);
  assert.ok(spoken.length >= 3 && spoken.length <= 5, `${id}: 今夜の独り言に収まる長さ`);
  assert.ok(spoken.some(l => l.text.includes("{leaf}")), `${id}: 今夜の葉から始まる`);
  for (const line of spoken) {
    const longest = line.text.replace("{leaf}", r ? leafNames(r.flavors[0])[0] : LONGEST_LEAF).replace("{others}", "コットンキャンディとレモン").replace("{name}", "緑のアイスキャンデー");
    assert.ok(width(longest) <= 48 && !line.text.includes("\n"), `${id}: ${longest}`);
    assert.ok(["", "hajime"].includes(line.speaker) && (!line.speaker || /^（.*[^。]）$/.test(line.text)), `${id}: 夜の独り言: ${line.text}`);
    assert.ok(!/大会|審査|本番|足りない|惜しい|正解|もう少し|直す/.test(line.text), `${id}: 今夜の一台を評しない: ${line.text}`);
    assert.ok(!r || !/\{(others|name)\}/.test(line.text), `${id}: 専用の台本は葉の名前を書く`);
  }
  if (!r) { assert.ok(spoken.some(l => l.text.includes("{others}")) && spoken.some(l => l.text.includes("{name}")), id); continue; }
  assert.equal(r.meet.at, undefined, `${r.id}: 場所の会話ではない`);
  for (const chapter of r.meet.chapters) assert.ok(!r.flavors.includes(TASK_FAMILY[chapter]), `${r.id}: 第${chapter}章の課題の葉`);
  for (const leaf of r.flavors) assert.ok(minChapter(leaf) <= r.meet.chapters[0], `${r.id}: ${leaf} は第${r.meet.chapters[0]}章で未発売`);
  tellsRatio(r, spoken);
}

// ---------------------------------------------------------------- B. 出る条件と頻度
const fresh = (chapter, day, extra = {}) => ({ chapter, day, slot: 0, phase: "daily", flags: {}, met: {}, recipes: {}, ...extra });
const at = (s, place, options) => recipeEncounterAt(s, place, recipes, options)?.id || null;
{
  const s = fresh(1, MEET_FIRST_DAY);
  assert.equal(at({ ...s, day: MEET_FIRST_DAY - 1 }, "rest"), null, "地図に慣れるまでは出ない");
  assert.equal(at(s, "rest"), "mix_038");
  assert.equal(at({ ...s, recipes: { mix_038: { day: 3, home: true } } }, "rest"), "mix_048", "同じ場所でも、知らない一台の会話へ進む");
  // 雨の日の会話は雨の日だけ。その日は先に読む
  assert.equal(at(fresh(2, 20), "rest", { rain: true }), "mix_101");
  assert.notEqual(at(fresh(2, 20), "rest"), "mix_101");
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
  assert.equal(at(fresh(3, 44, { slot: 1 }), "ch3_tokyo_park"), "mix_087", "夜の公園は、夜の会話");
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
{
  // 家シーシャの途中のひらめき（RCE06）
  const familyOf = id => flavors.find(f => f.id === id)?.family || id;
  const ideas = (s, mix, options) => homeIdeasFor(s, mix, recipes, familyOf, options).map(r => r.id);
  const s = fresh(1, MEET_FIRST_DAY);
  assert.deepEqual(ideas(s, { vanilla: 8, cola: 4 }), ["mix_041", "mix_045", "mix_054"], "今夜の葉をひとつ使う、別の一台");
  assert.deepEqual(ideas({ ...s, day: MEET_FIRST_DAY - 1 }, { vanilla: 12 }), [], "第1章のはじめは出さない");
  assert.deepEqual(ideas(s, { peach: 6, vanilla: 6 }), ["mix_041", "mix_045"], "今夜と同じ葉の組は言わない（配分の話になる）");
  assert.deepEqual(ideas(s, { cool_mint: 12 }), ideas(s, { mint: 12 }), "銘柄が違っても同じ系統として考える");
  assert.deepEqual(ideas(s, { cola: 12 }), [], "つながる一台が無い夜は、何も浮かばない");
  assert.deepEqual(ideas({ ...s, recipes: { mix_045: { day: 2 } } }, { double_apple: 12 }), [], "もう知っている一台は出さない");
  assert.ok(!ideas(fresh(2, 20), { strawberry: 12 }).includes("mix_041"), "第2章の課題の葉は、その章では教えない");
  assert.ok(ideas(fresh(2, 20), { jasmine: 12 }).includes("mix_036") && !ideas(fresh(2, 20), { jasmine: 12 }, { rain: true }).includes("mix_036"), "雨の夜に星は見えない");
  // 間隔は日常の会話と別に数える。同じ日には重ねない
  const later = (gap, flags = {}) => ideas({ ...s, day: 6 + gap, flags: { [HOME_IDEA_DAY_FLAG]: 6, ...flags } }, { vanilla: 12 }).length > 0;
  for (let gap = 0; gap < HOME_IDEA_GAP_DAYS; gap++) assert.equal(later(gap), false, `${gap}日後`);
  assert.equal(later(HOME_IDEA_GAP_DAYS), true);
  assert.equal(later(HOME_IDEA_GAP_DAYS, { [MEET_DAY_FLAG]: 6 + HOME_IDEA_GAP_DAYS }), false, "昼夜の会話で知った日は出さない");
  assert.equal(at({ ...s, flags: { [HOME_IDEA_DAY_FLAG]: MEET_FIRST_DAY } }, "rest"), "mix_038", "日常の会話の出番は減らさない");
  // 前の章の場所で会えなかった一台も、葉がつながれば家で浮かぶ。その章でまだ会える一台は、場所の会話に残す
  assert.deepEqual(ideas(fresh(5, 90), { hazelnut: 12 }), ["mix_237"]);
  assert.deepEqual(ideas(fresh(4, 70), { hazelnut: 12 }), []);
  assert.deepEqual(ideas(null, { vanilla: 12 }), []);
  assert.deepEqual(ideas(s, null), []);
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

  // 家シーシャの途中のひらめきは、出どころを書き分ける
  const night = fresh(5, 90);
  assert.equal(recipeMetOrigin(night, recipe("mix_237")), "");
  assert.equal(completeRecipeNote(night, recipe("mix_237"), recipeHomeNote(recipe("mix_237"))), recipe("mix_237"));
  assert.deepEqual(night.recipes, { mix_237: { day: 90, memory: true } }, "人に聞いていないので、思い出として記帳する");
  assert.equal(recipeMetOrigin(night, recipe("mix_237")), "家シーシャの途中でひらめいた配合");
  assert.equal(recipeMetOrigin(s, recipe("mix_050")), recipe("mix_050").meet.origin);
  assert.equal(recipeNoteOrigin(recipe("sumi_basic"), null), "");

  for (const flag of [MEET_DAY_FLAG, HOME_IDEA_DAY_FLAG]) assert.equal(classifyFlag(flag), "progression");
  assert.equal(flagVerdict(HOME_IDEA_DAY_FLAG), "reset");
  assert.equal(flagVerdict(MEET_DAY_FLAG), "reset");
  const pkg = buildCarryPackage({ flags: { ...s.flags, [MEET_DAY_FLAG]: 9 }, recipes: s.recipes });
  assert.deepEqual(Object.keys(pkg.recipes).sort(), ["mix_048", "mix_050"], "レシピ帳は持ち越す");
  assert.ok(!(MEET_DAY_FLAG in pkg.flags) && !("_note_recipe_meet_mix_048" in pkg.flags));
  const next = fresh(1, 4, { met: { naru: true }, recipes: pkg.recipes, flags: pkg.flags });
  assert.equal(at(next, "naru"), null, "次の周回では、もう知っている一台の会話を繰り返さない");
  assert.equal(at(next, "rest"), "mix_038", "まだ知らない一台へ進む");
}

console.log(`[recipe encounters] PASS: ${meets.length} scenes + ${homes.length} home ideas (data contract, places, pacing, book, NG+)`);
