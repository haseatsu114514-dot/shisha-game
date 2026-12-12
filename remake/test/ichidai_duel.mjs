// 縦画面版「一台勝負」。ブラウザや画像の読み込みなしで、実際のCPUと同じ手を打つ。
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { CARDS, DECKS, TOURS, createDuel, preview, resolveRound, swapCard, autoPick, autoCall, canCall } from "../js/minigames/ichidai-duel.js";

const suits = ["甘味", "清涼", "果実"];
const handOf = (p, picks) => picks.map((i) => p.hand[i]);
const snapshot = (g) => JSON.stringify(g);
const tactical = (hand, heat, goal, suit) => {
  const g = createDuel();
  Object.assign(g.seats[0], { hand, heat });
  Object.assign(g.targets[0], { heat: goal, suit });
  return g;
};

assert.equal(Object.keys(CARDS).length, 26);
for (const [id, card] of Object.entries(CARDS)) {
  assert.equal(card.id, id);
  assert(suits.includes(card.suit));
  assert(card.name && card.name.length <= 5 && card.skill && card.skill.length <= 6 && card.text);
  assert(existsSync(new URL(`../img/ui/ichidai/card/${id}.webp`, import.meta.url)), id);
}
assert.deepEqual(DECKS.map((d) => d.id), ["s1", "s2", "a", "b", "c", "d"]);
assert.equal(new Set(DECKS.map((d) => d.cards.slice().sort().join())).size, DECKS.length);
assert.deepEqual(new Set(DECKS.flatMap((d) => d.cards)), new Set(Object.keys(CARDS)));
for (const d of DECKS) {
  assert.equal(new Set(d.cards).size, 18);
  assert.deepEqual([-1, 0, 1].map((n) => d.cards.filter((id) => Math.sign(CARDS[id].delta) === n).length), [7, 4, 7]);
  assert.deepEqual(new Set(d.cards.map((id) => CARDS[id].suit)), new Set(suits));
}

// ぴたり、差1、差2、それ以上。熱は2枚の増減を合わせたあとに1〜9に収める。
{
  const g = tactical(["all_in", "heat_in", "show_smoke", "reset"], 5, 7, "甘味");
  assert.deepEqual(g.seats[0].hand.map((_, i) => preview(g, 0, [i]).base), [5, 3, 1, 0]);
  assert.deepEqual(preview(g, 0, [0, 2]), { heat: 7, base: 5, aroma: 2, skill: 3, bonus: 0, points: 10, nextBonus: 0 });
  assert.equal(preview(g, 0, [0, 1]).aroma, 2, "香りは2枚一致でも1度だけ");
  g.seats[0].heat = 9;
  assert.equal(preview(g, 0, [0]).heat, 9);
  assert.equal(preview(g, 0, [0, 3]).heat, 9);
  g.seats[0].heat = 1;
  assert.equal(preview(g, 0, [3]).heat, 1);
  assert.equal(preview(g, 0, [3, 0]).heat, 1);
}
{
  const g = tactical(["inner", "outer", "go_second", "blow"], 5, 4, "果実");
  assert.equal(preview(g, 0, [0]).skill, 0);
  assert.equal(preview(g, 0, [0, 1]).skill, 4);
  assert.equal(preview(g, 0, [2]).skill, 2);
  assert.equal(preview(g, 0, [3]).skill, 1);
  assert.equal(preview(g, 0, [2, 3]).skill, 0);
}
{
  const g = tactical(["duel", "timer", "encore", "heat_in"], 5, 5, "甘味");
  assert.equal(preview(g, 0, [0]).skill, 0);
  g.seats[1].score = 1;
  assert.equal(preview(g, 0, [0]).skill, 2);
  assert.equal(resolveRound(g, [1, 2]).rows[0].nextBonus, 4);
  assert.equal(resolveRound(g, [0]).rows[0].bonus, 4);
  assert.equal(g.seats[0].bonus, 0, "持ち越しは一口で消える");
  g.round = 6;
  g.seats[0].hand[0] = "timer";
  assert.equal(preview(g, 0, [0]).nextBonus, 0);
}

// 同点なら一票なし。4人で首位が並ぶ場合も同じ。点差は全員が出す前に判定する。
for (const players of [2, 4]) {
  const g = createDuel({ players });
  while (!g.result) {
    for (const p of g.seats) { p.hand[0] = "read"; p.plan = [0]; }
    const entry = resolveRound(g, [0]);
    assert(entry.rows.every((r) => r.vote === 0));
  }
  assert.equal(g.result.winner, null);
  assert.equal(g.result.rank, 1);
}

