// 日常・スポットで通常発見のレシピを知る会話の判定（2026-12-22 オーナー「程よく日常やスポットでレシピを閃いたり人伝いで知ったり」
// 「他の店に行った時にこれ何が入ってるんですかってやりとりから知ったり」・RCE01）。DOM を持たない。再生は daily/recipe-encounters.js。
//
// 四つの知り方（data/recipes.json の meet.kind）:
//   - idea: 休みの日やスポットで、自分でひらめく（食べ物・うっかり・夢・雨・色・音・時間・余り物など、きっかけは一本ごとに変える。RCE05）
//   - told: 客席や店先で、人づてに聞く
//   - ask:  ほかの店で「これ、何が入ってるんですか」と訊く
//   - home: 寝る前の家シーシャの途中で、今夜とは別の一台が浮かぶ（RCE06・下の homeIdeasFor）
// どれも読み終えるとレシピ帳に載る（材料と割合の目安）。採点・能力・好感度・代金は動かさない。
//
// 頻度（程よく）:
//   - 前にこの会話を読んだ日から MEET_GAP_DAYS 日は出ない。第1章は地図に慣れる MEET_FIRST_DAY 日目から
//   - 初めて行った場所・長い話を読んだ来店（MEET_CALM_LINES 行より長い）・同じ来店でレシピが増えた後・誰かが居合わせる来店では出ない
//   - 先に家や大会で見つけた（周回で持ち越した）レシピの会話は出ない
//   - 家シーシャのひらめきは別に数える（HOME_IDEA_GAP_DAYS 日あける・昼夜の会話で知った日は出さない）。日常の会話の出番は減らさない
// 味の不調（第2章DAY5〜第3章前半）の間は、はじめが味や匂いを言わない会話（meet.numb）だけを読む。
import { isActiveRecipe, recipeHomeNote, recipeMeetNote, recipeMeetRead } from "../core/recipe-book.js";

export const MEET_GAP_DAYS = 3;
export const MEET_FIRST_DAY = 4;
/** 同じ来店で先に読んだ会話が、この行数までなら続けて読む（通いの小会話と短い段階会話まで。長い話の余韻に重ねない）。 */
export const MEET_CALM_LINES = 24;
/** 最後に読んだ日。周回では持ち越さない（core/carry.js）。 */
export const MEET_DAY_FLAG = "_recipe_meet_day";

/** 家シーシャの途中のひらめきは、前のひらめきから4日あける。 */
export const HOME_IDEA_GAP_DAYS = 4;
export const HOME_IDEA_DAY_FLAG = "_recipe_home_day";
/** 前の章の場所で知るはずだった一台に使う、葉を選ばない台本。 */
export const HOME_ANY_SCENES = Object.freeze(["recipe_home_any_a", "recipe_home_any_b", "recipe_home_any_c"]);
/** 各大会の課題の葉（系統）。その章では、これを使う一台を教えない。 */
export const TASK_FAMILY = Object.freeze({ 1: "lemon", 2: "strawberry", 3: "chocolate" });

export const meetSceneId = recipeMeetNote;
export const homeSceneId = recipeHomeNote;
const withMeet = (recipes = []) => (Array.isArray(recipes) ? recipes : []).filter(recipe => recipe?.meet && isActiveRecipe(recipe));
const homeOnly = recipe => recipe.meet.kind === "home";
/** 日常・スポットの会話があるレシピ。 */
export const meetRecipes = recipes => withMeet(recipes).filter(recipe => !homeOnly(recipe));
/** 家シーシャの途中で浮かぶレシピ（専用の台本がある）。 */
export const homeIdeaRecipes = recipes => withMeet(recipes).filter(homeOnly);
export const recipeEncounterScenes = recipes => [...meetRecipes(recipes).map(meetSceneId), ...homeIdeaRecipes(recipes).map(homeSceneId), ...HOME_ANY_SCENES];

