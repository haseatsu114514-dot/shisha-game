import { feel, panelFor, supports, tasteCurve } from "./ichidai-panel.js";
// 一台勝負。熱は各自の台で管理し、act で札と一緒に確定する。勝敗は5組の合計点で決める。
import { CARDS, COMMON, LEADERS, SUITS, cardFamily, deckFor } from "./ichidai-cards.js";
export { CARDS, COMMON, LEADERS, SUITS };
export const ROUND_LIMIT = 5, HAND_LIMIT = 4;
const clamp = t => Math.min(7, Math.max(1, t));
const inside = (t, band) => band.lo <= t && t <= band.hi;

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

function deal(id, trick, random, initial) {
  const deck = shuffle(deckFor(id, trick), random);
  // 通常の初手には必ず本人の札を含め、残りは異なる3種。指定配札も同じ20枚から引く。
  const hand = (initial || [id]).map(key => {
    const i = deck.indexOf(key);
    if (i < 0) throw new Error("デッキにない初期札　" + key);
    return deck.splice(i, 1)[0];
  });
  while (hand.length < HAND_LIMIT) {
    const i = deck.findIndex(key => !hand.some(held => cardFamily(held) === cardFamily(key)));
    hand.push(deck.splice(i, 1)[0]);
  }
  if (!initial) shuffle(hand, random);
  return { id, hand, deck, heat: 4, total: 0, plays: [], score: 0 };
}

export function createMatch({ recipes, panel, tricks = [], hero = "hajime", foe = "adam", level = 1, seed = Math.random() * 2 ** 32 } = {}) {
  let rng = seed >>> 0;
  const random = n => {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
    return Math.floor(n * rng / 2 ** 32);
  };
  if (!Object.hasOwn(LEADERS, hero)) hero = "hajime";
  if (!Object.hasOwn(LEADERS, foe)) foe = "adam";
  const demo = rng === 5;
  const players = [
    deal(hero, tricks[0], random, demo && hero === "hajime" && ["minto", "mint", "double_apple", "hajime"]),
    deal(foe, tricks[1], random, demo && foe === "adam" && ["mint", "tsumugi", "adam", "peach"]),
  ];
  if (recipes) panel ??= panelFor(() => random(65536)/65536);
  if (recipes) players.forEach((p,i) => {
    p.recipe = recipes[i];
    p.supportPoints = 0;
    p.tastePoints = 0;
  });
  const requests = orders(random, demo);
  if (recipes) requests.forEach((order,i) => {
    order.judge = panel[i];
    order.opener = i % 2;
    order.taste = recipes.map(r => tasteCurve(order.judge,r.mix));
  });
  return {
    round: 1, turn: 0, players, orders: requests,
    level: [0, 1, 2].includes(level) ? level : 1, winner: null, review: null,
  };
}

