// 一台勝負のキャスト対戦。画面・音声・セーブに触らず、対戦中と同じ API で確かめる。
import assert from "node:assert/strict";
import {
  CARDS, LEADERS, SUITS, MAX_HP, HAND_LIMIT, MAX_ENERGY, ROUND_LIMIT, createMatch, act, moves, choose, simulate,
} from "../js/minigames/ichidai-blend.js";

const play = (index, target) => ({ type: "play", index, target });
const serve = (index, target) => ({ type: "serve", index, target });
const skill = { type: "skill" }, end = { type: "end" };
function perform(g, ...actions) {
  for (const a of actions) assert(act(g, a), JSON.stringify(a));
}
function reject(g, ...actions) {
  const before = structuredClone(g);
  for (const a of actions) {
    assert.equal(act(g, a), false, JSON.stringify(a));
    assert.deepEqual(g, before);
  }
}
function table(hand, hero = "hajime") {
  const g = createMatch({ hero, seed: 5 });
  const [own, foe] = g.players;
  Object.assign(own, { hand, energy: MAX_ENERGY, maxEnergy: MAX_ENERGY });
  return { g, own, foe };
}
{
  const { g, own } = table(["minto", "mint"]);
  perform(g, play(0, 1));
  const before = structuredClone(g);
  const preview = simulate(g, play(0, 1));
  assert.deepEqual(g, before, "ブレンドの予告だけでは配合もドローも確定しない");
  perform(g, play(0, 1));
  assert.deepEqual(own.board, preview.players[0].board);
  assert.equal(own.hand.length, 1);
}
const leaders = Object.keys(LEADERS);
assert.deepEqual(leaders, ["hajime", "minto", "adam", "naru"]);
assert.equal(Object.values(CARDS).filter(c => c.kind === "staff").length, 11);
assert.equal(Object.keys(CARDS).length, 20);
for (const [id, c] of Object.entries(CARDS)) {
  assert.equal(c.id, id);
  assert(c.name && c.text && c.title && SUITS.includes(c.suit) && c.cost >= 1 && c.cost <= MAX_ENERGY);
  if (c.kind === "blend") assert.equal(CARDS[c.partner].kind, "staff");
}
const decks = leaders.map(hero => {
  const own = createMatch({ hero, seed: 12 }).players[0];
  const ids = [...own.deck, ...own.hand].sort();
  assert.equal(ids.length, 20);
  assert.deepEqual(new Set(ids.map(id => CARDS[id].suit)), new Set(SUITS));
  return ids;
});
assert.equal(new Set(decks.map(ids => ids.join())).size, 4);
assert.deepEqual(new Set(decks.flat()), new Set(Object.keys(CARDS)));

// 先攻は4枚、速攻はその場で1回だけ。後攻は初回に1枚引いて炭3。調合はもう一度の一服にはならない。
{
  const g = createMatch({ seed: 5 });
  const [own, foe] = g.players;
  assert.deepEqual(g, createMatch({ seed: 5 }));
  assert.deepEqual(own.hand, ["minto", "mint", "hajime", "mashiro"]);
  reject(g, undefined, {}, play(0, 3), play(0, -1), play(1, 1), play(3, 0), serve(1, 3), skill);
  perform(g, play(0, 1), serve(1, 3));
  assert.equal(own.energy, 0);
  assert.equal(foe.hp, MAX_HP - 2);
  reject(g, play(0, 1), serve(1, 3));
  perform(g, end);
  assert.deepEqual([g.round, g.turn, foe.energy, foe.hand.length], [1, 1, 3, 5]);
  perform(g, end);
  assert.deepEqual([g.round, g.turn, own.energy, own.hand.length], [2, 0, 3, 4]);
  reject(g, play(1, 1), play(0, 2));
  perform(g, serve(1, 3), play(0, 1), play(0, 2));
  assert.equal(own.hand.length, 3, "みんとにミントを混ぜ、1枚引いてからはじめを登場させる");
  assert.deepEqual([own.board[1].power, own.board[1].hp, own.board[1].blends], [3, 3, ["mint"]]);
  assert.deepEqual(own.suits, ["清涼", "果実"]);
  reject(g, serve(1, 3), serve(2, 3), skill);
}

// 守りがいる間は相手リーダーを選べない。技は素通りし、味比べは先に火持ちが尽きた側も反撃する。
{
  const { g, own, foe } = table(["minto", "tsumugi", "hiyori", "hajime"]);
  perform(g, play(0, 0), play(0, 1), play(0, 2));
  assert(!moves(g).some(a => a.type === "play"));
  perform(g, end);
  foe.hand = ["minto", "buyout", "ice_hose"];
  perform(g, play(0, 1));
  reject(g, serve(1, 3), serve(1, 2));
  perform(g, serve(1, 1));
  assert.equal(own.board[1].hp, 2);
  assert.equal(foe.board[1].hp, 1);
  perform(g, end, end, play(0, 3));
  assert.equal(own.hp, MAX_HP - 1);
  assert.equal(foe.hand.length, 4);
  perform(g, end, end);
  reject(g, play(0, 3));
  perform(g, play(0, 1), serve(1, 0));
  assert.equal(own.board[1], null);
  assert.equal(own.board[0], null);
  assert.equal(foe.board[1], null);
}

