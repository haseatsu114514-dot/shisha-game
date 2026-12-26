import { CARDS, cardFamily, deckFor } from "./ichidai-cards.js";
import { btn, face, card } from "./ichidai-artwork.js";
import { supports, fits, tasteCurve, tastes } from "./ichidai-panel.js";

const marks = { sweet:"甘", fruit:"果", deep:"深", fresh:"爽" };
const liking = { 大好き:"◎", 好き:"○", 苦手:"×" };
export const names = mix => mix.map(k=>CARDS[k].name).join(" × ");
export const preference = j => Object.entries(j.taste).map(([k,v])=>marks[k]+liking[v]).join(" ");
const heatLabels = Array.from({length:7}, (_,i) => `<b>${i+1}</b>`).join("");

function cells(scores) {
  return scores.map(n => `<strong data-taste="${n}">${n}</strong>`).join("");
}
export function tasting(judge, mix) {
  return `<span class="aroma-row">仕上げの熱${heatLabels}</span>
    <span class="aroma-row">味の点${cells(tasteCurve(judge,mix))}</span>`;
}
export function counter(panel, { stock, mix, support }, hero, trick) {
  const deck = deckFor(hero, trick).map(cardFamily);
  const s = supports[support];
  const shelf = stock.map(id => {
    const remaining = stock.filter(k => k !== id);
    const limit = panel.reduce((sum,j) => sum + Math.max(...tasteCurve(j,remaining)),0);
    const used = mix.includes(id);
    const action = used ? CARDS[id].name+"を外す" : CARDS[id].name+"は選択外";
    return btn("omit-"+id,card(id)+`<span>${tastes[id].map(k=>marks[k]).join("・")}　${used?"配合中":"未使用"}</span>
      <b>${used?"外すと":"現在"} ${limit}点</b>`,"",
      `aria-label="${action}　${names(remaining)}で味の上限${limit}点" aria-pressed="${!used}"`);
  }).join("");
  return `<div class="counter">
    <h3>外す葉を選ぶ <small>残る2種の味の上限（5組）</small></h3>
    <div class="shelf">${shelf}</div>
    <h3>専属サポート <small>一人を選んで効果を確認</small></h3>
    <div class="choices">${Object.keys(supports).filter(k=>fits(k,mix)).map(k=>btn("staff-"+k,face(k)+`<span>${CARDS[k].name}</span>`,"choice",`aria-pressed="${k===support}"`)).join("")}</div>
    ${mix.filter(id => !deck.includes(id)).map(id => `<p class="no-leaf">${CARDS[hero].name}の山に${CARDS[id].name}札なし。味と専属は有効。</p>`).join("")}
    <h3>常連の採点 <small>◎ 大好き　○ 好き　× 苦手</small></h3>
    <div class="tastings">
      <div class="aroma-row"><small>2枚目の熱 → 味の点</small>${heatLabels}</div>
      ${panel.map(j => `<div class="aroma-row"><span><b>${j.alias}</b>　${j.feel}<br>${preference(j)}</span>
        ${cells(tasteCurve(j,mix))}</div>`).join("")}
    </div>
    </div><div class="confirm-mix">
    <div class="contract" aria-live="polite">${card(support)}<div><b>${CARDS[support].name} ・ ${s.title}</b><br>${names(mix)}　各組1回<br>${s.text}</div></div>
    ${btn("accept","この一台に決定","royal broad")}</div>`;
}
