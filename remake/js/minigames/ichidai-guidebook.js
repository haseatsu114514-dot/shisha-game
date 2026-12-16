// 練習の卓は対戦と切り離し、適温と香点は対戦と同じ判定を使う。
import { CARDS, createMatch, preview } from "./ichidai-blend.js";
import { card, icon, suitMark, label, back, range, shift } from "./ichidai-artwork.js";

const button = (key, html) => `<button type="button" data-guide="${key}">${html}</button>`;
const sample = id => `<span class="gb-card" aria-hidden="true">${id ? card(id) : back}</span>`;
const order = c => `<div class="gb-order">注文　${suitMark(c.suit)}　仕上げ ${range(c)}</div>`;
const find = (host, key) => host.querySelector(`[data-guide="${key}"]`);

function select(host, key) {
  const node = find(host, key);
  for (const sibling of node.parentNode.children) sibling.setAttribute("aria-pressed", String(node === sibling));
}

function win(host, open) {
  host.innerHTML = `<h3>${icon("star")} 星を先に3つ集めよう</h3>
    <p>2人で1台のシーシャを作る。注文に合う札ほど、<b>香点</b>が高くなる。</p>
    <div class="gb-demo">
      ${order(createMatch({ seed: 5 }).orders[0])}
      <div class="gb-turns">${["minto", null, "mint", null].map((id, i) =>
        `<div>${sample(id)}${i + 1}　${id ? "自分" : "相手"}</div>`).join("")}</div>
      1枚ずつ交互に、2枚ずつ出そう。
    </div>
    <p><b>2枚の合計香点</b>が高い方に星1つ。同点なら星なし。お客さんが替わると先攻も交代。</p>
    <p><b>5組終えたら</b>星の多い方が勝ち。同じなら総香点で決めて、それも同じなら引き分け。</p>
    ${button("practice", "熱の調整を試す" + icon("next"))}`;
  find(host, "practice").onclick = () => open("heat");
}

function heat(host) {
  const game = createMatch({ seed: 5 });
  const ids = ["minto", "mint"];
  const adjust = { cool: -1, keep: 0, warm: 1 };
  let id = "mint", mode = "keep", played = false;
  host.innerHTML = `<h3>熱4から、どちらの札を出す？</h3>
    ${order(game.orders[0])}
    <div class="gb-hand" role="group" aria-label="練習用の手札">${ids.map(key => {
      const c = CARDS[key];
      return button(key, sample(key) + `<span>${c.name}<br>適温${range(c)}<br>熱 ${shift(c.delta)}</span>`);
    }).join("")}</div>
    <div class="gb-meter" aria-hidden="true"></div>
    <div class="gb-row" role="group" aria-label="熱4から調整">
      ${button("cool", "冷ます −1")}${button("keep", "そのまま")}${button("warm", "加熱 ＋1")}
    </div>
    <div class="gb-report" role="status"></div>
    ${button("try", "この札を出す")}
    <p><b>出す前</b>　札を選び、左上の適温に合わせる。毎手、今の熱から±1まで。出す前ならやり直せる。</p>
    <p><b>出した後</b>　札の下の数だけ熱が変わる。熱は2人で共通。1〜7の範囲で次の注文にも引き継ぐ。</p>
    <details><summary>手札の補充と出せないときのルール</summary>
      <p>手札4枚から選び「この札を出す」をタップ。自分の空席にドラッグしても出せる。1枚出すたびに1枚引く。</p>
      <p>±1で手札のどれも出せないときだけ、最も近い適温まで調整できる。</p>
    </details>`;
  const play = find(host, "try");
  function update() {
    select(host, id);
    select(host, mode);
    const c = CARDS[id], before = game.heat + adjust[mode];
    const report = preview(game, { index: game.players[0].hand.indexOf(id), heat: before });
    host.querySelector(".gb-meter").innerHTML = [1, 2, 3, 4, 5, 6, 7].map(n =>
      `<span class="${n >= c.lo && n <= c.hi ? "safe" : ""} ${n === before ? "now" : ""}">${n}</span>`).join("");
    let result = `<b>熱${before} は適温の外</b>「冷ます」で熱3に合わせよう。`;
    if (report) {
      const { after, points, base, suit, finish } = report;
      result = played
        ? `<b>${points}香点！　次の手は熱${after}から</b>基本${base} ＋ 系統${suit} ＋ 仕上げ${finish}`
        : `<b>出す前 ${before} → 仕上げ ${after}</b>${finish ? "注文の範囲に入るので ＋1" : "仕上げを2〜3にすると ＋1"}`;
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
  host.innerHTML = `<h3>札を出すたびに香点が入る</h3>
    <p><b>基本点</b>　キャスト・ブレンドは1点、技は2点。</p>
    <p><b>系統 ＋1</b>　札の右上と注文のマークが同じ。</p>
    <p><b>仕上げ ＋1</b>　その札を出した直後の熱が、注文の範囲に入る。</p>
    <div class="gb-demo">
      <strong>みんとと組む札を選ぼう</strong>
      <div class="gb-row gb-lineup">${options.map(key =>
        button(key, sample(key) + label[CARDS[key].kind])).join("")}</div>
      <div class="gb-report" role="status"></div>
    </div>
    <p>同じ注文で、自分の<b>キャストとブレンド</b>を組ませると＋1。相性ペアなら代わりに＋2。順番は自由。</p>
    <details><summary>相性ペアの一覧</summary>${blends.map(c =>
      `<p>${CARDS[c.partner].name}　×　${c.name}</p>`).join("")}</details>`;
  function compare(key) {
    select(host, key);
    const c = CARDS[key];
    const bonus = c.partner === "minto" ? "相性ペア ＋2" : c.kind === "blend" ? "組み合わせ ＋1" : "技は組み合わせ加点なし";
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
      ${button("win", "勝ち方")}${button("heat", "熱の練習")}${button("points", "香点")}
    </div><div class="gb-page"></div></div>`;
  function open(key) {
    select(host, key);
    pages[key](host.querySelector(".gb-page"), open);
    host.parentElement.scrollTop = 0;
  }
  for (const key of Object.keys(pages)) find(host, key).onclick = () => open(key);
  open("win");
}
