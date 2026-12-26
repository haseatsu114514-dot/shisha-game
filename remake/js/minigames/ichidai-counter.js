import { CARDS } from "./ichidai-cards.js";
import { btn, face, card } from "./ichidai-artwork.js";
import { supportBand, supports, fits, matches, tastes } from "./ichidai-panel.js";

const marks = { sweet:"甘", fruit:"果", deep:"深", fresh:"爽" };
const liking = { 大好き:"◎", 好き:"○", 苦手:"×" };
export const names = mix => mix.map(k=>CARDS[k].name).join(" × ");
export const preference = j => Object.entries(j.taste).map(([k,v])=>marks[k]+liking[v]).join(" ");
export const band = id => {
  const {lo,hi} = supportBand(id);
  return lo+"〜"+hi;
};
export function counter(panel, recipe) {
  const { stock, mix, support } = recipe;
  const [shop, leaf,, skill] = supports[support];
  return `<div class="counter">
    <h3>5組の味 ＋${panel.reduce((sum,j)=>sum+matches(j,mix),0)} <small>◎ 大好き　○ 好き　× 苦手</small></h3>
    ${panel.map((j,i)=>`<div class="guest"><b>${i+1}</b>${j.alias}<span>${j.feel}</span><span>${preference(j)}</span><strong>味＋${matches(j,mix)}</strong></div>`).join("")}
    <h3>等量ミックス <small>外す葉をタップ</small></h3>
    <div class="shelf">${stock.map(id=>btn("omit-"+id,card(id)+`<span>${tastes[id].map(k=>marks[k]).join("・")}　${mix.includes(id)?"配合中":"未使用"}</span>`,"",`aria-pressed="${mix.includes(id)}"`)).join("")}</div>
    <h3>専属サポート <small>配合に合う一人を選ぶ</small></h3>
    <div class="choices">${Object.keys(supports).filter(k=>fits(k,mix)).map(k=>btn("staff-"+k,face(k)+`<span>${CARDS[k].name}<br>熱${band(k)}</span>`,"choice",`aria-pressed="${k===support}"`)).join("")}</div>
    <div class="contract">${card(support)}<div><b>${shop} ・ ${skill}</b><br>${leaf}入りで各組1回<br>人物・葉の熱が変化後に${band(support)}なら＋1</div></div>
    <p>2枚目の後に味＋0〜2点。熱1〜3は軽い、4は普通、5〜7は重い。吸い感一致で＋2点。</p>
    </div><div class="confirm-mix">${btn("accept","この一台に決定","royal broad")}</div>`;
}
