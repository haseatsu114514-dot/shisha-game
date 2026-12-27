import { names } from "./ichidai-counter.js";
import { feel, supportHint } from "./ichidai-panel.js";
import { CARDS, LEADERS, ROUND_LIMIT, heats, rankedPreviews, preview, echoTarget, blocksEcho, adjustLimit } from "./ichidai-blend.js";
import { btn, test, stars, icon, face, art, card, suitMark, label, range } from "./ichidai-artwork.js";

export const who = (g, i) => LEADERS[g.players[i].id].name;
export const inBand = (c, t) => c.lo <= t && t <= c.hi;
export const journey = r => (r.from === r.heat ? "" : r.from + " → ") + r.heat + " → " + r.after;
export function breakdown(r) {
  return ["基本" + r.base, r.suit && CARDS[r.id].suit + "＋" + r.suit, r.finish && "仕上げ" + r.finish,
    r.opening && "口火1", r.support && "専属" + r.support, r.taste && "味" + r.taste, r.draw && "吸い感" + r.draw, r.echo && "追熱" + r.echo,
    r.pair && (r.pair === 2 ? "相性＋2" : "ペア＋1")].filter(Boolean).join(" ");
}
export const heatColors = ["", "#84cdff", "#6fd9f5", "#73eacc", "#ffdc85", "#ffb455", "#ff9054", "#ff6a52"];
const pipes = ["img/ui/scene_props/shisha_c_station.webp", "img/ui/scene_props/shisha_hideaway.webp"];

function standing(g) {
  const diff = g.players[0].total - g.players[1].total;
  if (g.winner !== null) return diff === 0 ? "合計点は同じ" : `${Math.abs(diff)}点差で${diff>0 ? "勝利" : "敗北"}`;
  if (!diff) return g.players[0].total ? "現在は同点" : "合計点で勝負";
  return diff > 0 ? `あなたが${diff}点リード` : `あと${1-diff}点で逆転`;
}

function header(g) {
  const order = g.orders[g.round-1], next = g.orders[g.round];
  const upcoming = next ? `次の注文　${suitMark(next.suit)}　熱${range(next)} ・ ${next.judge.feel}` : "最後の注文";
  return `<header class="hud">
    ${btn("pause", icon("menu"), "coin", 'aria-label="対戦メニュー"')}
    ${btn("log", icon("log"), "coin", 'aria-label="対戦履歴"')}
    <span class="progress-line"><span>注文 <b>${g.round}</b> / ${ROUND_LIMIT}</span>
      <small ${test("standing")}>${standing(g)}</small></span>
    ${btn("pile", icon("cards") + g.players[0].deck.length, "coin pile", 'aria-label="自分の山札"')}
    ${btn("help", "？", "coin", 'aria-label="遊び方"')}
  </header>
  ${btn("order", `<span class="request-current"><small>ご注文</small>${suitMark(order.suit)}<i>＋1</i>
    <span>仕上げ <b>熱 ${range(order)}</b></span><i>＋2</i>${icon("next")}</span>
    <span class="request-next">${upcoming}</span>`, "request")}`;
}

function contestant(g, i) {
  const p = g.players[i], lit = !g.review && i === g.turn;
  return `<div class="maker side-${i} ${lit ? "leading" : ""}">
    ${face(p.id)}<span><small>${i ? "相手" : "あなた"}</small><strong>${who(g,i)}</strong></span>
    <span class="points" ${test("score-"+i)} data-current="${p.total}"><small>合計</small>${p.total}<i>点</i></span>
  </div>`;
}

function bench(p, i, ready) {
  return `<div class="bench side-${i}">${[0,1].map(k => {
    const r = p.plays[k], target = ready && !i && k === p.plays.length;
    return btn(`seat-${i}-${k}`, r
      ? `${card(r.id)}<i class="seal">+${r.points}</i>`
      : `<i class="empty-seat">${icon("star")}</i>${target ? "<b>出す</b>" : ""}`,
      `seat ${r ? "taken" : "vacant"} ${target ? "target" : ""}`,
      `aria-label="${i ? "相手" : "自分"}の${k+1}枚目 ${r ? CARDS[r.id].name + " " + r.points + "点" : "空席"}"`);
  }).join("")}</div>`;
}

