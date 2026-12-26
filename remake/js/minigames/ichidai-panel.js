// 常連と味の分類を水煙VSと共有。注文の系統と葉の味は別物。
import { RIVALS, LEAF_TASTES } from "../versus/rules.js";
import { CARDS, LEADERS, COMMON } from "./ichidai-cards.js";

export const guests = RIVALS.flatMap(r => r.judges.map(j => ({ ...j, shop: r.shop })));
export const tastes = { ...LEAF_TASTES, cardamom: ["deep"] };
export const leaves = Object.keys(CARDS).filter(id => CARDS[id].kind === "blend");
export const mixes = leaves.flatMap((a,i) => leaves.slice(i+1).map(b => [a,b]));
const contract = (shop, leaf, title, hint, text, score) => ({ shop, leaf, title, hint, text, score });
export const supports = {
  hajime: contract("tonari", "peach", "素直な一服", "維持と仕上げ＋1〜2",
    "札の前後で熱が同じで、注文の熱なら＋1。調整もなしなら代わりに＋2。",
    (r,c,first,mix,from) => r.after === r.heat && r.finish ? (from === r.heat ? 2 : 1) : 0),
  minto: contract("PEPPERMINT", "mint", "看板娘の涼風", "冷却で＋1",
    "札で熱を下げると＋1。", r => Number(r.after < r.heat)),
  tsumugi: contract("tonari常連", "vanilla", "煙のキャンバス", "別系統で＋1",
    "1枚目と違う系統の札を重ねると＋1。",
    (r,c,first) => first && CARDS[first.id].suit !== c.suit ? 1 : 0),
  hiyori: contract("元tonari", "peach", "儚い白桃", "熱を下げて＋1〜2",
    "2枚目が1枚目より低ければ＋1。2段以上下がれば代わりに＋2。",
    (r,c,first) => r.after < first?.after ? (first.after-r.after >= 2 ? 2 : 1) : 0),
  samechan: contract("SHISHARK", "mint", "潮の勢い", "封じ突破・熱5以下の人物追熱＋1",
    "どの熱でも相手の技による封じを突破。人物札で熱5以下に仕上げて追熱すると、さらに＋1。",
    (r,c) => Number(r.echo > 0 && r.after <= 5 && c.kind === "staff")),
  rio: contract("Dr.fookah", "blueberry", "香りの検品", "葉札＋1〜2",
    "配合に使った葉で＋2。ほかの葉は自分の2枚目に出すと＋1。",
    (r,c,first,mix) => mix.includes(c.id) ? 2 : Number(c.kind === "blend" && !!first)),
  naru: contract("KEMURIYA", "vanilla", "甘さの設計", "甘味の札＋1〜2",
    "甘味の札で＋1。調整なしで甘味の葉を出すと代わりに＋2。",
    (r,c,first,mix,from) => c.suit === "甘味" ? 1 + Number(c.kind === "blend" && from === r.heat) : 0),
  ageha: contract("MELTY PUFF", "blueberry", "南国の直感", "熱＋2の札かブルーベリー",
    "熱＋2の札で＋2。ブルーベリーなら＋1。",
    (r,c) => c.delta === 2 ? 2 : Number(c.id === "blueberry")),
  mashiro: contract("mukai", "cardamom", "夜更けのチャイ", "熱3以上から維持・冷却",
    "1枚目は熱3以上。次は上げずに4以下で＋1。2段以上下げて3以下なら代わりに＋2。",
    (r,c,first) => {
      if (!first || first.after < 3 || r.after > first.after || r.after > 4) return 0;
      return first.after - r.after >= 2 && r.after <= 3 ? 2 : 1;
    }),
  adam: contract("EDEN", "double_apple", "禁断の果実", "熱5以上＋1〜2",
    "熱5以上に仕上げると＋1。ダブルアップルなら代わりに＋2。",
    (r,c) => r.after >= 5 ? (c.id === "double_apple" ? 2 : 1) : 0),
  sumi: contract("tonari", "cardamom", "炭火の基本", "初手の調整±2",
    "各組1枚目は調整±2。2段調整し、人物か葉で注文の熱に仕上げると＋1。",
    (r,c,first,mix,from) => !first && c.kind !== "trick" && Math.abs(r.heat-from) === 2 && r.finish ? 1 : 0),
};
export const supportHint = id => supports[id].hint;
export const fits = (id,mix) => mix.includes(supports[id].leaf);
export function panelFor(random = Math.random) {
  const pool = guests.slice();
  return Array.from({length:5}, () => pool.splice(Math.floor(random()*pool.length),1)[0]);
}
export const feel = t => t < 4 ? "軽い" : t === 4 ? "普通" : "重い";
const weights = { 大好き:2, 好き:1, 苦手:-2 };
const liking = (guest,id) => tastes[id].reduce((n,k) => n + (weights[guest.taste[k]] ?? 0), 0) / tastes[id].length;
const blooms = (id,t) => CARDS[id].lo <= t && t <= CARDS[id].hi;

// 熱ごとの味を仕込み・表示・実戦・CPUで共用する。片方だけ適温なら香りは3:1。
export function tasteCurve(guest, mix) {
  const [a,b] = mix;
  const x = liking(guest,a), y = liking(guest,b);
  return Array.from({length:7}, (_,i) => {
    const share = 2 + Number(blooms(a,i+1)) - Number(blooms(b,i+1));
    const sum = x*share + y*(4-share);
    return sum >= 4 ? 2 : Number(sum > 0);
  });
}

export function expectedTaste(panel, mix) {
  // 好みの吸い感に合う熱は1通りか3通り。合計まで整数で比較する。
  let thirds = 0;
  for (const guest of panel) {
    const pts = tasteCurve(guest,mix).filter((_,i) => feel(i+1) === guest.feel);
    thirds += pts.reduce((a,b) => a+b,0) * (3 / pts.length);
  }
  return thirds / 3;
}

function weighted(items, weight, random) {
  const rates = items.map(weight);
  let roll = random()*rates.reduce((a,b) => a+b, 0);
  return items.find((_,i) => (roll -= rates[i]) < 0) ?? items.at(-1);
}

export function stockFor(random) {
  const pool = leaves.slice();
  return Array.from({length:3}, () => pool.splice(Math.floor(random()*pool.length),1)[0]);
}

export function recommendSupport(mix, leaderId, random) {
  const deck = [...COMMON, ...(LEADERS[leaderId]?.extras ?? [])];
  return weighted(Object.keys(supports).filter(id => fits(id,mix)), id =>
    1 + (id === leaderId ? .5 : 0) + (deck.filter(k => k === supports[id].leaf).length === 2 ? .5 : 0), random);
}

export function recommend(panel, random = Math.random, stock = stockFor(random), leaderId) {
  const options = mixes.filter(m => m.every(k => stock.includes(k)));
  const mix = weighted(options, m => {
    const expected = expectedTaste(panel,m) + (leaderId && fits(leaderId,m) ? .5 : 0);
    return Math.exp(.65*expected);
  }, random);
  return { stock, mix, support: recommendSupport(mix,leaderId,random) };
}