// どの札も出せないときだけ、最も近い適温までつまみの可動域を延ばす。
// 距離が左右で等しい場合は両方の端を選べる。途中の目盛りではまだ札は出せない。
function range(heat, hand, step) {
  let lo = clamp(heat - step), hi = clamp(heat + step);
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

const limit = (player, first) => first && player.recipe?.support === "sumi" ? 2 : 1;
export function adjustLimit(g) {
  const player = g.players[g.turn];
  return limit(player, !player.plays.length);
}

export function heats(g) {
  if (g.review || g.winner !== null) return [];
  const { heat, hand } = g.players[g.turn];
  const { lo, hi } = range(heat, hand, adjustLimit(g));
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

export const blocksEcho = (card, opponentRecipe) => card.kind === "trick" && opponentRecipe?.support !== "samechan";
const landing = (heat, card) => clamp(heat + card.delta);

function rivalTarget(g) {
  const play = g.players[1-g.turn].plays[0];
  if (!play || blocksEcho(CARDS[play.id], g.players[g.turn].recipe)) return null;
  return play.after;
}

// 卓の印も実際の手札・つまみの範囲・上限下限を通して判定する。
export function echoTarget(g, index = null) {
  const p = g.players[g.turn];
  if (!p.recipe || p.plays.length !== 1 || g.review || g.winner !== null) return null;
  const target = rivalTarget(g);
  if (target === null) return null;
  const temps = heats(g);
  return p.hand.some((id,i) => (index === null || i === index)
    && temps.some(t => inside(t,CARDS[id]) && landing(t,CARDS[id]) === target)) ? target : null;
}

function score(order, heat, card, previous, recipe, target, side, from) {
  const after = landing(heat,card);
  const base = card.kind === "trick" ? 2 : 1;
  const suit = Number(card.suit === order.suit);
  const finish = (recipe ? 2 : 1) * Number(inside(after, order));
  const pair = pairing(CARDS[previous?.id], card);
  const result = { id:card.id, heat, after, base, suit, finish, pair, points: base + suit + finish + pair };
  if (recipe) {
    result.opening = Number(!previous && order.opener === side && recipe.mix.includes(card.leaf));
    result.echo = previous && after === target ? 2 : 0;
    result.taste = previous ? order.taste[side][after-1] : 0;
    result.draw = previous && feel(after) === order.judge.feel ? 2 : 0;
    result.support = previous?.support ? 0 : supports[recipe.support].score(result,card,previous,recipe.mix,from);
    result.points += result.opening + result.echo + result.support + result.taste + result.draw;
  }
  return result;
}

function evaluate(g, move, target) {
  const p = g.players[g.turn];
  const r = score(g.orders[g.round-1], move.heat, CARDS[p.hand[move.index]], p.plays[0],
    p.recipe, target, g.turn, p.heat);
  r.side = g.turn;
  r.from = p.heat;
  return r;
}

export function preview(g, move) {
  if (!move || !Number.isInteger(move.index) || !heats(g).includes(move.heat)) return null;
  const id = g.players[g.turn].hand[move.index];
  if (!id || !inside(move.heat, CARDS[id])) return null;
  return evaluate(g,move,rivalTarget(g));
}

// 手番ガイドと対戦後の振り返りの両方で、今の手札で確定できる得点だけを比較する。
export function rankedPreviews(g, heat) {
  return moves(g).map(m => ({ ...preview(g,m), index:m.index })).sort((a,b) =>
    b.points - a.points || Math.abs(a.heat-heat) - Math.abs(b.heat-heat));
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
  if (p.recipe) {
    p.supportPoints += report.support;
    p.tastePoints += report.taste;
  }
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
function forecast(g, move, report, target) {
  const own = g.players[g.turn];
  const sameOrder = own.plays.length === 0;
  const order = g.orders[sameOrder ? g.round - 1 : g.round];
  if (!order) return 0;
  const first = sameOrder ? report : undefined;
  const hand = own.hand.filter((_, i) => i !== move.index);
  const { lo, hi } = range(report.after, hand, limit(own,!sameOrder));
  let best = 0;
  for (const id of hand) {
    const card = CARDS[id];
    for (let t = lo; t <= hi; t++) {
      if (inside(t, card)) best = Math.max(best, score(order, t, card, first, own.recipe, target, g.turn, report.after).points);
    }
  }
  // 同じ注文ならペアを含む2枚の合計を最大化。次の注文は同点候補の選別に使う。
  return sameOrder ? best : best * .2;
}

// 強敵の後攻は、公開された相手の熱から各温度へ届く「札とつまみ」の組数を目安にする。
// 全札共通の早見表。通常の±1だけを数え、手札に依存する救済は予測しない。
const echoRoutes = Array.from({ length: 8 }, (_, heat) => {
  const count = Array(8).fill(0);
  for (const c of Object.values(CARDS)) {
    for (let t = Math.max(c.lo,heat-1); t <= Math.min(c.hi,heat+1); t++) count[landing(t,c)]++;
  }
  return count;
});

// 1枚目の着地を選ぶ際、相手が注文・吸い感・追熱をまとめて取れる熱を避ける。
// 相手の手札や次の補充は読まない。技で封じればリスクは消える。
function exposure(g, r) {
  const rival = g.players[1-g.turn];
  if (blocksEcho(CARDS[r.id], rival.recipe)) return 0;
  const o = g.orders[g.round-1];
  const fit = Number(inside(r.after,o)) + Number(feel(r.after) === o.judge.feel);
  if (g.level === 2 && rival.plays.length) {
    const reach = Math.min(1, echoRoutes[rival.heat][r.after] / 5);
    return reach * (.5 + .35*fit);
  }
  const close = Math.abs(r.after - rival.heat) <= 2;
  return .15 + .35*fit + (close ? .25 : 0);
}

export function choose(g, {ignoreEcho = false} = {}) {
  const target = ignoreEcho ? null : rivalTarget(g);
  const opening = g.players[g.turn].recipe && !g.players[g.turn].plays.length;
  const guard = !ignoreEcho && g.level > 0 && opening;
  // 標準は同じ組の初手だけ、僅差なら残り3枚での仕上げを考慮する。
  const lookahead = g.level === 2 ? 1 : g.level === 1 && opening ? .1 : 0;
  let best = null, value = -Infinity;
  for (const move of moves(g)) {
    const r = evaluate(g,move,target);
    const points = g.level === 0 ? r.suit : r.points;
    const future = lookahead ? lookahead * forecast(g, move, r, target) : 0;
    const total = points + future - (guard ? exposure(g,r) : 0) - Math.abs(r.from - move.heat) * .01;
    if (total > value) { value = total; best = move; }
  }
  return best;
}
