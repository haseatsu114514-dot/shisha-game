import { names, preference, tasting } from "./ichidai-counter.js";
import { recap, study } from "./ichidai-review.js";
import { supports } from "./ichidai-panel.js";
import { CARDS, createMatch, heats, nextRound, preview, rankedPreviews, act, choose, blocksEcho, echoTarget } from "./ichidai-blend.js";
import { calmFlash } from "../core/transition-kit.js";
import { card, detail, face, colors, suitMark, range } from "./ichidai-artwork.js";
import { who, board, versus, result, heatColors, breakdown, journey } from "./ichidai-field.js";

export function openTable({ setup, root, scene, panel, smoke, desk, modal, showHints }) {
  const g = createMatch(setup), [me] = g.players;
  const reduced = calmFlash(), controller = new AbortController();
  const { signal } = controller, opts = {signal}, history = [];
  let intro, drag, suppress = false, busy = true, index = null, heat = me.heat, focus = null, finished = false;
  const node = key => scene.querySelector(`[data-test="ichi-${key}"]`);
  const wait = ms => new Promise(resolve => setTimeout(resolve, reduced ? Math.min(45, ms) : ms));
  async function delay(ms) {
    await wait(ms);
    while (panel.open && !signal.aborted) await wait(100);
    return !signal.aborted;
  }
  function animate(el, frames, duration, delay = 0) {
    if (!reduced && el) el.animate(frames, { duration, delay, easing: "cubic-bezier(.22,.76,.27,1)", fill: "backwards" });
  }
  function render() {
    if (signal.aborted || finished || intro) return;
    const key = scene.querySelector(".held:focus-visible, .adjust:focus-visible")?.dataset.test.slice(5);
    scene.innerHTML = board(g,{heat,index,busy,hints:showHints(),focus});
    if (key && !busy && !panel.open) {
      const button = node(key);
      // 調整の端では選択中の札へ、未選択なら戻せる側のつまみへ。
      const fallback = index !== null ? "hand-"+index : key === "cool" ? "warm" : "cool";
      (button?.disabled ? node(fallback) : button)?.focus({preventScroll:true});
    }
  }
  function point(el) {
    const r = el.getBoundingClientRect(), a = root.getBoundingClientRect();
    return {x:r.x + r.width/2 - a.x, y:r.y + r.height/2 - a.y};
  }
  function layer(cls, html, pos) {
    const el = document.createElement("div");
    el.className = "effect " + cls;
    el.innerHTML = html;
    if (pos) Object.assign(el.style, {left: pos.x+"px", top: pos.y+"px"});
    root.append(el);
    return el;
  }
  function explanation(r) {
    const {support} = g.players[r.side].recipe;
    const text = r.support ? `<br>${CARDS[support].name}「${supports[support].title}」＋${r.support}` : "";
    return text + (r.note ? "<br>" + r.note : "");
  }
  function info(id, r) {
    modal(r ? "出した札" : "手札の詳細", `<div class="library-card">${card(id)}</div>${detail(id)}
      ${r ? `<p class="board-stats">熱 ${journey(r)}<br>${breakdown(r)} ＝ ${r.points}点${explanation(r)}</p>` : ""}`);
  }
  const owner = side => side ? "相手" : "あなた";
  function playLine(r) {
    return `<p><b>${owner(r.side)}・${who(g,r.side)} →「${CARDS[r.id].name}」</b><br>
      熱 ${journey(r)}　獲得 ${r.points}点<br>${breakdown(r)}${explanation(r)}</p>`;
  }
  function log(roundOnly) {
    const html = g.orders.slice(0,g.round).map((order,i) => {
      if (roundOnly && i+1 !== g.round) return "";
      const plays = history.filter(r => r.round === i+1);
      return plays.length ? `<h3>注文 ${i+1} ・ ${order.judge.alias}</h3>${plays.map(playLine).join("")}` : "";
    }).join("");
    modal(roundOnly ? "得点の内訳" : "対戦履歴", `<div class="timeline">${html || "まだ札が出ていません"}</div>`);
    if (!roundOnly) {
      const body = panel.querySelector(".panel-body");
      body.scrollTop = body.scrollHeight;
    }
  }
  function cancel() {
    if (intro) { begin(); return true; }
    const dragging = !!drag;
    if (dragging) { suppress = true; stopDrag(); }
    if (busy || finished || (index === null && heat === me.heat)) return dragging;
    index = null;
    heat = me.heat;
    render();
    return true;
  }
  function select(i) {
    index = i;
    desk.play("select");
    render();
  }
  function adjust(n) {
    if (!heats(g).includes(heat + n)) return;
    heat += n;
    render();
    desk.play(n > 0 ? "play" : "mix");
    const pos = point(scene.querySelector(".station.side-0 .ember-light"));
    smoke.burst(pos.x,pos.y,heatColors[heat],.6);
    animate(scene.querySelector(".chosen"),[{ scale:1.4 },{ scale:1 }],210);
  }
  function click(key) {
    if (key === "vs") return begin();
    if (finished && (key === "recap" || key === "study-back")) {
      modal("勝負の内訳", recap(g,history,playLine));
      if (key === "study-back") panel.querySelector('[data-test="ichi-study"]').focus({preventScroll:true});
      return;
    }
    if (finished && key === "study") {
      modal("2枚目の試し打ち", '<div class="study"></div>');
      return study(panel.querySelector(".study"),g.orders,history);
    }
    if (key === "log" || key === "receipt") return log(key === "receipt");
    if (key === "pile") {
      const remaining = [...new Set(me.deck)].sort((a,b) => CARDS[a].lo-CARDS[b].lo ||
        CARDS[a].hi-CARDS[b].hi || a.localeCompare(b));
      return modal(`残りの山札　${me.deck.length}枚`, `<p>適温が低い順</p><div class="timeline">${remaining.map(id =>
        `<p>${suitMark(CARDS[id].suit)}　${range(CARDS[id])}　${CARDS[id].name} ×${me.deck.filter(k => k === id).length}</p>`).join("")}</div>`);
    }
    if (key === "order" || key === "guest") {
      const order = g.orders[g.round-1], next = g.orders[g.round];
      const j = order.judge;
      return modal("今回のご注文", `<div class="timeline">
        <p><b>今回　${suitMark(order.suit)}　仕上げ 熱${range(order)}</b><br>
          ${j.shop} ・ ${j.alias}　${j.feel}　${preference(j)}</p>
        ${next ? `<p><b>次　${suitMark(next.suit)}　仕上げ 熱${range(next)}</b><br>
          ${next.judge.alias}　${next.judge.feel}　${preference(next.judge)}</p>` : ""}
        ${g.players.map(({recipe:{mix,support}},i)=>`<p><b>${owner(i)} ・ ${names(mix)}</b>
        ${tasting(j,mix)}
        専属　${CARDS[support].name}「${supports[support].title}」<br>
        <small>${supports[support].shop} ・ 得意な葉　${CARDS[supports[support].leaf].name}</small><br>
        ${supports[support].text}</p>`).join("")}
        ${next ? `<p><b>次の味点　${next.judge.alias}・${next.judge.feel}</b>${tasting(next.judge,me.recipe.mix)}
          熱と手札は次の注文に引き継ぎます。</p>` : ""}
        <p>${suitMark(order.suit)} の札で＋1点。札の直後の熱が ${range(order)} なら＋2点。<br>
          熱1〜3は軽い、4は普通、5〜7は重い。2枚目で好みと一致すれば＋2点。</p>
        <p>口火＋1点は先攻の${who(g,order.opener)}だけ。1枚目に配合した葉の札を出すと獲得。氷結ミントもミント扱い。</p>
        <p>2枚目の熱が相手の1枚目と同じなら追熱＋2。初手の技は相手の追熱を封じます（サメちゃんは突破）。</p>
        <p>1組につき2枚ずつ出します。5組の合計点が高い方が勝ち。同点なら引き分けです。</p></div>`);
    }
    if (busy || finished) return;
    const [what, side, k] = key.split("-");
    if (what === "seat") {
      const r = g.players[side].plays[k];
      if (r) return info(r.id,r);
      if (node(key).classList.contains("target")) return play();
      return;
    }
    if (key === "next" && g.review) {
      if (g.winner !== null) {
        finished = true;
        scene.innerHTML = result(g);
        desk.play(g.winner === 0 ? "win" : g.winner === 1 ? "lose" : "turn");
        if (g.winner === 0) smoke.burst(root.clientWidth/2,root.clientHeight*.52,"#ffdf88",2);
        return;
      }
      nextRound(g);
      desk.play("turn");
      return progress();
    }
    if (g.turn || g.review) return;
    if (what === "hand") return index === +side ? cancel() : select(+side);
    if (key === "inspect" && index !== null) return info(me.hand[index]);
    if (key === "cancel") return cancel();
    if (key === "cool" || key === "warm") return adjust(key === "cool" ? -1 : 1);
    if (key === "commit") return play();
  }

  async function play() {
    const move = {index, heat};
    if (busy || g.turn || !preview(g,move)) return;
    busy = true;
    if (await perform(move)) await progress();
  }
  async function progress() {
    busy = true;
    render();
    if (g.turn && !g.review) {
      if (!await delay(120)) return;
      if (!await perform(choose(g))) return;
    }
    busy = false;
    render();
    const last = history.at(-1);
    if (last) {
      const seat = g.players[last.side];
      if (seat.plays.length) {
        const landed = node("seat-"+last.side+"-"+(seat.plays.length-1));
        animate(landed.querySelector(".seal"), [{scale:1.55, color:"#fff"},{scale:1}],360);
        animate(node("score-"+last.side), [{color:"#ffde88",scale:1.28},{scale:1}],360);
      }
    }
    if (g.review) {
      const win = g.review.winner;
      desk.play(win === 0 ? "skill" : "turn");
      if (win !== 2) {
        const pos = point(node("score-"+win));
        smoke.burst(pos.x,pos.y,"#ffdf88",1.5);
      }
    }
  }

  // 予告と同じ手を一度だけ解決する。相手の手番でも、手元の目盛りには自分の台の熱を表示する。
  async function perform(move) {
    const r = preview(g,move);
    if (!r) return false;
    const p = g.players[r.side], slot = `seat-${r.side}-${p.plays.length}`;
    const from = point(node(r.side ? "score-1" : "hand-"+move.index));
    index = null;
    if (!r.side) heat = r.heat;
    focus = r;
    render();
    const to = point(node(slot)), hook = point(scene.querySelector(`.station.side-${r.side} .ember-light`));
    const el = layer("flying",card(r.id),to);
    if (r.side) {
      desk.play("draw");
      const a = { x:root.clientWidth*.5-to.x, y:root.clientHeight*.34-to.y };
      const mid = `translate(${a.x}px,${a.y}px) scale(1.42)`;
      animate(el,[{opacity:0,transform:`translate(${from.x-to.x}px,${from.y-to.y}px) scale(.55)`},
        {opacity:1,transform:mid,offset:.26},{transform:mid,offset:.68},{transform:"none"}],460);
    } else {
      animate(el,[{transform:`translate(${from.x-to.x}px,${from.y-to.y}px) rotate(-6deg)`},{transform:"none"}],240);
    }
    if (!await delay(r.side ? 460 : 240)) return false;
    el.remove();
    // 履歴は補充前に実際に取れた手を記録する。
    const other = g.players[1-r.side];
    let note = "";
    if (p.plays.length && !r.echo) {
      if (blocksEcho(CARDS[other.plays[0].id],p.recipe)) note = "相手の技で追熱を封じられた";
      else if (echoTarget(g) === null) note = "手札から追熱に届かなかった";
    } else if (r.echo && CARDS[other.plays[0].id].kind === "trick") {
      note = "サメちゃんが相手の封じを突破";
    } else if (!p.plays.length && blocksEcho(CARDS[r.id],other.recipe)) {
      note = "技で相手の追熱を封じた";
    }
    // 補充する前の自分の2手目だけを比較。相手の手札や次の補充は参照しない。
    const trial = !r.side && p.plays.length ? {
      hand:p.hand.slice(), index:move.index, options:rankedPreviews(g,move.heat),
      blocked:blocksEcho(CARDS[other.plays[0].id],p.recipe),
    } : null;
    const best = trial?.options[0];
    const alternative = best && best.points > r.points ? best : null;
    const played = act(g,move);
    played.note = note;
    history.push({...played, round:g.round, alternative, trial});
    heat = me.heat;
    focus = null;
    render();
    desk.play(r.pair ? "mix" : "play");
    if (r.support || r.draw || r.taste || r.echo) {
      desk.play("skill");
      animate(node(slot), [{filter:"brightness(1.8)"},{filter:"none"}],380);
    }
    if (r.echo && !reduced) {
      const start = point(node("seat-"+(1-r.side)+"-0"));
      smoke.trail(start.x,start.y,to.x,to.y,heatColors[r.after]);
    }
    smoke.trail(to.x,to.y,hook.x,hook.y,colors(r.id));
    smoke.haze(hook.x,hook.y,colors(r.id));
    smoke.burst(to.x,to.y,heatColors[r.after],r.pair ? 1.35 : .72);
    if (r.from !== r.after) animate(node("heat-"+r.side),[{scale:1.25},{scale:1}],420);
    animate(node("score-"+r.side),[{scale:1.55,color:"#ffec9a"},{scale:1}],490);
    if (!r.side && !g.review) animate(node("hand-"+move.index),
      [{opacity:0,transform:"translate(32%,50%) rotate(20deg)"},{opacity:1,transform:"none"}],300);
    if (r.pair === 2 && !reduced) {
      const line = p.plays.map(x => CARDS[x.id].name).join(" × ");
      const banner = layer("pair-bonus", `${face(p.id)}<span><small>相性抜群　＋2点</small>${line}</span>`);
      setTimeout(() => banner.remove(), 590);
    }
    return true;
  }
  function begin() {
    if (!intro || signal.aborted) return;
    clearTimeout(intro);
    intro = null;
    busy = false;
    render();
    desk.play("draw");
    me.hand.forEach((_,i) => animate(node("hand-"+i),
      [{opacity:0,transform:"translate(50%,74%) rotate(14deg)"},{opacity:1,transform:"none"}],330,i*65));
  }
  scene.innerHTML = versus(g,reduced);
  desk.play("start");
  intro = setTimeout(begin, reduced ? 420 : 1880);

  // タップでは確認、ドラッグでは自分の次の空席で離したときだけ出す。
  function stopDrag() {
    if (!drag) return;
    drag.el?.remove();
    drag.over?.classList.remove("aim");
    drag = null;
  }
  function aimed(e) { return document.elementFromPoint(e.clientX,e.clientY)?.closest(".seat.target"); }
  root.addEventListener("pointerdown", e => {
    if (drag || !e.isPrimary || e.button !== 0) return;
    suppress = false;
    if (busy || panel.open || g.review || finished) return;
    const button = e.target.closest("button"), key = button?.dataset.test;
    if (!key?.startsWith("ichi-hand-")) return;
    const i = +key.split("-").at(-1);
    if (!preview(g,{index:i,heat})) return;
    // 閾値を超える前も画面外での解放を受け取る。タップは元の札に届ける。
    button.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,index:i,x:e.clientX,y:e.clientY};
  }, opts);
  root.addEventListener("pointermove", e => {
    if (e.pointerId !== drag?.id) return;
    if (panel.open || busy || (e.pointerType === "mouse" && !(e.buttons & 1))) return cancel();
    if (!drag.el) {
      if (Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<10) return;
      root.setPointerCapture(e.pointerId);
      drag.el = layer("flying ghost",card(me.hand[drag.index]));
      select(drag.index);
    }
    const area = root.getBoundingClientRect();
    drag.el.style.left = e.clientX-area.x+"px";
    drag.el.style.top = e.clientY-area.y-45+"px";
    drag.over?.classList.remove("aim");
    drag.over = aimed(e);
    drag.over?.classList.add("aim");
  },opts);
  root.addEventListener("pointerup", e => {
    if (e.pointerId !== drag?.id) return;
    if (panel.open || busy) return cancel();
    const moving = drag.el, target = aimed(e);
    stopDrag();
    if (!moving) return;
    suppress = true;
    if (target) play(); else cancel();
  },opts);
  root.addEventListener("pointercancel", e => { if (e.pointerId === drag?.id) cancel(); },opts);
  window.addEventListener("blur", () => { if (drag) cancel(); },opts);
  root.addEventListener("click", e => {
    if (drag || (suppress && e.detail)) { e.preventDefault(); suppress=false; }
  },{capture:true,signal});
  return { click, cancel, refresh: render, destroy() {
    controller.abort();
    clearTimeout(intro);
    stopDrag();
    root.querySelectorAll(".effect").forEach(el => el.remove());
  }};
}
