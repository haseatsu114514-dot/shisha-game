import { appraise, panelFor } from "./ichidai-panel.js";
// 一台勝負。熱は各自の台で管理し、act で札と一緒に確定する。勝敗は5組の合計点で決める。
import { CARDS, COMMON, LEADERS, SUITS } from "./ichidai-cards.js";
export { CARDS, COMMON, LEADERS, SUITS };
export const ROUND_LIMIT = 5, HAND_LIMIT = 4;
const clamp = t => Math.min(7, Math.max(1, t));
const inside = (t, band) => band.lo <= t && t <= band.hi;
const deckFor = id => [...COMMON, ...LEADERS[id].extras];

function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function orders(random, demo) {
  // 3系統を最低1回ずつ。直前の系統・温度帯を避け、同じ注文は繰り返さない。
  const queue = [], pool = [...SUITS, ...SUITS];
  while (queue.length < ROUND_LIMIT) {
    const last = queue.at(-1);
    const choices = pool.filter(s => s !== last?.suit);
    const intro = demo && !last;
    const suit = intro ? "清涼" : choices[random(choices.length)];
    pool.splice(pool.indexOf(suit), 1);
    const start = { 清涼: 1, 甘味: 2, 果実: 3 }[suit];
    const bands = [start, start + 1, start + 2, start + 3]
      .filter(t => t !== last?.lo && !queue.some(o => o.suit === suit && o.lo === t));
    const lo = intro ? 2 : bands[random(bands.length)];
    queue.push({ suit, lo, hi: lo + 1 });
  }
  return queue;
}

function deal(id, random, initial) {
  const deck = shuffle(deckFor(id), random);
  // 通常の初手には必ず本人の札を含め、残りは異なる3種。指定配札も同じ20枚から引く。
  const hand = (initial || [id]).map(key => {
    const i = deck.indexOf(key);
    if (i < 0) throw new Error("デッキにない初期札　" + key);
    return deck.splice(i, 1)[0];
  });
  while (hand.length < HAND_LIMIT) {
    const i = deck.findIndex(key => !hand.includes(key));
    hand.push(deck.splice(i, 1)[0]);
  }
  if (!initial) shuffle(hand, random);
  return { id, hand, deck, heat: 4, total: 0, plays: [], score: 0 };
}

export function createMatch({ recipes, panel, hero = "hajime", foe = "adam", level = 1, seed = Math.random() * 2 ** 32 } = {}) {
  let rng = seed >>> 0;
  const random = n => {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
    return Math.floor(n * rng / 2 ** 32);
  };
  if (!Object.hasOwn(LEADERS, hero)) hero = "hajime";
  if (!Object.hasOwn(LEADERS, foe)) foe = "adam";
  const demo = rng === 5;
  const players = [
    deal(hero, random, demo && hero === "hajime" && ["minto", "mint", "double_apple", "hajime"]),
    deal(foe, random, demo && foe === "adam" && ["mint", "tsumugi", "adam", "peach"]),
  ];
  if (recipes) panel ??= panelFor(() => random(65536)/65536);
  if (recipes) players.forEach((p,i) => {
    p.recipe = recipes[i];
    p.supportPoints = 0;
  });
  return {
    round: 1, turn: 0, players, orders: orders(random, demo).map((o,i) => recipes ? {...o, judge:panel[i]} : o),
    level: [0, 1, 2].includes(level) ? level : 1, winner: null, review: null,
  };
}

// どの札も出せないときだけ、最も近い適温までつまみの可動域を延ばす。
// 距離が左右で等しい場合は両方の端を選べる。途中の目盛りではまだ札は出せない。
function range(heat, hand) {
  let lo = clamp(heat - 1), hi = clamp(heat + 1);
  let below = -Infinity, above = Infinity;
  for (const id of hand) {
    const c = CARDS[id];
    if (c.lo <= hi && c.hi >= lo) return { lo, hi };
    if (c.hi < lo) below = Math.max(below, c.hi);
    if (c.lo > hi) above = Math.min(above, c.lo);
  }
  if (heat - below <= above - heat) lo = below;
  if (heat - below >= above - heat) hi = above;
  return { lo, hi };
}

