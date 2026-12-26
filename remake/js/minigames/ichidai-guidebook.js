// 練習の卓は対戦と切り離し、適温と得点は対戦と同じ判定を使う。
import { CARDS, createMatch, preview } from "./ichidai-blend.js";
import { card, icon, suitMark, label, range, shift } from "./ichidai-artwork.js";

const button = (key, html) => `<button type="button" data-guide="${key}">${html}</button>`;
const sample = id => `<span class="gb-card" aria-hidden="true">${card(id)}</span>`;
const order = c => `<div class="gb-order">注文　${suitMark(c.suit)}　仕上げ ${range(c)}</div>`;
const find = (host, key) => host.querySelector(`[data-guide="${key}"]`);

function select(host, key) {
  const node = find(host, key);
  for (const sibling of node.parentNode.children) sibling.setAttribute("aria-pressed", String(node === sibling));
}

function win(host, open) {
  const mine = [8, 5, 4, 5], theirs = [5, 6, 6, 6, 5], options = [5, 6, 7];
  const total = scores => scores.reduce((sum, n) => sum + n, 0);
  const row = (name, scores) => `<th scope="row">${name}</th>${scores.map(n => `<td>${n}</td>`).join("")}<td>${total(scores)}</td>`;
  host.innerHTML = `<h3>5組の合計点が高い方が勝ち</h3>
    <p>1組につき1枚ずつ交互に出し、<b>各自2枚</b>で次の注文へ。先攻は毎回交代。10枚の合計が同点なら引き分け。</p>
    <div class="gb-demo">
      <strong>例　5組目に何点取れば逆転？</strong>
      <table class="gb-scores" aria-label="5組分の得点例">
        <thead><tr><th>注文</th>${theirs.map((_, i) => `<th>${i + 1}組</th>`).join("")}<th>合計</th></tr></thead>
        <tbody><tr></tr><tr>${row("相手", theirs)}</tr></tbody>
      </table>
      <div class="gb-row" role="group" aria-label="自分の5組目の得点を選ぶ">
        ${options.map(n => button(n, n + "点")).join("")}
      </div>
      <div class="gb-result" role="status"></div>
    </div>
    <p>シーシャは<b>1人1台</b>。自分の台の熱を調整して、注文の系統と仕上げに合う札で点を稼ごう。</p>
    ${button("practice", "自分の台で熱の調整を試す" + icon("next"))}`;
  function score(n) {
    select(host, n);
    const scores = [...mine, n], a = total(scores), b = total(theirs);
    const result = a > b ? "自分の勝ち" : a < b ? "相手の勝ち" : "引き分け";
    host.querySelector(".gb-scores tbody tr").innerHTML = row("自分", scores);
    host.querySelector(".gb-result").textContent = `${a}点 対 ${b}点　${result}`;
  }
  for (const n of options) find(host, n).onclick = () => score(n);
  score(options[0]);
  find(host, "practice").onclick = () => open("heat");
}

