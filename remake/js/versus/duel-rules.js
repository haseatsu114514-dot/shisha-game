// 水煙VSの一台勝負。CPU戦と合言葉の部屋で同じ審査を行う。進行・抽選・端末の保存には触れない。
import { DRAW_LEVELS } from "../core/judge-preferences.js";
import { EQUIPMENT_STYLES } from "../craft/equipment-style.js";
import { appraise, favoriteTaste, FLAVORS, LEAF_TASTES } from "./rules.js";

const FOCUS = {
  naru: ["holes", "pull", "steam"],
  ageha: ["heat", "holes", "pull"],
  adam: ["holes", "steam", "heat"],
  minto: ["pull", "heat", "steam"],
};
const STEP = { holes: "穴あけ", heat: "炭焼き", steam: "雑念回避", pull: "吸い出し" };
const rated = Object.keys(STEP);
const leaves = Object.keys(FLAVORS);
const isRecord = v => v !== null && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;
const hasKeys = (v, keys) => isRecord(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
const points = x => Number.isFinite(x) && x >= 0 && x <= 100;
const stepSum = steps => rated.reduce((sum, k) => sum + steps[k], 0);

/** 送信するのは一台の記録だけ。攻略の救済補正、任意の機材、未定義の葉は受け付けない。 */
export function isDuelEntry(value) {
  if (!hasKeys(value, ["mix", "feel", "score", "failed", "equipment", "steps"])) return false;
  const { mix, feel, score, failed, equipment, steps } = value;
  if (!hasKeys(equipment, ["bowl", "hms"]) ||
      !EQUIPMENT_STYLES.some(kit => kit.bowl === equipment.bowl && kit.hms === equipment.hms)) return false;
  if (!isRecord(mix) || !Object.entries(mix).every(([id, g]) => leaves.includes(id) && Number.isInteger(g) && g > 0 && g <= 12)
      || Object.values(mix).reduce((sum, g) => sum + g, 0) !== 12) return false;
  if (!hasKeys(steps, ["water", "pack", ...rated]) || !Object.values(steps).every(x => x === null || points(x))) return false;
  if (failed === true) return score === 0 && feel === null;
  if (failed !== false || !DRAW_LEVELS.includes(feel) || !points(score) || !rated.every(k => points(steps[k]))) return false;
  // rivalCraftScore は穴・炭・蒸らし・吸い出しと完成品質の平均。5項目目が範囲外なら成立しない。
  const quality = score * 5 - stepSum(steps);
  return quality >= -1e-8 && quality <= 100 + 1e-8;
}

function vote(guest, focus, a, b) {
  if (a.failed || b.failed) {
    if (a.failed && b.failed) return { side: null, reason: "どちらも提供できず", focus };
    return { side: a.failed ? 1 : 0, reason: "最後まで仕上げた一台に", focus };
  }
  // 出来の一割をこの席の注目工程に置き換える。好みと吸い感は攻略と同じ物差し。
  const left = appraise(guest, a), right = appraise(guest, b);
  const gaps = [
    [left.taste + left.bonus - right.taste - right.bonus, "味が好みに近い"],
    [left.feel - right.feel, "吸い感が好みに近い"],
    [(a.steps[focus] - b.steps[focus]) * .1, STEP[focus] + "の腕が光った"],
    [(left.work - right.work) * .9, "全体の出来が上"],
  ];
  // 二台の差を0.1点まで見る。配合順による浮動小数点の誤差で同点を崩さない。
  const diff = gaps.reduce((sum, [points]) => sum + points, 0);
  if (Math.round(Math.abs(diff) * 10) === 0) return { side: null, reason: "甲乙つけがたい", focus };
  const sign = Math.sign(diff);
  const [, reason] = gaps.reduce((best, gap) => sign * gap[0] > sign * best[0] ? gap : best);
  return { side: diff > 0 ? 0 : 1, reason, focus };
}

/** 同じ名前や同じキャラでも席順で区別する。見送りは両者とも0票、同票は引き分け。 */
export function compareEntries(rival, a, b) {
  if (!isDuelEntry(a) || !isDuelEntry(b)) throw new TypeError("一台の記録が不正です");
  const votes = rival.judges.map((guest, i) => vote(guest, FOCUS[rival.id][i], a, b));
  const lead = votes.reduce((sum, { side }) => sum + (side === null ? 0 : side === 0 ? 1 : -1), 0);
  return { votes, winner: lead === 0 ? null : lead > 0 ? 0 : 1 };
}

const levels = {
  easy: { skill: 64, read: .2, miss: .1 },
  normal: { skill: 79, read: .55, miss: .05 },
  hard: { skill: 91, read: .9, miss: .02 },
};
const signatures = {
  hajime: ["lemon", "blueberry", "rose"], naru: ["chocolate", "vanilla", "cola"],
  ageha: ["peach", "white_gummy_bear", "blueberry"], adam: ["double_apple"],
  minto: ["mint", "lemon"], dr_charcoal: ["rose", "cola", "mint"],
};

/** CPUは相手の一台を見る前に作る。難易度で操作の精度と、客席の好みを読む確率を変える。 */
export function makeCpuEntry(character, difficulty, rival, random = Math.random) {
  if (!Object.hasOwn(signatures, character) || !Object.hasOwn(levels, difficulty)) throw new TypeError("対戦設定が不正です");
  const { skill, read, miss } = levels[difficulty];
  const pick = ids => ids[Math.floor(random() * ids.length)];
  const minto = character === "minto", ageha = character === "ageha";
  const main = pick(signatures[character]);
  // 常連A・Cは好きな味と吸い感が同じ。好物の正解や、相手の選んだ葉は参照しない。
  const target = random() < read + (minto ? .25 : 0) ? rival.judges[0] : null;
  const side = pick(target ? leaves.filter(id => LEAF_TASTES[id].includes(favoriteTaste(target))) : leaves);
  const grams = minto && target ? 4 : 6 + Math.floor(random() * 4);
  const mix = main === side ? { [main]: 12 } : { [main]: grams, [side]: 12 - grams };
  const feel = target?.feel ?? pick(DRAW_LEVELS);
  const { bowl, hms } = pick(EQUIPMENT_STYLES);
  const spread = character === "naru" ? 5 : ageha ? 23 : 13;
  const roll = (bonus = 0) => Math.max(0, Math.min(100, Math.round(skill + bonus + (random() * 2 - 1) * spread)));
  const steps = { water: roll(), pack: null, holes: roll(), heat: roll(character === "dr_charcoal" ? 12 : 0),
    steam: roll(), pull: roll() };
  const failed = ageha && random() < miss;
  if (failed) steps.pull = 0;
  const score = failed ? 0 : (stepSum(steps) + roll()) / 5;
  return { mix, feel: failed ? null : feel, score, failed, equipment: { bowl, hms }, steps };
}
