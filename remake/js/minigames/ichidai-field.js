import { CARDS, LEADERS, heats, preview } from "./ichidai-blend.js";
import { btn, test, stars, icon, face, art, card, suitMark, label, range } from "./ichidai-artwork.js";

export const who = (g, i) => LEADERS[g.players[i].id].name;
export const inBand = (c, t) => c.lo <= t && t <= c.hi;
export const journey = r => (r.from === r.heat ? "" : r.from + " → ") + r.heat + " → " + r.after;
export function breakdown(r) {
  return ["基本" + r.base, r.suit && CARDS[r.id].suit + "＋1", r.finish && "仕上げ＋1",
    r.pair && (r.pair === 2 ? "相性＋2" : "配合＋1")].filter(Boolean).join("　");
}
export const heatColors = ["", "#84cdff", "#6fd9f5", "#73eacc", "#ffdc85", "#ffb455", "#ff9054", "#ff6a52"];
const shisha = "img/ui/scene_props/shisha_hideaway.webp";

function header(g) {
  const order = g.orders[g.round-1];
  return `<header class="hud">
    ${btn("pause", icon("menu"), "coin", 'aria-label="対戦メニュー"')}
    ${btn("log", icon("log"), "coin", 'aria-label="対戦履歴"')}
    <span>注文 <b>${g.round}</b> / 5</span>
    ${btn("pile", icon("cards") + g.players[0].deck.length, "coin pile", 'aria-label="自分の山札"')}
    ${btn("help", "？", "coin", 'aria-label="遊び方"')}
  </header>
  ${btn("order", `<small>ご注文</small>${suitMark(order.suit)}<i>＋1</i>
    <span>仕上げ <b>熱 ${range(order)}</b></span><i>＋1</i>${icon("next")}`, "request")}`;
}

function contestant(g, i) {
  const p = g.players[i], lit = !g.review && i === g.turn;
  return `<div class="maker side-${i} ${lit ? "leading" : ""}">
    ${face(p.id)}<span><strong>${who(g,i)}</strong>
    <span class="trophies" aria-label="星${p.stars}つ">${[0,1,2].map(k =>
      `<i class="${k < p.stars ? "won" : ""}">★</i>`).join("")}</span></span>
    <span class="points" ${test("score-"+i)} data-current="${p.score}">${p.score}<small>香点</small></span>
  </div>`;
}

function bench(p, i, ready) {
  return `<div class="bench side-${i}">${[0,1].map(k => {
    const r = p.plays[k], target = ready && !i && k === p.plays.length;
    return btn(`seat-${i}-${k}`, r
      ? `${card(r.id)}<i class="seal">+${r.points}</i>`
      : `<i class="empty-seat">${icon("star")}</i>${target ? "<b>ここに出す</b>" : ""}`,
      `seat ${r ? "taken" : "vacant"} ${target ? "target" : ""}`,
      `aria-label="${i ? "相手" : "自分"}の${k+1}枚目 ${r ? CARDS[r.id].name + " " + r.points + "点" : "空席"}"`);
  }).join("")}</div>`;
}

function tabletop(g, ready) {
  return `<div class="rivals">${contestant(g,0)}${contestant(g,1)}</div>
    <div class="cloth">${bench(g.players[0],0,ready)}
    <div class="centerpiece"><div class="mandala"></div>
      <img class="vessel" src="${shisha}" alt="二人で使う一台" draggable="false">
      <i class="ember-light"></i>
    </div>${bench(g.players[1],1,false)}</div>`;
}

