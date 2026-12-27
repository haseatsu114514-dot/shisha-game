// ラムネと同じ在庫を使う。赤ゲージで提案するのは従来どおり RAMUNE の2品だけ。
import { RAMUNE } from "./ramune.js";
import { state } from "./state.js";
import { maxStamina, addStamina } from "./stats.js";

const jelly = (id, name, recovery, effect, description, message) => ({
  id, name, image: `img/ui/items/${id}.webp`, recovery, effect, description, message,
});
const uses = 2;
const boosts = {
  gum: { type: "ガム", target: "対面の交流", durationTarget: "好感度が上がる対面の交流", effect: "好感度が", change: "上がりやすくなる" },
  chai: { type: "チャイ", target: "家シーシャ", durationTarget: "熟練度の経験値が入る家シーシャ", effect: "熟練度の経験値が", change: "増える" },
  apple: { type: "アップル", target: "バイト", effect: "バイト代が", change: "上がる" },
};
const boost = (id, name, kind, bonus, description, message) => {
  const { target, durationTarget = target, effect, change } = boosts[kind];
  const small = bonus === (kind === "apple" ? 20 : 10);
  return {
    id, name, image: `img/ui/items/${id}.${kind === "apple" ? "webp" : "svg"}`, kind, bonus, description, message,
    effect: `${effect}${small ? "少し" : ""}${change}`, target, duration: `${durationTarget}${uses}回分`,
  };
};

export const CONSUMABLES = [
  { ...RAMUNE.sugoi_ramune, description: "シーシャ屋のあいだで「万病に効く」と噂のラムネ。今日も品薄らしい。" },
  { ...RAMUNE.totemo_sugoi_ramune, description: "すごいラムネを探して三軒目。まさか、もっとすごいのがあるとは。" },
  jelly("on_jelly", "すごい水色のアレ", 0.75, "体力が大きく回復", "「回復買ってくるわ」で全員に通じる、水色のブドウ糖ゼリー。", "あ〜、これこれ。いま欲しかった水色。"),
  jelly("gold_jelly", "とてもすごい水色のアレ", 1, "体力が全回復", "「水色のアレ買ってきて」「いつもの？」「今日は金のフタのほう」", "最後のひと絞りまで、すごい。"),
  boost("heart_gum", "色気ムンムンガム", "gum", 10, "ガムを噛みながら、真っ黒なスマホの画面をのぞく。今日の自分、ちょっといいかも。", "なんか今日、いつもよりモテる気がする。"),
  boost("triple_gum", "色気ムンムンムンガム", "gum", 20, "さっきから店員さんとやたら目が合う。……あ、炭替えか。", "今、目が合った。……鏡か。"),
  boost("chai", "覚醒のチャイ", "chai", 10, "「チャイください」「吸うほうですか？ 飲むほうですか？」", "このチャイ、何グラムずつ入れたんだろ。"),
  boost("super_chai", "超覚醒のチャイ", "chai", 20, "スパイスの香りに、隣の席から「同じの一台ください」。これ、飲むほうです。", "わかる。カルダモンの声が聞こえる。"),
  boost("okyuryo_apple", "お給料アップル", "apple", 20, "シフト前の一本。パックの底に「昇給はよく振ってから」と書いてある。", "あ、ちゃんとリンゴの味がする。"),
  boost("okyuryo_double_apple", "お給料ダブルアップル", "apple", 50, "リンゴが二つ描いてある。念のため、原材料を見た。アニス。", "給料は増えた気がする。リンゴはどこ行った？"),
];

export const activeConsumables = save => CONSUMABLES.filter(item =>
  item.kind && save?.consumableEffects?.[item.kind]?.bonus === item.bonus
).map(item => ({ ...item, remaining: save.consumableEffects[item.kind].remaining }));

export function cannotUse(item) {
  if (!(state.ramuneStock?.[item.id] > 0)) return "もう持っていません。";
  // 再開・再戦で大会開始時の体力に戻るため、試合中は回復分だけを失わないようにする。
  if (item.recovery && state.phase === "tournament") return "大会中は回復アイテムを使えません。";
  if (item.recovery && state.stamina >= maxStamina()) return "体力は満タンです。";
  if (item.kind && state.consumableEffects?.[item.kind]) {
    return `すでに${boosts[item.kind].type}の効果が続いています。`;
  }
  return "";
}

// 確認が開いてから在庫や効果が変わっていても、使えるときだけ1個減らす。
export function useConsumable(item) {
  if (cannotUse(item)) return false;
  if (--state.ramuneStock[item.id] === 0) delete state.ramuneStock[item.id];
  if (item.recovery) addStamina(maxStamina() * item.recovery);
  else (state.consumableEffects ||= {})[item.kind] = { bonus: item.bonus, remaining: uses };
  return true;
}
