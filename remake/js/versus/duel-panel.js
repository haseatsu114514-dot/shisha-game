// フリー対戦限定。店の主流を好むA・Cは固定し、B席にだけ飛び入りを迎える。
import { LEAF_TASTES } from "./rules.js";

const balance = {
  id: "balance", alias: "半分先生", code: "特別B", color: "#ff8870",
  feel: "普通", taste: { fruit: "大好き" },
  comment: "激辛！ 2種を6gずつで60点。果物・普通で加点",
};
const regulars = [
  { id: "brass", alias: "低音の鉄", feel: "重い", flavor: "lavender",
    taste: { deep: "大好き", fresh: "好き", sweet: "苦手" }, comment: "腹に響く低音だ" },
  { id: "bun", alias: "双子の鈴", feel: "軽い", flavor: "cola",
    taste: { sweet: "大好き", deep: "好き", fruit: "苦手" }, comment: "姉にも一口残して" },
  { id: "sail", alias: "潮待ち凪", feel: "普通", flavor: "mountain_mist",
    taste: { fresh: "大好き", fruit: "好き", deep: "苦手" }, comment: "帆が膨らんだぞ" },
];

export function drawSeat(random = Math.random) {
  const roll = random();
  if (roll < .2) return balance.id;
  if (roll < .65) return regulars[Math.floor(random() * regulars.length)].id;
  return null;
}

// 部屋からはIDだけ受け取る。従来の部屋・通常席は店本来の三人。
export function withSeat(shop, seat) {
  const guest = [balance, ...regulars].find(g => g.id === seat);
  if (!guest) return shop;
  const [a, b, c] = shop.judges;
  const code = guest.code ?? b.code;
  const middle = { code, color: b.color, verdict: guest.comment, ...guest, name: code + "（" + guest.alias + "）",
    portrait: "img/ui/versus/" + guest.id + ".svg" };
  return { ...shop, seat, judges: [a, middle, c] };
}

// 12gの有効な一台だけを採点。1gずれると天秤の60点が18点まで落ちる。
export function balanceParts({ mix, feel, score }) {
  const grams = Object.values(mix);
  const gap = grams.length === 2 ? Math.abs(grams[0] - 6) : Infinity;
  const symmetry = gap === 0 ? 60 : gap === 1 ? 18 : 0;
  const fruit = Object.entries(mix).reduce((sum, [id, g]) => {
    const tastes = LEAF_TASTES[id];
    return sum + (tastes.includes("fruit") ? g / tastes.length : 0);
  }, 0);
  return { symmetry, fruit: 20 * fruit / 12, draw: feel === balance.feel ? 10 : 0, technique: score / 10 };
}

export function balanceScore(entry) {
  const { symmetry, fruit, draw, technique } = balanceParts(entry);
  return Math.round(symmetry + fruit + draw + technique);
}

export function balanceVote(a, b) {
  const left = balanceScore(a), right = balanceScore(b);
  const best = Math.max(left, right);
  const reason = best >= 90 ? "地球の傾きが直った" : best >= 60 ? "六と六。合格" :
    best >= 30 ? "天秤が酔ってる" : "傾きすぎ。大減点";
  return { side: left === right ? null : left > right ? 0 : 1, reason, marks: [left, right] };
}
