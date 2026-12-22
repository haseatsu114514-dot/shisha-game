// 日常・スポットで通常発見のレシピを知る会話の再生（RCE01）。判定と頻度は daily/recipe-encounters-model.js。
// 来店・外出・休養を終えた後に一本だけ短く読む（daily/calendar.js）。レシピ帳への記帳と通知は、台本末尾の type:"note" を
// 読み終えた時に会話の側（vn/engine.js・core/recipe-book.js）が行う。代金・体力・能力・好感度は来店のまま増やさない。
// 中断・LOADでは何も残さない。保存は行動の精算に任せる。台詞は data/dialogue/recipe_encounters.json。
// 寝る前の家シーシャの途中のひらめき（RCE06）もここで選び、その夜の台本に差し込む行を daily/home-shisha.js へ渡す。
import { state } from "../core/state.js";
import { DB } from "../core/data.js";
import { readDialogues } from "../core/chapter-data.js";
import { play, isPlaying, readLineCount } from "../vn/engine.js";
import { on } from "../core/bus.js";
import { tasteDistant } from "./taste-distant.js";
import { isRainy } from "./weather.js";
import { completeRecipeNote, recipeHomeNote, recipeNoteOrigin } from "../core/recipe-book.js";
import { toast } from "../core/ui.js";
import { calmVisit, HOME_ANY_SCENES, homeIdeasFor, HOME_IDEA_DAY_FLAG, homeSceneId, meetSceneId, MEET_DAY_FLAG, recipeEncounterAt, recipeEncounterScenes, visitSnapshot } from "./recipe-encounters-model.js";

// 検査用: 店を訪ねるほかの検査の流れを変えないよう、居合わせる人と同じ切り替え（browser の support.mjs が既定で
// "suien_roamers" を "off" にする）で止める。この会話の検査だけ "suien_recipe_encounters" を "on" にして外す
// （居合わせる人の検査は "off" で止められる）。遊ぶ時は使わない。
const switchedOff = () => {
  try {
    const store = globalThis.localStorage;
    const own = store?.getItem("suien_recipe_encounters");
    return own === "off" || own !== "on" && store?.getItem("suien_roamers") === "off";
  } catch { return false; }
};

let loading = null, active = false;
async function loadScenes() {
  const ids = recipeEncounterScenes(DB.recipes);
  if (ids.every(id => DB.dialogues[id]?.lines?.length)) return;
  loading ||= readDialogues("recipe_encounters", ids).then(found => { Object.assign(DB.dialogues, found); })
    .catch(error => { loading = null; throw error; });
  await loading;
}

/** 行動の前に取る控え（daily/calendar.js）。家で休む日は、初めての場所として扱わない。 */
export const beforeRecipeEncounter = spot => visitSnapshot(state, readLineCount(),
  spot?.id === "rest" || Number.isFinite(state?.visitedDay?.[spot?.id]));

/** 行動を終えた後に、条件が合えば一本読む。読み終えたら true。place は行き先のID（tonari の客席は "tonari_seat"）。 */
export async function recipeEncounterAfter(place, before, { bg } = {}) {
  const owner = state;
  const due = () => recipeEncounterAt(owner, place, DB.recipes, { numb: tasteDistant(owner), rain: isRainy() });
  if (active || isPlaying() || switchedOff() || !calmVisit(owner, before, readLineCount()) || !due()) return false;
  try { await loadScenes(); } catch { return false; } // 寄り道の会話。読めなければ出さない（行動は済んでいる）
  if (state !== owner || isPlaying()) return false;
  const recipe = due();
  const scene = recipe && DB.dialogues[meetSceneId(recipe)];
  if (!scene?.lines?.length) return false;
  // 途中でLOAD・タイトルへ戻ったら、会話を止めて何も残さない
  const controller = new AbortController();
  const unsubscribe = on("hud", () => { if (state !== owner) controller.abort(); });
  active = true;
  try {
    const result = await play(scene, { ...(bg && !scene.metadata?.bg ? { bg } : {}), signal: controller.signal });
    if (state !== owner || controller.signal.aborted || !result || result.cancelled) return false;
    owner.flags[MEET_DAY_FLAG] = owner.day;
    return true;
  } finally {
    active = false;
    unsubscribe();
    controller.abort();
  }
}

const familyOf = id => DB.flavorById[id]?.family || id;
const leafName = id => {
  const flavor = DB.flavorById[id] || DB.flavors.find(item => item.family === id);
  return String(flavor?.short_name || flavor?.name || id).split(" ").pop();
};
const pick = (list, random) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];

/**
 * 家シーシャの途中のひらめき（RCE06）。{ recipe, lines } か null。lines は今夜の台本（homeShishaDialogue）へ差し込む行。
 * 読み終えたら learnHomeIdea で記帳する。今夜の配合には触れず、別の一台が浮かんだ、という言い方だけにする（RCP02・RCP03）。
 */
export async function homeRecipeIdea(mix, { rain = false, random = Math.random } = {}) {
  const owner = state;
  if (switchedOff() || tasteDistant(owner)) return null;
  const recipe = pick(homeIdeasFor(owner, mix, DB.recipes, familyOf, { rain }), random);
  if (!recipe) return null;
  try { await loadScenes(); } catch { return null; }
  if (state !== owner) return null;
  const scene = DB.dialogues[homeSceneId(recipe)] || DB.dialogues[pick(HOME_ANY_SCENES, random)];
  if (!scene?.lines?.length) return null;
  // {leaf}: 今夜の葉のうち、その一台にも使う葉（多く入れた方）。{others}: その一台の残りの葉。{name}: その一台の名前
  const shared = Object.keys(mix).filter(id => mix[id] > 0 && recipe.flavors.includes(familyOf(id))).sort((a, b) => mix[b] - mix[a])[0];
  const words = { leaf: leafName(shared), others: recipe.flavors.filter(id => id !== familyOf(shared)).map(leafName).join("と"), name: recipe.name };
  return { recipe, lines: scene.lines.map(line => ({ ...line, text: line.text.replace(/\{(leaf|others|name)\}/g, (_, key) => words[key]) })) };
}

/** その夜の台本を読み終えた時に記帳し、間隔を数え始める。通知は、名前をつける小窓に重ならないよう、返した関数で後から出す。 */
export function learnHomeIdea(owner, { recipe }) {
  const note = recipeHomeNote(recipe), added = completeRecipeNote(owner, recipe, note);
  owner.flags[HOME_IDEA_DAY_FLAG] = owner.day;
  return () => {
    if (added) toast(`「${recipe.name}」をレシピ帳に追加`, { kind: "good", se: "page", ms: 3800, detail: recipeNoteOrigin(recipe, note) });
  };
}
