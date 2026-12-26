// 一台勝負。札を出す前の確認、各自の台の熱、5組の合計点を対戦と同じAPIで追う。
import assert from "node:assert/strict";
import {
  CARDS, SUITS, COMMON, LEADERS, createMatch, nextRound, heats, moves, preview, act, choose,
} from "../js/minigames/ichidai-blend.js";
import { cardFamily, deckFor, SWEET_TRICKS } from "../js/minigames/ichidai-cards.js";

const leaders = Object.keys(LEADERS);
const move = (index, heat) => ({ index, heat });
const ids = Object.keys(CARDS);
assert.equal(ids.length, 22);
assert.equal(ids.filter(id => CARDS[id].kind === "trick").length, 4);
for (const c of Object.values(CARDS)) {
  assert(c.name && c.title && SUITS.includes(c.suit));
  assert(c.lo >= 1 && c.lo <= c.hi && c.hi <= 7);
  if (c.id === "ice_mint") assert.deepEqual([c.lo, c.hi, c.delta, c.leaf], [5, 7, -3, "mint"]);
  else assert(Number.isInteger(c.delta) && Math.abs(c.delta) <= 2);
  if (c.kind === "blend") assert.equal(CARDS[c.partner].kind, "staff");
}
const decks = leaders.map(id => [...COMMON, ...LEADERS[id].extras].sort());
assert.deepEqual(leaders, ["hajime", "minto", "adam", "naru"]);
assert.deepEqual(SWEET_TRICKS, ["add_coal", "residual_heat"]);
assert.deepEqual(new Set(leaders.flatMap(id => SWEET_TRICKS.flatMap(t => deckFor(id,t)))), new Set(ids));
assert.equal(new Set(decks.map(deck => deck.join())).size, 4);
for (const [i, hero] of leaders.entries()) {
  const p = createMatch({ hero, seed: 100 }).players[0];
  assert.equal(decks[i].length, 20);
  assert.equal(new Set(p.hand).size, 4);
  assert(p.hand.includes(hero));
  assert.deepEqual([...p.hand, ...p.deck].sort(), decks[i]);
  const g = createMatch({ hero, seed: 100, tricks: ["residual_heat","add_coal"] });
  for (const [side, player] of g.players.entries()) {
    const deck = [...player.hand, ...player.deck];
    assert.equal(deck.length, 20);
    assert.equal(deck.filter(k => CARDS[k].kind === "trick").length, 3);
    assert.deepEqual(deck.filter(k => SWEET_TRICKS.includes(k)), [side ? "add_coal" : "residual_heat"]);
    assert.equal(deck.includes("ice_mint"), player.id === "minto");
  }
}

function reject(g, ...actions) {
  const before = structuredClone(g);
  for (const action of actions) {
    assert.equal(preview(g, action), null);
    assert.equal(act(g, action), null);
    assert.deepEqual(g, before);
  }
}

// 練習と同じ配札。熱を動かす見込みを何度試しても、出すまでは何も変わらない。
for (const level of [0, 1, 2]) {
  const g = createMatch({ seed: 5, level });
  const [me, other] = g.players;
  assert(!("heat" in g));
  assert(g.players.every(p => p.heat === 4 && !("stars" in p)));
  assert.deepEqual(me.hand, ["minto", "mint", "double_apple", "hajime"]);
  assert.deepEqual(g.orders[0], { suit: "清涼", lo: 2, hi: 3 });
  assert.equal(nextRound(g), false);
  assert.deepEqual(heats(g), [3, 4, 5]);
  reject(g, undefined, {}, move(-1, 4), move(4, 4), move("0", 4), move(0, 3.5), move(1, 4), move(2, 6));
  const first = { side: 0, id: "minto", from: 4, heat: 4, after: 3, base: 1, suit: 1, finish: 1, pair: 0, points: 3 };
  assert.deepEqual(preview(g, move(0, 4)), first);
  assert.equal(preview(g, move(0, 5)).points, 2);
  assert.equal(preview(g, move(1, 3)).points, 3);
  assert.deepEqual(g, createMatch({ seed: 5, level }));
  const drawn = me.deck[0];
  assert.deepEqual(act(g, move(0, 4)), first);
  assert.deepEqual(me.hand, [drawn, "mint", "double_apple", "hajime"]);
  assert.deepEqual([me.score, me.total, me.heat, other.heat, g.turn], [3, 3, 3, 4, 1]);
  const reply = act(g, choose(g));
  assert.deepEqual([reply.id, reply.from, reply.heat, reply.after, reply.points], ["mint", 4, 3, 2, 3]);
  assert.deepEqual([me.heat, other.heat], [3, 2]);
  assert.deepEqual(heats(g), [2, 3, 4]);
  const second = act(g, move(1, 3));
  assert.deepEqual([second.from, second.heat, second.after, second.pair, second.points], [3, 3, 2, 2, 5]);
  const last = act(g, choose(g));
  assert.deepEqual([last.id, last.from, last.heat, last.after, last.points], ["tsumugi", 2, 2, 3, 3]);
  assert.deepEqual([g.review.winner, me.score, other.score, g.winner], [0, 8, 6, null]);
  assert.deepEqual(me.plays, [first, second]);
  assert.deepEqual(moves(g), []);
  assert.deepEqual(heats(g), []);
  assert.equal(choose(g), null);
  reject(g, move(0, 3));
  assert(nextRound(g));
  assert.deepEqual([g.round, g.turn, me.heat, other.heat, g.review], [2, 1, 2, 3, null]);
  assert.deepEqual([me.score, other.score, me.total, other.total, me.plays, other.plays], [0, 0, 8, 6, [], []]);
}

