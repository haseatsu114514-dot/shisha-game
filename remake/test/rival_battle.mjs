// ライバルとの1対1バトルの本体（Issue #5239）: 基準点・勝敗判定・勝利の記録。
// 実制作とVS演出はブラウザ側の話なので、ここでは判定と記録の純粋な部分だけを見る。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

globalThis.localStorage ||= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.window ||= globalThis;
globalThis.document ||= { addEventListener() {}, createElement: () => ({ style: {}, classList: { add() {}, remove() {} } }) };

const M = await import("../js/daily/rival-battle.js");
const { DB, useManifest } = await import("../js/core/data.js");
const { temperatureBands } = await import("../js/craft/temperature-model.js");

const atLevel = (level, chapter = 1) => ({ growth: { level }, chapter, flags: {} });
const craft = (score) => ({ holes: { score }, heat: { score }, careHistory: [{ score }, { score }] });

// 地図の一台勝負は、章の進行に合わせてはじめのレベルに連動。第1章のなる（最初に挑む相手）だけはDAY7の強さのまま（#5938）。
const { NARU_MATCH_BASELINE } = await import("../js/chapters/naru-match.js");
assert.equal(NARU_MATCH_BASELINE.total, 74);
for (const level of [1, 10, 20, 99]) assert.equal(M.rivalBaseline("naru", atLevel(level)), 74);
assert.equal(M.rivalBaseline("naru", atLevel(50, 5)), 93, "第5章のなるは、ほかの相手と同じ強さ");
assert.equal(Number(M.rivalBaseline("adam", atLevel(1)).toFixed(2)), 87.55);
assert.equal(M.rivalBaseline("adam", atLevel(10)), 92);
assert.equal(M.rivalBaseline("adam", atLevel(20)), 92.5);
assert.equal(M.rivalBaseline("dr_charcoal", atLevel(20, 2)), 91);
assert.equal(M.rivalBaseline("steve", atLevel(30, 3)), 92);
assert.equal(M.rivalBaseline("master_hookah", atLevel(40, 4)), 92);
assert.equal(M.rivalBaseline("sheikh", atLevel(50, 5)), 92);
for (const who of Object.keys(M.RIVAL_BATTLE_BASE)) {
  for (let chapter = who === "naru" ? 2 : 1; chapter <= 5; chapter++) {
    const points = Array.from({ length: 99 }, (_, i) => M.rivalBaseline(who, atLevel(i + 1, chapter)));
    assert(points[0] < points.at(-1) && points.at(-1) <= 94);
    assert(points.slice(1).every((p, i) => p >= points[i] && p <= points[i] + (i < 8 ? .55 : .05) + 1e-9));
  }
}
assert.equal(M.rivalBaseline("shisha_9000", atLevel(5)), null, "シーシャ9000は対象外");
assert.equal(M.rivalBaseline("nobody", atLevel(5)), null);
assert.equal(M.rivalBaseline("da_silva", atLevel(5, 4)), null, "太陽は審査員で、個人戦の相手ではない");
assert.equal(M.judgeRivalBattle(craft(100), { craftQuality: 100 }, "da_silva", atLevel(5, 4)), null);

// 章ごとの固定値ではなく、実際に使った葉の割合で調整する。装備や熟練で相手まで強くしない。
{
  const { flavors } = JSON.parse(readFileSync(new URL("../../data/flavors.json", import.meta.url)));
  DB.flavorById = Object.fromEntries(flavors.map(f => [f.id, f]));
  const s = atLevel(40, 4);
  const baseline = (mix, extra) => M.rivalBaseline("master_hookah", s, { mix, ...extra });
  assert.equal(baseline({ lemon: 8, mint: 4 }), 92);
  assert.equal(baseline({ double_apple: 12 }), 92);
  // #5774 廃止4品を除いたメーカー内順位。紅茶8g＋ミント4gの幅は0.997407…、92 − (7 × 2/3) ÷ 幅。
  const expected = { peach: 87.28, sakura: 86.25, black_tea: 87.32, chocolate: 87.36, afsahr_strawberry: 86.99 };
  for (const [id, target] of Object.entries(expected)) {
    const mix = { [id]: 8, mint: 4 };
    const points = baseline(mix);
    assert.ok(baseline({ [id]: 12 }) < points && points < baseline({ [id]: 4, mint: 8 }));
    assert.equal(Number(points.toFixed(2)), target, id);
    assert.equal(baseline(mix, { masteryAtStart: { [id]: 60, mint: 60 },
      equip: { bowl: "hagal_80beat", hms: "amaburst_hms" } }), points);
    const match = M.judgeRivalBattle({ ...craft(90), mix, pull: { temp: .56 } }, { craftQuality: 90 }, "master_hookah", s);
    assert.equal(match.baseline, points);
  }
}

