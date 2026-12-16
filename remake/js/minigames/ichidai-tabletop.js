import { CARDS, LEADERS, createMatch, moves, act, choose, SUITS } from "./ichidai-blend.js";
import { calmFlash } from "../core/transition-kit.js";
import { btn, card, detail, gems, face, art, colors, suitMark } from "./ichidai-artwork.js";
import { who, getKey, cardName, bearing, board, versus, result } from "./ichidai-field.js";

export function openTable({ setup, root, scene, panel, smoke, desk, modal, close, showHints }) {
  const g = createMatch(setup);
  const reduced = calmFlash();
  const [me] = g.players;
  const history = [], controller = new AbortController();
  const { signal } = controller;
  let busy = true, pick = null, intro, drag, spent = 0, suppress = false;
  const node = key => scene.querySelector(`[data-test="ichi-${key}"]`);
  const wait = ms => new Promise(resolve => setTimeout(resolve, reduced ? Math.min(42, ms) : ms));
  const pause = async () => { while (panel.open && !signal.aborted) await wait(100); };
  const animate = (el, frames, ms, delay = 0) => {
    if (!reduced && el) el.animate(frames, { duration: ms, delay, easing: "cubic-bezier(.22,.76,.27,1)", fill: "backwards" });
  };
  function render() {
    scene.innerHTML = board(g, pick, moves(g), showHints());
  }
  function point(element) {
    const r = element.getBoundingClientRect(), area = root.getBoundingClientRect();
    return { x: r.x + r.width/2 - area.x, y: r.y + r.height/2 - area.y, w:r.width, h:r.height };
  }
  function layer(cls, html, pos) {
    const el = document.createElement("div");
    el.className = "effect " + cls;
    el.innerHTML = html;
    if (pos) Object.assign(el.style, {left: pos.x + "px", top: pos.y + "px"});
    root.append(el);
    return el;
  }
  function pop(pos, value, danger = false) {
    const el = layer("floating" + (danger ? " danger" : ""), value, pos);
    animate(el, [{ scale: 1.65, opacity: .3 }, { scale: 1, opacity: 1, offset: .22 },
      { transform: "translateY(-24px)", opacity: 1, offset: .85 }, { transform: "translateY(-40px)", opacity: 0 }], 850);
    setTimeout(() => el.remove(), reduced ? 320 : 850);
  }
  function note(text) {
    const n = scene.querySelector(".instruction");
    if (n) n.textContent = text;
  }
  function unitModal(u) {
    modal("場のキャスト", `<div class="library-card">${card(u.id, u)}</div>${detail(u.id,u)}
      <p class="board-stats">香り ${u.power}　火持ち ${u.hp}　${u.guard ? "守り" : ""} ${u.ready ? "行動可能" : "待機中"}</p>`);
  }
  function skill(i) {
    const p = g.players[i], lead = LEADERS[p.id];
    const ready = moves(g).some(m => m.type === "skill") && !g.turn && !i;
    const missing = SUITS.filter(s => !p.suits.includes(s));
    modal(lead.name + "の奥義", `<div class="ability">
      ${face(p.id)}<h3>${lead.skill}</h3><p>${lead.text}</p>${gems(p)}
      <p>${p.used ? "この対戦では発動済みです" : missing.length ?
        `あと ${missing.map(suitMark).join(" ")} の札を使うと発動可能` : "3つの香りがそろっています"}</p>
      <small>果実・清涼・甘味の札を1枚ずつ使うと、自分のターンに一度だけ炭を使わずに発動できます。</small>
      ${ready ? btn("fire", "奥義を発動", "royal broad") : ""}</div>`);
  }
  function inspect() {
    if (!pick) return;
    if (pick.type === "serve") return unitModal(me.board[pick.index]);
    const id = me.hand[pick.index];
    modal("手札の詳細", `<div class="library-card">${card(id)}</div>${detail(id)}`);
  }
  function select(type, index) {
    root.querySelector(".perfect, .switch-turn")?.remove();
    pick = {type, index};
    desk.play("select");
    render();
  }
  function cancel() {
    if (intro) { begin(); return true; }
    if (!pick || busy) return false;
    pick = null;
    render();
    return true;
  }
  function hit(key) {
    if (!pick) return;
    return moves(g).find(a => a.type === pick.type && a.index === pick.index && getKey(bearing(g,a),a.target) === key);
  }
  function click(key) {
    if (key === "vs") return begin();
    if (key === "log") {
      return modal("対戦履歴", `<div class="timeline">${[...history].reverse().map(h =>
        `<p><b>${h.round}　${h.name}</b>　${h.text}</p>`).join("") || "まだカードが出ていません"}</div>`);
    }
    if (key === "pile") {
      const remaining = [...new Set(me.deck)].sort((a,b) => CARDS[a].cost-CARDS[b].cost);
      return modal(`残りの山札　${me.deck.length}枚`, `<p>コスト順で表示</p><div class="timeline">${remaining.map(id =>
        `<p>${suitMark(CARDS[id].suit)}　炭${CARDS[id].cost}　${CARDS[id].name} ×${me.deck.filter(k => k === id).length}</p>`).join("")}</div>`);
    }
    if (busy || g.winner !== null) return;
    if (key === "skill" || key === "self" || key === "foe-skill") return skill(key === "foe-skill" ? 1 : 0);
    if (key === "fire") { close(); return commit({type:"skill"}); }
    if (key === "cancel") return cancel();
    if (key === "inspect") return inspect();
    if (key === "end-turn") {
      if (moves(g).some(m => m.type === "serve")) {
        return modal("ターンを終了しますか？", `<p>まだ一服できるキャストがいます。</p>
          ${btn("close", "対戦に戻る", "royal broad")}${btn("pass", "このまま終了", "secondary broad")}`);
      }
      return commit({type:"end"});
    }
    if (key === "pass") { close(); return commit({type:"end"}); }
    const action = hit(key);
    if (action) return commit(action);
    if (key === "foe") return pick ? deny() : skill(1);
    const [kind, side, idx] = key.split("-");
    if (kind === "hand") return select("play", Number(side));
    if (kind !== "seat") return;
    const unit = g.players[side].board[idx];
    if (side === "0" && pick?.type === "serve" && pick.index === Number(idx)) return cancel();
    if (pick) return deny();
    if (!unit) { note("先に手札のキャストを選ぼう"); return; }
    if (side === "0" && unit.ready) return select("serve", Number(idx));
    unitModal(unit);
  }
  function deny() {
    desk.play("error");
    const u = scene.querySelector(".instruction");
    animate(u, [{translate:"-5px"}, {translate:"5px"}, {translate:"0px"}], 170);
  }

  // 長い演出の途中でも卓の破棄と一時停止を尊重する。判定の入口は常に act の一箇所。
  async function commit(action) {
    if (busy || signal.aborted) return;
    busy = true;
    await perform(action);
    while (!signal.aborted && g.winner === null && g.turn === 1) {
      await wait(490);
      await pause();
      if (!signal.aborted) await perform(choose(g));
    }
    if (signal.aborted) return;
    if (g.winner !== null) {
      await wait(420);
      await pause();
      if (signal.aborted) return;
      scene.innerHTML = result(g,spent);
      desk.play(g.winner === 0 ? "win" : g.winner === 1 ? "lose" : "turn");
      if (g.winner === 0) smoke.burst(root.clientWidth/2, root.clientHeight * .5, "#ffdf88", 2);
    }
    busy = false;
  }
  async function perform(action) {
    const { type, index, target } = action;
    const side = g.turn, own = g.players[side];
    const round = g.round;
    const cardsLeft = own.deck.length, otherCardsLeft = g.players[1-side].deck.length;
    const before = g.players.map(p => [ ...p.board.map(u => u && {...u}), { hp:p.hp } ]);
    const move = type === "play" || type === "serve";
    const c = move ? cardName(g,action) : null;
    const toSide = move && bearing(g,action);
    const dest = move && point(node(getKey(toSide,target)));
    const src = type === "serve" ? point(node(getKey(side,index))) :
      point(side ? node("foe") : node("inspect") || node("self"));
    const targetName = move && (target === 3 ? who(g,toSide) : CARDS[g.players[toSide].board[target]?.id]?.name);
    const lead = LEADERS[own.id];
    let el;
    if (type === "skill") {
      desk.play("skill");
      el = layer("signature cut-" + own.id, `<img src="${art(own.id)}" alt=""><div>${lead.name}<strong>${lead.skill}</strong>${lead.text}</div>`);
      smoke.burst(root.clientWidth*.5,root.clientHeight*.44,colors(own.id),1.8);
      await wait(1450);
    } else if (type === "serve") {
      desk.play("clash");
      note(c.name + "　→　" + targetName + "へ一服");
      const start = node(getKey(side,index));
      animate(start, [{transform:"translateY(0)"}, {transform:`translateY(${side ? 16 : -16}px) scale(1.08)`},
        {transform:"translateY(0)"}], 350);
      smoke.trail(src.x,src.y,dest.x,dest.y,colors(c.id));
      await wait(370);
      if (!signal.aborted) desk.play("hit");
    } else if (type === "play") {
      if (!side) spent++;
      const mid = { x:root.clientWidth/2, y:root.clientHeight*.42 };
      if (side) {
        note(`${lead.name}が「${c.name}」をプレイ`);
        el = layer("played-by-cpu", `<div>${card(c.id)}</div>${detail(c.id)}`);
        desk.play("draw");
        await wait(1040);
        el.remove();
        if (signal.aborted) return;
      }
      const from = side ? mid : src;
      el = layer("flying", card(c.id), dest);
      animate(el, [{transform:`translate(${from.x-dest.x}px,${from.y-dest.y}px) scale(1.22) rotate(-7deg)`},
        {transform:"scale(1)"}], 285);
      desk.play(c.kind === "blend" ? "mix" : "play");
      await wait(285);
      if (signal.aborted) return;
      smoke.haze(dest.x,dest.y,colors(c.id));
      smoke.burst(dest.x,dest.y,colors(c.id),c.cost >= 4 ? 1.5 : .75);
    } else desk.play("turn");
    el?.remove();
    if (signal.aborted) return;
    let text = type === "skill" ? lead.skill : type === "end" ? "ターン終了" :
      c.name + (targetName ? " → " + targetName : " が登場");
    if (!act(g,action)) return;
    const drawn = cardsLeft - own.deck.length;
    const perfect = c?.partner && before[side][target]?.id === c.partner;
    if (perfect) text += "　相性抜群！";
    if (drawn && type !== "end") text += `　${drawn}枚引いた`;
    history.push({round, name:lead.name, text});
    pick = null;
    render();
    if (perfect && !reduced) {
      const banner = layer("perfect", `${face(c.partner)}<span><small>相性抜群</small>${targetName} × ${c.name}</span>`);
      smoke.burst(dest.x, dest.y, "#ffde88", 1.3);
      setTimeout(() => banner.remove(), 1150);
    }
    if (!side && drawn) {
      desk.play("draw");
      for (let j = 0; j < drawn; j++) {
        animate(node("hand-" + (me.hand.length - drawn + j)),
          [{opacity:0, transform:"translate(100%, -90%) rotate(28deg)"}, {opacity:1,transform:"none"}],360,j*110);
      }
    }
    let gone = false;
    for (const [i, p] of g.players.entries()) {
      for (const [k, old] of before[i].entries()) {
        if (!old) continue;
        const current = k === 3 ? p : p.board[k];
        const delta = (current?.hp || 0) - old.hp;
        const power = (current?.power || 0) - (old.power || 0);
        const item = node(getKey(i,k));
        if (current && !delta && !power) continue;
        const pos = point(item);
        if (!current) {
          gone = true;
          const ash = layer("flying",card(old.id,old),pos);
          animate(ash,[{opacity:1},{opacity:0,transform:"scale(.75) rotate(12deg)",filter:"blur(6px)"}],360);
          setTimeout(()=>ash.remove(),reduced ? 20 : 340);
          smoke.burst(pos.x,pos.y,"#ffc29c",.9);
        }
        if (current && delta < 0) animate(item,[{translate:"4px"},{translate:"-5px"},{translate:"0px"}],220);
        const change = [];
        if (power > 0) change.push("香り +" + power);
        if (delta > 0) change.push((k === 3 ? "回復 +" : "火持ち +") + delta);
        if (delta < 0) change.push(delta);
        pop(pos, current ? change.join("<br>") : "退席", delta < 0);
      }
    }
    if (gone) desk.play("break");
    if (type === "end" && g.winner === null) {
      const flash = layer("switch-turn", g.turn ? "相手のターン" : "あなたのターン");
      if (g.turn) {
        await wait(650);
        flash.remove();
        return;
      }
      // 手札が光った時点で操作できる。最初のタップはターン表示に吸われない。
      setTimeout(() => flash.remove(), reduced ? 42 : 650);
      if (me.deck.length < otherCardsLeft) {
        desk.play("draw");
        animate(node("hand-" + (me.hand.length - 1)), [{ opacity:0, transform:"translate(80%, -90%) rotate(30deg)" }, {opacity:1,transform:"none"}],310);
      }
    } else if (side) await wait(350);
  }

  function begin() {
    if (!intro || signal.aborted) return;
    clearTimeout(intro);
    intro = null;
    render();
    busy = false;
    desk.play("draw");
    me.hand.forEach((_,i) => animate(node("hand-" + i),
      [{ opacity:0, transform:"translate(50%, 74%) rotate(14deg)" },{opacity:1,transform:"none"}],330,i*65));
  }
  scene.innerHTML = versus(g,reduced);
  desk.play("start");
  intro = setTimeout(begin, reduced ? 420 : 2060);

  // 札を動かす前は普通のタップ。移動したら指から少し浮かせて、離した位置で選択する。
  const opts = {signal};
  function stopDrag() {
    if (!drag) return;
    drag.el?.remove();
    drag.over?.classList.remove("aim");
    drag = null;
  }
  root.addEventListener("pointerdown", e => {
    suppress = false;
    if (!e.isPrimary || e.button !== 0 || busy || panel.open || g.winner !== null || pick) return;
    const key = e.target.closest("button")?.dataset.test;
    if (!key || !/^ichi-(hand-|seat-0-)\d+$/.test(key)) return;
    const type = key.startsWith("ichi-hand") ? "play" : "serve", index = Number(key.at(-1));
    if (!moves(g).some(m => m.type === type && m.index === index)) return;
    drag = { type, index, x:e.clientX, y:e.clientY };
  },opts);
  function aimed(e) { return document.elementFromPoint(e.clientX,e.clientY)?.closest(".target"); }
  root.addEventListener("pointermove", e => {
    if (!drag || !e.isPrimary) return;
    if (!drag.el) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return;
      root.setPointerCapture(e.pointerId);
      drag.el = layer("flying ghost",card(cardName(g,drag).id));
      select(drag.type, drag.index);
    }
    const r = root.getBoundingClientRect();
    drag.el.style.left = e.clientX-r.left+"px";
    drag.el.style.top = e.clientY-r.top-45+"px";
    drag.over?.classList.remove("aim");
    drag.over = aimed(e);
    drag.over?.classList.add("aim");
  },opts);
  root.addEventListener("pointerup", e => {
    if (!drag || !e.isPrimary) return;
    const moving = drag.el, key = aimed(e)?.dataset.test?.slice(5);
    stopDrag();
    if (!moving) return;
    suppress = true;
    const action = key && hit(key);
    if (action) commit(action); else cancel();
  },opts);
  root.addEventListener("pointercancel",()=>{ if(drag?.el) cancel(); stopDrag(); },opts);
  root.addEventListener("click", e => { if(suppress && e.detail) { e.preventDefault(); suppress=false; } },{capture:true,signal});
  return {click, cancel, refresh: () => { if(!busy && g.winner === null) render(); }, destroy() {
    controller.abort();
    clearTimeout(intro);
    stopDrag();
    root.querySelectorAll(".effect").forEach(el => el.remove());
  }};
}
