// ラムネと同じ在庫を使う。赤ゲージで提案するのは従来どおり RAMUNE の2品だけ。
import { RAMUNE } from "./ramune.js";
import { state } from "./state.js";
import { maxStamina, addStamina } from "./stats.js";

const jelly = (id, name, recovery, description) => ({
  id, name, image: `img/ui/items/${id}.svg`, recovery, description,
  effect: `最大体力の${recovery === 0.25 ? "1/4" : "40％"}ぶん回復`,
});
const boost = (id, name, kind, bonus, description) => ({
  id, name, image: `img/ui/items/${id}.svg`, kind, bonus, description,
  effect: `${kind === "gum" ? "好感度の上昇量" : "フレーバー熟練度の経験値"}が${1 + bonus / 100}倍`,
  duration: kind === "gum" ? "次の交流で1回" : "次のまかない練習か家シーシャで1回",
});

export const CONSUMABLES = [
  jelly("on_jelly", "水色のアレ", 0.25, "「回復買ってくるわ」で全員に通じる、水色のブドウ糖ゼリー。"),
  jelly("gold_jelly", "すごい水色のアレ", 0.4, "「水色のアレ買ってきて」「いつもの？」「今日は金のフタのほう」"),
  { ...RAMUNE.sugoi_ramune, description: "シーシャ屋のあいだで「万病に効く」と噂のラムネ。今日も品薄らしい。" },
  { ...RAMUNE.totemo_sugoi_ramune, description: "すごいラムネを探して三軒目。まさか、もっとすごいのがあるとは。" },
  boost("heart_gum", "色気ムンムンガム", "gum", 10, "ガムを噛みながら、真っ黒なスマホの画面をのぞく。今日の自分、ちょっといいかも。"),
  boost("triple_gum", "色気ムンムンムンガム", "gum", 20, "さっきから店員さんとやたら目が合う。……あ、炭替えか。"),
  boost("chai", "覚醒のチャイ", "chai", 10, "「チャイください」「吸うほうですか？ 飲むほうですか？」"),
  boost("super_chai", "超覚醒のチャイ", "chai", 20, "スパイスの香りに、隣の席から「同じの一台ください」。これ、飲むほうです。"),
];

export const activeConsumables = save => CONSUMABLES.filter(item =>
  item.kind && save.consumableEffects?.[item.kind] === item.bonus);

export function cannotUse(item) {
  if (!(state.ramuneStock?.[item.id] > 0)) return "もう持っていません。";
  // 再開・再戦で大会開始時の体力に戻るため、試合中は回復分だけを失わないようにする。
  if (item.recovery && state.phase === "tournament") return "大会中は回復アイテムを使えません。";
  if (item.recovery && state.stamina >= maxStamina()) return "体力は満タンです。";
  if (item.kind && state.consumableEffects?.[item.kind]) {
    return `すでに${item.kind === "gum" ? "ガム" : "チャイ"}の効果が続いています。`;
  }
  return "";
}

// 確認が開いてから在庫や効果が変わっていても、使えるときだけ1個減らす。
export function useConsumable(item) {
  if (cannotUse(item)) return false;
  if (--state.ramuneStock[item.id] === 0) delete state.ramuneStock[item.id];
  if (item.recovery) addStamina(maxStamina() * item.recovery);
  else (state.consumableEffects ||= {})[item.kind] = item.bonus;
  return true;
}