{
  const { g, own, foe } = table(["naru", "vanilla", "cardamom"]);
  own.hp = 10;
  perform(g, play(0, 0), play(0, 0), play(0, 0));
  assert.deepEqual([own.board[0].power, own.board[0].hp, own.board[0].guard], [5, 8, true]);
  perform(g, end, end, serve(0, 3));
  assert.deepEqual([own.hp, foe.hp], [12, 13]);
}
{
  const { g, own } = table(["rio", "blueberry", "ice_hose"]);
  own.deck = ["hajime", "mint", "adam"];
  perform(g, play(0, 0), play(0, 0));
  assert.deepEqual(own.hand, ["ice_hose", "mint", "hajime", "adam"]);
  assert.equal(own.board[0].power, 4);
}
{
  const { g, own } = table(["hajime", "ageha"]);
  perform(g, play(0, 0), play(0, 1), end, end);
  assert.equal(own.board[1].power, 4);
  own.hand = ["peach"];
  perform(g, play(0, 0));
  assert.equal(own.board[0].power, 5);
}
{
  const { g, own, foe } = table(["adam", "double_apple"]);
  perform(g, play(0, 2), end, end, play(0, 2));
  assert.deepEqual([own.board[2].power, own.board[2].hp, foe.hp], [7, 6, 14]);
}

{
  const { g, own } = table(["hiyori", "peach"]);
  own.hp = 8;
  perform(g, play(0, 1), play(0, 1));
  assert.deepEqual([own.hp, own.board[1].power], [14, 4]);
  perform(g, end, end, end, end);
  own.hand = ["mashiro"];
  perform(g, play(0, 2));
  assert.deepEqual([own.board[1].hp, own.board[2].hp], [4, 5]);
}
{
  const { g, own } = table(["sumi", "cardamom"]);
  perform(g, play(0, 2), end, end, play(0, 2));
  assert.deepEqual([own.board[2].power, own.board[2].hp, own.board[2].guard], [6, 10, true]);
}

// 3系統すべて使用後、各リーダーの奥義が一度だけ解禁される。
for (const id of leaders) {
  const { g, own, foe } = table(["hajime", "vanilla", "mint"], id);
  own.hp = 10;
  perform(g, play(0, 0), play(0, 0));
  reject(g, skill);
  perform(g, play(0, 0), end);
  foe.hand = ["minto"];
  perform(g, play(0, 0), end);
  own.energy = 0;
  perform(g, skill);
  assert.equal(own.used, true);
  if (id === "hajime") assert.deepEqual([own.hand.length, own.energy], [3, 2]);
  if (id === "naru") assert.deepEqual([own.hp, own.board[0].hp], [14, 8]);
  if (id === "adam") assert.equal(foe.hp, 13);
  if (id === "minto") assert.deepEqual([foe.hp, foe.board[0]], [16, null]);
  reject(g, skill);
}

// 手札上限、決着、最終ターン、つよいCPUの見えている範囲。
{
  const { g, own, foe } = table(["hajime", "add_coal"]);
  foe.hp = 2;
  const before = structuredClone(g);
  assert.deepEqual(choose(g), play(1, 3));
  assert.deepEqual(g, before);
  perform(g, play(1, 3));
  assert.deepEqual([g.winner, moves(g), choose(g)], [0, [], null]);
  reject(g, end, play(0, 1));
  assert.equal(own.hp, MAX_HP);
}
for (const result of [0, 1, 2]) {
  const g = createMatch({ seed: 4 });
  if (result !== 2) g.players[1 - result].hp--;
  for (let i = 0; i < ROUND_LIMIT * 2; i++) perform(g, end);
  assert.equal(g.winner, result);
  for (const p of g.players) {
    assert.equal(p.energy, MAX_ENERGY);
    assert.equal(p.hand.length, HAND_LIMIT);
    assert.equal(p.deck.length, 20 - HAND_LIMIT);
  }
}
{
  const g = createMatch({ seed: 5, level: 2 });
  perform(g, play(0, 0), serve(0, 3), end);
  const before = structuredClone(g);
  const decision = choose(g);
  assert.deepEqual(g, before);
  g.players[0].deck.reverse();
  g.players[0].hand = ["hajime", "vanilla"];
  g.players[1].deck.reverse();
  assert.deepEqual(choose(g), decision);
}

// 全対戦組み合わせで、判断と状態の更新を分けたまま最後まで対戦できる。
let matches = 0, rounds = 0;
for (const hero of leaders) for (const foe of leaders) for (const level of [0, 1, 2]) {
  for (let seed = 1; seed <= 5; seed++) {
    const g = createMatch({ hero, foe, level, seed });
    let count = 0;
    while (g.winner === null) {
      assert(++count < 200);
      const action = choose(g);
      perform(g, action);
      for (const p of g.players) {
        assert(p.energy >= 0 && p.energy <= p.maxEnergy && p.maxEnergy <= MAX_ENERGY);
        assert(p.hand.length <= HAND_LIMIT && p.board.length === 3 && p.hp >= 0 && p.hp <= MAX_HP);
        assert.equal(p.suits.length, new Set(p.suits).size);
        assert(p.board.every(u => u === null || u.hp > 0 && u.hp <= u.maxHp));
      }
    }
    assert([0, 1, 2].includes(g.winner));
    matches++;
    rounds += g.round;
  }
}
console.log(`ichidai_blend PASS: ${matches}戦、平均 ${(rounds / matches).toFixed(1)} ターン`);