// それぞれの台に「その側が追う熱」を出す。相手の手札から届くかどうかは伏せる。
function echoSign(g, side, preview, options, target) {
  const own = g.players[side], rival = g.players[1-side];
  const first = rival.plays[0] ?? (side === 1 ? preview : null);
  const second = own.plays[1];
  const sign = (state, text, label) => `<span class="duel-echo" data-state="${state}" aria-label="${side ? "相手" : "自分"}の追熱　${label ?? text}">${text}</span>`;
  if (!first) return "";
  const card = CARDS[first.id];
  if (blocksEcho(card,own.recipe)) return sign("blocked", "追熱不可", card.name+"で封じられた");
  if (second) {
    if (!second.echo) return sign("miss", "追熱なし");
    return sign("hit", card.kind === "trick" ? "突破＋2" : "追熱＋2", "熱"+first.after+"で成功、＋2点");
  }
  if (side === 0 && own.plays.length === 1 && options.length) {
    if (preview?.echo) return sign("ready", "追熱＋2", "この札で追熱＋2点");
    if (!target) return options.some(o => o.echo)
      ? sign("other", "別札で可", "ほかの札で熱"+first.after+"に仕上げると＋2点")
      : sign("miss", "熱"+first.after+"圏外", "今の手札では熱"+first.after+"に届きません");
  }
  return sign("target", `熱${first.after}で＋2`, `2枚目を熱${first.after}に仕上げると＋2点`);
}

function station(g, side, sign) {
  const p = g.players[side];
  return `<div class="station side-${side}" style="--temp:${heatColors[p.heat]}">
    ${sign}
    <div class="pipe"><div class="mandala"></div>
      <img class="vessel" src="${pipes[side]}" alt="${side ? who(g,1) : "あなた"}の台" draggable="false">
      <i class="ember-light"></i>
    </div>
    <span class="heat-tag" ${test("heat-"+side)} data-current="${p.heat}" aria-label="${side ? "相手" : "自分"}の熱 ${p.heat}">
      ${icon("power")} 熱 <b>${p.heat}</b>
    </span>
  </div>`;
}

function tabletop(g, report, options, target) {
  return `<div class="rivals">${contestant(g,0)}${contestant(g,1)}</div>
    <div class="cloth">${bench(g.players[0],0,!!report)}
      <div class="stations">
        ${station(g,0,echoSign(g,0,report,options,target))}
        ${station(g,1,echoSign(g,1,report))}
      </div>
      ${bench(g.players[1],1,false)}</div>`;
}

function meter(g, heat, legal, report, target) {
  const after = report?.after, own = g.players[0].heat;
  const order = g.orders[g.round-1];
  const draw = report && g.players[0].plays.length === 1 ? "・" + feel(after) : "";
  const caption = report
    ? `出す熱 <b>${heat}</b> → 仕上げ <span class="${report.finish ? "perfect" : ""}">${after}</span>${draw}`
    : `自分の熱 ${heat !== own ? `${own} → ` : ""}<b>${heat}</b>`;
  const step = (n, key, title, glyph) => btn(key, icon(glyph) + title, "adjust " + key,
    legal.includes(heat + n) ? "" : "disabled");
  return `<div class="control">
    ${step(-1,"cool","冷ます","清涼")}
    <div class="scale" ${test("heat")} data-current="${heat}">
      <div class="heat-caption">${caption}</div>
      <div class="degree">${heatColors.slice(1).map((color,i) =>
        `<i class="${i+1===heat ? "chosen" : ""} ${i+1===after ? "forecast" : ""} ${inBand(order,i+1) ? "desired" : ""}"
          data-echo="${target===i+1}" style="--tint:${color}">${i+1}</i>`).join("")}</div>
    </div>
    ${step(1,"warm","加熱","power")}
  </div>`;
}