// 交換・選択ミス・予測で相手の札は動かない。捨てた札は引き直さない。
{
  const g = createDuel({ seed: 912, players: 4, level: 2 });
  const before = snapshot(g);
  for (const picks of [null, [], [0, 0], [2, 1, 3], [4], [-1], ["0"], [0.5], Array(1)]) {
    assert.equal(preview(g, 0, picks), null);
    assert.equal(resolveRound(g, picks), null);
  }
  assert(!swapCard(g, -1) && !swapCard(g, 4) && !swapCard(g, 0.1));
  autoPick(g);
  assert.equal(snapshot(g), before);
  const foes = snapshot(g.seats.slice(1)), hints = [...g.hints];
  const first = g.seats[0].hand.slice();
  for (let k = 0; k < 2; k++) {
    assert(swapCard(g, 0));
    assert(!first.includes(g.seats[0].hand[0]));
    assert.deepEqual(g.seats[0].hand.slice(1), first.slice(1));
    assert.equal(g.seats[0].doubles, 2);
  }
  assert.equal(swapCard(g, 0), false);
  assert.equal(snapshot(g.seats.slice(1)), foes);
  assert.deepEqual(g.hints, hints);
  assert.equal(g.round, 0);
  resolveRound(g, [0, 1]);
  resolveRound(g, [2, 3]);
  assert.equal(g.seats[0].doubles, 0);
  assert.equal(resolveRound(g, [1, 2]), null);
}

// 同じ5点でも、次の注文を見て、熱7に上げるか6に留めるかを変える。
// 未公開の目標・山札の順・相手の手札は判断に影響しない。
{
  const g = tactical(["duel", "blow", "add_coal", "ice_hose"], 5, 7, "果実");
  g.targets[1] = { heat: 5, suit: "清涼", vote: 2 };
  assert.equal(preview(g, 0, [0]).points, preview(g, 0, [2]).points);
  assert.deepEqual(autoPick(g), [2]);
  g.targets[1].heat = 3;
  assert.deepEqual(autoPick(g), [0]);
  g.targets[2].heat = 7;
  g.seats[0].pile.reverse();
  g.seats[1].hand = [];
  assert.deepEqual(autoPick(g), [0]);
}
{
  const g = createDuel({ seed: 5, tournament: "intro" });
  for (const id of ["encore", "heat_in", "ice_hose"]) {
    const row = resolveRound(g, [g.seats[0].hand.indexOf(id)]).rows[0];
    assert.equal(row.base, 5);
    assert.equal(row.aroma, 2);
  }
  assert.equal(g.result.rounds, 3);
  assert.equal(g.result.winner, 0);
}

// 勝負宣言を取り消せるのは確定前だけ。相手の一票も倍になり、同点でも回数を消費する。
for (const [card, rival, expected] of [["read", "blow", [4, 0]], ["blow", "read", [0, 4]], ["read", "read", [0, 0]]]) {
  const g = createDuel({ level: 0 });
  assert(!canCall(g));
  assert.equal(resolveRound(g, [0], true), null);
  resolveRound(g, [0]);
  assert(canCall(g));
  Object.assign(g.targets[1], { heat: 5, suit: "果実" });
  for (const [i, p] of g.seats.entries()) Object.assign(p, { hand: [i ? rival : card, "fan", "duel", "loosen"], heat: 5, plan: [0], bonus: 0 });
  const before = snapshot(g);
  assert.equal(resolveRound(g, [], true), null);
  assert.equal(snapshot(g), before);
  const result = resolveRound(g, [0], true);
  assert.deepEqual(result.rows.map((r) => r.vote), expected);
  assert.equal(result.target.caller, 0);
  assert(!canCall(g));
  assert.equal(resolveRound(g, [0], true), null);
}
{
  const g = createDuel({ tournament: "intro" });
  resolveRound(g, [0]);
  assert(!canCall(g));
}