// 工程の記録だけでも、好みを判定できる常連の一票で決まる。
assert.equal(M.judgeRivalBattle(craft(98), { craftQuality: 98 }, "naru", atLevel(5, 2)).result, "win");
const close = M.judgeRivalBattle({ ...craft(100), careHistory: [{ score: 74 }, { score: 74 }] },
  { craftQuality: 100 }, "naru", { ...atLevel(6, 2), weatherSeed: 2 });
assert.deepEqual(close.counts, { hajime: 0, rival: 1, abstain: 2 });
assert.equal(close.result, "lose");
assert.equal(M.judgeRivalBattle(craft(60), { craftQuality: 60 }, "naru", atLevel(5, 2)).result, "lose");
assert.equal(M.judgeRivalBattle({ failed: true }, null, "naru", atLevel(5, 2)).result, "lose", "崩れた一台は負け");
assert.equal(M.judgeRivalBattle(null, null, "naru", atLevel(5, 2)).result, "lose");
assert.equal(M.judgeRivalBattle(craft(90), { craftQuality: 90 }, "nobody", atLevel(5)), null);

// 記録用の総合点を持っていても、魂の一台の＋1は一台勝負の平均に一度だけ。
{
  const soul = { ...craft(77), mode: "rehearsal", total: 99, pullDone: true, mixInfo: { soulName: "夕風" } };
  const judge = (changes = {}, score = 77) => M.judgeRivalBattle({ ...soul, ...changes }, { craftQuality: score }, "naru", atLevel(20));
  assert.equal(judge().result, "win");
  assert.equal(judge().score, 78);
  assert.equal(judge(craft(100), 100).score, 100);
  for (const changes of [{ pullDone: false }, { pull: { failed: true } }, { mode: "tutorial" }]) assert.equal(judge(changes).score, 77);
  assert.equal(judge({ failed: "burnt" }).score, 0);
  const { judgeNaruMatch } = await import("../js/chapters/naru-match.js");
  assert.equal(judgeNaruMatch(soul, { craftQuality: 77 }).result, "win");
}

// 第1章のなる（#5938）: 工程の平均が78点以上なら必ず勝ち、70点以下なら必ず負け。好みは票の割れ方にだけ効く。
{
  const seen = new Set();
  for (let seed = 1; seed <= 40; seed++) for (const drawFeel of ["軽い", "普通", "重い", undefined]) for (const sweetness of [0, 3, 6]) {
    const s = { ...atLevel(1 + seed % 20), day: 7 + seed % 6, weatherSeed: seed };
    const at = score => M.judgeRivalBattle({ ...craft(score), pull: { score, impression: { sweetness, sourness: 6 - sweetness } } },
      { craftQuality: score, drawFeel, smoke: seed * 2, duration: 90 - seed }, "naru", s);
    for (const score of [78, 80, 90, 100]) {
      const match = at(score);
      assert.equal(match.result, "win");
      assert(match.counts.hajime >= 1 && match.counts.rival === 0 && !match.runoff, `${score}点で負けない`);
      seen.add(match.counts.hajime);
    }
    for (const score of [40, 60, 70]) {
      const match = at(score);
      assert.equal(match.result, "lose");
      assert(match.counts.rival >= 1 && match.counts.hajime === 0 && !match.runoff);
    }
    assert.deepEqual(at(74).counts, { hajime: 0, rival: 0, abstain: 3 });
    assert.equal(at(74).runoff, true, "互角は、地図の勝負と同じ決選で決める");
  }
  assert(seen.size > 1, "同じ勝ちでも、常連の好みで票の数が変わる");
}

// 第1章・盤なしでも、満点の工程と標準的な仕上がりで好みが中立な常連の票を取れる。
const early = M.judgeRivalBattle({ ...craft(100), pull: { impression: { sweetness: 5 } } },
  { craftQuality: 84, drawFeel: "普通" }, "naru", { ...atLevel(1), day: 8, weatherSeed: 1234 });