function table(heat, hand) {
  const g = createMatch({ seed: 1 });
  g.players[0].hand = hand;
  g.players[0].heat = heat;
  return g;
}

// 通常の±1で使える札がないときだけ調整幅が延びる。途中の目盛り、最寄りより遠い適温は出せない。
{
  const cold = table(7, ["minto", "mint", "samechan", "tsumugi"]);
  assert.deepEqual(heats(cold), [5, 6, 7]);
  assert.deepEqual(moves(cold), [move(0, 5), move(3, 5)]);
  reject(cold, move(0, 6), move(0, 4), move(3, 4));
  const hot = table(1, ["sumi", "adam", "double_apple", "ice_hose"]);
  assert.deepEqual(heats(hot), [1, 2, 3]);
  reject(hot, move(3, 4), move(2, 6), move(1, 2));
  const legal = table(2, ["minto", "mint", "double_apple", "ice_hose"]);
  assert.deepEqual(heats(legal), [1, 2, 3]);
  reject(legal, move(3, 4));
  assert.equal(act(legal, move(1, 1)).after, 1);
  const upper = table(7, ["double_apple", "ice_hose", "mint", "vanilla"]);
  assert.deepEqual(heats(upper), [6, 7]);
  assert.equal(act(upper, move(0, 7)).after, 7);
}

// 相性は札の順番に関係なく＋2。通常のキャストとブレンドは＋1。技にはペアが付かない。
function pair(a, b, heatA, heatB) {
  const g = table(heatA, [a, b, "mint", "sumi"]);
  const first = act(g, move(0, heatA));
  g.players[1].hand = ["buyout", "buyout", "buyout", "buyout"];
  assert(act(g, move(0, 4)));
  const result = act(g, move(1, heatB));
  assert.equal(first.pair, 0);
  return result;
}
assert.equal(pair("mint", "minto", 3, 3).pair, 2);
assert.equal(pair("ice_mint", "minto", 6, 3).pair, 2);
assert.equal(pair("minto", "ice_mint", 5, 5).pair, 2);
assert.equal(pair("adam", "double_apple", 4, 6).pair, 2);
assert.equal(pair("naru", "vanilla", 4, 5).pair, 2);
assert.equal(pair("hajime", "vanilla", 4, 4).pair, 1);
assert.equal(pair("hajime", "naru", 4, 4).pair, 0);
assert.equal(pair("mint", "vanilla", 3, 3).pair, 0);
const trick = pair("naru", "ice_hose", 4, 5);
assert.deepEqual([trick.base, trick.pair, trick.after], [2, 0, 3]);

// 3組連勝でも終了せず、注文別の勝ち数に関係なく5組の合計点だけで判定する。
function finish(margins, winner) {
  const g = createMatch({ seed: 10 });
  const patterns = [["hajime", "hajime"], ["hajime", "blueberry"], ["buyout", "buyout"]];
  for (const [i, margin] of margins.entries()) {
    if (i) assert(nextRound(g));
    assert.equal(g.turn, i % 2);
    for (const [side, p] of g.players.entries()) {
      const difference = side ? -margin : margin;
      p.hand = [...patterns[Math.max(0, difference)], "vanilla", "naru"];
    }
    for (const index of [0, 0, 1, 1]) {
      assert.equal(g.winner, null);
      assert(act(g, move(index, 4)));
    }
    assert.equal(g.players[0].score - g.players[1].score, margin);
    assert.equal(g.review.winner, margin === 0 ? 2 : Number(margin < 0));
  }
  assert.equal(g.winner, winner);
  assert.equal(nextRound(g), false);
  reject(g, move(2, 4));
}
finish([1, 1, 1, -2, -2], 1);
finish([-1, -1, -1, 2, 2], 0);
finish([1, 1, -2, 0, 0], 2);
finish([1, -2, 0, 0, 0], 1);
finish([1, -1, 0, 0, 0], 2);

