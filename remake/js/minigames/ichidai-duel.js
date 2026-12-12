// 一台勝負。各席に専用の山札。熱と手札を次の一口へ持ち越し、全員の札を同時に開く。
// 画面、CPU、採点が同じ evaluate を使う。DOM・保存・時計には依存しない。
const SUITS = ["甘味", "清涼", "果実"];
const SKILLS = {
  exact: ["ぴたり+2", "熱が目標と同じなら、この一口に2点加える。", (p) => p.diff === 0 ? 2 : 0],
  near: ["差1で+2", "熱が目標より1だけ高いか低ければ、この一口に2点加える。", (p) => p.diff === 1 ? 2 : 0],
  solo: ["単独+1", "この札だけを出せば、この一口に1点加える。", (p) => p.count === 1 ? 1 : 0],
  pair: ["ペア+2", "ほかの札と一緒に出せば、この一口に2点加える。", (p) => p.count === 2 ? 2 : 0],
  chase: ["逆転+2", "この一口が始まるとき、首位より点が低ければ2点加える。", (p) => p.behind ? 2 : 0],
  scent: ["香り+1", "この札の香りが注文と同じなら、香りの2点に加えてもう1点。", (p, card) => card.suit === p.suit ? 1 : 0],
  after: ["次回+2", "次の一口に2点加える。最後の一口で出しても加点はない。", () => 0],
};
function card(id, name, delta, suit, effect) {
  const [skill, text] = SKILLS[effect];
  return Object.freeze({ id, name, delta, suit, skill, text, effect });
}
const catalog = [
  card("all_in", "渾身の一口", 2, "甘味", "exact"),
  card("heat_in", "熱入れ", 1, "甘味", "exact"),
  card("inner", "内寄せ", 1, "甘味", "pair"),
  card("venue_heat", "会場の熱気", 2, "甘味", "chase"),
  card("show_smoke", "見せ煙", 0, "甘味", "scent"),
  card("loosen", "葉ほぐし", -1, "甘味", "solo"),
  card("ash_tap", "灰落とし", -1, "甘味", "near"),
  card("reset", "仕切り直し", -2, "甘味", "after"),
  card("timer", "蒸らし", 0, "甘味", "after"),
  card("ice_hose", "冷却ホース", -2, "清涼", "exact"),
  card("heat_out", "熱逃がし", -1, "清涼", "exact"),
  card("outer", "外寄せ", -1, "清涼", "pair"),
  card("draft", "すきま風", -2, "清涼", "chase"),
  card("windguard", "風防", 0, "清涼", "scent"),
  card("fan", "火おこし", 1, "清涼", "solo"),
  card("breath", "ひと息", 1, "清涼", "after"),
  card("add_coal", "追い炭", 2, "清涼", "near"),
  card("diffuser", "泡の調律", 0, "清涼", "near"),
  card("hype", "実況の煽り", 2, "果実", "exact"),
  card("duel", "勝負の一服", 1, "果実", "chase"),
  card("buyout", "買い占め", 1, "果実", "pair"),
  card("blow", "ブロー", -1, "果実", "solo"),
  card("go_second", "後の先", -2, "果実", "near"),
  card("encore", "アンコール", 0, "果実", "after"),
  card("read", "先読み", 0, "果実", "exact"),
  card("tongs", "トング技", -1, "果実", "scent"),
];
export const CARDS = Object.freeze(Object.fromEntries(catalog.map((c) => [c.id, c])));