assert.equal(early.score, 96.8);
assert.deepEqual(early.counts, { hajime: 3, rival: 0, abstain: 0 });

// 出来が同じでも常連の好みで結論が変わる。毎回同じ3人で、第三者が見送っても加票しない。
{
  const { rivalPanel } = await import("../js/daily/rival-ballot.js");
  const { craftContext } = await import("../js/craft/context.js");
  assert.equal(craftContext({ practiceKind: "rival_battle" }).recipient, "常連の3人");
  assert.equal(craftContext({ practiceOrder: "naru_match" }).recipient, "スミさん");
  // 判定が「甘い香り・軽さ・一口目」の日の一口目は中立に固定する。
  const s = { ...atLevel(5, 2), day: 8, weatherSeed: 1243 };
  assert.deepEqual(rivalPanel("naru", s).map(g => g.kind), ["sweet", "light", "first"]);
  const base = M.rivalBaseline("naru", s);
  const run = (sweetness, drawFeel, gap = 0) => M.judgeRivalBattle({
    ...craft(base + gap), pull: { score: 82, impression: { sweetness } },
  }, { craftQuality: base + gap, drawFeel }, "naru", s);
  // 出来の差が4点なら、好みが中立の一口目も票を入れる。
  const win = run(6, "軽い", 4);
  assert.deepEqual(win.ballots.map(b => b.winner), ["hajime", "hajime", "hajime"]);
  assert.deepEqual(win.counts, { hajime: 3, rival: 0, abstain: 0 });
  assert.equal(win.result, "win");
  assert.equal(run(6, "軽い").result, "win");
  assert.equal(run(1, "重い").result, "lose");
  // 好みが極端に違っても出来の2点差で相手の票を見送りにできる。逆側にも同じ境界を適用。
  assert.equal(run(0, "普通", 1).ballots[0].winner, "naru");
  assert.equal(run(0, "普通", 2).ballots[0].winner, null);
  assert.equal(run(6, "軽い", -1).ballots[1].winner, "hajime");
  assert.equal(run(6, "軽い", -2).ballots[1].winner, null);
  // 1対0なら抽選なし。1対1と全員見送りは一度だけ決選し、個々の票と票数を変えない。
  const random = Math.random;
  try {
    for (const [roll, expected] of [[.4999, "win"], [.5, "lose"]]) {
      let draws = 0;
      Math.random = () => { draws++; return roll; };
      for (const [sweet, gap, hajime, rival, result] of [[6, 3, 1, 0, "win"], [1, 0, 0, 1, "lose"]]) {
        const lead = run(sweet, "普通", gap);
        assert.deepEqual(lead.counts, { hajime, rival, abstain: 2 });
        assert.equal(lead.runoff, false);
        assert.equal(lead.result, result);
      }
      assert.equal(draws, 0);
      const tied = run(1, "軽い");
      assert.deepEqual(tied.ballots.map(b => b.winner), ["naru", "hajime", null]);
      assert.deepEqual(tied.counts, { hajime: 1, rival: 1, abstain: 1 });
      assert.equal(tied.runoff, true);
      assert.equal(tied.result, expected);
      assert.equal(draws, 1);
      const abstained = run(4.5, "普通");
      assert.deepEqual(abstained.ballots.map(b => b.winner), [null, null, null]);
      assert.deepEqual(abstained.counts, { hajime: 0, rival: 0, abstain: 3 });
      assert.equal(abstained.runoff, true);
      assert.equal(abstained.result, expected);
      assert.equal(draws, 2);
    }
  } finally { Math.random = random; }
  assert.equal(M.judgeRivalBattle({ failed: true }, null, "naru", s).ballots, undefined);
  assert.equal(rivalPanel("da_silva", s), null);
  assert.equal(Object.keys(M.RIVAL_BATTLE_BASE).length, 12);
  for (const who of Object.keys(M.RIVAL_BATTLE_BASE)) {
    for (const [region, venue] of [["home", "tonari"], ["tokyo", "mukai"], ["dubai", "dubai"]]) {
      const here = { ...s, chapter: 5, flags: { _ch2_region: region } };
      const panel = rivalPanel(who, here);
      assert.equal(new Set(panel.map(b => b.id)).size, 3);
      assert(panel.every(b => b.id.startsWith(venue + "-") && b.name && b.preference));
      const { ballots } = M.judgeRivalBattle(craft(80), { craftQuality: 80 }, who, here);
      assert.deepEqual(ballots.map(v => v.id), panel.map(v => v.id));
    }
  }
}

