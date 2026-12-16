// 一台勝負。画面もCPUも moves の候補だけを選び、act の1手ごとに判定する。
import { CARDS, COMMON, LEADERS, SUITS } from "./ichidai-cards.js";
export { CARDS, LEADERS, SUITS };
export const MAX_HP = 18, HAND_LIMIT = 6, MAX_ENERGY = 6, ROUND_LIMIT = 12;

function shuffle(pile, random) {
  for (let i = pile.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pile[i], pile[j]] = [pile[j], pile[i]];
  }
}

// 序盤から一服とブレンドの両方を試せる配札。初手は山札から取り除く。
function deal(id, random, first) {
  const deck = [...COMMON, ...LEADERS[id].extras];
  shuffle(deck, random);
  const take = matches => {
    const index = deck.findIndex(key => matches(CARDS[key]));
    if (index < 0) throw new Error("初手に必要なカードが足りません　" + id);
    return deck.splice(index, 1)[0];
  };
  const opener = first && id === "hajime"
    ? take(c => c.id === "minto")
    : take(c => c.kind === "staff" && c.cost === 2);
  const hand = [
    opener,
    take(c => c.kind === "blend" && c.cost === 1),
    take(c => c.kind === "staff" && c.cost === 2 && c.id !== opener),
    take(c => c.kind === "staff" && (first ? c.cost >= 3 : c.cost === 3)),
  ];
  const energy = first ? 2 : 3;
  return {
    id, hp: MAX_HP, maxHp: MAX_HP, energy, maxEnergy: energy, deck, hand,
    board: [null, null, null], suits: [], used: false,
  };
}

export function createMatch({ hero = "hajime", foe = "adam", seed = Math.random() * 2 ** 32, level = 1 } = {}) {
  let rng = seed >>> 0;
  const random = () => {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
    return rng / 2 ** 32;
  };
  const players = [
    deal(Object.hasOwn(LEADERS, hero) ? hero : "hajime", random, true),
    deal(Object.hasOwn(LEADERS, foe) ? foe : "adam", random, false),
  ];
  return { players, round: 1, turn: 0, uid: 0, winner: null, level: [0, 1, 2].includes(level) ? level : 1 };
}

const slots = [0, 1, 2];
const targets = [0, 1, 2, 3]; // 3 は相手リーダー
function playTargets(card, own, foe) {
  if (card.kind === "staff") return slots.filter(i => !own.board[i]);
  if (card.kind === "blend") return slots.filter(i => own.board[i]);
  if (card.id === "buyout") return [3];
  const enemy = slots.filter(i => foe.board[i]);
  return card.id === "ice_hose" ? enemy : [...enemy, 3];
}

export function moves(state) {
  if (state.winner !== null) return [];
  const own = state.players[state.turn], foe = state.players[1 - state.turn];
  const moves = [];
  own.hand.forEach((id, index) => {
    const card = CARDS[id];
    if (!card || card.cost > own.energy) return;
    for (const target of playTargets(card, own, foe)) moves.push({ type: "play", index, target });
  });
  const guards = slots.filter(i => foe.board[i]?.guard);
  own.board.forEach((unit, index) => {
    if (!unit?.ready) return;
    for (const target of guards.length ? guards : targets) {
      if (target === 3 || foe.board[target]) moves.push({ type: "serve", index, target });
    }
  });
  if (!own.used && own.suits.length === SUITS.length) moves.push({ type: "skill" });
  moves.push({ type: "end" });
  return moves;
}

function draw(p, count = 1, blendOnly = false) {
  while (count-- > 0 && p.hand.length < HAND_LIMIT && p.deck.length) {
    const i = blendOnly ? p.deck.findIndex(id => id === null || CARDS[id].kind === "blend") : 0;
    if (i < 0) return;
    p.hand.push(p.deck.splice(i, 1)[0]);
  }
}
function buff(unit, power, hp) {
  unit.power += power;
  unit.hp += hp;
  unit.maxHp += hp;
}
function heal(p, amount) {
  p.hp = Math.min(p.maxHp, p.hp + amount);
}

function enter(state, own, foe, card, target) {
  const { id, power, hp, tag } = card;
  const unit = { id, uid: ++state.uid, power, hp, maxHp: hp, ready: tag === "速攻", guard: tag === "守り", blends: [] };
  if (id === "ageha" && own.board.some(u => u && CARDS[u.id].suit === card.suit)) unit.power++;
  own.board[target] = unit;
  if (id === "hiyori") heal(own, 2);
  if (id === "rio") draw(own, 1, true);
  if (id === "adam") foe.hp -= 2;
  if (id === "mashiro" || id === "sumi") {
    for (const u of own.board) if (u && (id === "sumi" || u.blends.length)) buff(u, 0, 2);
  }
}

function blend(own, foe, card, unit) {
  unit.blends.push(card.id);
  if (unit.id === "hajime") unit.power++;
  const match = card.partner === unit.id;
  switch (card.id) {
    case "mint": buff(unit, 1, 1); if (match) draw(own); break;
    case "vanilla": buff(unit, match ? 2 : 0, 2); break;
    case "blueberry": buff(unit, 1, 0); draw(own, match ? 2 : 1); break;
    case "double_apple": buff(unit, 2, 1); if (match) foe.hp -= 2; break;
    case "peach": buff(unit, 2, 0); heal(own, match ? 4 : 2); break;
    case "cardamom": buff(unit, match ? 2 : 0, 3); unit.guard = true; break;
  }
}

