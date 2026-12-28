// フリー対戦限定。店の主流を好むA・Cは固定し、B席にだけ飛び入りを迎える。
import { LEAF_TASTES } from "./rules.js";

const balance = {
  id: "balance", alias: "半分先生", code: "特別B", color: "#ff8870",
  feel: "普通", taste: { fruit: "大好き", sweet: "苦手", fresh: "苦手", deep: "苦手" },
  penaltyPerGram: 6,
  comment: "果物を2種、6gずつ。吸い感は普通。違えば容赦しませんよ",
};
const regulars = [
  { id: "brass", alias: "低音の鉄", offset: .25, feel: "重い", flavor: "lavender",
    taste: { deep: "大好き", fresh: "好き", sweet: "苦手" }, comment: "腹に響く低音だ" },
  { id: "bun", alias: "双子の鈴", offset: -.25, feel: "軽い", flavor: "cola",
    taste: { sweet: "大好き", deep: "好き", fruit: "苦手" }, comment: "姉にも一口残して" },
  { id: "sail", alias: "潮待ち凪", offset: 0, feel: "普通", flavor: "mountain_mist",
    taste: { fresh: "大好き", fruit: "好き", deep: "苦手" }, comment: "帆が膨らんだぞ" },
];

export function drawSeat(random = Math.random) {
  const roll = random();
  // 半分先生5%、飛び入りの常連は各15%、残り50%は店の常連。
  if (roll < .05) return balance.id;
  if (roll < .5) return regulars[Math.floor(random() * regulars.length)].id;
  return null;
}

// 部屋からはIDだけ受け取る。従来の部屋・通常席は店本来の三人。
export function withSeat(shop, seat) {
  const guest = [balance, ...regulars].find(g => g.id === seat);
  if (!guest) return shop;
  const [a, b, c] = shop.judges;
  const code = guest.code ?? b.code;
  const middle = { code, weights: b.weights, color: b.color, verdict: guest.comment, ...guest, name: code + "（" + guest.alias + "）",
    portrait: "img/ui/versus/" + guest.id + ".svg" };
  return { ...shop, seat, judges: [a, middle, c] };
}

// 2系統の葉は半量ずつ。配合点と加点を合算し、味、吸い感の順に減点して最後に丸める。
export function balanceParts({ mix, feel, score }) {
  const grams = Object.values(mix);
  const gap = grams.length === 2 ? Math.abs(grams[0] - 6) : Infinity;
  const symmetry = gap === 0 ? 60 : gap === 1 ? 18 : 0;
  const fruit = Object.entries(mix).reduce((sum, [id, g]) => {
    const tastes = LEAF_TASTES[id];
    return sum + (tastes.includes("fruit") ? g / tastes.length : 0);
  }, 0);
  const preferred = feel === balance.feel;
  const fruitPoints = 20 * fruit / 12, draw = preferred ? 10 : 0, technique = score / 10;
  const base = symmetry + fruitPoints + draw + technique;
  const penalty = (12 - fruit) * balance.penaltyPerGram;
  const mark = Math.round(base * (100 - penalty) / 100 * (preferred ? 1 : .5));
  return { mark, penalty, preferred, gap, symmetry, fruit: fruitPoints, draw, technique };
}

export const balanceScore = entry => balanceParts(entry).mark;

function balanceComment({ mark, penalty, preferred, gap }) {
  if (mark >= 90) return "地球の傾きが直った";
  if (mark >= 60) return "六と六 合格";
  if (penalty >= 50) return "果物不足 大減点";
  if (!preferred) return "普通以外は半分だ";
  if (gap === 0) return "果物が足りん！";
  return gap === 1 ? "天秤が酔ってる" : "傾きすぎ 大減点";
}

export function balanceVote(a, b) {
  const left = balanceParts(a), right = balanceParts(b);
  const side = left.mark === right.mark ? null : left.mark > right.mark ? 0 : 1;
  const reason = side === null ? "天秤が動かん…" : balanceComment(side === 0 ? left : right);
  return { side, reason, marks: [left.mark, right.mark] };
}