// 勝利の記録。初勝利の章は保ち、同じ周回で勝利を二重に精算しない。
{
  const s = atLevel(5, 3);
  assert.equal(M.recordBattleWin(s, "volk"), true);
  assert.equal(s.flags._battle_wins.volk, true);
  assert.equal(s.flags._battle_chapter_wins.volk, 3);
  assert.equal(M.recordBattleWin(s, "volk"), false);
  s.chapter = 5;
  assert.equal(M.recordBattleWin(s, "volk"), false);
  assert.equal(s.flags._battle_chapter_wins.volk, 3);
  assert.equal(M.recordBattleWin(s, "steve"), true);
  assert.equal(M.recordBattleWin(s, "steve"), false);
  const core = await import("../js/core/state.js");
  core.setState({ ...core.newState(), ...s });
  const saved = structuredClone(core.state);
  assert.equal(await M.runRivalBattle("volk"), null, "地図以外から呼んでも勝利済みなら開始しない");
  assert.deepEqual(core.state, saved, "行動も報酬も変化しない");
  assert.equal(M.recordBattleWin(null, "volk"), false);
  assert.equal(M.recordBattleWin(s, ""), false);
  const before = structuredClone(s);
  assert.equal(M.recordBattleWin(s, "da_silva"), false);
  assert.deepEqual(s, before, "太陽の勝利記録を新たに作らず、他の相手の記録も変えない");
}

// 今回の配合と提供時の実温度だけを参照。調整や中断には出さず、制作・保存を変更しない。
{
  useManifest(JSON.parse(readFileSync(new URL("../data/manifest.json", import.meta.url), "utf8")));
  const faceStems = { kuraudo: "rei", ayatori: "saku", dr_charcoal: "dr_kemuri" };
  DB.flavorById = {
    mint: { short_name: "AH ミント" }, lemon: { short_name: "AH レモン" },
    rose: { name: "ローズ", category: "floral" }, jasmine: { name: "ジャスミン", category: "floral" },
  };
  const s = atLevel(5);
  const cs = { mode: "rehearsal", mix: { mint: 3, lemon: 9, rose: 0 }, pullDone: true };
  const before = structuredClone({ cs, s });
  const bands = temperatureBands(cs);
  const pull = temp => ({ ...cs, pull: { temp } });
  for (const who of Object.keys(M.RIVAL_BATTLE_BASE)) {
    assert.match(M.rivalBattleAside(who, "mix", cs, s), /レモン/);
    const mix = M.rivalBattleCoach(who, "mix", cs, s);
    const serve = M.rivalBattleCoach(who, "pull", pull(bands.center), s);
    assert.equal(mix.step, "pack");
    assert.equal(serve.step, "care");
    assert.equal(mix.face.split("?")[0], `img/ui/face_icons/new/face_${faceStems[who] || who}.webp`);
    assert.equal(serve.face, mix.face);
    assert.doesNotMatch(mix.text + serve.text, /[「」]/, "名前と括弧は添えない");
    assert.ok(serve.text.length <= 14, "炭の個数を聞く文に重ならない一行の長さ");
    assert.equal(M.rivalBattleCoach(who, "heat", cs, s), null);
    assert.equal(M.rivalBattleCoach(who, "pull", pull(.1), s), null);
    assert.equal(M.rivalBattleAside(who, "heat", cs, s), "");
    assert.equal(M.rivalBattleAside(who, "care1", pull(bands.center), s), "");
    for (const edge of bands.rainbow) assert.match(M.rivalBattleAside(who, "pull", pull(edge), s), /虹/);
    for (const edge of bands.nearRainbow) assert.match(M.rivalBattleAside(who, "pull", pull(edge), s), /金/);
    assert.equal(M.rivalBattleAside(who, "pull", pull(.1), s), "");
    assert.equal(M.rivalBattleAside(who, "pull", { ...pull(bands.center), failed: "burnt" }, s), "");
  }
  assert.deepEqual({ cs, s }, before);
  assert.equal(M.rivalBattleAside("naru", "mix", { ...cs, cancelled: true }, s), "");
  assert.equal(M.rivalBattleAside("naru", "mix", { mix: { missing: 12 } }, s), "");
  assert.equal(M.rivalBattleAside("naru", "pull", { ...pull(bands.center), pullDone: false }, s), "");

  // 技は覚えただけでは反応しない。実際にその一台で発動したときのみ。
  s.growth.nodes = ["M-S2", "M-B2", "M-W3", "M-W4", "M-S7"];
  const single = { mix: { mint: 0, lemon: 12 } };
  assert.doesNotMatch(M.rivalBattleAside("adam", "mix", single, s), /単体の美学/);
  assert.match(M.rivalBattleAside("adam", "mix", { ...single, singleStyle: true }, s), /単体の美学/);
  assert.doesNotMatch(M.rivalBattleAside("kuraudo", "mix", { mix: { rose: 6, jasmine: 6 } }, s), /花を重ね|紅炎/);
  const heated = { ...pull(bands.center), heat: { timings: [{}, {}, {}], manualJusts: 1 } };
  assert.doesNotMatch(M.rivalBattleAside("kuraudo", "pull", heated, atLevel(5)), /紅炎/);
  assert.doesNotMatch(M.rivalBattleAside("kuraudo", "pull", pull(bands.center), s), /紅炎/);
  assert.match(M.rivalBattleAside("kuraudo", "pull", heated, s), /紅炎/);
  assert.match(M.rivalBattleAside("kumicho", "pull", { ...pull(bands.center), steam: { zeroSteam: true } }, s), /蒸らしなし/);
  const dragon = pull(bands.center);
  dragon.dragonStreak = 3;
  assert.doesNotMatch(M.rivalBattleAside("master_hookah", "pull", dragon, s), /龍/);
  dragon.pull.dragonSmoke = true;
  assert.match(M.rivalBattleAside("master_hookah", "pull", dragon, s), /龍/);
  assert.equal(M.rivalBattleAside("master_hookah", "care1", dragon, s), "");
  const legacy = { version: 1, learned: true, recorded: true, hit: true, bonus: .6, temp: bands.center };
  const finish = { ...pull(bands.center), naruFinish: legacy };
  assert.doesNotMatch(M.rivalBattleAside("naru", "pull", finish, s), /焼き際/);
  assert.match(M.rivalBattleAside("naru", "pull", finish, s), /虹/);
  assert.match(M.rivalBattleAside("naru", "pull", pull(bands.nearRainbow[0]), s), /金/);
}

