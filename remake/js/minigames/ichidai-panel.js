// 水煙VSの常連と味の分類を共有。注文の系統と葉の味は別物。
import { RIVALS, LEAF_TASTES } from "../versus/rules.js";
import { CARDS } from "./ichidai-cards.js";

export const guests = RIVALS.flatMap(r => r.judges.map(j => ({ ...j, shop: r.shop })));
export const tastes = { ...LEAF_TASTES, cardamom: ["deep"] };
export const leaves = Object.keys(CARDS).filter(id => CARDS[id].kind === "blend");
export const mixes = leaves.flatMap((a,i) => leaves.slice(i+1).map(b => [a,b]));
export const supports = {
  hajime: ["tonari", "ピーチ", 4, "素直な一服"],
  minto: ["PEPPERMINT", "ミント", 1, "看板娘の涼風"],
  tsumugi: ["tonari常連", "バニラ", 4, "煙のキャンバス"],
  hiyori: ["元tonari", "ピーチ", 1, "儚い白桃"],
  samechan: ["SHISHARK", "ミント", 4, "潮の勢い"],
  rio: ["Dr.fookah", "ブルーベリー", 3, "香りの検品"],
  naru: ["KEMURIYA", "バニラ", 1, "甘さの設計"],
  ageha: ["MELTY PUFF", "ブルーベリー", 5, "南国の直感"],
  mashiro: ["mukai", "カルダモン", 5, "夜更けのチャイ"],
  adam: ["EDEN", "ダブルアップル", 5, "禁断の果実"],
  sumi: ["tonari", "カルダモン", 3, "炭火の基本"],
};
export function panelFor(random = Math.random) {
  const pool = guests.slice();
  return Array.from({length:5}, () => pool.splice(Math.floor(random()*pool.length),1)[0]);
}
export const feel = t => t < 4 ? "軽い" : t === 4 ? "普通" : "重い";
const weights = { 大好き:2, 好き:1, 苦手:-2 };
export function matches(j, mix) {
  const sum = mix.reduce((sum,id) => sum + tastes[id].reduce((n,k) =>
    n + (weights[j.taste[k]] ?? 0), 0) / tastes[id].length, 0);
  return sum >= 2 ? 2 : Number(sum > 0);
}
export const fits = (id,mix) => mix.some(k => CARDS[k].name === supports[id][1]);
export function recommend(panel, random = Math.random, shelf) {
  const pick = list => list[Math.floor(random()*list.length)];
  const pool = leaves.slice();
  const stock = shelf ?? Array.from({length:3}, () => pool.splice(Math.floor(random()*pool.length),1)[0]);
  const options = mixes.filter(m => m.every(k => stock.includes(k)));
  const rates = options.map(m => panel.reduce((n,j) => n+matches(j,m),0));
  const mix = pick(options.filter((_,i) => rates[i] === Math.max(...rates)));
  return { stock, mix, support: pick(Object.keys(supports).filter(id => fits(id,mix))) };
}
export function supportBand(id) {
  const lo = supports[id][2];
  return { lo, hi: lo + (lo === 1 || lo === 5 ? 2 : 1) };
}
export function appraise(recipe, judge, after, card, first) {
  const {lo,hi} = supportBand(recipe.support);
  const support = Number(!first?.support && card.kind !== "trick" && fits(recipe.support,recipe.mix)
    && after >= lo && after <= hi);
  const taste = first ? matches(judge,recipe.mix) : 0;
  const draw = 2*Number(!!first && feel(after) === judge.feel);
  return { support, taste, draw };
}
