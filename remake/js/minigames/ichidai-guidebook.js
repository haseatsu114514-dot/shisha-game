// 熱の練習は一手だけ。対戦の札と適温を使い、基本・系統・仕上げの点を見せる。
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
    <p>シーシャは<b>1人1台</b>。注文に合わせて自分の熱を調整し、2枚目で常連の好みを狙おう。</p>
    <details><summary>対戦設定と仕込み</summary>
      <p>対戦設定では、自分と相手の甘味の技をそれぞれ選べます。低温から上げる「追い炭」と、高温から下げる「余熱仕上げ」のどちらか1枚。山は20枚のままです。</p>
      <p>みんとの「氷結ミント」は熱5〜7から3下げる札。口火や専属の条件ではミントとして扱います。</p>
      <p>タイトルの「配合と専属を選ぶ」で常連5人の好みを確認。棚の3種から外す葉をタップし、残る2種を半分ずつ配合する。相手と同じ配合も選べる。</p>
      <p>「外すと」の点は残った2種で常連5人から取れる味の最高点の合計。実際は手札と熱で変わる。片方だけ適温なら香りは3対1、ほかは半々。</p>
      <p>その葉を得意とする<b>専属サポート</b>を1人選ぼう。仕込み画面で顔をタップすると、得意技の条件と点数を確認できる。</p>
      <p>配合と専属は5組を通して固定。対戦中に別の葉の札を出しても配合は変わらない。次の注文は卓の上に表示。注文をタップすると、両者の仕込みや次の味点を確認できる。</p>
    </details>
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
    <p>ここでは1手だけ練習。基本・系統・仕上げの点を確かめよう。</p>
    <p><b>出す前</b>　札の左上が適温。今の熱を保つか、±1まで動かせる。出す前ならやり直せる。</p>
    <p>金の下線は注文の熱、◆は追熱できる熱。札で熱が変わるときは、仕上げの熱を破線で囲む。</p>
    <p><b>案内の読み方</b>　熱3で「みんと」なら、出す前に3に合わせよう。札で1下がって仕上げは2。2枚目はこの熱で吸い感と追熱が決まる。</p>
    <p><b>出した後</b>　札の下の数だけ自分の熱が変わる。熱は1〜7。相手が札を出しても変わらず、次の注文にも引き継ぐ。</p>
    <details><summary>手札の補充と出せないときのルール</summary>
      <p>手札4枚から選び「この札を出す」をタップ。自分の空席にドラッグしても出せる。1枚出すたびに1枚引く。</p>
      <p>専属が<b>スミさん</b>なら、各組で自分の1枚目は±2まで調整できる。</p>
      <p>調整しても4枚とも出せないときだけ、最も近い適温まで動かせる。上も下も同じ距離なら、どちらでもよい。</p>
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
      const finish = report.finish ? 2 : 0, points = base + suit + finish;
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

function echo(host) {
  const ids = ["hajime", "tsumugi", "minto"];
  host.innerHTML = `<h3>相手の1枚目の熱を追おう</h3>
    <p>相手が先攻。1枚目の後は<b>熱4</b>、2枚目の後は熱3。追熱の目標は最初の<b>熱4</b>のまま。</p>
    <div class="gb-demo">
      <strong>自分の2枚目。熱3のままどの札を出す？</strong>
      <div class="gb-row gb-lineup">${ids.map(id => button(id, sample(id)+CARDS[id].name)).join("")}</div>
      <div class="gb-report" role="status">札を選ぶと仕上げの熱がわかります</div>
    </div>
    <p>台の上の「熱4で＋2」は、その側が熱4に仕上げると追熱できるという意味。1枚目を選ぶと、相手に狙われる熱を右の台で確認できます。相手が実際に出せる札は非公開です。</p>
    <p>卓の<b>◆</b>は追熱できる仕上げの熱。出す前のつまみに札の熱変化を足して考えよう。</p>
    <p>相手の1枚目が技なら追熱は封じられます。専属のサメちゃんなら突破できます。</p>`;
  for (const id of ids) find(host,id).onclick = () => {
    select(host,id);
    const c = CARDS[id], after = 3+c.delta;
    const advice = after === 4 ? "初手の熱4と一致！　追熱＋2点"
      : after === 3 ? "相手の今の熱と同じ。初手の熱4を狙おう" : "冷えすぎ。熱を1上げる札を選ぼう";
    host.querySelector(".gb-report").innerHTML = `<b>熱3 → ${c.name} → 仕上げ${after}</b>${advice}`;
  };
}

function points(host) {
  const blends = Object.values(CARDS).filter(c => c.partner);
  const options = ["mint", "vanilla", "ice_hose"];
  host.innerHTML = `<h3>札を出すたびに合計点が増える</h3>
    <p><b>基本点</b>　キャスト・ブレンドは1点、技は2点。</p>
    <p><b>系統 ＋1点</b>　札の右上と注文のマークが同じ。</p>
    <p><b>仕上げ ＋2点</b>　札を出した直後の自分の台の熱が、注文の範囲に入る。</p>
    <p><b>口火 ＋1点</b>　その組で先攻なら、1枚目に自分が配合した葉の札を出す。</p>
    <p><b>専属</b>　各組で初めて条件を満たすと加点。本人の札を引く必要はない。効果は仕込み画面で確認しよう。</p>
    <h3>自分の2枚目で狙う点</h3>
    <p><b>追熱 ＋2点</b>　相手の1枚目の直後と同じ熱に仕上げよう。狙える熱には◆がつく。</p>
    <p>1枚目に<b>技</b>を出すと相手の追熱を封じる。専属がサメちゃんなら封じを突破できる。自分の2枚目は技でも追熱できる。</p>
    <p><b>吸い感 ＋2点</b>　常連の好みと一致。熱1〜3は軽い、4は普通、5〜7は重い。</p>
    <p><b>味 0〜2点</b>　2枚目を出した後の熱で、配合した葉の香りが変わる。片方だけ適温ならその香りが強くなり、それ以外は半々。</p>
    <details><summary>温度で味点が変わる例と計算</summary>
      <p>爽やかな味が大好きな「歯医者帰り」に、ミントとピーチを出すとどうなる？</p>
      <p><b>熱2で味＋2点</b>　両方が適温。ミントの香りは半分。</p>
      <p><b>熱4で味＋1点</b>　ピーチだけが適温。ミントの香りは4分の1に弱まる。</p>
      <p>味の好みは◎が2、○が1、無印が0、×が−2。味が2つある葉はまずその平均を取る。</p>
      <p>2種の葉の値を香りの割合で平均する。片方だけ適温なら適温の葉が4分の3、もう片方が4分の1。平均が1以上で＋2点、0を超えて1未満なら＋1点、0以下は0点。端数は丸めない。</p>
    </details>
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
    const bonus = c.partner === "minto" ? "相性ペア ＋2点" : c.kind === "blend" ? "ペア ＋1点" : "技はペアの加点なし";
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
  const pages = { win, heat, echo, points };
  host.innerHTML = `<div class="gb">
    <div class="gb-row" role="group" aria-label="遊び方の項目">
      ${button("win", "勝ち方")}${button("heat", "熱の練習")}${button("echo", "追熱")}${button("points", "得点")}
    </div><div class="gb-page"></div></div>`;
  function open(key) {
    select(host, key);
    pages[key](host.querySelector(".gb-page"), open);
    host.parentElement.scrollTop = 0;
  }
  for (const key of Object.keys(pages)) find(host, key).onclick = () => open(key);
  open("win");
}