function meter(g, heat, legal, report) {
  const after = report?.after;
  const order = g.orders[g.round-1];
  const caption = report
    ? `出す熱 <b>${heat}</b> → 仕上げ <span class="${report.finish ? "perfect" : ""}">${after}</span>`
    : `共有の熱 ${heat !== g.heat ? `${g.heat} → ` : ""}<b>${heat}</b>`;
  const step = (n, key, title, glyph) => btn(key, icon(glyph) + title, "adjust " + key,
    legal.includes(heat + n) ? "" : "disabled");
  return `<div class="control">
    ${step(-1,"cool","冷ます","清涼")}
    <div class="scale" ${test("heat")} data-current="${heat}">
      <div class="heat-caption">${caption}</div>
      <div class="degree">${heatColors.slice(1).map((color,i) =>
        `<i class="${i+1===heat ? "chosen" : ""} ${i+1===after ? "forecast" : ""} ${inBand(order,i+1) ? "desired" : ""}"
          style="--tint:${color}">${i+1}</i>`).join("")}</div>
    </div>
    ${step(1,"warm","加熱","power")}
  </div>`;
}

function tip(g, heat, legal, index, r, hints) {
  const me = g.players[0], any = me.hand.some(id => inBand(CARDS[id],heat));
  const extra = legal.some(t => Math.abs(t-g.heat)>1);
  if (index === null) {
    const count = me.plays.length + 1;
    let copy = "札の左上が適温。熱は一段ずつ調整できます";
    if (!any) {
      const step = legal.find(t => me.hand.some(id => inBand(CARDS[id],t)));
      copy = `${extra ? "救済調整　" : ""}${step < heat ? "冷まして" : "加熱して"}熱${step}にすると出せます`;
    } else if (g.round === 1 && count === 1 && me.hand[0] === "minto" && heat === 4) copy = "まず「みんと」を選んで、仕上げの熱を確認";
    else if (count === 2) {
      const first = CARDS[me.plays[0].id];
      const match = me.hand.find(id => CARDS[id].partner === first.id || first.partner === id);
      if (match && legal.some(t => inBand(CARDS[match],t))) copy = `「${CARDS[match].name}」と組むと相性＋2点`;
      else if (first.kind !== "trick") copy = "キャストとブレンドを組むと追加点";
      else copy = "仕上げの熱も合わせると＋1点";
    }
    return `<div class="cue" role="status"><strong>あなたの手番　${count}枚目</strong>
      ${hints || !any ? `<span>${copy}</span>` : ""}</div>`;
  }
  const c = CARDS[me.hand[index]];
  const reachable = legal.filter(t => inBand(c,t));
  const need = heat < c.lo ? "加熱" : "冷ます";
  const why = !reachable.length ? "この手では適温に届きません" :
    `「${need}」で熱${heat<c.lo ? reachable[0] : reachable.at(-1)}に調整しよう`;
  return `<div class="cue ${r ? "valid" : "invalid"}" role="status" ${test("preview")}
    data-points="${r?.points ?? 0}" data-after="${r?.after ?? ""}">
    ${btn("inspect", `${suitMark(c.suit)} ${c.name} <small>${label[c.kind]}</small>　適温 ${range(c)} ${icon("next")}`, "inspect")}
    <span>${r ? breakdown(r) : why}</span></div>`;
}

function spread(g, heat, legal, index) {
  return `<div class="spread">${g.players[0].hand.map((id,i) => {
    const c = CARDS[id], lift = i-1.5;
    const reachable = legal.some(t => inBand(c,t));
    const ready = reachable && inBand(c,heat);
    return btn("hand-"+i, card(id), `held ${ready ? "ready-card" : ""} ${index === i ? "picked" : ""}`,
      `data-reachable="${reachable}" data-lo="${c.lo}" data-hi="${c.hi}" aria-pressed="${index===i}"
      style="--tilt:${lift*2.7}deg;--rise:${Math.abs(lift)*.7}cqh"
      aria-label="${c.name}　${label[c.kind]}　適温${range(c)}　熱変化${c.delta} ${ready ? "使用可能" : "適温外"}"`);
  }).join("")}</div>`;
}

