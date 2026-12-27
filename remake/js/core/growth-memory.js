import { careRounds } from "../craft/tournament-format.js";
// 配合と完成した一台の記録。答えの黄金比は参照せず、プレイヤーが作った配合を保存する。
import { ownRecipes, ownRecipeWithLeaves, sameMix } from "./own-recipes.js";
import { HOME_GRAMS } from "../craft/mix-ratio.js";
import { growthEnabled, ensureGrowth } from "./growth.js";
import { levelGrowth } from "./growth-mode.js";
import { growthSkill } from "./growth-effects.js";

const object = value => value && typeof value === "object" && !Array.isArray(value);
const owners = new WeakMap();
export const noteGrowthCraftOwner = (cs, s) => {
  owners.set(cs, s);
};
export const cleanRememberedMix = mix => Object.fromEntries(Object.entries(object(mix) ? mix : {})
  .filter(([id, grams]) => id && Number.isFinite(grams) && grams > 0 && grams <= 100));

export const previousMixLeaves = s => Object.keys(cleanRememberedMix(s?.growth?.memory?.lastMix));

function memory(s) {
  const g = ensureGrowth(s);
  if (!object(g.memory)) g.memory = {};
  if (!object(g.memory.crafts)) g.memory.crafts = {};
  return g.memory;
}

/** 配合を実際に確定した時だけ。教材と、古い画面からの呼び出しはcallerで除外する。 */
export function rememberGrowthMix(s, mix) {
  if (!growthEnabled() || !s) return;
  const clean = cleanRememberedMix(mix);
  if (Object.keys(clean).length) memory(s).lastMix = clean;
}

/** 全工程を終えた一台だけ。再finalizeで前回との差を0へ書き換えない。 */
export function rememberGrowthCraft(s, cs, flavors) {
  if (!growthSkill(s, "K24") || !cs?.pullDone || cs.failed || cs.mode === "tutorial"
    || owners.has(cs) && owners.get(cs) !== s || cs.careHistory?.length !== careRounds(cs) || !Number.isFinite(cs.total) || cs.growthMemoRecorded) return false;
  const mix = cleanRememberedMix(cs.mix);
  if (!Object.keys(mix).length) return false;
  // 名前をつけた一台（オリジナルレシピ）と同じ葉で作った一台は、その一台のメモに残す（量は制作の器ごとに違う）
  const m = memory(s), id = cs.mixInfo?.soulId || ownRecipeWithLeaves(s, mix, flavors)?.id || "_free";
  const previous = Object.hasOwn(m.crafts, id) ? m.crafts[id] : null;
  Object.defineProperty(m.crafts, id, { configurable: true, enumerable: true, writable: true,
    value: { mix, total: cs.total, previousTotal: Number.isFinite(previous?.total) ? previous.total : null,
      chapter: s.chapter, day: s.day } });
  cs.growthMemoRecorded = true;
  return true;
}

export function growthCraftMemo(s, id) {
  if (!growthSkill(s, "K24") || !object(s?.growth?.memory?.crafts)
    || !Object.hasOwn(s.growth.memory.crafts, id)) return null;
  const record = s.growth.memory.crafts[id];
  if (!object(record) || !Number.isFinite(record.total)) return null;
  const mix = cleanRememberedMix(record.mix);
  return Object.keys(mix).length ? { ...record, mix } : null;
}

// 試作には章番号がなく、記録日は通算日。章をまたいだ後も当時の日付と取り違えないようにする。
export const trialDayLabel = (s, day) => s.chapter > 1 ? `通算${day}日目` : `DAY ${day}`;

// 自分で量った家の試作。レシピの有無と独立に、銘柄・量が違う直近3件を残す。
export function homeTrials(s, flavors) {
  const trials = s?.growth?.memory?.homeTrials;
  if (!Array.isArray(trials)) return [];
  return trials.slice(0, 3).filter(t => Number.isInteger(t?.day) && t.day > 0 && object(t.mix)
    && Object.entries(t.mix).every(([id, g]) => Object.hasOwn(flavors, id) && Number.isInteger(g) && g > 0)
    && Object.values(t.mix).reduce((sum, g) => sum + g, 0) === HOME_GRAMS);
}

export function rememberHomeTrial(s, mix, flavors) {
  if (!growthEnabled()) return;
  const previous = homeTrials(s, flavors).filter(t => !sameMix(t.mix, mix));
  memory(s).homeTrials = [{ day: s.day, mix: { ...mix } }, ...previous].slice(0, 3);
}

/** 自分の試作と、名前をつけた一台。サンプルレシピは出さない（従う見本ではないので、制作の画面へ持ち込まない・RCE08）。goldenの値は読まない。 */
export function growthRecallOptions(s, flavors, allowed) {
  // レシピ帳からの呼び出しは、記録があれば最初から使える。習得による操作の追加はない。
  if (!levelGrowth() && !growthSkill(s, "K02")) return [];
  const available = mix => Object.keys(mix).length && Object.keys(mix).every(id => allowed.includes(id));
  const last = cleanRememberedMix(s.growth?.memory?.lastMix), options = [];
  if (available(last)) options.push({ id: "last", name: "前回の配合", mix: last });
  // 名前をつけた一台は、名前の方だけを出す
  const own = ownRecipes(s, flavors).reverse();
  for (const [index, { day, mix }] of homeTrials(s, flavors).entries()) {
    if (available(mix) && !sameMix(mix, last) && !own.some(entry => sameMix(entry.mix, mix))) options.push({ id: `home-${index}`, name: `家の試作 ${trialDayLabel(s, day)}`, mix });
  }
  for (const { id, name, mix, soul } of own) {
    if (!available(mix)) continue;
    if (soul) options.unshift({ id, name: `魂の一台「${name}」`, mix });
    else options.push({ id, name, mix });
  }
  return options;
}
