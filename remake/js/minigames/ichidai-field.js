import { CARDS, LEADERS, SUITS, simulate } from "./ichidai-blend.js";
import { btn, test, stars, icon, face, gems, back, art, card, detail, colors } from "./ichidai-artwork.js";

export const who = (game, i) => LEADERS[game.players[i].id].name;
export const getKey = (side, index) => index === 3 ? (side ? "foe" : "self") : `seat-${side}-${index}`;
export const bearing = (game, move) => move.type === "serve" || CARDS[game.players[game.turn].hand[move.index]].kind === "trick"
  ? 1 - game.turn : game.turn;

export function cardName(game, pick) {
  const p = game.players[game.turn];
  const id = pick.type === "serve" ? p.board[pick.index]?.id : p.hand[pick.index];
  return CARDS[id];
}

function order(game, pick, actions, hints) {
  if (game.turn) return "相手が一台を仕上げています";
  const me = game.players[0];
  if (pick) {
    const c = cardName(game, pick);
    if (pick.type === "serve") return game.players[1].board.some(u => u?.guard) ? "守りのキャストに一服" : "相手のリーダーかキャストをタップ";
    if (!actions.length) {
      if (me.energy < c.cost) return `炭があと${c.cost - me.energy}個必要です`;
      if (c.kind === "staff") return "自分の席がすべて埋まっています";
      return c.kind === "blend" ? "まずキャストを席に出そう" : "相手の場にキャストがいません";
    }
    if (c.kind === "staff") return "光る空席をタップして登場";
    if (c.kind === "blend") return "緑の数字が配合後の強さ。味方をタップ";
    return "技を使う相手をタップ";
  }
  if (actions.length === 1) return "ターン終了で相手の番へ";
  if (!hints) return "あなたのターン";
  if (actions.some(a => a.type === "skill")) return "3つの香りがそろった！ 奥義を使えます";
  if (game.round === 1 && !me.board.some(Boolean)) return me.hand[0] === "minto" ? "まず手札の「みんと」をタップ" : "光るキャストを選んで空席へ";
  if (game.round === 1 && me.board.some(u => u?.ready)) return "速攻！ 場のみんとを選んで一服";
  if (actions.some(a => a.type === "play" && CARDS[me.hand[a.index]].kind === "blend")) return "味方に香りを重ねて強化できます";
  if (actions.some(a => a.type === "serve")) return "光るキャストを選んで一服";
  return "手札から光るカードを選ぼう";
}

function offer(move, game, side) {
  if (!move) return "";
  let text;
  if (move.type === "serve") {
    const target = game.players[side].board[move.target];
    const unit = game.players[0].board[move.index];
    text = target ? (target.hp <= unit.power ? "退席" : "−" + unit.power) + " / 反動" + target.power : "ハート −" + unit.power;
  } else {
    const c = cardName(game, move);
    if (c.kind === "staff") text = "ここに登場";
    if (c.kind === "trick") {
      const foe = game.players[side], after = simulate(game, move).players[side];
      text = move.target === 3 ? "ハート −" + (foe.hp - after.hp)
        : after.board[move.target] ? "火持ち −" + (foe.board[move.target].hp - after.board[move.target].hp) : "退席";
    }
    if (c.kind === "blend") text = c.partner === game.players[0].board[move.target].id ? "相性抜群" : "ブレンド";
  }
  return `<b class="offer">${text}</b>`;
}