function heat(host) {
  const game = createMatch({ seed: 5 }), me = game.players[0];
  const ids = ["minto", "mint"];
  const adjust = { cool: -1, keep: 0, warm: 1 };
  let id = "mint", mode = "keep", played = false;
  host.innerHTML = `<h3>自分の台を熱${me.heat}から調整しよう</h3>
    ${order(game.orders[0])}
    <div class="gb-hand" role="group" aria-label="練習用の手札">${ids.map(key => {
      const c = CARDS[key];
      return button(key, sample(key) + `<span>${c.name}<br>適温${range(c)}<br>熱 ${shift(c.delta)}</span>`);
    }).join("")}</div>
    <div class="gb-meter" aria-hidden="true"></div>
    <div class="gb-row" role="group" aria-label="熱${me.heat}から調整">
      ${button("cool", "冷ます −1")}${button("keep", "そのまま")}${button("warm", "加熱 ＋1")}
    </div>
    <div class="gb-report" role="status"></div>
    ${button("try", "この札を出す")}
    <p><b>出す前</b>　札を選び、左上の適温に合わせる。毎手、今の熱から±1まで。出す前ならやり直せる。</p>
    <p><b>出した後</b>　札の下の数だけ自分の熱が変わる。熱は1〜7。相手が札を出しても変わらず、次の注文にも引き継ぐ。</p>
    <details><summary>手札の補充と出せないときのルール</summary>
      <p>手札4枚から選び「この札を出す」をタップ。自分の空席にドラッグしても出せる。1枚出すたびに1枚引く。</p>
      <p>±1で手札のどれも出せないときだけ、最も近い適温まで調整できる。</p>
    </details>`;
  const play = find(host, "try");
  function update() {
    select(host, id);
    select(host, mode);
    const c = CARDS[id], before = me.heat + adjust[mode];
    const report = preview(game, { index: me.hand.indexOf(id), heat: before });
    const current = played ? report.after : before;
    host.querySelector(".gb-meter").innerHTML = [1, 2, 3, 4, 5, 6, 7].map(n =>
      `<span class="${n >= c.lo && n <= c.hi ? "safe" : ""} ${n === current ? "now" : ""}">${n}</span>`).join("");
    let result = `<b>熱${before} は適温の外</b>「冷ます」で熱3に合わせよう。`;
    if (report) {
      const { after, base, suit } = report;
      const finish = report.finish * 2, points = base + suit + finish;
      result = played
        ? `<b>${points}点！　次の自分の番は熱${after}から</b>基本${base} ＋ 系統${suit} ＋ 仕上げ${finish}`
        : `<b>出す前 ${before} → 仕上げ ${after}</b>${finish ? "注文の範囲に入るので ＋2点" : "仕上げを2〜3にすると ＋2点"}`;
    }
    host.querySelector(".gb-report").innerHTML = result;
    play.disabled = !report;
    play.textContent = played ? "もう一度試す" : "この札を出す";
  }
  for (const key of ids) find(host, key).onclick = () => { id = key; played = false; update(); };
  for (const key of Object.keys(adjust)) find(host, key).onclick = () => { mode = key; played = false; update(); };
  play.onclick = () => { if (played) mode = "keep"; played = !played; update(); };
  update();
}

function points(host) {
  const blends = Object.values(CARDS).filter(c => c.partner);
  const options = ["mint", "vanilla", "ice_hose"];
  host.innerHTML = `<h3>札を出すたびに合計点が増える</h3>
    <p>「配合と専属を選ぶ」で棚の3種から2種を等量配合。専属は各組1回、人物か葉の変化後の熱が専属の範囲なら＋1。</p>
    <p>自分の2枚目を相手の1枚目と同じ熱に仕上げると追熱＋1。2枚目で常連が審査。熱1〜3は軽い、4は普通、5〜7は重い。一致＋2。味は◎2・○1・他0・×−2を葉ごとに平均し、2種の平均が1以上で＋2、0超1未満で＋1。</p>
    <p><b>基本点</b>　キャスト・ブレンドは1点、技は2点。</p>
    <p><b>系統 ＋1点</b>　札の右上と注文のマークが同じ。</p>
    <p><b>仕上げ ＋2点</b>　札を出した直後の自分の台の熱が、注文の範囲に入る。</p>
    <div class="gb-demo">
      <strong>みんとと組む札を選ぼう</strong>
      <div class="gb-row gb-lineup">${options.map(key =>
        button(key, sample(key) + label[CARDS[key].kind])).join("")}</div>
      <div class="gb-report" role="status"></div>
    </div>
    <p>同じ注文で、自分の<b>キャストとブレンド</b>を組ませると＋1点。相性ペアなら代わりに＋2点。順番は自由。</p>
    <details><summary>相性ペアの一覧</summary>${blends.map(c =>
      `<p>${CARDS[c.partner].name}　×　${c.name}</p>`).join("")}</details>`;
  function compare(key) {
    select(host, key);
    const c = CARDS[key];
    const bonus = c.partner === "minto" ? "相性ペア ＋2点" : c.kind === "blend" ? "組み合わせ ＋1点" : "技は組み合わせ加点なし";
    host.querySelector(".gb-report").innerHTML = `みんと × ${c.name}<b>${bonus}</b>`;
  }
  for (const key of options) {
    const node = find(host, key);
    node.setAttribute("aria-label", CARDS[key].name + "・" + label[CARDS[key].kind]);
    node.onclick = () => compare(key);
  }
  compare("mint");
}

export function guidebook(host) {
  const pages = { win, heat, points };
  host.innerHTML = `<div class="gb">
    <div class="gb-row" role="group" aria-label="遊び方の項目">
      ${button("win", "勝ち方")}${button("heat", "熱の練習")}${button("points", "得点")}
    </div><div class="gb-page"></div></div>`;
  function open(key) {
    select(host, key);
    pages[key](host.querySelector(".gb-page"), open);
    host.parentElement.scrollTop = 0;
  }
  for (const key of Object.keys(pages)) find(host, key).onclick = () => open(key);
  open("win");
}