export function heats(g) {
  if (g.review || g.winner !== null) return [];
  const { heat, hand } = g.players[g.turn];
  const { lo, hi } = range(heat, hand);
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
}

export function moves(g) {
  const temps = heats(g);
  const options = [];
  g.players[g.turn].hand.forEach((id, index) => {
    for (const heat of temps) if (inside(heat, CARDS[id])) options.push({ index, heat });
  });
  return options;
}

function pairing(a, b) {
  if (!a || a.kind === b.kind || a.kind === "trick" || b.kind === "trick") return 0;
  return a.partner === b.id || b.partner === a.id ? 2 : 1;
}

function score(order, heat, card, previous, recipe, rivalHeat) {
  const first = CARDS[previous?.id];
  const after = clamp(heat + card.delta);
  const base = card.kind === "trick" ? 2 : 1;
  const suit = Number(card.suit === order.suit);
  const finish = (recipe ? 2 : 1) * Number(inside(after, order));
  const pair = pairing(first, card);
  const result = { after, base, suit, finish, pair, points: base + suit + finish + pair };
  if (recipe) {
    Object.assign(result, appraise(recipe, order.judge, after, card, previous));
    result.echo = Number(!!first && after === rivalHeat);
    result.points += result.echo + result.support + result.taste + result.draw;
  }
  return result;
}

export function preview(g, move) {
  if (!move || !Number.isInteger(move.index) || !heats(g).includes(move.heat)) return null;
  const p = g.players[g.turn], id = p.hand[move.index];
  if (!id || !inside(move.heat, CARDS[id])) return null;
  const result = score(g.orders[g.round - 1], move.heat, CARDS[id], p.plays[0], p.recipe, g.players[1-g.turn].plays[0]?.after);
  return { side: g.turn, id, from: p.heat, heat: move.heat, ...result };
}

const winner = (a, b) => a === b ? 2 : a > b ? 0 : 1;
export function act(g, move) {
  const report = preview(g, move);
  if (!report) return null;
  const p = g.players[g.turn];
  p.heat = report.after;
  p.hand[move.index] = p.deck.shift();
  p.plays.push(report);
  p.total += report.points;
  if (p.recipe) p.supportPoints += report.support;
  p.score += report.points;
  const [a, b] = g.players;
  if (a.plays.length + b.plays.length < 4) {
    g.turn = 1 - g.turn;
  } else {
    g.review = { winner: winner(a.score, b.score) };
    if (g.round === ROUND_LIMIT) g.winner = winner(a.total, b.total);
  }
  return report;
}

export function nextRound(g) {
  if (!g.review || g.winner !== null) return false;
  g.turn = g.round % 2;
  g.round++;
  g.review = null;
  for (const p of g.players) { p.plays = []; p.score = 0; }
  return true;
}

// 先読みには自分の残り3枚と自分の台の熱だけを使う。補充後の手札は次の手番で評価する。
function forecast(g, move, report) {
  const own = g.players[g.turn];
  const sameOrder = own.plays.length === 0;
  const order = g.orders[sameOrder ? g.round - 1 : g.round];
  if (!order) return 0;
  const first = sameOrder ? report : undefined;
  const hand = own.hand.filter((_, i) => i !== move.index);
  const { lo, hi } = range(report.after, hand);
  let best = 0;
  for (const id of hand) {
    const card = CARDS[id];
    for (let t = lo; t <= hi; t++) {
      if (inside(t, card)) best = Math.max(best, score(order, t, card, first, own.recipe, g.players[1-g.turn].plays[0]?.after).points);
    }
  }
  // 同じ注文ならペアを含む2枚の合計を最大化。次の注文は同点候補の選別に使う。
  return sameOrder ? best : best * .2;
}

export function choose(g) {
  let best = null, value = -Infinity;
  for (const move of moves(g)) {
    const r = preview(g, move);
    const points = g.level === 0 ? r.suit : r.points;
    const future = g.level === 2 ? forecast(g, move, r) : 0;
    const total = points + future - Math.abs(r.from - move.heat) * .01;
    if (total > value) { value = total; best = move; }
  }
  return best;
}
