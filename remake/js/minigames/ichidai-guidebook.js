// 遊び方の見本は専用の卓で試す。進行中の手札、山札、相手の手番には触れない。
import { CARDS, LEADERS, SUITS, MAX_HP, HAND_LIMIT, MAX_ENERGY, ROUND_LIMIT, createMatch, act } from "./ichidai-blend.js";
import { card, icon, suitMark, label } from "./ichidai-artwork.js";

const button = (key, content) => `<button type="button" data-guide="${key}" aria-pressed="false">${content}</button>`;
const sample = (id, unit) => `<span class="gb-card" aria-hidden="true">${card(id, unit)}</span>`;
const line = (title, text) => `<p><b>${title}</b>　${text}</p>`;

function choices(host, change) {
  const buttons = host.querySelectorAll("button[data-guide]");
  buttons.forEach((node, index) => {
    node.onclick = () => {
      for (const other of buttons) other.setAttribute("aria-pressed", String(node === other));
      change(index);
    };
  });
  buttons[0].onclick();
}

function serve(host) {
  host.innerHTML = `<h3>相手のハートを先に 0 にしよう</h3>
    ${line("登場", "手札のキャストを選び、自分の空席をタップ。席は3つ。")}
    ${line("一服", "場のキャストを選び、届ける相手をタップ。次の自分の番から、1人につき毎ターン1回。「速攻」は登場してすぐ動ける。")}
    <div class="gb-demo">
      <b>みんとで一服。どちらに届ける？</b>
      <div class="gb-pair">
        <div class="gb-unit"></div>
        <div class="gb-targets">
          ${button("lead", icon("heart") + "相手リーダー")}
          ${button("cast", icon("hp") + "ひよりと味比べ")}
        </div>
      </div>
      <div class="gb-report" aria-live="polite"></div>
      ${button("infuse", icon("清涼") + "ミントを重ねる（炭1）")}
    </div>
    ${line("守り", "相手の場に「守り」がいる間、一服できる相手は「守り」だけ。")}
    ${line("ターン終了", "相手の番に移る。双方が" + ROUND_LIMIT + "ターン終えて決着しなければ、ハートの多い方が勝ち。同数なら引き分け。")}`;
  let mixed = false, target = 3;
  function preview() {
    const game = createMatch({ seed: 5 });
    const [me, foe] = game.players;
    me.hand = ["minto", "mint"];
    foe.hand = ["hiyori"];
    const play = { type: "play", index: 0, target: 0 };
    act(game, play);
    act(game, { type: "end" });
    act(game, play);
    act(game, { type: "end" });
    if (mixed) act(game, play);
    const unit = me.board[0];
    host.querySelector(".gb-unit").innerHTML = sample(unit.id, unit);
    const before = unit.hp;
    act(game, { type: "serve", index: 0, target });
    const result = target === 3
      ? `<b>ハート ${MAX_HP} → ${foe.hp}</b>香り${unit.power}の分だけ相手のハートが減る。`
      : `<b>みんと ${before} → ${unit.hp}　ひより ${CARDS.hiyori.hp} → 0</b>相手の香りの分だけ火持ちが減る。${mixed ? "ひよりが" : "2人とも"}退場。`;
    host.querySelector(".gb-report").innerHTML = result;
  }
  choices(host.querySelector(".gb-targets"), index => { target = index ? 0 : 3; preview(); });
  const mix = host.querySelector('[data-guide="infuse"]');
  mix.onclick = () => {
    mixed = !mixed;
    mix.setAttribute("aria-pressed", String(mixed));
    mix.innerHTML = mixed ? icon("repeat") + "元の香りに戻す" : icon("清涼") + "ミントを重ねる（炭1）";
    preview();
  };
}

function cards(host) {
  const ids = ["minto", "mint", "ice_hose"];
  const rules = [
    "空席に出すと場に残る。みんとは「速攻」で",
    "味方に重ねて強くする。ミントは",
    "相手に使う。技は「守り」を無視できる。冷却ホースは",
  ];
  host.innerHTML = `<h3>カードを選んで見比べよう</h3>
    <div class="gb-lineup">${ids.map(id => button(id, sample(id) + label[CARDS[id].kind])).join("")}</div>
    <div class="gb-report" aria-live="polite"></div>
    ${line(icon("coal") + "左上の炭", "出すために使う数。残りの炭で払える間は、何枚でも使える。")}
    ${line(icon("power") + "左下の香り", "一服で減らすハートや火持ちの量。")}
    ${line(icon("hp") + "右下の火持ち", "0になるとキャストが退場し、席が空く。")}
    <details><summary>炭と手札はいつ増える？</summary>
      <p>炭は先攻2、後攻3で開始。2ターン目は両者3。以降、上限が1ずつ増え、毎ターン全回復する。最大${MAX_ENERGY}。</p>
      <p>デッキは20枚。最初の手札は4枚。先攻の最初の番を除き、毎ターン開始時に1枚引く。手札は最大${HAND_LIMIT}枚。</p>
    </details>`;
  choices(host.querySelector(".gb-lineup"), i => {
    const c = CARDS[ids[i]];
    host.querySelector(".gb-report").innerHTML = `<b>${c.name}　${suitMark(c.suit)}</b>${rules[i]}${c.text}`;
  });
}

function skills(host) {
  const roster = Object.values(LEADERS);
  host.innerHTML = `<h3>3系統をそろえて奥義を使おう</h3>
    <div class="gb-suits">${SUITS.map(suitMark).join("")}</div>
    <p>カードを出すと、右上のマークと同じ系統が光る。どの種類のカードでも、何ターンかけてもOK。</p>
    <p>3つ光ったら、自分の番に「奥義」を選ぼう。<b>炭は不要。1試合に1回だけ。</b></p>
    <h3>リーダーごとの奥義</h3>
    <div class="gb-leads">${roster.map(c => button(c.id, c.name)).join("")}</div>
    <div class="gb-demo gb-pair" aria-live="polite"></div>`;
  choices(host.querySelector(".gb-leads"), i => {
    const c = roster[i];
    host.querySelector(".gb-demo").innerHTML = `${sample(c.id)}<p><b>${c.skill}</b>${c.text}</p>`;
  });
}

export function guidebook(host) {
  host.innerHTML = `<div class="gb">
    <div class="gb-tabs" role="group" aria-label="遊び方の項目">${["勝ち方", "カード", "奥義"].map((s, i) => button(i, s)).join("")}</div>
    <div class="gb-page"></div></div>`;
  choices(host.querySelector(".gb-tabs"), index => [serve, cards, skills][index](host.querySelector(".gb-page")));
}
