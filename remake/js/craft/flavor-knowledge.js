// 熟練度（★1〜5）で分かっていく葉の情報（2026-12-04 FMI01〜03）。
// オーナー「熟練度が上がるとそのフレーバーの特徴や温度帯とかいろんな情報が解禁と点数アップとかにしたいかも」
// 「買ったばかりのやつは研究進んでなくてざっくりしかわからずとか」。
// 味そのもの・採点は変えない。見えるのは、その時の熟練度で分かっている分だけ。
// 熟練度は系統ごと（flavor-mastery.js）なので、同じ味のメーカー違いを使い込んでいれば、新しい缶でもよく分かる。
import { flavorFeatures } from "./flavor-profile.js";
import { flavorThermalGuide, flavorBandHint, flavorCompatibilityHint } from "./temperature-model.js";
import { MASTERY_EFFECT_MAX, MASTERY_UNLOCKS } from "../core/flavor-mastery.js";

export const KNOWLEDGE_MAX = 5;
// その★で新しく分かること（★1は買ったばかり）。特徴の札で使う。熟練度アップの通知には載せない。
export const KNOWLEDGE_UNLOCKS = MASTERY_UNLOCKS;
export const KNOWLEDGE_STAGES = Object.freeze({
  1: "買ったばかりの葉。まだざっくりしか分からない",
  2: "少し使った葉。熱の合わせ方が分かってきた",
  3: "使い慣れてきた葉。強さと適温幅が分かる",
  4: "よく知った葉。得意な温度帯まで分かる",
  5: "知り尽くした葉。持ちの良さまで分かる",
});
const clampLevel = level => Math.max(1, Math.min(KNOWLEDGE_MAX, Math.floor(Number(level) || 1)));

/** ★1は強さを3つの幅（控えめ・中ほど・強め）、★2は2きざみの幅で見せる。★3からは正確な値。 */
export function roughRange(value, level) {
  const v = Math.max(0, Math.min(10, Number(value) || 0));
  if (level >= 3) return [v, v];
  if (level === 2) { const low = Math.min(8, Math.floor(v / 2) * 2); return [low, low + 2]; }
  return v < 3 ? [0, 3] : v < 6 ? [3, 6] : [6, 10];
}

/** 葉の持ち（mix_life。高いほど吸いすぎで傷みにくい）。 */
export function leafLifeLabel(flavor) {
  const life = Number(flavor?.mix_life);
  if (!Number.isFinite(life) || life <= 0 || Math.abs(life - 1) < .05) return "ふつう。吸いすぎれば傷む";
  return life > 1 ? "傷みにくい。少し吸いすぎても持ちこたえる" : "傷みやすい。吸いすぎに気をつける";
}

/** 熟練度 level（1〜5）の時に分かっている情報。見せない所は null。 */
export function flavorKnowledge(flavor, level) {
  const at = clampLevel(level);
  const feature = flavorFeatures(flavor), thermal = flavorThermalGuide(flavor);
  const axes = feature.axes.map(axis => {
    const [low, high] = roughRange(axis.value, at);
    return at >= 3 ? { ...axis } : { key: axis.key, label: axis.label, low, high };
  });
  const progress = (at - 1) / (KNOWLEDGE_MAX - 1);
  return {
    level: at,
    stage: KNOWLEDGE_STAGES[at],
    tags: feature.tags.slice(0, at >= 2 ? 2 : 1),
    axes,
    rough: at < 3,
    heatNote: at >= 2 ? feature.heatNote : null,
    // ★4: 耐熱と得意な温度帯（どの葉にもある）。温度で味の表情が変わる葉は、その表情も
    tempBand: at >= 4 && thermal ? thermal.tempBandLabel : null,
    thermalNote: at >= 4 && feature.thermalNote ? feature.thermalNote : null,
    // ★4: 帯の寄りと虹の関係、同メーカーと混ぜる利点（温度モデルの補正値から作る）
    bandHint: at >= 4 ? flavorBandHint(flavor) : null,
    compatibilityHint: at >= 4 ? flavorCompatibilityHint(flavor) : null,
    width: at >= 3 && thermal ? thermal.widthLabel : null,
    trait: at >= 4 && thermal?.traitLabel ? thermal.traitLabel : null,
    life: at >= 5 ? leafLifeLabel(flavor) : null,
    next: at < KNOWLEDGE_MAX ? { level: at + 1, text: KNOWLEDGE_UNLOCKS[at + 1] } : null,
    // この葉だけで作った時の熟練の効き目（mixMasteryProfile と同じ計算）
    effect: { aroma: MASTERY_EFFECT_MAX.aroma * progress, tournament: MASTERY_EFFECT_MAX.tournament * progress },
  };
}
