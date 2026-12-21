// 日常・スポットで通常発見のレシピを知る会話の判定（2026-12-22 オーナー「程よく日常やスポットでレシピを閃いたり人伝いで知ったり」
// 「他の店に行った時にこれ何が入ってるんですかってやりとりから知ったり」・RCE01）。DOM を持たない。再生は daily/recipe-encounters.js。
//
// 三つの知り方（data/recipes.json の meet.kind）:
//   - idea: 休みの日やスポットで、自分でひらめく
//   - told: 客席や店先で、人づてに聞く
//   - ask:  ほかの店で「これ、何が入ってるんですか」と訊く
// どれも読み終えるとレシピ帳に載る（材料と割合の目安）。採点・能力・好感度・代金は動かさない。
//
// 頻度（程よく）:
//   - 前にこの会話を読んだ日から MEET_GAP_DAYS 日は出ない。第1章は地図に慣れる MEET_FIRST_DAY 日目から
//   - 初めて行った場所・長い話を読んだ来店（MEET_CALM_LINES 行より長い）・同じ来店でレシピが増えた後・誰かが居合わせる来店では出ない
//   - 先に家や大会で見つけた（周回で持ち越した）レシピの会話は出ない。通常発見のうち数件には meet を付けず、自力の発見だけに残す
// 味の不調（第2章DAY5〜第3章前半）の間は、はじめが味や匂いを言わない会話（meet.numb）だけを読む。
import { isActiveRecipe, recipeMeetNote, recipeMeetRead } from "../core/recipe-book.js";

export const MEET_GAP_DAYS = 3;
export const MEET_FIRST_DAY = 4;
/** 同じ来店で先に読んだ会話が、この行数までなら続けて読む（通いの小会話と短い段階会話まで。長い話の余韻に重ねない）。 */
export const MEET_CALM_LINES = 24;
/** 最後に読んだ日。周回では持ち越さない（core/carry.js）。 */
export const MEET_DAY_FLAG = "_recipe_meet_day";

export const meetSceneId = recipeMeetNote;
export const meetRecipes = (recipes = []) => (Array.isArray(recipes) ? recipes : []).filter(recipe => recipe?.meet && isActiveRecipe(recipe));
export const recipeEncounterScenes = recipes => meetRecipes(recipes).map(meetSceneId);

/** 間を空ける日数を過ぎたか。日付が戻っている・壊れた値なら止めない。 */
export function meetGapPassed(value) {
  const last = value?.flags?.[MEET_DAY_FLAG];
  return !Number.isFinite(last) || last > value.day || value.day - last >= MEET_GAP_DAYS;
}

/**
 * 今いる場所（行き先のID。tonari の客席は "tonari_seat"）で読めるレシピの会話。無ければ null。保存は変えない。
 * numb: 味の不調の間か（daily/taste-distant.js）。
 */
export function recipeEncounterAt(value, place, recipes, { numb = false } = {}) {
  if (!value?.flags || typeof place !== "string" || !place || value.phase !== "daily") return null;
  if (value.chapter === 1 && value.day < MEET_FIRST_DAY || !meetGapPassed(value)) return null;
  return meetRecipes(recipes).find(recipe => {
    const { meet } = recipe;
    return meet.at.includes(place) && meet.chapters.includes(value.chapter)
      && (meet.slot === undefined || (value.slot || 0) === meet.slot)
      && (!meet.person || !!value.met?.[meet.person])
      && (!numb || meet.numb === true)
      && !value.recipes?.[recipe.id] && !recipeMeetRead(value, recipe);
  }) || null;
}

/** 来店の前に取る控え。lines は engine の readLineCount()、visited は前にも来た場所か。 */
export const visitSnapshot = (value, lines, visited) => ({ lines, visited: !!visited, recipes: Object.keys(value?.recipes || {}).length });

/** 続けて読んでよい来店か（二度目以降の場所・短い会話だけ・この来店でレシピが増えていない）。 */
export const calmVisit = (value, before, lines) => !!before?.visited && lines - before.lines <= MEET_CALM_LINES
  && Object.keys(value?.recipes || {}).length === before.recipes;