// 結果の場面: 店主6人には相手の声があり、その他は地の文だけ
{
  const naru = M.rivalBattleResultLines("naru", "win");
  assert.equal(naru[0].speaker, "naru");
  // ノートの話（約束）をする前に挑み直した時は、ノートに触れない。
  const said = (result, flags) => M.rivalBattleResultLines("naru", result, { flags }).map(line => line.text).join("");
  for (const result of ["win", "lose"]) assert.doesNotMatch(said(result, {}), /ノート|右側/);
  for (const result of ["win", "lose"]) assert.match(said(result, { _battle_promises: { naru: true } }), /右側/);
  const volk = M.rivalBattleResultLines("volk", "win");
  assert.equal(volk.length, 1);
  assert.equal(volk[0].speaker, undefined);
  assert.ok(M.rivalBattleResultLines("naru", "lose").length >= 1);
  assert.ok(M.rivalBattleResultLines("naru", "draw").length >= 1);
}

// あげはの呼称（#5591）: 交際中かつ初デート lover_ageha_lv1 読了時のみ呼び捨て、それ以外は「あげはさん」
{
  const innerOf = (s) => M.rivalBattleResultLines("ageha", "win", s).find((l) => l.speaker === "hajime").text;
  assert.ok(innerOf({ lovers: ["ageha"], loverEventsSeen: ["lover_ageha_lv1"] }).includes("あげはに勝てた"));
  assert.ok(innerOf({ lovers: ["ageha"], loverEventsSeen: [] }).includes("あげはさんに勝てた"), "初デート前は維持");
  assert.ok(innerOf({ lovers: [], loverEventsSeen: ["lover_ageha_lv1"] }).includes("あげはさんに勝てた"), "交際中でなければ維持");
  assert.ok(innerOf({}).includes("あげはさんに勝てた"));
  assert.ok(innerOf(null).includes("あげはさんに勝てた"));
}

console.log("rival battle: PASS (level-scaled baselines, votes + runoff, win recording, rival faces & lines, results)");