// 各18枚。上げる札7枚、下げる札7枚、熱を保つ札4枚を基本に、得意な手を変える。
export const DECKS = Object.freeze([
  { id: "s1", name: "はじめの一台", description: "1枚で点を取れる札が多く、熱を合わせやすい。", cards: [
    "heat_in", "all_in", "fan", "add_coal", "duel", "hype", "breath",
    "loosen", "ash_tap", "heat_out", "ice_hose", "blow", "tongs", "go_second",
    "show_smoke", "windguard", "diffuser", "encore",
  ] },
  { id: "s2", name: "香りの余韻", description: "次の一口に加点を残し、大事な場面で票を取る。", cards: [
    "heat_in", "inner", "venue_heat", "fan", "breath", "add_coal", "hype",
    "loosen", "reset", "ash_tap", "ice_hose", "outer", "blow", "go_second",
    "timer", "windguard", "encore", "read",
  ] },
  { id: "a", name: "重ねる香り", description: "注文の香りと2枚出しを重ねて高得点を狙う。", cards: [
    "inner", "venue_heat", "heat_in", "add_coal", "duel", "buyout", "hype",
    "reset", "loosen", "outer", "heat_out", "ice_hose", "go_second", "tongs",
    "show_smoke", "windguard", "diffuser", "read",
  ] },
  { id: "b", name: "強火の勝負", description: "熱を2ずつ動かす札をそろえ、大きな変化に強い。", cards: [
    "all_in", "venue_heat", "inner", "heat_in", "add_coal", "duel", "hype",
    "reset", "heat_out", "ice_hose", "draft", "outer", "go_second", "blow",
    "show_smoke", "windguard", "read", "encore",
  ] },
  { id: "c", name: "繊細な火加減", description: "小さな熱の変化を刻み、目標ぴったりを狙う。", cards: [
    "heat_in", "inner", "all_in", "fan", "breath", "duel", "buyout",
    "loosen", "ash_tap", "heat_out", "outer", "ice_hose", "blow", "tongs",
    "show_smoke", "timer", "diffuser", "read",
  ] },
  { id: "d", name: "逆転の一服", description: "追い上げに強い札と、ペアの加点で勝負を決める。", cards: [
    "inner", "venue_heat", "breath", "add_coal", "duel", "buyout", "hype",
    "reset", "loosen", "heat_out", "draft", "outer", "blow", "go_second",
    "timer", "windguard", "diffuser", "read",
  ] },
]);
const deckById = (id) => DECKS.find((d) => d.id === id);

export const TOURS = Object.freeze([
  { id: "practice", name: "練習試合", description: "熱4〜6。変化は1ずつで穏やか。" },
  { id: "crown", name: "SMOKE CROWN CUP", description: "熱3〜5。低い熱を保つ大会。" },
  { id: "open_cloud", name: "HAZE: OPEN CLOUD", description: "熱3〜7。次の注文まで見て調整。" },
  { id: "national", name: "HAZE: NATIONAL TOKYO", description: "熱5〜7。高い熱が続く大会。" },
  { id: "grand", name: "HAZE: GRAND SMOKE", description: "低温と高温が交互に来る大勝負。" },
]);

// シャッフルは開局時だけ。手札の交換や予測の回数が他の席の乱数を動かすことはない。
function randomSource(seed) {
  let state = seed >>> 0;
  return (n) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * n);
  };
}
function shuffle(cards, rand) {
  const pile = cards.slice();
  for (let i = pile.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [pile[i], pile[j]] = [pile[j], pile[i]];
  }
  return pile;
}
function orders(tour, rand) {
  if (tour === "intro") return [
    { heat: 5, suit: "果実", vote: 2 }, { heat: 6, suit: "甘味", vote: 2 }, { heat: 4, suit: "清涼", vote: 3 },
  ];
  const options = { practice: [4, 5, 6], crown: [3, 4, 5], national: [5, 6, 7], open_cloud: [3, 4, 5, 6, 7] };
  const out = [];
  let bag = [], prev = 5;
  const highFirst = rand(2);
  for (let i = 0; i < 7; i++) {
    if (!bag.length) bag = shuffle(SUITS, rand);
    if (bag.at(-1) === out.at(-1)?.suit) bag.reverse();
    const choices = tour === "grand" ? ((i + highFirst) % 2 ? [6, 7] : [3, 4])
      : options[tour].filter((h) => Math.abs(h - prev) <= (tour === "practice" ? 1 : 2));
    prev = choices[rand(choices.length)];
    out.push({ heat: prev, suit: bag.pop(), vote: i === 6 ? 3 : 2 });
  }
  return out;
}

// 補充は残りの山札の順。手札に上げる札と下げる札を残し、熱が大きく離れたら
// 目標へ2動く札を優先する。すでに持っている札を勝手に入れ替えることはない。
function draw(seat, target, index = seat.hand.length) {
  const held = seat.hand.map((id) => CARDS[id]);
  const direction = Math.sign(target.heat - seat.heat);
  const far = Math.abs(target.heat - seat.heat) >= 2 && !held.some((c) => c.delta === direction * 2);
  const need = !held.some((c) => c.delta > 0) ? 1 : !held.some((c) => c.delta < 0) ? -1 : 0;
  const singleSuit = held.length && held.every((c) => c.suit === held[0].suit);
  const priority = (card) => (need && Math.sign(card.delta) === need ? 4 : 0)
    + (singleSuit && card.suit !== held[0].suit ? 2 : 0)
    + (far && card.delta === direction * 2 ? 1 : 0);
  const at = seat.pile.reduce((best, id, i) => priority(CARDS[id]) > priority(CARDS[seat.pile[best]]) ? i : best, 0);
  const [card] = seat.pile.splice(at, 1);
  seat.hand.splice(index, 0, card);
}
function exchange(seat, index, target) {
  const [out] = seat.hand.splice(index, 1);
  seat.discard.push(out);
  draw(seat, target, index);
  seat.swaps--;
}
export function swapCard(game, index) {
  const me = game.seats[0];
  if (game.result || !me.swaps || !Number.isInteger(index) || !me.hand[index]) return false;
  exchange(me, index, game.targets[game.round]);
  return true;
}