function field(g, i, targets, pick) {
  return `<div class="seats ${i ? "far" : "near"}">${g.players[i].board.map((unit, index) => {
    const target = targets.find(m => m.target === index && bearing(g, m) === i);
    const selected = !i && pick?.type === "serve" && pick.index === index;
    const status = unit ? CARDS[unit.id].name + " 香り" + unit.power + " 火持ち" + unit.hp : "空席";
    // 実際の配合と同じ処理で予告する。手札や火持ちは確定まで変えない。
    const mixed = !i && unit && target && simulate(g, target).players[i].board[index];
    const can = unit?.ready && !i && !g.turn;
    return btn(getKey(i, index),
      (unit ? card(unit.id, mixed || unit) : `<i class="empty-seat">${icon("star")}</i>`) + offer(target, g, i),
      `seat ${mixed ? "forecast" : ""} ${target ? "target" : ""} ${selected ? "marked" : ""} ${can ? "awake" : ""} ${unit ? "taken" : "vacant"}`,
      `aria-label="${i ? "相手" : "自分"}の${index + 1}席目　${status}"`);
  }).join("")}</div>`;
}
function counters(p, mine) {
  return `<span class="coals" ${mine ? test("energy") : ""} data-current="${p.energy}">
    ${icon("coal")}<b>炭</b> ${p.energy}/${p.maxEnergy} <span>${Array.from({length:p.maxEnergy}, (_,i) =>
      `<i class="${i < p.energy ? "hot" : ""}"></i>`).join("")}</span></span>`;
}
function leader(g, side, targets) {
  const p = g.players[side], lead = LEADERS[p.id];
  const target = side && targets.find(a => a.target === 3);
  const ready = !p.used && p.suits.length === SUITS.length;
  const sigil = side ? "" : btn("skill", `${gems(p)}<b>${p.used ? "発動済" : "奥義"}</b>`,
    "ultimate" + (ready ? " lit" : "") + (p.used ? " used" : ""), `aria-label="奥義 ${lead.skill}"`);
  const life = btn(side ? "foe" : "self", `${face(p.id)}
    <span class="who"><strong>${lead.name}</strong><span class="hearts">${icon("heart") }<b>${p.hp}</b>
    <i style="--remain:${100 * p.hp / p.maxHp}%"></i></span>${counters(p, !side)}</span>${offer(target, g, side)}`,
    "captain" + (target ? " target" : ""), `data-hp="${p.hp}" aria-label="${lead.name} ハート${p.hp}"`);
  return `<div class="leader-side ${side ? "foe-side" : "your-side"}">${life}${side ?
    btn("foe-skill", `${gems(p)}<span>${p.used ? "発動済" : "奥義"}</span>`, "ultimate" + (ready ? " lit" : "")) +
    `<div class="deck-count">${back}<b>${p.deck.length}</b></div>` :
    sigil + btn("end-turn", g.turn ? "相手の番" : "ターン<br>終了", "end-turn", g.turn ? "disabled" : "")}
  </div>`;
}
function hand(g, pick, legal) {
  const p = g.players[0];
  if (pick) {
    const c = cardName(g, pick);
    const u = pick.type === "serve" ? p.board[pick.index] : null;
    return `<div class="reader">
      ${btn("inspect", card(c.id, u), "reader-art", 'aria-label="札を拡大"')}
      ${detail(c.id, u)}
      ${btn("cancel", icon("close"), "coin cancel", 'aria-label="選択を取り消す"')}</div>`;
  }
  if (!p.hand.length) return '<p class="no-card">手札は次のターンに補充されます</p>';
  return `<div class="spread" style="--count:${p.hand.length}">${p.hand.map((id, i) => {
    const lift = i - (p.hand.length - 1) * .5;
    const available = !g.turn && legal.some(m => m.type === "play" && m.index === i);
    const name = CARDS[id];
    return btn("hand-" + i, card(id), "held" + (available ? " ready-card" : ""),
      `style="--tilt:${lift * 3}deg;--rise:${Math.abs(lift) * 1.05}cqh" aria-label="${name.name} 炭${name.cost} ${name.text}"`);
  }).join("")}</div>`;
}
export function board(g, pick, legal, hints) {
  const [p, foe] = g.players;
  const targets = pick ? legal.filter(m => m.type === pick.type && m.index === pick.index) : [];
  const tip = order(g, pick, pick ? targets : legal, hints);
  const title = g.turn ? "相手のターン" : "あなたのターン";
  return `<section class="duel ${pick ? "selecting" : ""}" ${test("board")} data-turn="${g.turn}" data-round="${g.round}">
    <header class="hud">
      ${btn("pause", icon("menu"), "coin", 'aria-label="対戦メニュー"')}
      ${btn("log", icon("log"), "coin", 'aria-label="対戦履歴"')}
      <div class="their-hand" aria-label="相手の手札${foe.hand.length}枚">${foe.hand.map((_, i) =>
        `<span style="--rot:${(i - (foe.hand.length-1)/2) * 7}deg">${back}</span>`).join("")}</div>
      ${btn("pile", icon("cards") + p.deck.length, "coin pile", 'aria-label="自分の山札"')}
      ${btn("help", "？", "coin", 'aria-label="遊び方"')}
    </header>
    ${leader(g,1,targets)}${field(g,1,targets,pick)}
    <div class="phase-ribbon">${stars()}<b>${g.round}</b>${title}${stars()}</div>
    ${field(g,0,targets,pick)}${leader(g,0,targets)}
    <div class="instruction" role="status">${tip}</div>
    <div class="pocket">${hand(g,pick,legal)}</div></section>`;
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
export function result(g, turns) {
  const [a,b] = g.players, draw = g.winner === 2;
  const win = !g.winner, winner = win || draw ? a : b;
  return `<section class="outcome" ${test("result")}>
    <div class="final-art cut-${winner.id}"><img src="${art(winner.id)}" alt=""></div>
    <div class="finish"><div class="tagline">${stars()}${draw ? "DRAW" : win ? "VICTORY" : "DEFEAT"}${stars()}</div>
    <h2>${draw ? "引き分け" : win ? "勝利" : "敗北"}</h2>
    <p>${g.round}ターン　・　${turns}枚プレイ</p>
    <div class="total">${face(a.id)} ${who(g,0)} <b>${a.hp}</b> <span>−</span> <b>${b.hp}</b> ${who(g,1)} ${face(b.id)}</div>
    ${btn("replay", "もう一度勝負", "royal broad")}
    ${btn("home", "タイトルに戻る", "secondary broad")}</div></section>`;
}
