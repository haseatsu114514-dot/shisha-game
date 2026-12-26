// 結果の内訳は確定済みの履歴から合計する。候補の点数は実際の得点には入れない。
import { CARDS } from "./ichidai-cards.js";
import { btn, icon } from "./ichidai-artwork.js";
import { journey } from "./ichidai-field.js";

const categories = [
  ["base", "基本"], ["suit", "注文の系統"], ["finish", "仕上げ"],
  ["opening", "口火"], ["pair", "ペア・相性"], ["support", "専属"],
  ["taste", "味"], ["draw", "吸い感"], ["echo", "追熱"],
];
function points(plays, key) {
  const totals = [0,0];
  for (const r of plays) totals[r.side] += r[key];
  return totals;
}
const signed = n => (n > 0 ? "＋" : n < 0 ? "−" : "") + Math.abs(n);
function row(label, [own, rival]) {
  const diff = own - rival;
  const tone = diff > 0 ? "ahead" : diff < 0 ? "behind" : "";
  return `<tr><th scope="row">${label}</th><td>${own}</td><td>${rival}</td>
    <td class="${tone}">${signed(diff)}</td></tr>`;
}

function comparison(history) {
  const turns = history.filter(r => r.alternative);
  if (!turns.length) return '<p class="recap-tip">全5組で、2枚目はその手札で取れる最高点でした。</p>';
  const gain = r => r.alternative.points - r.points;
  const actual = turns.reduce((a,b) => gain(a) > gain(b) ? a : b);
  const changes = categories.map(([key,label]) => {
    const delta = actual.alternative[key] - actual[key];
    return delta ? `<span>${label}${signed(delta)}</span>` : "";
  }).join("");
  const line = (name,r) => `<div>${name}　${CARDS[r.id].name}　熱${journey(r)}　<b>${r.points}点</b></div>`;
  return `<div class="recap-tip">
    <strong>${actual.round}組目の2枚目　別案なら＋${gain(actual)}点</strong>
    ${line("実際",actual)}${line("別案",actual.alternative)}
    <p>${changes}</p>
    <small>この一手だけの点差です。</small>
  </div>`;
}

export function recap(g, history, playLine) {
  const rows = categories.map(([key,label]) => row(label,points(history,key))).join("");
  const orders = g.orders.map((order,i) => {
    const plays = history.filter(r => r.round === i+1);
    const [a,b] = points(plays,"points");
    return `<details><summary>${i+1}組目　${order.judge.alias}<b>${a} 対 ${b}</b></summary>
      <div class="timeline">${plays.map(playLine).join("")}</div></details>`;
  }).join("");
  return `<div class="recap">
    <table aria-label="5組の得点とあなたから見た点差">
      <thead><tr><th scope="col">得点</th><th scope="col">あなた</th><th scope="col">相手</th><th scope="col">点差</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot>${row("5組の合計",points(history,"points"))}</tfoot>
    </table>
    ${comparison(history)}
    <h3>各組の手順</h3>${orders}
  </div>
  <div class="retry-deal">${btn("retry",icon("repeat")+"同じ配札で再挑戦","royal broad")}</div>`;
}