function evaluate(heat, cards, target, behind, bonus, last) {
  const next = Math.max(1, Math.min(9, heat + cards.reduce((sum, c) => sum + c.delta, 0)));
  const diff = Math.abs(next - target.heat);
  const base = [5, 3, 1][diff] ?? 0;
  const aroma = cards.some((c) => c.suit === target.suit) ? 2 : 0;
  const context = { diff, count: cards.length, behind, suit: target.suit };
  const skill = cards.reduce((sum, c) => sum + SKILLS[c.effect][2](context, c), 0);
  const nextBonus = last ? 0 : cards.filter((c) => c.effect === "after").length * 2;
  return { heat: next, base, aroma, skill, bonus, points: base + aroma + skill + bonus, nextBonus };
}
const trailing = (game, seat) => game.seats.some((p) => p.score > seat.score);
export function preview(game, seat, indices) {
  if (typeof seat === "number") seat = game.seats[seat];
  if (game.result || !game.seats.includes(seat) || !Array.isArray(indices)
    || !(indices.length === 1 || (indices.length === 2 && seat.doubles > 0))
    || new Set(indices).size !== indices.length || ![...indices].every((i) => Number.isInteger(i) && seat.hand[i])) return null;
  return evaluate(seat.heat, indices.map((i) => CARDS[seat.hand[i]]), game.targets[game.round],
    trailing(game, seat), seat.bonus, game.round === game.targets.length - 1);
}

function choices(cards, doubles) {
  const options = [];
  for (let i = 0; i < cards.length; i++) {
    options.push([i]);
    if (doubles) for (let j = i + 1; j < cards.length; j++) options.push([i, j]);
  }
  return options;
}
// CPUに渡すのは自分の手札、点差の有無、今回と次の公開注文だけ。
// つよいCPUは、使った札を除いた手で次も狙えるかを比較する。補充の中身は知らない。
function plan(seat, level, behind, current, next, left) {
  const cards = seat.hand.map((id) => CARDS[id]);
  let best = null;
  for (const indices of choices(cards, seat.doubles && level > 0)) {
    const used = indices.map((i) => cards[i]);
    const r = evaluate(seat.heat, used, current, behind, seat.bonus, !next);
    const remaining = seat.doubles - (used.length - 1);
    let value = level === 0 ? r.base + r.aroma * 0.4 : r.points + r.nextBonus * (level === 2 ? 1 : 0.5);
    if (used.length > 1 && seat.doubles < left) value -= level === 2 ? 1.9 : 3.5;
    if (level === 2 && next) {
      const held = cards.filter((_, i) => !indices.includes(i));
      let follow = 0;
      for (const pick of choices(held, remaining)) {
        const f = evaluate(r.heat, pick.map((i) => held[i]), next, behind, 0, left === 2);
        const cost = pick.length === 2 && remaining < left - 1 ? 2 : 0;
        follow = Math.max(follow, f.points + f.nextBonus - cost);
      }
      value += 0.5 * follow;
    }
    if (!best || value > best.value) best = { value, indices, outcome: r };
  }
  return best;
}
function choose(game, p, level) {
  return plan(p, level, trailing(game, p), game.targets[game.round], game.targets[game.round + 1], game.targets.length - game.round);
}
export function autoPick(game) {
  return game.result ? [] : choose(game, game.seats[0], 2).indices;
}
// 勝負宣言は2口目から各席1回。先に宣言が出ている一口には重ねられない。
// 宣言者が負けても一票は倍。最高点が並んだときも宣言は使い切る。
export function canCall(game, seat = 0) {
  return !game.result && game.tournament !== "intro" && game.round > 0
    && game.targets[game.round].caller == null && game.seats[seat]?.called === false;
}
function declare(game, seat) {
  const target = game.targets[game.round];
  target.caller = seat;
  target.vote *= 2;
  game.seats[seat].called = true;
}
export function autoCall(game, seat, indices) {
  if (!canCall(game, seat)) return false;
  const move = preview(game, seat, indices);
  return !!move && move.points >= (game.round + 1 === game.targets.length ? 7 : 9);
}
function lockPlans(game) {
  game.hints = [null];
  for (let i = 1; i < game.seats.length; i++) {
    const p = game.seats[i];
    let move = choose(game, p, game.level);
    if (game.level === 2 && game.round > 0 && p.swaps && move.outcome.points + move.outcome.nextBonus - p.bonus <= 6) {
      // いまの候補を保ち、今回と次回に合わせにくい札だけを交換。
      const targets = game.targets.slice(game.round, game.round + 2);
      const spare = p.hand.map((id, i) => {
        const c = CARDS[id];
        const fit = Math.max(...targets.map((q) => evaluate(p.heat, [c], q, trailing(game, p), 0, false).points));
        return { i, fit };
      }).filter(({ i }) => !move.indices.includes(i)).sort((a, b) => a.fit - b.fit);
      exchange(p, spare[0].i, targets[0]);
      move = choose(game, p, game.level);
    }
    p.plan = move.indices;
    if (game.level > 0 && autoCall(game, i, p.plan)) declare(game, i);
    game.hints.push(CARDS[p.hand[p.plan[0]]].suit);
  }
}