function review(g) {
  const win = g.review.winner, [a,b] = g.players;
  const title = ["あなたが星を獲得", who(g,1) + "が星を獲得", "引き分け　星なし"][win];
  const next = g.orders[g.round];
  return `<div class="judgment">
    <div class="tagline">${stars()} 注文 ${g.round} の判定 ${stars()}</div>
    <h2>${title}</h2>
    <p>${who(g,0)}　<b>${a.score}</b>　対　<b>${b.score}</b>　${who(g,1)}</p>
    ${btn("receipt","香点の内訳を見る " + icon("next"), "receipt")}
    <div>${g.winner !== null ? "すべての注文が決着しました" :
      `次の注文　${suitMark(next.suit)}　仕上げ 熱${range(next)}`}</div>
    ${btn("next", g.winner === null ? "次の注文へ" : "勝敗を見る", "royal broad")}
  </div>`;
}

export function board(g, { heat, index, busy, hints, focus }) {
  const playing = !busy && g.turn===0 && !g.review;
  const legal = playing ? heats(g) : [];
  const r = playing && index !== null ? preview(g,{index,heat}) : null;
  const footer = index === null
    ? `<span>${stars()} ${playing ? "星を3つ集めよう" : "一台勝負"} ${stars()}</span>`
    : btn("cancel", icon("close"), "coin", 'aria-label="選択を取り消す"') +
      btn("commit", r ? `この札を出す　＋${r.points}点` : "適温外", "royal", r ? "" : "disabled");
  return `<section class="duel" ${test("board")} data-turn="${g.turn}" data-round="${g.round}"
      data-busy="${busy}" data-review="${!!g.review}" style="--heat:${heatColors[heat]}">
    ${header(g)}${tabletop(g, !!r)}${meter(g,heat,legal,focus || r)}
    ${g.review && !busy ? review(g) : `${playing ? tip(g,heat,legal,index,r,hints) :
      `<div class="cue" role="status"><strong>${focus ? CARDS[focus.id].name + "　＋" + focus.points + "点" : g.review ? "香点を集計中" : who(g,g.turn)+"の手番"}</strong>
        <span>${focus ? breakdown(focus) : g.review ? "2枚の香点を比べます" : g.turn ? "相手が香りを選んでいます" : "熱を引き継ぎます"}</span></div>`}
      ${spread(g,heat,legal,index)}<div class="move-bar">${footer}</div>`}
  </section>`;
}

// 勝負前の名乗りは本編の登場カットインに合わせる。
export const quotes = {
  hajime: "いつか、自分の店を持ちたいな", adam: "煙は二種類。ダブルアップルと、それ以外だ",
  minto: "みんとでーす♪ 全員まとめてライバルね？", naru: "俺の台は丸見えだ",
};
export function versus(g, still) {
  const banner = p => `<div class="cutin cut-${p.id}"><img alt="" src="${art(p.id)}"><div>
    <small>${LEADERS[p.id].title}</small><h2>${LEADERS[p.id].name}</h2><p>${quotes[p.id]}</p></div></div>`;
  return btn("vs", `${banner(g.players[1])}<b>VS</b>${banner(g.players[0])}<em>タップでスキップ</em>`,
    "faceoff" + (still ? " is-still" : ""), 'aria-label="対戦開始演出をスキップ"');
}

export function result(g) {
  const [a,b] = g.players, draw = g.winner === 2;
  const win = !g.winner, winner = win || draw ? a : b;
  return `<section class="outcome" ${test("result")}>
    <div class="final-art cut-${winner.id}"><img src="${art(winner.id)}" alt=""></div>
    <div class="finish"><div class="tagline">${stars()}${draw ? "DRAW" : win ? "VICTORY" : "DEFEAT"}${stars()}</div>
    <h2>${draw ? "引き分け" : win ? "勝利" : "敗北"}</h2>
    <p>${g.round}組に提供　総香点 ${a.total} 対 ${b.total}</p>
    <div class="total">${face(a.id)} ${who(g,0)} <b>★${a.stars}</b> − <b>★${b.stars}</b> ${who(g,1)} ${face(b.id)}</div>
    ${btn("replay", "もう一度勝負", "royal broad")}
    ${btn("home", "タイトルに戻る", "secondary broad")}</div></section>`;
}