// 「熱」は出す直前のつまみ。狙える加点は現在の手札で再現できる例に絞る。
const route = r => `熱${r.heat}で「${CARDS[r.id].name}」`;
function tip(g, heat, legal, index, r, hints, target, options) {
  const [me, other] = g.players;
  const any = me.hand.some(id => inBand(CARDS[id],heat));
  const second = me.plays.length === 1;
  const blocked = second && blocksEcho(CARDS[other.plays[0].id], me.recipe);
  if (index === null) {
    const reach = adjustLimit(g);
    let copy = reach === 2 ? "スミさんの炭火で熱を2段まで調整できます" : "札の左上が適温。出す前に熱を上下1段まで調整できます";
    const opening = options.find(o => o.opening);
    if (!any) {
      const extra = legal.some(t => Math.abs(t-me.heat)>reach);
      const step = options[0].heat;
      copy = `${extra ? "救済調整　" : ""}${step < heat ? "冷まして" : "加熱して"}熱${step}にすると出せます`;
    } else if (opening) {
      copy = `先攻は${route(opening)}を出すと口火＋1`;
    } else if (second) {
      const best = options[0];
      copy = target && !best.echo
        ? `追熱なしでも${route(best)}で＋${best.points}点`
        : `${route(best)} → 仕上げ${best.after}　＋${best.points}点`;
    }
    const status = target ? `相手の初手と同じ熱${target}で追熱＋2` : blocked ? "相手の技で追熱不可" : "追熱には届きません";
    return `<div class="cue" role="status"><strong>${second ? "2枚目　"+status : "あなたの手番　1枚目"}</strong>
      ${hints || !any ? `<span>${copy}</span>` : ""}</div>`;
  }
  const c = CARDS[me.hand[index]];
  const judge = g.orders[g.round-1].judge;
  const aim = target ? options.find(o => o.id === c.id && o.echo) : null;
  let effect = "";
  if (second) {
    if (r?.echo) effect = "追熱＋2";
    else if (blocked) effect = "技で封じ";
    else if (aim) effect = "出す熱" + aim.heat + "で追熱";
    else effect = options.some(o => o.echo) ? "別札で追熱可" : "追熱圏外";
  } else if (r) {
    effect = c.kind !== "trick" ? `相手は熱${r.after}で＋2` :
      blocksEcho(c, other.recipe) ? "相手の追熱を封じる" : "相手が封じを突破";
  }
  const info = !second && r ? effect : `客は${judge.feel}${effect ? "・"+effect : ""}`;
  const reachable = legal.filter(t => inBand(c,t));
  const suggested = aim?.heat ?? (heat < c.lo ? reachable[0] : reachable.at(-1));
  const need = heat < suggested ? "加熱" : "冷ます";
  const why = !reachable.length ? "この手では適温に届きません" :
    `「${need}」で熱${suggested}に調整しよう`;
  return `<div class="cue ${r ? "valid" : "invalid"}" role="status" ${test("preview")}
    data-points="${r?.points ?? 0}" data-after="${r?.after ?? ""}">
    ${btn("inspect", `${suitMark(c.suit)} ${c.name}　${info} ${icon("next")}`, "inspect")}
    <span class="subtotal">${r ? breakdown(r) : why}</span></div>`;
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

// 4手が出そろってから、相手が実際に起きた駆け引きに反応する。
const replies = {
  hajime: { both:"お互い、相手の熱を読んでたんだね。", read:"こっちの熱、読まれてたかあ。", echo:"よし、同じ熱で仕上がった！", sealed:"うわ、先に技を出されたか。", seal:"先に技を出しておいてよかった。", ahead:"よし、この一台は自信があったんだ。", behind:"その仕上げ、俺も試してみたいな。", tie:"この組はぴったり同点だね。" },
  minto: { both:"ふたりとも追熱！ 気が合うね♪", read:"あっ、みんとの熱に合わせてきた！", echo:"その熱、いただきまーす♪", sealed:"あーっ、追熱を封じたな〜？", seal:"追熱はおあずけでーす♪", ahead:"この一台はみんとの勝ちっ♪", behind:"くやし〜！ いい一台だね。", tie:"この組は同点！ いい勝負じゃん♪" },
  adam: { both:"互いの熱を読み切ったな。", read:"俺の熱を読んだか。見事だ。", echo:"お前の熱、いただいたぞ。", sealed:"俺の追熱を封じるとはな。", seal:"そう簡単に追わせんぞ。", ahead:"この一台は俺のものだ。", behind:"やるな。その一台、覚えておこう。", tie:"この一台は互角か。" },
  naru: { both:"どっちも読み通りってわけか。", read:"俺の初手、見てたんだな。", echo:"その熱に来ると思ったよ。", sealed:"先に技か。うまく封じたな。", seal:"先に技を出して正解だったな。", ahead:"この一台は計算通りだ。", behind:"なるほど、そう仕上げるのか。", tie:"この組は同点か。いい勝負だな。" },
};

function rivalReply(g) {
  const [me, rival] = g.players;
  const mine = me.plays[1].echo, theirs = rival.plays[1].echo;
  const state = mine && theirs ? "both" : mine ? "read" : theirs ? "echo" :
    blocksEcho(CARDS[me.plays[0].id],rival.recipe) ? "sealed" :
    blocksEcho(CARDS[rival.plays[0].id],me.recipe) ? "seal" :
    rival.score > me.score ? "ahead" : rival.score < me.score ? "behind" : "tie";
  return `<div class="rival-reply side-1" role="status">${face(rival.id)}
    <span><b>${who(g,1)}</b>${replies[rival.id][state]}</span></div>`;
}

function review(g) {
  const [a,b] = g.players, next = g.orders[g.round];
  return `<div class="judgment">
    <div class="round-gains">今回の得点　あなた ＋${a.score}　相手 ＋${b.score}</div>
    <h2>合計　${a.total} 対 ${b.total}</h2>
    <p>${standing(g)}${next ? "　残り" + (ROUND_LIMIT-g.round) + "組" : ""}</p>
    ${btn("receipt","得点の内訳を見る " + icon("next"), "receipt")}
    ${btn("next", next ? "次の注文へ" : "結果を見る", "royal broad")}
  </div>`;
}

function waiting(g, focus) {
  if (focus) {
    const owner = focus.side ? "相手" : "あなた";
    return `<div class="cue" role="status"><strong>${owner}の「${CARDS[focus.id].name}」 ＋${focus.points}点</strong>
      <span>${focus.side ? "相手の熱 " + journey(focus) : breakdown(focus)}</span></div>`;
  }
  const status = g.review ? "得点を集計中" : g.turn ? "相手の手番" : "あなたの手番";
  return `<div class="cue" role="status"><strong>${status}</strong>
    <span>${g.review ? "今回の得点を合計に加えました" : "熱はそれぞれの台で管理します"}</span></div>`;
}

// 2枚目は手札で実際に届く熱に絞り、狙える最高の味点を案内する。
function tasteHint(g, options) {
  const me = g.players[0], scores = [0, ...g.orders[g.round-1].taste[0]];
  if (options.length && me.plays.length === 1) {
    const available = new Set(options.map(o => o.after));
    for (let t=1; t<scores.length; t++) if (!available.has(t)) scores[t] = 0;
  }
  const best = Math.max(...scores);
  if (!best) return "味点なし";
  const bands = [];
  for (let t=1; t<scores.length; t++) {
    if (scores[t] !== best) continue;
    const lo = t;
    while (scores[t+1] === best) t++;
    bands.push(lo === t ? lo : lo+"〜"+t);
  }
  return "味＋"+best+" 熱"+bands.join("・");
}

function guestTip(g, options, hints, heat) {
  const me = g.players[0], id = me.recipe.support;
  const {judge} = g.orders[g.round-1];
  const second = me.plays.length === 1;
  const example = options.find(o => o.support === 2) || options.find(o => o.support);
  const best = options[0];
  const showingMove = second && hints && options.some(o => o.heat === heat);
  let info = supportHint(id);
  if (me.plays.some(r => r.support)) info = "発動済";
  else if (showingMove && best.support) info = `上の${best.points}点に専属＋${best.support}を含む`;
  else if (showingMove && example) info = "別の手で専属点あり";
  else if (example && hints) info = `${route(example)}＋${example.support}`;
  else if (me.plays.length && id === "sumi") info = "調整±2は1枚目のみ";
  else if (me.plays.length && !example && options.length) info = "今回は専属点なし";
  const taste = showingMove ? `この手の味 ${best.taste}点` : tasteHint(g, options);
  return btn("guest", `${face(id)}<span>${judge.alias}　${judge.feel}　${taste}
    <br>${CARDS[id].name}　${info}</span>${icon("next")}`, "panel-tip");
}

export function board(g, { heat, index, busy, hints, focus }) {
  const playing = !busy && g.turn===0 && !g.review;
  const legal = playing ? heats(g) : [];
  const r = playing && index !== null ? preview(g,{index,heat}) : null;
  const target = playing ? echoTarget(g, index) : null;
  const options = playing ? rankedPreviews(g, heat) : [];
  const footer = index === null
    ? guestTip(g,options,hints,heat)
    : btn("cancel", icon("close"), "coin", 'aria-label="選択を取り消す"') +
      btn("commit", r ? `この札を出す　＋${r.points}点` : "適温外", "royal", r ? "" : "disabled");
  return `<section class="duel" ${test("board")} data-turn="${g.turn}" data-round="${g.round}"
      data-busy="${busy}" data-review="${!!g.review}" style="--heat:${heatColors[heat]}">
    ${header(g)}${tabletop(g, r, options, target)}
    ${g.review && !busy ? rivalReply(g) : meter(g,heat,legal,focus?.side ? null : focus || r,target)}
    ${g.review && !busy ? review(g) : `${playing ? tip(g,heat,legal,index,r,hints,target,options) :
      waiting(g, focus)}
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
    <p>全${g.round}組の合計点${draw ? "が同じです" : "　" + Math.abs(a.total-b.total) + "点差"}</p>
    <div class="total">${face(a.id)} あなた <b>${a.total}</b> 対 <b>${b.total}</b> ${who(g,1)} ${face(b.id)}</div>
    <p>うち味の点　あなた ${a.tastePoints} 対 ${b.tastePoints} ${who(g,1)}</p>
    <p class="signature">${names(a.recipe.mix)} ・ ${CARDS[a.recipe.support].name} ＋${a.supportPoints}点</p>
    ${btn("replay", "同じ仕込みで再戦", "royal broad")}
    <div class="result-actions">
      ${btn("recap", icon("log") + "勝負の内訳", "secondary")}
      ${btn("home", "タイトルに戻る", "secondary")}
    </div></div></section>`;
}