export function createDuel({ seed = 1, kit = "s1", opponentKit, level = 1, players = 2, tournament = "practice" } = {}) {
  if (!deckById(kit)) kit = "s1";
  if (tournament !== "intro" && !TOURS.some((t) => t.id === tournament)) tournament = "practice";
  const intro = tournament === "intro";
  if (intro) { players = 2; level = 0; kit = "s1"; }
  const rand = randomSource(seed);
  const game = { round: 0, tournament, level: [0, 1, 2].includes(level) ? level : 1,
    targets: orders(tournament, rand), seats: [], history: [], result: null };
  const rivals = shuffle(DECKS.map((d) => d.id).filter((id) => id !== kit && id !== opponentKit), rand);
  if (deckById(opponentKit)) rivals.unshift(opponentKit);
  for (let i = 0; i < (players === 4 ? 4 : 2); i++) {
    const deck = deckById(i === 0 ? kit : rivals.shift());
    const p = { kit: deck.id, heat: 5, hand: [], pile: shuffle(deck.cards, rand), discard: [], doubles: 2, swaps: 2, called: false, score: 0, votes: 0, bonus: 0 };
    if (intro && !i) {
      p.hand = ["show_smoke", "heat_in", "ice_hose", "encore"];
      p.pile = p.pile.filter((id) => !p.hand.includes(id));
    }
    while (p.hand.length < 4) draw(p, game.targets[0]);
    if (!intro || i) p.hand = shuffle(p.hand, rand);
    game.seats.push(p);
  }
  lockPlans(game);
  return game;
}

export function resolveRound(game, indices, call = false) {
  const me = preview(game, 0, indices);
  if (!me || (call && !canCall(game))) return null;
  if (call) declare(game, 0);
  const target = game.targets[game.round];
  const rows = game.seats.map((p, i) => {
    const picks = i === 0 ? indices : p.plan;
    return { ...(i === 0 ? me : preview(game, p, picks)), cards: picks.map((j) => p.hand[j]), vote: 0 };
  });
  const top = Math.max(...rows.map((r) => r.points));
  const leaders = rows.filter((r) => r.points === top);
  if (leaders.length === 1) leaders[0].vote = target.vote;
  const next = game.targets[game.round + 1];
  for (const [i, p] of game.seats.entries()) {
    const row = rows[i];
    row.total = row.points + row.vote;
    p.score += row.total;
    row.score = p.score;
    if (row.vote) p.votes++;
    p.heat = row.heat;
    p.bonus = row.nextBonus;
    if (row.cards.length === 2) p.doubles--;
    for (const id of row.cards) {
      p.discard.push(id);
      p.hand.splice(p.hand.indexOf(id), 1);
    }
    while (next && p.hand.length < 4) draw(p, next);
  }
  const entry = { target, rows };
  game.history.push(entry);
  if (next) {
    game.round++;
    lockPlans(game);
  } else {
    const scores = game.seats.map((p) => p.score), high = Math.max(...scores);
    game.result = {
      scores, winner: scores.filter((s) => s === high).length === 1 ? scores.indexOf(high) : null,
      votes: game.seats.map((p) => p.votes), tournament: game.tournament, kit: game.seats[0].kit, level: game.level,
      rounds: game.targets.length, players: scores.length, rank: 1 + scores.filter((s) => s > scores[0]).length,
    };
  }
  return entry;
}
