// node remake/test/rival_judging.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { BATTLE_ROSTER } from "../js/core/battle-roster.js";
import { DB } from "../js/core/data.js";
import { RIVALS, rivalPlan, judgeRivalBattle } from "../js/daily/rival-judging.js";

globalThis.document ||= { addEventListener() {} };
globalThis.window ||= {};
const { setState } = await import("../js/core/state.js");
const { computeShisha } = await import("../js/craft/score.js");
const { evaluateMix, mixFlavorIds } = await import("../js/craft/steps.js");
const { evaluateWater } = await import("../js/craft/water.js");
const { temperatureBands } = await import("../js/craft/temperature-model.js");
const { captureImpression } = await import("../js/craft/mix-impression.js");
for (const key of ["flavors", "equipment", "recipes"]) {
  DB[key] = JSON.parse(readFileSync(new URL(`../../data/${key}.json`, import.meta.url)))[key];
}
DB.flavorById = Object.fromEntries(DB.flavors.map(f => [f.id, f]));
DB.equipById = Object.fromEntries(DB.equipment.map(e => [e.id, e]));
const equip = { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" };
const s = setState({ chapter: 5, day: 2, weatherSeed: 1234, growth: { level: 99 }, flags: {}, owned: Object.values(equip), inventory: {} });

// 初期装備・手持ちの葉なし。狙い通りの操作なら、誰が来ても定番の葉で二票を取れること。
function bestCup(id) {
  const cs = {
    mode: "rehearsal", chapter: 5, practiceKind: "rival_battle", equip, mix: { [id]: 12 },
    water: .5, waterResult: evaluateWater(.5, 0), pack: "normal", place: "triangle", foilOptIn: true,
    holes: { score: 100, outerEven: 1, total: 24, outer: 12, middle: 12, holeSizes: { small: 24 } },
    heat: { score: 100, heatPower: 70, heatStability: 80, burnRisk: 30, aromaRetention: 70, picks: Array(3).fill("just") },
    steamSeconds: 360, steam: { score: 100, hits: 0 }, masteryAtStart: {}, pullDone: true,
  };
  assert(mixFlavorIds(cs).includes(id));
  cs.mixInfo = evaluateMix(cs);
  assert(cs.mixInfo.regOk);
  const temp = temperatureBands(cs).center;
  const serve = pulls => {
    const record = { temp, score: 100, pulls, inZone: true, optimal: true, over: false };
    record.impression = captureImpression(cs, record);
    return record;
  };
  cs.pull = serve(3);
  cs.careHistory = [serve(1), serve(1)];
  return [cs, computeShisha(cs)];
}
const cups = { sweet: bestCup("double_apple"), sour: bestCup("lemon"), cool: bestCup("mint") };
const before = structuredClone({ cups, s });
assert.deepEqual(Object.keys(RIVALS), BATTLE_ROSTER);
assert.equal(new Set(Object.values(RIVALS).map(r => r.style)).size, 13);
for (const invalid of ["shisha_9000", "nobody", "constructor"]) {
  assert.equal(rivalPlan(invalid, s), null);
  assert.equal(judgeRivalBattle(...cups.sweet, invalid, s), null);
}
assert.equal(rivalPlan("dr_charcoal", { chapter: 4 }), null);
assert.equal(RIVALS.dr_charcoal.specialty, "care");
for (const [region, venue] of [["home", "tonari"], ["tokyo", "mukai"], ["dubai", "dubai"]]) {
  const plan = rivalPlan("naru", { ...s, flags: { _ch2_region: region } });
  assert(plan.guests.every(g => g.id.startsWith(venue + "-")));
}
const art = new Set();
for (const who of BATTLE_ROSTER) {
  const plan = rivalPlan(who, s);
  assert.deepEqual(rivalPlan(who, { ...s, slot: 1 }), plan);
  const early = rivalPlan(who, { ...s, growth: { level: 5 } });
  assert.deepEqual(plan.guests, early.guests);
  assert(plan.skill > early.skill && plan.skill < 100);
  const pairs = new Set();
  for (let weatherSeed = 0; weatherSeed < 150 && pairs.size < 9; ++weatherSeed) {
    const draw = rivalPlan(who, { ...s, weatherSeed });
    assert.equal(new Set(draw.guests.map(g => g.id)).size, 3);
    const kinds = draw.guests.map(g => g.kind);
    assert(kinds.includes(RIVALS[who].specialty));
    if (pairs.has(kinds.join())) continue;
    pairs.add(kinds.join());
    const ballot = judgeRivalBattle(...cups[kinds[0]], who, s, draw);
    assert.equal(ballot.result, "win", `${who} / ${kinds}`);
    assert.equal(ballot.mine + ballot.rival, 3);
    assert.equal(ballot.advice, "");
    assert.equal(ballot.mine, ballot.judges.filter(j => j.winner === "hajime").length);
    for (const j of ballot.judges) {
      assert(j.line && j.preference && j.name);
      assert(j.mine >= 0 && j.mine <= 100 && j.rival >= 0 && j.rival <= 100);
      assert.equal(j.winner, j.mine >= j.rival ? "hajime" : who);
      assert.equal(j.reason === "tie", j.mine === j.rival);
    }
    for (const chapter of [3, 4, 5]) {
      for (const g of rivalPlan(who, { ...s, weatherSeed, chapter })?.guests || []) art.add(g.image);
    }
  }
  assert.equal(pairs.size, 9, who);
  const failed = judgeRivalBattle({ failed: "burnt" }, null, who, s);
  assert(failed.failed && failed.mine === 0 && failed.rival === 3 && failed.result === "lose");
  assert.match(failed.advice, /焦げ/);
  assert(failed.judges.every(j => j.winner === who && j.reason === "failed"));
}
// quick CI は画像を展開しない。手元にない常連の絵だけ、Git の登録パスと照合する。
assert.equal(art.size, 27);
const missing = [...art].filter(file => !existsSync(new URL(file)));
if (missing.length) {
  const root = new URL("../", import.meta.url);
  let files;
  try {
    files = execFileSync("git", ["ls-files", "--", "previews/portrait-stage/img/mob"], { cwd: root, encoding: "utf8" });
  } catch (error) {
    // sandbox が spawnSync を EPERM としても、終了済み git の出力が戻ることがある。
    if (error.code !== "EPERM" || !error.stdout) throw error;
    files = String(error.stdout);
  }
  const tracked = new Set(files.split("\n").filter(Boolean).map(rel => new URL(rel, root).href));
  for (const file of missing) assert(tracked.has(file), file);
}

// 同じ操作でも甘い香りが好きな常連の票は配合次第。投票はセーブや一台に書き込まない。
const firstVote = cup => judgeRivalBattle(...cup, "naru", s).judges[0];
assert.equal(firstVote(cups.sweet).winner, "hajime");
assert.equal(firstVote(cups.sour).winner, "naru");
assert.equal(firstVote(cups.sour).reason, "sweet");
// 同じ日の二票を落とす。差の小さいほうの好みで内容が切り替わる。
const [lemon, stats] = cups.sour;
const lessSmoke = smoke => judgeRivalBattle(lemon, { ...stats, smoke }, "naru", s);
const narrow = lessSmoke(49);
assert.equal(narrow.mine, 1);
assert.match(narrow.advice, /ダブルアップル/);
assert.match(lessSmoke(58).advice, /煙/);

// 出来94、煙の好み82で同点。判定には表示と同じ小数第1位を使う。
const score94 = { score: 94 };
const tied = judgeRivalBattle({ ...lemon, waterResult: score94, heat: score94, holes: score94,
  pull: score94, steam: score94, careHistory: [score94, score94] },
  { ...stats, craftQuality: 94, smoke: 65.6 }, "naru", s).judges[1];
assert.equal(tied.mine, 88);
assert.equal(tied.rival, 88);
assert.equal(tied.winner, "hajime");
assert.equal(tied.reason, "tie");
assert.deepEqual({ cups, s }, before);
console.log("PASS: 13 rival styles, 117 regular lineups, starter flavors at Lv99, failure, feedback and repeatability");