// 上級は同点の技よりも次に相性ペアを狙えるアダムを選ぶ。相手に冷却されても自分の熱は6。
{
  const g = table(4, ["buyout", "adam", "double_apple", "mint"]);
  g.orders[0] = { suit: "果実", lo: 6, hi: 7 };
  assert.deepEqual(choose(g), move(0, 4));
  g.level = 2;
  assert.deepEqual(choose(g), move(1, 4));
  assert.equal(act(g, choose(g)).after, 6);
  g.players[1].hand[0] = "ice_hose";
  assert.equal(act(g, move(0, 4)).after, 2);
  assert.deepEqual(choose(g), move(2, 6));
  assert.equal(act(g, choose(g)).points, 5);
}

// 相手の台の熱、手札、山札を入れ替え、熱が逆方向に動く手を打たせても自分の判断は変わらない。
for (const level of [0, 1, 2]) {
  const g = createMatch({ seed: 66, level });
  const before = structuredClone(g), pick = choose(g);
  assert.deepEqual(g, before);
  const changed = structuredClone(g);
  changed.players[0].deck.reverse();
  changed.players[1].deck.reverse();
  changed.players[1].hand = ["mint", "mint", "minto", "sumi"];
  changed.players[1].heat = 2;
  assert.deepEqual(choose(changed), pick, "相手の台や次のドローが違っても判断を変えない");
  changed.players[0].deck = [...g.players[0].deck];
  g.players[1].hand = ["adam", "sumi", "double_apple", "add_coal"];
  assert.deepEqual(act(changed, pick), act(g, pick));
  const own = structuredClone(g.players[0]);
  assert.equal(act(changed, move(0, 2)).after, 1);
  assert.equal(act(g, move(0, 5)).after, 7);
  assert.deepEqual(g.players[0], own);
  assert.deepEqual(changed.players[0], own);
  assert.deepEqual(moves(g), moves(changed));
  assert.deepEqual(choose(g), choose(changed));
}

let games = 0, rounds = 0;
for (const hero of leaders) for (const foe of leaders) for (const level of [0, 1, 2]) {
  for (let seed = 1; seed <= 10; seed++) {
    const g = createMatch({ hero, foe, level, seed });
    assert(g.players.every(p => new Set(p.hand.map(cardFamily)).size === 4));
    assert.equal(g.orders.length, 5);
    assert.equal(new Set(g.orders.map(o => o.suit + o.lo)).size, 5);
    assert(g.orders.every((o, i) => !i || (o.suit !== g.orders[i - 1].suit && o.lo !== g.orders[i - 1].lo)));
    assert.deepEqual(new Set(g.orders.map(o => o.suit)), new Set(SUITS));
    assert(g.orders.every(o => o.lo >= 1 && o.hi <= 7 && o.hi === o.lo + 1));
    const points = [0, 0], temps = [4, 4];
    while (g.winner === null) {
      const order = g.orders[g.round - 1];
      for (let i = 0; i < 4; i++) {
        const side = g.turn, p = g.players[side];
        assert.equal(side, (g.round - 1 + i) % 2);
        const suggestion = choose(g);
        assert(moves(g).some(m => m.index === suggestion.index && m.heat === suggestion.heat));
        const expected = preview(g, suggestion), r = act(g, suggestion);
        assert.deepEqual(r, expected);
        assert.equal(r.from, temps[side]);
        temps[side] = r.after;
        assert.deepEqual(g.players.map(player => player.heat), temps);
        assert(r.heat >= CARDS[r.id].lo && r.heat <= CARDS[r.id].hi);
        assert.equal(r.after, Math.max(1, Math.min(7, r.heat + CARDS[r.id].delta)));
        assert.equal(r.suit, Number(order.suit === CARDS[r.id].suit));
        assert.equal(r.finish, Number(order.lo <= r.after && r.after <= order.hi));
        assert.equal(r.points, r.base + r.suit + r.finish + r.pair);
        points[side] += r.points;
        assert.equal(p.total, points[side]);
        assert.equal(p.hand.length, 4);
        assert.equal(p.score, p.plays.reduce((sum, play) => sum + play.points, 0));
        assert.equal(Boolean(g.review), i === 3);
      }
      if (!nextRound(g)) assert.notEqual(g.winner, null);
    }
    assert.equal(g.round, 5);
    assert.equal(g.winner, points[0] === points[1] ? 2 : Number(points[0] < points[1]));
    rounds += g.round;
    games++;
  }
}
console.log(`ichidai_blend PASS: ${games}戦、平均 ${(rounds / games).toFixed(1)} 組`);