function play(state, own, foe, { index, target }) {
  const card = CARDS[own.hand.splice(index, 1)[0]];
  own.energy -= card.cost;
  if (!own.suits.includes(card.suit)) own.suits.push(card.suit);
  if (card.kind === "staff") enter(state, own, foe, card, target);
  else if (card.kind === "blend") blend(own, foe, card, own.board[target]);
  else if (card.id === "buyout") { foe.hp--; draw(own, 2); }
  else if (target === 3) foe.hp -= 2;
  else foe.board[target].hp -= card.id === "ice_hose" ? 3 : 4;
}

function serve(own, foe, { index, target }) {
  const unit = own.board[index];
  unit.ready = false;
  if (unit.id === "naru") heal(own, 2);
  if (target === 3) foe.hp -= unit.power;
  else {
    const other = foe.board[target];
    other.hp -= unit.power;
    unit.hp -= other.power;
  }
}

function signature(own, foe) {
  own.used = true;
  switch (own.id) {
    case "hajime":
      draw(own, 2);
      own.energy = Math.min(own.maxEnergy, own.energy + 2);
      break;
    case "minto":
      foe.hp -= 2;
      for (const u of foe.board) if (u) u.hp -= 2;
      break;
    case "adam":
      foe.hp -= 5;
      break;
    case "naru":
      heal(own, 4);
      for (const u of own.board) if (u) buff(u, 0, 2);
      break;
  }
}

function advance(state, own, foe) {
  if (state.turn === 1 && state.round === ROUND_LIMIT) {
    state.winner = own.hp === foe.hp ? 2 : own.hp > foe.hp ? 1 : 0;
    return;
  }
  state.round += state.turn;
  state.turn = 1 - state.turn;
  // 先に場を作れる差を、後攻初回の炭1個とドローで補う。
  foe.maxEnergy = foe.energy = Math.min(MAX_ENERGY, Math.max(3, state.round + 1));
  for (const u of foe.board) if (u) u.ready = true;
  draw(foe);
}

function resolve(state, action) {
  const own = state.players[state.turn], foe = state.players[1 - state.turn];
  switch (action.type) {
    case "play": play(state, own, foe, action); break;
    case "serve": serve(own, foe, action); break;
    case "skill": signature(own, foe); break;
    case "end": advance(state, own, foe); return;
  }
  for (const p of state.players) {
    for (const i of slots) if (p.board[i]?.hp <= 0) p.board[i] = null;
  }
  if (foe.hp <= 0) { foe.hp = 0; state.winner = state.turn; }
}

export function act(state, action) {
  if (!action) return false;
  const legal = moves(state).find(m => m.type === action.type && m.index === action.index && m.target === action.target);
  if (!legal) return false;
  resolve(state, legal);
  return true;
}

// CPUは相手の手札と両者の山札を見ない。試し引きは枚数だけを反映し、引いた札を使わずに比較する。
export function simulate(state, action) {
  const players = state.players.map((p, i) => ({
    ...p,
    hand: i === state.turn ? p.hand.slice() : [],
    deck: Array(p.deck.length).fill(null),
    board: p.board.map(u => u && { ...u, blends: u.blends.slice() }),
    suits: p.suits.slice(),
  }));
  const next = { ...state, players };
  resolve(next, action);
  return next;
}

function boardValue(p) {
  let value = 0;
  for (const u of p.board) {
    if (u) value += u.power + .38 * u.hp + (u.guard ? .75 : 0) + (u.id === "naru" ? 1.2 : 0);
  }
  return value;
}
function evaluate(state, side) {
  if (state.winner !== null) return state.winner === 2 ? 0 : state.winner === side ? 1000 : -1000;
  const own = state.players[side], foe = state.players[1 - side];
  const hard = state.level === 2;
  let value = own.hp - foe.hp;
  value += boardValue(own) - boardValue(foe);
  value += own.hand.length * .7 + own.suits.length * .5 + (own.used ? 0 : 1.3);
  // 今すぐ出せる一服の価値。出す順による強化や、守りをどかして決められる手も読む。
  if (state.turn === side) {
    if (!foe.board.some(u => u?.guard)) {
      const ready = own.board.reduce((n, u) => n + (u?.ready ? u.power : 0), 0);
      value += ready * .75;
      if (hard && ready >= foe.hp) return 900 - foe.hp;
    }
    if (hard) value += Math.min(own.energy, own.hand.length * 2) * .3;
  }
  if (hard && !own.board.some(u => u?.guard)) {
    const danger = foe.board.reduce((n, u) => n + (u?.power || 0), 0);
    if (danger >= own.hp) value -= 35;
  }
  return value;
}

// 同じキャストの空席違いは効果が同じ。左端の空席一つだけを読む。
function plan(state, depth) {
  const options = [], played = new Set();
  for (const action of moves(state)) {
    if (action.type === "play") {
      const id = state.players[state.turn].hand[action.index];
      const key = CARDS[id].kind === "staff" ? id : id + action.target;
      if (played.has(key)) continue;
      played.add(key);
    }
    const next = simulate(state, action);
    const value = evaluate(next, state.turn);
    if (value === 1000) return { action, value };
    options.push({ action, next, value });
  }
  options.sort((a, b) => b.value - a.value);
  if (depth <= 1) return options[0];
  let best = options[0];
  for (const row of options.slice(0, 6)) {
    if (row.action.type !== "end") row.value = .1 * row.value + .9 * plan(row.next, depth - 1).value;
    if (row.value > best.value) best = row;
  }
  return best;
}

export function choose(state) {
  if (state.winner !== null) return null;
  if (state.level === 0) {
    // やさしい相手は今出せる一服を優先し、後は手札の左から順番に使う。
    const choices = moves(state);
    return choices.find(m => m.type === "serve" && m.target === 3) || choices[0];
  }
  return plan(state, state.level === 2 ? 3 : 1).action;
}
