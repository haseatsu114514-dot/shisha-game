// 結果の内訳は確定済みの履歴から合計する。候補の点数は実際の得点には入れない。
import { CARDS } from "./ichidai-cards.js";
import { btn, card, icon, range, suitMark } from "./ichidai-artwork.js";
import { breakdown, journey } from "./ichidai-field.js";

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

const gain = r => r.alternative.points - r.points;
function highlight(history) {
  return history.filter(r => r.alternative).reduce((a,b) => a && gain(a) > gain(b) ? a : b, null);
}
function changes(actual,other) {
  return categories.map(([key,label]) => {
    const delta = other[key] - actual[key];
    return delta ? `<span>${label}${signed(delta)}</span>` : "";
  }).join("");
}
function comparison(history) {
  const actual = highlight(history);
  if (!actual) return '<p class="recap-tip">全5組で、2枚目はその手札で取れる最高点でした。</p>';
  const line = (name,r) => `<div>${name}　${CARDS[r.id].name}　熱${journey(r)}　<b>${r.points}点</b></div>`;
  return `<div class="recap-tip">
    <strong>${actual.round}組目の2枚目　別案なら＋${gain(actual)}点</strong>
    ${line("実際",actual)}${line("別案",actual.alternative)}
    <p>${changes(actual,actual.alternative)}</p>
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
  <div class="retry-deal">${btn("study","2枚目を試す","secondary")}
    ${btn("retry",icon("repeat")+"同じ配札で再挑戦","royal")}</div>`;
}

// 確定直前に保存した自分の手札と合法手だけで比較する。対戦の状態は更新しない。
export function study(host, orders, history) {
  const turns = history.filter(r => r.trial);
  let actual = highlight(turns) ?? turns[0];
  let choice;
  const button = (key, label, active, attrs="") =>
    `<button type="button" data-study="${key}" aria-pressed="${active}" ${attrs}>${label}</button>`;
  function selectRound(r) {
    actual = r;
    choice = r.trial.options.find(o => o.index === r.trial.index && o.heat === r.heat);
  }
  function render() {
    const order = orders[actual.round-1];
    const first = side => history.find(r => r.round === actual.round && r.side === side);
    const {hand,options,blocked} = actual.trial;
    const rival = first(1);
    const seal = blocked ? "・技で封じ" : CARDS[rival.id].kind === "trick" ? "・封じ突破" : "";
    const heats = options.filter(o => o.index === choice.index).sort((a,b) => a.heat-b.heat);
    const diff = choice.points-actual.points;
    const same = choice.index === actual.trial.index && choice.heat === actual.heat;
    const focus = host.querySelector(":focus-visible")?.dataset.study;
    host.innerHTML = `<div class="tabs">${turns.map(r=>button("round-"+r.round,r.round+"組",r===actual)).join("")}</div>
      <p>${suitMark(order.suit)} 熱${range(order)}　${order.judge.alias} ・ ${order.judge.feel}</p>
      <p>初手「${CARDS[first(0).id].name}」　相手 熱${rival.after}${seal}</p>
      <p>実際　${CARDS[actual.id].name}　熱${journey(actual)}　<b>${actual.points}点</b></p>
      <div class="study-hand">${hand.map((id,i) => {
        const enabled = options.some(o => o.index === i);
        return button("card-"+i,card(id),choice.index===i,
          `aria-label="${CARDS[id].name} 適温${range(CARDS[id])}${enabled?"":" この手では出せません"}" ${enabled?"":"disabled"}`);
      }).join("")}</div>
      <div class="tabs">出す熱${heats.map(o=>button("heat-"+o.heat,"熱"+o.heat,o===choice)).join("")}</div>
      <div class="recap-tip" role="status">
        <strong>${CARDS[choice.id].name}　仕上げ${choice.after}　${choice.points}点</strong>
        <p>${breakdown(choice)}</p>
        <b>${same ? "実際に出した手" : "実際の手との差　"+signed(diff)+"点"}${choice.points === options[0].points ? "　最高点" : ""}</b>
        ${same ? "" : `<p>${changes(actual,choice)}</p>`}
      </div>
      <p>札と熱を選んで比較。結果は変わりません。</p>
      <div class="study-actions">
        ${btn("study-back","内訳に戻る","secondary")}
        <button type="button" class="secondary" data-study="best">最高点の手</button>
      </div>`;
    if (focus) host.querySelector(`[data-study="${focus}"]`)?.focus({preventScroll:true});
  }
  host.onclick = e => {
    const button = e.target.closest("button[data-study]");
    if (!button || button.disabled) return;
    const key = button.dataset.study;
    const [action,n] = key.split("-");
    const {options} = actual.trial;
    if (action === "round") selectRound(turns[+n-1]);
    if (action === "best") choice = options[0];
    if (action === "card") {
      const legal = options.filter(o => o.index === +n);
      choice = legal.find(o=>o.heat === choice.heat) ?? legal[0];
    }
    if (action === "heat") choice = options.find(o=>o.index === choice.index && o.heat === +n);
    render();
  };
  selectRound(actual);
  render();
}
