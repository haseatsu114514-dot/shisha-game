// 一台勝負。熱は一台に一つ。つまみを動かしただけでは熱を変えず、act で札と一緒に確定する。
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
  return { id, hand, deck, stars: 0, total: 0, plays: [], score: 0 };
}

export function createMatch({ hero = "hajime", foe = "adam", level = 1, seed = Math.random() * 2 ** 32 } = {}) {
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
  return {
    heat: 4, round: 1, turn: 0, players, orders: orders(random, demo),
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
  const { lo, hi } = range(g.heat, g.players[g.turn].hand);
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

function score(order, heat, card, first) {
  const after = clamp(heat + card.delta);
  const base = card.kind === "trick" ? 2 : 1;
  const suit = Number(card.suit === order.suit);
  const finish = Number(inside(after, order));
  const pair = pairing(first, card);
  return { after, base, suit, finish, pair, points: base + suit + finish + pair };
}

export function preview(g, move) {
  if (!move || !Number.isInteger(move.index) || !heats(g).includes(move.heat)) return null;
  const p = g.players[g.turn], id = p.hand[move.index];
  if (!id || !inside(move.heat, CARDS[id])) return null;
  const result = score(g.orders[g.round - 1], move.heat, CARDS[id], CARDS[p.plays[0]?.id]);
  return { side: g.turn, id, from: g.heat, heat: move.heat, ...result };
}

const winner = (a, b) => a === b ? 2 : a > b ? 0 : 1;
export function act(g, move) {
  const report = preview(g, move);
  if (!report) return null;
  const p = g.players[g.turn];
  g.heat = report.after;
  p.hand[move.index] = p.deck.shift();
  p.plays.push(report);
  p.total += report.points;
  p.score += report.points;
  const [a, b] = g.players;
  if (a.plays.length + b.plays.length < 4) {
    g.turn = 1 - g.turn;
  } else {
    const best = winner(a.score, b.score);
    if (best !== 2) g.players[best].stars++;
    g.review = { winner: best };
    if (a.stars === 3 || b.stars === 3 || g.round === ROUND_LIMIT) {
      g.winner = a.stars === b.stars ? winner(a.total, b.total) : winner(a.stars, b.stars);
    }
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

// CPUが先読みで使えるのは、残した3枚と公開されている注文・リーダー別の配分だけ。
// 補充札の中身や相手の手札を読まず、実際に受け取った熱で毎手考え直す。
function bestHeld(hand, heat, order, first) {
  let best = 0;
  for (const id of hand) {
    const card = CARDS[id];
    for (let t = clamp(heat - 1); t <= clamp(heat + 1); t++) {
      if (inside(t, card)) best = Math.max(best, score(order, t, card, first).points);
    }
  }
  return best;
}

function forecast(g, move, report) {
  const own = g.players[g.turn], other = g.players[1 - g.turn];
  const held = own.hand.filter((_, i) => i !== move.index);
  const order = g.orders[g.round - 1], next = g.orders[g.round];
  // 4手目の熱はそのまま自分が先攻となる次の注文へ持ち越す。
  if (other.plays.length === 2) return next ? bestHeld(held, report.after, next) * .2 : 0;
  let sum = 0, weight = 0;
  for (const id of deckFor(other.id)) {
    const card = CARDS[id];
    let reply = null;
    for (let t = clamp(report.after - 1); t <= clamp(report.after + 1); t++) {
      if (!inside(t, card)) continue;
      const guess = score(order, t, card, CARDS[other.plays[0]?.id]);
      if (!reply || guess.points > reply.points) reply = guess;
    }
    if (!reply) continue;
    const follow = own.plays.length ? 0 : bestHeld(held, reply.after, order, CARDS[report.id]);
    // 高い香点を取れる返しを重く見る。
    const w = reply.points ** 2;
    sum += (follow - reply.points) * w;
    weight += w;
  }
  return weight ? sum / weight : 0;
}

export function choose(g) {
  let best = null, value = -Infinity;
  for (const move of moves(g)) {
    const r = preview(g, move);
    const points = g.level === 0 ? r.suit : r.points;
    const future = g.level === 2 ? forecast(g, move, r) : 0;
    const total = points + future - Math.abs(g.heat - move.heat) * .01;
    if (total > value) { value = total; best = move; }
  }
  return best;
}