// 先に相手が宣言したときは重ねられず、こちらの権利を残す。最終口の一票は倍で6点。
{
  const g = createDuel({ seed: 0, players: 4, level: 2 });
  resolveRound(g, [0]);
  assert(g.targets[1].caller > 0);
  const before = snapshot(g);
  assert.equal(resolveRound(g, [0], true), null);
  assert.equal(snapshot(g), before);
  while (g.round < 6) resolveRound(g, [0]);
  assert(canCall(g));
  const last = resolveRound(g, [0], true);
  assert.equal(last.target.vote, 6);
  const callers = g.history.map(h => h.target.caller).filter(i => i != null);
  assert.equal(new Set(callers).size, callers.length);
  assert.equal(callers.length, 4);
}

let games = 0;
const match = (config) => {
  const g = createDuel(config);
  assert.equal(g.targets.length, 7);
  assert.deepEqual(new Set(g.targets.map((t) => t.suit)), new Set(suits));
  assert(g.seats.every((p) => p.heat === 5 && p.swaps === 2 && p.doubles === 2));
  for (let turn = 0; turn < 7; turn++) {
    assert.equal(g.round, turn);
    const target = g.targets[turn];
    assert(target.heat >= 3 && target.heat <= 7);
    assert.equal(target.vote, (turn === 6 ? 3 : 2) * (target.caller == null ? 1 : 2));
    const options = g.seats.map((p, i) => {
      assert.equal(p.hand.length, 4);
      assert.deepEqual([...p.hand, ...p.pile, ...p.discard].sort(), DECKS.find((d) => d.id === p.kit).cards.slice().sort());
      if (!turn) {
        const cards = p.hand.map((id) => CARDS[id]);
        assert(cards.some((c) => c.delta > 0) && cards.some((c) => c.delta < 0));
        assert(new Set(cards.map((c) => c.suit)).size > 1);
      }
      const picks = i ? p.plan : autoPick(g);
      const ids = handOf(p, picks);
      if (i) assert.equal(g.hints[i], CARDS[ids[0]].suit);
      return { ...preview(g, p, picks), cards: ids, score: p.score };
    });
    const row = resolveRound(g, autoPick(g));
    const high = Math.max(...options.map((x) => x.points));
    const unique = options.filter((x) => x.points === high).length === 1;
    for (const [i, option] of options.entries()) {
      const vote = option.points === high && unique ? target.vote : 0;
      const total = vote + option.points;
      assert.deepEqual(row.rows[i], { ...option, vote, total, score: option.score + total });
      assert.equal(g.seats[i].heat, option.heat);
    }
  }
  assert.equal(g.history.length, 7);
  assert.deepEqual(g.result.scores, g.seats.map((p) => p.score));
  assert.deepEqual(g.result.votes, g.seats.map((p, i) => g.history.filter((h) => h.rows[i].vote).length));
  assert.equal(g.result.players, config.players);
  const end = snapshot(g);
  assert.equal(resolveRound(g, [0]), null);
  assert.equal(swapCard(g, 0), false);
  assert.deepEqual(autoPick(g), []);
  assert.equal(snapshot(g), end);
  games++;
  return g;
};
const opening = new Set();
for (const { id: kit } of DECKS) for (const { id: tournament } of TOURS) for (const players of [2, 4]) {
  const config = { kit, tournament, players, seed: games + 121, level: games % 3 };
  const g = match(config);
  assert.deepEqual(match(config), g);
  opening.add(g.history[0].rows[0].cards.join());
}
assert(opening.size > 12, "初手が毎回同じ札にならない");

// 同じシード・同じ対戦相手を使う。人の席は次を見て、交換なしで打つ。
const scores = [0, 0, 0], wins = [0, 0, 0];
for (let k = 0; k < 300; k++) {
  const kit = DECKS[k % DECKS.length].id, tournament = TOURS[k % TOURS.length].id;
  for (const level of [0, 1, 2]) {
    const g = createDuel({ seed: k * 7919 + 11, kit, opponentKit: kit, tournament, level });
    while (!g.result) {
      const picks = autoPick(g);
      resolveRound(g, picks, autoCall(g, 0, picks));
    }
    if (g.result.winner === 1) wins[level]++;
    scores[level] += g.result.scores[1];
    games++;
  }
}
assert(scores[0] < scores[1] && scores[1] < scores[2], `CPUの得点が強さに応じて伸びる ${scores}`);
assert(wins[0] < wins[1] && wins[1] < wins[2], `CPUの勝利数が強さに応じて伸びる ${wins}`);
console.log(`ichidai_duel PASS: ${games}局。CPUの勝ち数（各300局） ${wins.join(" / ")}`);
