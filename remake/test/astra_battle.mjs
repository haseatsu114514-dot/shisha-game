// node remake/test/astra_battle.mjs
// 同じ一台を4回審査したあと、投票記録を崩さずに常連の一台勝負で再評価できる。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.document = { addEventListener() {} };
globalThis.window = {};

const { DB } = await import("../js/core/data.js");
const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const index = array => Object.fromEntries(array.map(row => [row.id, row]));
DB.flavorById = index(read("../../data/flavors.json").flavors);
DB.equipById = index(read("../../data/equipment.json").equipment);
DB.broadcast = read("../data/broadcast.json");
const { newGame } = await import("../js/core/state.js");
newGame(null);
const { createTournament, CH1_JUDGES } = await import("../js/astra/tournament-model.js");
const { sampleEntry } = await import("../js/astra/tournament-sample.js");
const { RIVALS, REGULARS, duelResult } = await import("../js/astra/duel-model.js");
const { cs, afterPull, afterCare } = sampleEntry();
const before = structuredClone(cs);
const sum = numbers => numbers.reduce((a, b) => a + b, 0);

for (const weatherSeed of [0, 1, 4, 16]) {
  const match = createTournament({ weatherSeed });
  assert.equal(match.cast({ failed: "burnt" }), null);
  for (const moment of [afterPull, afterPull, afterCare, cs]) {
    const { rows, judges } = match.cast(moment);
    assert.equal(rows.length, 4);
    for (const row of rows) {
      assert.equal(row.delta, sum(judges.map(j => j.points[row.id])));
      assert.equal(row.points, sum(Object.values(row.votes)) + 1);
    }
    for (const j of judges) {
      assert.equal(j.spent, sum(Object.values(j.points)));
      assert(j.line && Object.values(j.scores).every(Number.isFinite));
    }
  }
  const { rows, rank, lastPoint } = match.result;
  assert.equal(sum(match.rounds[3].rows.map(r => r.points)), 33);
  assert.equal(sum(rows.map(r => r.points)), 34);
  assert.equal(rows.find(r => r.delta === 1).id, lastPoint);
  assert.equal(rows[rank - 1].id, "hajime");
  for (const id of CH1_JUDGES) assert.equal(sum(rows.map(r => r.votes[id])), 10);
  assert.equal(match.cast(cs), null);
}

assert.equal(REGULARS.length, 3);
for (const { id } of RIVALS) {
  const duel = duelResult(cs, id);
  assert.equal(duel.mine + duel.rival, 3);
  assert.equal(duel.winner, duel.mine >= 2 ? "hajime" : id);
  assert.equal(duel.mine, duel.judges.filter(j => j.mine >= j.rival).length);
  for (const j of duel.judges) {
    assert.equal(j.winner, j.mine >= j.rival ? "hajime" : id);
    assert(j.line && j.preference && j.image.endsWith(".webp"));
  }
  assert.equal(duelResult({ ...cs, failed: "leaf" }, id), null);
}
assert.deepEqual(cs, before);
console.log("PASS: #5193 tournament rounds, final point, guest votes and replay");