/** 前に読んだ日から gap 日を過ぎたか。日付が戻っている・壊れた値なら止めない。 */
const daysPassed = (value, flag, gap) => {
  const last = value?.flags?.[flag];
  return !Number.isFinite(last) || last > value.day || value.day - last >= gap;
};
export const meetGapPassed = value => daysPassed(value, MEET_DAY_FLAG, MEET_GAP_DAYS);
const settled = value => value.chapter !== 1 || value.day >= MEET_FIRST_DAY; // 第1章は、地図に慣れてから
const weatherFits = (meet, rain) => meet.rain === undefined || meet.rain === rain;

/**
 * 今いる場所（行き先のID。tonari の客席は "tonari_seat"）で読めるレシピの会話。無ければ null。保存は変えない。
 * numb: 味の不調の間か（daily/taste-distant.js）。rain: 雨の日か。雨の日の会話があれば、先に読む。
 */
export function recipeEncounterAt(value, place, recipes, { numb = false, rain = false } = {}) {
  if (!value?.flags || typeof place !== "string" || !place || value.phase !== "daily") return null;
  if (!settled(value) || !meetGapPassed(value)) return null;
  const found = meetRecipes(recipes).filter(recipe => {
    const { meet } = recipe;
    return meet.at.includes(place) && meet.chapters.includes(value.chapter)
      && (meet.slot === undefined || (value.slot || 0) === meet.slot)
      && (!meet.person || !!value.met?.[meet.person])
      && (!numb || meet.numb === true) && weatherFits(meet, rain)
      && !value.recipes?.[recipe.id] && !recipeMeetRead(value, recipe);
  });
  return found.find(recipe => recipe.meet.rain) || found[0] || null;
}

/**
 * 家シーシャの途中で浮かびうるレシピ（RCE06）。mix は今夜の配合（銘柄ID→g）、familyOf は銘柄IDから系統ID。保存は変えない。
 *   - 今夜の葉をひとつは使い、今夜とは葉の組が違う一台だけ（同じ組だと「配分が違う」と言うことになる。RCP03）
 *   - 専用の台本がある一台を先に。無ければ、前の章までの場所で知るはずだった一台（読まずに章が過ぎたもの）
 * 味の不調の間と、今夜の配合でレシピを見つけた夜は、呼び出し側（daily/recipe-encounters.js）が出さない。
 */
export function homeIdeasFor(value, mix, recipes, familyOf, { rain = false } = {}) {
  if (!value?.flags || !settled(value) || !daysPassed(value, HOME_IDEA_DAY_FLAG, HOME_IDEA_GAP_DAYS)
    || value.flags[MEET_DAY_FLAG] === value.day) return [];
  const tonight = new Set(Object.keys(mix || {}).filter(id => mix[id] > 0).map(familyOf));
  const fits = recipe => recipe.flavors.some(id => tonight.has(id))
    && !(recipe.flavors.length === tonight.size && recipe.flavors.every(id => tonight.has(id)))
    && !recipe.flavors.includes(TASK_FAMILY[value.chapter]) && !value.recipes?.[recipe.id];
  const own = homeIdeaRecipes(recipes).filter(recipe => recipe.meet.chapters.includes(value.chapter) && weatherFits(recipe.meet, rain) && fits(recipe));
  return own.length ? own : meetRecipes(recipes).filter(recipe => Math.max(...recipe.meet.chapters) < value.chapter && fits(recipe));
}

/** 来店の前に取る控え。lines は engine の readLineCount()、visited は前にも来た場所か。 */
export const visitSnapshot = (value, lines, visited) => ({ lines, visited: !!visited, recipes: Object.keys(value?.recipes || {}).length });

/** 続けて読んでよい来店か（二度目以降の場所・短い会話だけ・この来店でレシピが増えていない）。 */
export const calmVisit = (value, before, lines) => !!before?.visited && lines - before.lines <= MEET_CALM_LINES
  && Object.keys(value?.recipes || {}).length === before.recipes;
