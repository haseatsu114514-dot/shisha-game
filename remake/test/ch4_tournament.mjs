import assert from "node:assert/strict";
import fs from "node:fs";
import { newState, setState, saveToSlot, loadFromSlot } from "../js/core/state.js";
import { DB } from "../js/core/data.js";
import { advanceToChapterFour, CH4_PROLOGUE, completeChapterFourScene, chapterFourTournamentOutcome,
  chapterFourAfterDefeat, CH4_PRIZE } from "../js/chapters/ch4-progress.js";
import { chapterFourResultScript } from "../js/chapters/ch4-morning.js";
import { chapterFourMatch, startChapterFourCraft as startCurrentChapterFourCraft, beginChapterFourStep, finishChapterFourStep,
  recoverChapterFourStep, resetChapterFourCraft, CH4_JUDGES, CH4_CONTESTANTS, CH4_RIVAL_CURVE, chapterFourJudges, chapterFourStandings,
  CH4_RULES_VERSION, CH4_SPEND, CH4_LEGACY_SPEND, CH4_LEGACY_RIVAL_CURVE, CH4_V3_RIVAL_CURVE, chapterFourVoteSteps, chapterFourQuality, chapterFourRetryContext } from "../js/chapters/ch4-tournament-state.js";
import { formatForChapter } from "../js/craft/tournament-format.js";
import { liftRivalScore, setRivalScoreObserver } from "../js/core/ngplus-difficulty.js";
// Shared score/served-eval imports browser audio; only its visibility observer runs at module load.
globalThis.document = { addEventListener() {} };
const { finalize, computeShisha } = await import("../js/craft/score.js");
const { regulationFor } = await import("../js/craft/steps.js");
const { chapterFourReviewLines, chapterFourCraftAdvice, chapterFourFinalDialogue, chapterFourDefeatDialogue, chapterFourCustomerLines, chapterFourPlanTaste } = await import("../js/chapters/ch4-verdict.js");
const { temperatureBands } = await import("../js/craft/temperature-model.js");
delete globalThis.document;
// 新しい一台は最終評価だけで決める（FVO03）。途中の票を入れる規則は、FVO03より前に始めた試合の保存がそのまま使う。
// この検査の多くは途中の票の規則を見るので、始めた試合を旧規則へ戻す（最終評価だけの試合は下の FVO03 の節で見る）。
function startChapterFourCraft(value, cs) {
  const p = startCurrentChapterFourCraft(value, cs);
  if (p && p.finalOnly) { delete p.finalOnly; p.comparisonBallot = true; }
  return p;
}
const read = file => JSON.parse(fs.readFileSync(new URL(`../../data/${file}.json`, import.meta.url)));
DB.flavorById = Object.fromEntries(read("flavors").flavors.map(row => [row.id, row]));
DB.equipById = Object.fromEntries(read("equipment").equipment.map(row => [row.id, row]));
const chapterFourDialogues = read("dialogue/ch4_main").dialogues;
const finalScene = chapterFourDialogues.find(row => row.dialogue_id === "ch4_final");
function entry() {
  const value = newState();
  Object.assign(value, { chapter: 3, phase: "cleared", day: 45, weatherSeed: 0 });
  value.flags._ch3_cleared = true;
  advanceToChapterFour(value);
  delete value.flags._ch4.routeVersion; // 旧行程（ドバイ5日）
  Object.assign(value.flags._ch4, { part: "tournament", day: 5, stage: CH4_PROLOGUE.length });
  value.phase = "tournament";
  value.flags._ch4_strategy = "sakura";
  completeChapterFourScene(value, "ch4_tournament_start");
  setState(value);
  return value;
}
const craft = (score = 96) => ({ chapter: 4, mode: "tournament", mix: { sakura: 12 }, equip: {},
  mixInfo: { total: 12, score, intensity: 5 }, pack: "normal", place: "triangle", steamSeconds: 480,
  holes: { score, outerEven: 1, total: 24, minimumComplete: true, innerExcess: 0 },
  heat: { score, heatPower: 85, heatStability: 100, burnRisk: 0, aromaRetention: 100 },
  steam: { score }, pull: { score, temp: .42, pulls: 2 }, pullDone: true,
  careHistory: [{ score, temp: .42, coals: 1 }, { score, temp: .42, coals: 2 }],
  stats: { craftQuality: score }, servedQuality: score, total: 0 });
// 入場の読了と制作開始は別の保存地点。票は指定工程の確定時だけ増える。
{
  const value = entry();
  delete value.flags._ch4.read.ch4_tournament_start;
  assert.equal(startChapterFourCraft(value, craft()), false);
  assert.equal(chapterFourMatch(value).craft, null);
  assert.equal(completeChapterFourScene(value, "ch4_tournament_start"), true);
  assert.deepEqual(chapterFourVoteSteps(craft()), [8, 9, 10, 11]);
  assert.deepEqual(chapterFourVoteSteps({ tournamentFormat: formatForChapter(4) }), [8, 9, 10, 12]);
  startChapterFourCraft(value, craft());
  for (let step = 1; step <= 11; step++) {
    beginChapterFourStep(value);
    const cs = craft();
    if (step === 11) finalize(cs);
    const p = finishChapterFourStep(value, cs);
    assert.equal(p.voted, chapterFourVoteSteps(p.craft).filter(boundary => boundary <= step).length);
    assert.equal(!!p.result, step === 11);
  }
}
// 3回目の失速を見落とさず、調整の配点を増やしすぎない。旧規定の後半の点は2・3回目で分ける。
{
  const cs = { ...craft(), tournamentFormat: formatForChapter(4) };
  cs.careHistory.push({ score: 96, temp: .54 });
  const quality = bowl => chapterFourQuality(bowl, 3);
  assert.equal(quality(cs), quality(craft()));
  cs.careHistory[2].score = 16;
  assert(quality(cs) < quality(craft()));
  const sameAverage = craft();
  sameAverage.careHistory[1].score = 56;
  assert.equal(quality(cs), quality(sameAverage));
  cs.careHistory.pop();
  assert.throws(() => quality(cs), /調整成績/);
  const before = chapterFourCustomerLines(cs, 3);
  cs.careHistory[1].temp = .1;
  assert.notDeepEqual(chapterFourCustomerLines(cs, 3), before);
}
function drive(value, cs, { failAt = -1, failureKind = "burnt" } = {}) {
  startChapterFourCraft(value, cs);
  for (let step = chapterFourMatch(value).step; step < 11; step++) {
    beginChapterFourStep(value);
    const c = structuredClone(cs);
    if (step === failAt) c.failed = failureKind;
    if (step === 10 && !c.failed) finalize(c);
    finishChapterFourStep(value, c);
    if (c.failed) break;
  }
  return chapterFourMatch(value);
}
// 旧保存は当時の審査員の票だけを持つ。
function useLegacyRules(p, version) {
  p.rulesVersion = version;
  p.votes = Object.fromEntries(chapterFourJudges(p).map(judge => [judge, p.votes[judge]]));
  // 旧版の試合は、接戦の配り方（VBD04）より前。審査の票と見せる票を分けていない。
  delete p.closeRace;
  delete p.judged;
}
// No fixed victory or prize from the opening; a complete real-scored run wins and pays only once.
{
  const value = entry(), money = value.money;
  assert.equal(chapterFourTournamentOutcome(value), null);
  assert.equal(completeChapterFourScene(value, "ch4_final"), false);
  const p = drive(value, craft());
  assert.equal(p.result.win, true);
  assert.equal(p.result.total, 96);
  assert.equal(p.voted, 4);
  assert.equal(p.result.careHistory.length, 2);
  assert.deepEqual(Object.keys(p.votes), ["sensu", "da_silva", "emil", "dr_charcoal"]);
  for (const judge of CH4_JUDGES) assert.equal(CH4_CONTESTANTS.reduce((sum, id) => sum + p.votes[judge][id], 0), 10);
  for (const judge of CH4_JUDGES) for (const id of CH4_CONTESTANTS) {
    assert.equal(p.roundVotes.reduce((sum, round) => sum + (round[judge].points[id] || 0), 0), p.votes[judge][id]);
  }
  assert(p.result.rows.every(row => row.points >= 1));
  assert.equal(p.result.rows.reduce((sum, row) => sum + row.points, 0), 44);
  assert.deepEqual(p.result.rows.map(row => [row.id, row.rank]),
    chapterFourStandings({ ...p, baseVotes: undefined }).map(row => [row.id, row.rank]));
  assert.equal(chapterFourTournamentOutcome(value), "win");
  assert.equal(completeChapterFourScene(value, "ch4_defeat"), false);
  assert.equal(completeChapterFourScene(value, "ch4_final"), true);
  assert.equal(value.money, money + CH4_PRIZE);
  assert.equal(completeChapterFourScene(value, "ch4_final"), false);
  assert.equal(value.money, money + CH4_PRIZE);
  assert.equal(chapterFourAfterDefeat(value), false);
  assert.deepEqual(chapterFourMatch(JSON.parse(JSON.stringify(value))).result, p.result);
}
// 旧試合の結果を再開した保存では、当時の審査員の講評を読む。
{
  const source = chapterFourDialogues.find(row => row.dialogue_id === "ch4_result");
  const value = entry();
  const p = chapterFourMatch(value);
  const current = chapterFourResultScript(source, value, {});
  const rainbow = current.lines.filter(line => line.portrait_face === "rainbow");
  assert.equal(rainbow.length, 1);
  assert.equal(rainbow[0].portrait, "pakki");
  assert.equal(rainbow[0].speaker, "");
  assert.match(rainbow[0].text, /虹色にほどけていった/);
  assert(current.lines.some(line => line.speaker === "dr_charcoal"));
  useLegacyRules(p, 4);
  const legacy = chapterFourResultScript(source, value, {});
  assert.deepEqual(legacy.lines, current.lines.filter(line => line.speaker !== "dr_charcoal"));
}
// 同じ出来の一台でも、吸い感が好みに合う審査員の票だけが動く（VSF48）。一律に高い記録では一致する。
{
  // 桜はスイートも持ち、エミルの味の点も動く。吸い感だけの比較はリラックス単独のローズに固定。
  const cup = drawFeel => drive(entry(), { ...craft(91), mix: { rose: 12 }, waterResult: { drawFeel } });
  const heavy = cup("重い"), light = cup("軽い");
  assert.equal(heavy.result.rulesVersion, CH4_RULES_VERSION);
  // 審査の票（順位を決める票）。接戦の配り方（VBD04）で見せる票は、この順位のまま差を詰める。
  const favorite = (p, judge) => CH4_CONTESTANTS.reduce((best, id) => p.judged[judge][id] > p.judged[judge][best] ? id : best);
  for (const judge of ["da_silva", "emil"]) {
    assert.equal(favorite(heavy, judge), "hajime", "重い吸い感が好みに合う");
    assert.notEqual(favorite(light, judge), "hajime");
  }
  assert.equal(favorite(light, "dr_charcoal"), "hajime", "軽い吸い感が好みに合う");
  assert.notEqual(favorite(heavy, "dr_charcoal"), "hajime");
  assert.deepEqual(heavy.judged.sensu, light.judged.sensu, "好みに関わらない吸い感では動かない");
  const agreed = drive(entry(), craft(100));
  for (const judge of CH4_JUDGES) {
    const expected = agreed.roundVotes.reduce((sum, r) => {
      const spend = Object.values(r[judge].points).reduce((a, b) => a + b, 0);
      return sum + (spend >= 2 ? spend - 1 : spend);
    }, 0);
    assert.equal(agreed.judged[judge].hajime, expected, "満点の一台が各審査員の本命票を得る");
  }
  assert.equal(agreed.result.rows[0].id, "hajime");
  assert(agreed.result.rows.slice(1).every(row => row.points > 1), "他3人にも比較票が入る");
  assert.deepEqual(agreed.result.rows.map(row => row.id), chapterFourStandings({ ...agreed, votes: agreed.judged }).map(row => row.id));
  const [top, next] = agreed.result.rows;
  assert(top.points - next.points >= 1 && top.points - next.points <= 3, "満点の一台でも見せる票は接戦");
}
// Poor complete craft loses; burnt/cold/leaf failure cannot be promoted to a completed victory.
for (const [failAt, failureKind] of [[-1, null], [8, "burnt"], [9, "cold"], [10, "leaf"]]) {
  const value = entry(), money = value.money, stock = structuredClone(value.flavorStock);
  const initial = structuredClone({ stamina: value.stamina, equip: value.equip, stats: value.stats });
  const p = drive(value, craft(failAt < 0 ? 45 : 96), { failAt, failureKind });
  assert.equal(p.result.win, false);
  assert.equal(chapterFourTournamentOutcome(value), "loss");
  assert.equal(completeChapterFourScene(value, "ch4_final"), false);
  assert.equal(completeChapterFourScene(value, "ch4_defeat"), true);
  Object.assign(value, { stamina: 1, flavorStock: {}, equip: {}, stats: {} });
  assert.equal(chapterFourAfterDefeat(value), true);
  assert.deepEqual(value.flavorStock, stock);
  for (const [key, data] of Object.entries(initial)) assert.deepEqual(value[key], data);
  assert.equal(p.result, null);
  assert.equal(p.step, 0);
  assert.equal(value.money, money);
  assert.equal(value.flags._ch4.attempts, 1);
  assert.equal(p.history.length, 1);
  assert.equal(value.flags._ch4.read.ch4_tournament_start, undefined);
  completeChapterFourScene(value, "ch4_tournament_start");
  assert.equal(drive(value, craft()).result.win, true);
  assert.equal(p.history.length, 2);
}
// Mid-step SAVE/LOAD rolls back only uncommitted consumption, keeps the completed craft and votes.
{
  let value = entry();
  startChapterFourCraft(value, craft());
  assert.equal(startChapterFourCraft(value, { fake: true }).craft.fake, undefined, "No replacement on double start");
  for (let i = 0; i < 8; i++) { beginChapterFourStep(value); finishChapterFourStep(value, craft()); }
  const before = structuredClone({ stock: value.flavorStock, stamina: value.stamina, match: value.flags._ch4.match });
  beginChapterFourStep(value);
  value.flavorStock = {}; value.stamina -= 9;
  value = JSON.parse(JSON.stringify(value));
  recoverChapterFourStep(value);
  assert.deepEqual(value.flavorStock, before.stock);
  assert.equal(value.stamina, before.stamina);
  assert.deepEqual(chapterFourMatch(value), before.match);
  recoverChapterFourStep(value);
  assert.deepEqual(chapterFourMatch(value), before.match, "Recovery is idempotent");
  assert.equal(drive(value, craft()).result.win, true);
  assert.throws(() => finishChapterFourStep(value, craft()), /確定/);
}
// Use the actual manual SAVE/LOAD+migration path, not only a JSON clone of the match.
{
  const items = new Map();
  globalThis.localStorage = { getItem: key => items.get(key) || null, setItem: (key, raw) => items.set(key, raw) };
  const value = entry();
  const result = drive(value, craft()).result;
  assert.equal(saveToSlot("suien_remake_slot1"), true);
  const restored = loadFromSlot("suien_remake_slot1");
  assert(restored);
  assert.deepEqual(chapterFourMatch(restored).result, result);
  assert.equal(chapterFourTournamentOutcome(restored), "win");
  assert.equal(completeChapterFourScene(restored, "ch4_final"), true);
  const money = restored.money;
  saveToSlot("suien_remake_slot1");
  const paid = loadFromSlot("suien_remake_slot1");
  assert.equal(paid.money, money);
  assert.equal(completeChapterFourScene(paid, "ch4_final"), false);
  assert.equal(paid.money, money);
  delete globalThis.localStorage;
}
// Incomplete adjustments cannot yield a win, even with high scores.
{
  const value = entry(), cs = craft();
  cs.careHistory.pop();
  assert.throws(() => drive(value, cs), /不足|未完了/);
  assert.equal(chapterFourTournamentOutcome(value), null);
}
// Real shared scoring is used, and a different second adjustment changes the total independently.
{
  const value = entry(), a = craft(), b = craft();
  a.stats = computeShisha(a); b.stats = computeShisha(b);
  b.careHistory[1].score = 10;
  finalize(a); finalize(b);
  assert.equal(Math.round((a.total - b.total) * 10) / 10, 5.4);
  assert.deepEqual(Object.keys(a.parts), ["holes", "heat", "shisha", "care1", "care2"]);
  assert.equal(drive(value, a).result.parts.care2, 96);
}
// Supply and feedback follow all three saved plans; using none or a token amount is reported honestly.
for (const [plan, leaf] of [["sakura", "sakura"], ["peach", "peach"], ["tea", "black_tea"]]) {
  const value = entry(); value.flags._ch4_strategy = plan;
  const reg = regulationFor({ mode: "tournament", chapter: 4 });
  assert.equal(reg.flavor, leaf); assert.equal(reg.min, 0); assert.equal(reg.free, true);
  const cs = craft(); cs.mix = { [leaf]: 1, mint: 11 };
  const text = c => chapterFourReviewLines(value, c).map(row => row.text).join("\n");
  assert.match(text(cs), /1g、配合の8%/);
  assert.match(text({ ...cs, mix: { mint: 12 } }), /本番では使わず/);
  assert.match(chapterFourCraftAdvice(value, 1).join("\n"), /出発前の方針/);
}
// 「桃：甘さでやわらかく迎える」だけ、提供した一台の甘い印象で一言添える（#3909。点・票は変えない）。
{
  const served = (mix, at = .5) => {
    const cs = { ...craft(), mix };
    const { ideal } = temperatureBands(cs);
    const width = ideal[1] - ideal[0];
    cs.pull = { ...cs.pull, temp: at === "cold" ? ideal[0] - width : ideal[0] + width * at };
    return cs;
  };
  const review = (plan, cs) => {
    const value = entry(); value.flags._ch4_strategy = plan;
    return { lines: chapterFourReviewLines(value, cs).map(row => row.text).join("\n"), taste: chapterFourPlanTaste(value, cs) };
  };
  assert.match(review("peach", served({ peach: 8, black_tea: 4 })).lines, /甘さは、狙いどおりに届いていた/);
  assert.match(review("peach", served({ peach: 4, mint: 8 })).lines, /狙いにあと一歩/);
  assert.match(review("peach", served({ peach: 2, black_tea: 10 })).lines, /狙いより控えめ/);
  assert.match(review("peach", served({ peach: 8, black_tea: 4 }, "cold")).lines, /熱が合わず/);
  // 桃を使わなかった・提供の記録が無い・桃以外の方針では添えない
  assert.equal(review("peach", served({ mint: 12 })).taste, "");
  assert.equal(review("peach", { ...served({ peach: 8, black_tea: 4 }), pullDone: false }).taste, "");
  for (const plan of ["sakura", "tea"]) assert.equal(review(plan, served({ peach: 8, black_tea: 4 })).taste, "");
  // 講評の一行は1つの吹き出しに収まる長さ（全角48字以内）
  for (const text of ["狙いどおりに届いていた", "狙いにあと一歩", "狙いより控えめ", "熱が合わず"]) {
    const found = [served({ peach: 8, black_tea: 4 }), served({ peach: 4, mint: 8 }), served({ peach: 2, black_tea: 10 }), served({ peach: 8, black_tea: 4 }, "cold")]
      .map(cs => review("peach", cs).taste).find(taste => taste.includes(text));
    assert(found && [...found].length <= 48, text);
  }
}
// Local learning is a cue for actual heat/serving decisions, with no automatic success or invented bonus.
{
  const value = entry(), cs = craft();
  assert.equal(chapterFourCraftAdvice(value, 9).length, 0);
  value.flags._ch4.read.ch4_stranger_second = true;
  value.flags._ch4.read.ch4_stranger_third = true;
  value.flags._ch4.read.ch4_dubai_souq = true;
  assert.match(chapterFourCraftAdvice(value, 6).join("\n"), /換気/);
  assert.match(chapterFourCraftAdvice(value, 9).join("\n"), /明日の私に/);
  assert.doesNotMatch(chapterFourCraftAdvice(value, 9).join("\n"), /換気/);
  assert.doesNotMatch(chapterFourCraftAdvice(value, 10).join("\n"), /換気|明日の私に/);
  assert.match(chapterFourCraftAdvice(value, 1).join("\n"), /スーク/);
  // 練習会場で冷房が止まった時に選んだ手（#5225）は、一度目の調整の前に一言だけ返る。二度目には繰り返さない。
  assert.doesNotMatch(chapterFourCraftAdvice(value, 9).join("\n"), /冷房が止まった/);
  value.flags._ch4_hall_waited = true;
  assert.match(chapterFourCraftAdvice(value, 9).join("\n"), /五分で一口目が重くなった/);
  value.flags._ch4_hall_coal_moved = true; delete value.flags._ch4_hall_waited;
  assert.match(chapterFourCraftAdvice(value, 9).join("\n"), /炭を一つ離すと、重さが止まった/);
  assert.doesNotMatch(chapterFourCraftAdvice(value, 10).join("\n"), /冷房が止まった/);
  delete value.flags._ch4_hall_coal_moved;
  cs.careHistory[1].score = 10;
  const saved = JSON.stringify({ value, cs });
  const lines = chapterFourReviewLines(value, cs).map(row => row.text).join("\n");
  assert.match(lines, /◎ → △/);
  assert.match(lines, /熱が暴れてる/);
  assert.equal(JSON.stringify({ value, cs }), saved);
  assert.notDeepEqual(chapterFourCustomerLines(cs, 1), chapterFourCustomerLines({ ...cs, pull: { temp: .1 } }, 1));
  const final = chapterFourFinalDialogue(finalScene, value, cs);
  const finalText = final.lines.map(row => row.text).join("\n");
  assert(!final.lines.some(row => /普通のブロンドをほぐす|急がせず 炭を一つ離した|少し休んだら また吸いたい/.test(row.text)));
  // 味の1行＋熱の1行だけを差し込み、配合%・調整マーク・太陽の講評（結果モーダルの役目）は繰り返さない。
  assert.match(finalText, /桜の香りが、まっすぐ立つ/);
  assert.match(finalText, /熱は落ち着いている/);
  assert.doesNotMatch(finalText, /配合の\d+%|調整\d回目：|熱が暴れてる/);
  const scripted = finalScene.lines.length - final.lines.length;
  assert.equal(scripted, 10 - 2, "Only the ten fixed own-craft lines are replaced by two served lines");
  // 操作に左右されない視線の一行と、対戦相手の場面・締めは台本のまま残る。
  const glance = final.lines.findIndex(row => row.text.startsWith("ふと視線を感じた "));
  assert(glance > 0 && /熱は落ち着いている/.test(final.lines[glance - 1].text));
  assert(final.lines.some(row => row.text.startsWith("シェイクも火を直す ")));
  // STK10: 手が炭へ伸びる一拍は差し替え範囲の外。実プレイでも、止めるきっかけの客の一言と続けて読める。
  const reach = final.lines.findIndex(row => row.text.endsWith("気づくと 手が炭へ伸びていた"));
  assert(reach > glance, "The reach for the coal must survive the served-line replacement");
  assert.equal(final.lines[reach + 1].speaker, "customer");
  assert.match(final.lines[reach + 1].text, /もう一口いいか/);
  assert.match(final.lines[reach + 2].text, /^手が止まった /);
  // 作業着の客が香りを尋ねるのは吸い終わってから。出発時の桜の方針より、本番で使った葉を優先する。
  const mixReply = cup => {
    const rows = chapterFourFinalDialogue(finalScene, value, cup).lines;
    const at = rows.findIndex(row => row.text === "……それで 何の香りだ");
    assert(at > reach && rows[at - 1].text.includes("ホースを台に戻した"));
    assert.equal(rows[at + 1].speaker, "hajime");
    assert.equal(rows[at + 2].text, "そうか ……札がなくても また頼む");
    return rows[at + 1].text;
  };
  assert.equal(mixReply(cs), "桜です");
  assert.equal(mixReply({ ...cs, mix: { mint: 4, lemon: 8, sakura: 0 } }), "レモンとミントです");
  assert.equal(mixReply({ ...cs, mix: {} }), "今日の配合 紙に書いてお渡ししますね");
  // 調整中の感想（customerChecks・#5225）は香りの質問の直前。記録の有無にかかわらず客の再注文で終わる。
  const lastWords = checks => {
    const rows = chapterFourFinalDialogue(finalScene, value, { ...cs, customerChecks: checks }).lines;
    assert.equal(rows.at(-1).text, "そうか ……札がなくても また頼む");
    assert.equal(rows.at(-1).speaker, "customer");
    assert.equal(rows.at(-2).speaker, "hajime");
    assert.equal(rows.at(-3).text, "……それで 何の香りだ");
    const feedback = rows.at(-4);
    return feedback.speaker === "customer" ? feedback.text : null;
  };
  assert.equal(lastWords(undefined), null, "An old save without the record reads the script as written");
  assert.match(lastWords([true, true, true]), /三度とも/);
  assert.match(lastWords([true, true]), /二度、聞いてくれた/);
  assert.match(lastWords([true, false]), /一度、聞いてくれた/);
  assert.match(lastWords([false, true]), /一度、聞いてくれた/);
  assert.match(lastWords([false, false]), /何も聞かれなかった/);
  const plain = chapterFourFinalDialogue(finalScene, value, { ...cs, customerChecks: [] }).lines.length;
  for (const checks of [[true, true], [true, false], [false, false]]) {
    const added = chapterFourFinalDialogue(finalScene, value, { ...cs, customerChecks: checks }).lines.length - plain;
    assert.equal(added, 1, "Exactly one line is added before the customer's question");
  }
  const failedPull = chapterFourFinalDialogue(finalScene, value, { ...cs, pull: { failed: "burnt" } });
  assert(!failedPull.lines.some(row => /まっすぐ立つ|熱は落ち着いている/.test(row.text)), "No invented taste for a failed pull");
  const defeatScene = read("dialogue/ch4_main").dialogues.find(row => row.dialogue_id === "ch4_defeat");
  const burnt = { ...cs, failed: "burnt", pull: { failed: "burnt" }, careHistory: [] };
  const defeat = chapterFourDefeatDialogue(defeatScene, value, burnt);
  const defeatText = defeat.lines.map(row => row.text).join("\n");
  assert.doesNotMatch(defeatText, /最後まで吸いたくなる|最後の票|今日は この香りで出す/);
  assert.match(defeatText, /葉が焦げた/);
}
// #2031: 制作中の掛け合いの既読は、工程ごとの複製と保存を通って残り、再挑戦で最初からに戻る。
{
  let value = entry();
  startChapterFourCraft(value, craft());
  chapterFourMatch(value).craft.tournamentStory = { seen: ["opening"] };
  for (let i = 0; i < 3; i++) {
    const cs = beginChapterFourStep(value);
    assert.deepEqual(cs.tournamentStory.seen, ["opening"], "The step clone carries the banter already read");
    finishChapterFourStep(value, cs);
  }
  chapterFourMatch(value).craft.tournamentStory.seen.push("packed");
  value = JSON.parse(JSON.stringify(value));
  recoverChapterFourStep(value);
  assert.deepEqual(chapterFourMatch(value).craft.tournamentStory.seen, ["opening", "packed"], "SAVE/LOAD keeps the banter already read");
  for (let step = chapterFourMatch(value).step; step < 11; step++) {
    const cs = beginChapterFourStep(value);
    if (step === 8) cs.failed = "burnt";
    finishChapterFourStep(value, cs);
    if (cs.failed) break;
  }
  assert.equal(chapterFourMatch(value).result.win, false);
  assert.deepEqual(chapterFourMatch(value).craft.tournamentStory.seen, ["opening", "packed"]);
  assert.equal(resetChapterFourCraft(value), true);
  assert.equal(chapterFourMatch(value).craft, null, "A retry replays the banter from the opening");
}
// 2026-11-02 オーナー決定「なるを強くする」: 相手の出来は投票の回ごと。なるは提供後・調整1回目で伸び、
// ふつうの出来のはじめなら途中で先頭に立つ。最後の票はシェイクが一番強く、はじめの勝ちの境目は変えない。
// 旧版の期待値を弱めず保持する互換回帰。以下だけは明示的に版1で走らせる。
{
  const startLegacy = (value, cs) => {
    startChapterFourCraft(value, cs);
    const p = chapterFourMatch(value);
    useLegacyRules(p, 1);
    delete p.personalBallots;
  };
  // 回ごとに、各人が得た票と直後の途中順位を残しながら最後まで通す。
  const byRound = (value, cs) => {
    startLegacy(value, cs);
    const rounds = [];
    let before = structuredClone(chapterFourMatch(value).votes);
    for (let step = chapterFourMatch(value).step; step < 11; step++) {
      beginChapterFourStep(value);
      const c = structuredClone(cs);
      if (step === 10) finalize(c);
      const p = finishChapterFourStep(value, c);
      if (p.voted === rounds.length) continue;
      const got = id => chapterFourJudges(p).reduce((sum, judge) => sum + p.votes[judge][id] - before[judge][id], 0);
      const rows = chapterFourStandings(p);
      rounds.push({ got: Object.fromEntries(CH4_CONTESTANTS.map(id => [id, got(id)])), leader: rows[0].id,
        rank: rows.find(row => row.id === "hajime").rank, top: rows.slice(0, 2).map(row => `${row.id}:${row.points}`) });
      before = structuredClone(p.votes);
    }
    return { p: chapterFourMatch(value), rounds };
  };
  // 相手の並び: 途中（提供後・調整1回目）はなるが一番上、最後はシェイク＞なる＞王煙楼。王煙楼は終始同じ。
  assert.deepEqual(Object.keys(CH4_LEGACY_RIVAL_CURVE), ["naru", "master_hookah", "sheikh"]);
  for (const curve of Object.values(CH4_LEGACY_RIVAL_CURVE)) assert.equal(curve.length, 4);
  for (const round of [1, 2]) assert(CH4_LEGACY_RIVAL_CURVE.naru[round] > CH4_LEGACY_RIVAL_CURVE.sheikh[round]);
  assert(CH4_LEGACY_RIVAL_CURVE.sheikh[3] > CH4_LEGACY_RIVAL_CURVE.naru[3] && CH4_LEGACY_RIVAL_CURVE.naru[3] > CH4_LEGACY_RIVAL_CURVE.master_hookah[3]);
  assert.equal(new Set(CH4_LEGACY_RIVAL_CURVE.master_hookah).size, 1);
  // ふつうの出来（全工程89）: 提供後と調整1回目の票でなるが先頭に立ち、はじめは2位。最後の票で逆転し、なるが2位で終わる。
  const average = byRound(entry(), craft(89));
  assert.deepEqual(average.rounds.map(r => r.leader), ["hajime", "naru", "naru", "hajime"]);
  assert.deepEqual(average.rounds.map(r => r.rank), [1, 2, 2, 1]);
  assert.equal(average.rounds[1].got.naru, 6, "Naru takes the first-place votes after serving");
  assert(average.rounds[2].got.naru > 0);
  assert.equal(average.p.result.win, true);
  assert.equal(average.p.result.rows[1].id, "naru", "Naru competes to the end");
  // その先頭は、はじめと同じ持ち点（6対6、9対9）で、その回の出来の差で上に出ている（台本は「先頭に並んだ」と言う）。
  assert.deepEqual(average.rounds.slice(1, 3).map(r => r.top), [["naru:7", "hajime:7"], ["naru:10", "hajime:10"]]);
  // 制作後の票を逃し（王煙楼87に届かない）、提供後に2位まで上げた一台では、なるが持ち点でも単独の先頭になる。
  const late = byRound(entry(), { ...craft(89), holes: craft(86).holes, heat: craft(86).heat, servedQuality: 96 });
  assert.deepEqual(late.rounds[0].got, { hajime: 0, naru: 0, master_hookah: 3, sheikh: 3 });
  assert.deepEqual(late.rounds[1].top, ["naru:7", "hajime:4"]);
  // 最後の総合がシェイクに届かない一台（全工程87）: 最後の票の1位はシェイク、2位はなる。シェイクが勝つ。
  const short = byRound(entry(), craft(87));
  assert.equal(short.rounds[3].got.sheikh, 6);
  assert.equal(short.rounds[3].got.naru, 3);
  assert.equal(short.p.result.win, false);
  assert.equal(short.p.result.rows[0].id, "sheikh");
  // 強い一台（全工程96）: なるは途中の票を取る（2位）が、先頭はずっとはじめ。
  const strong = byRound(entry(), craft(96));
  assert.deepEqual(strong.rounds.map(r => r.leader), ["hajime", "hajime", "hajime", "hajime"]);
  assert.equal(strong.rounds[1].got.naru, 3);
  assert.equal(strong.rounds[2].got.naru, 3);
  assert.equal(strong.p.result.win, true);
  // 勝ちの境目は旧定数と同じ（全工程そろった一台なら最後の総合88で勝ち、87.9で負け）。
  assert.equal(byRound(entry(), craft(88)).p.result.win, true);
  assert.equal(byRound(entry(), craft(87.9)).p.result.win, false);
  // 提供後の票まで入った保存から再開しても、票は二重に入らず、通しと同じ結果になる。
  let value = entry();
  startLegacy(value, craft(89));
  for (let step = 0; step < 9; step++) { beginChapterFourStep(value); finishChapterFourStep(value, craft(89)); }
  beginChapterFourStep(value);
  value = JSON.parse(JSON.stringify(value));
  recoverChapterFourStep(value);
  assert.equal(chapterFourMatch(value).voted, 2);
  assert.equal(chapterFourStandings(chapterFourMatch(value))[0].id, "naru");
  const resumed = byRound(value, craft(89)).p.result;
  assert.deepEqual(resumed.rows, average.p.result.rows);
  assert.deepEqual(resumed.votes, average.p.result.votes);
  // 旧定数のころの保存（提供後の票まで: はじめ1位・シェイク2位）も、そのまま新しい回の値で最後まで進む。
  value = entry();
  startLegacy(value, craft(89));
  for (let step = 0; step < 9; step++) { beginChapterFourStep(value); finishChapterFourStep(value, craft(89)); }
  const oldMatch = chapterFourMatch(value);
  Object.assign(oldMatch, { quality: { naru: 86, master_hookah: 87, sheikh: 88, hajime: 89 },
    votes: Object.fromEntries(chapterFourJudges(oldMatch).map(judge => [judge, { hajime: 3, naru: 0, master_hookah: 0, sheikh: 2 }])) });
  value = JSON.parse(JSON.stringify(value));
  const legacy = byRound(value, craft(89)).p.result;
  assert.equal(legacy.win, true);
  for (const judge of chapterFourJudges(legacy)) assert.equal(CH4_CONTESTANTS.reduce((sum, id) => sum + legacy.votes[judge][id], 0), 10);
  // 周回の持ち込み（NG+）の底上げは、回ごとの値にそれぞれ掛かる。
  value = entry();
  value.cycle = 2;
  value.cycleStartStats = { technique: 100, sense: 100, guts: 100, charm: 100, insight: 100 };
  const seen = [];
  setRivalScoreObserver(row => seen.push(row));
  const lifted = byRound(value, craft(96)).p;
  setRivalScoreObserver(null);
  assert.equal(seen.length, 12);
  seen.forEach((row, index) => {
    const round = Math.floor(index / 3), id = Object.keys(CH4_LEGACY_RIVAL_CURVE)[index % 3];
    assert.equal(row.rival, CH4_LEGACY_RIVAL_CURVE[id][round], `round ${round} ${id} base`);
    assert.equal(row.p, 1);
    assert.equal(row.lifted, liftRivalScore(CH4_LEGACY_RIVAL_CURVE[id][round], 1, 4));
    assert(row.lifted > row.rival);
  });
  for (const id of Object.keys(CH4_LEGACY_RIVAL_CURVE)) assert.equal(lifted.quality[id], liftRivalScore(CH4_LEGACY_RIVAL_CURVE[id][3], 1, 4));
}
// 新しい一台は版5で審査員4名。途中の旧保存は始めた版のまま完走し、再挑戦で更新する。
{
  assert.equal(CH4_RULES_VERSION, 5);
  assert.deepEqual(CH4_SPEND, [2, 3, 2, 3]);
  assert.deepEqual(CH4_LEGACY_SPEND, [2, 3, 2, 3]);
  assert.deepEqual(CH4_V3_RIVAL_CURVE, { naru: [87, 94, 94.5, 92.5],
    master_hookah: [87.5, 87.5, 87.5, 87.5], sheikh: [90, 88, 88.25, 94] });
  assert.deepEqual(CH4_RIVAL_CURVE, { naru: [84.5, 91.5, 92, 90],
    master_hookah: [85, 85, 85, 85], sheikh: [87.5, 85.5, 85.75, 91.5] });
  const run = (value, cs) => {
    setState(value);
    startChapterFourCraft(value, cs);
    const match = chapterFourMatch(value);
    delete match.personalBallots;
    useLegacyRules(match, 2);
    const rounds = [];
    let previous = 0;
    for (let step = chapterFourMatch(value).step; step < 11; step++) {
      beginChapterFourStep(value);
      const c = structuredClone(cs);
      if (step === 10) finalize(c);
      const p = finishChapterFourStep(value, c);
      if (p.voted !== rounds.length) {
        const spent = Object.values(p.votes.sensu).reduce((sum, n) => sum + n, 0);
        rounds.push({ spent: spent - previous, rows: chapterFourStandings(p) });
        previous = spent;
      }
    }
    return { p: chapterFourMatch(value), rounds };
  };
  const held = run(entry(), craft(96));
  assert.deepEqual(held.rounds.map(row => row.spent), [2, 3, 2, 3]);
  assert.equal(held.p.result.rulesVersion, 2);
  assert.equal(held.p.result.win, true);
  for (const judge of chapterFourJudges(held.p)) assert.equal(Object.values(held.p.votes[judge]).reduce((sum, n) => sum + n, 0), 10);
  // 3回すべて1位なら確保した支持で勝てる。30%の最終票だけで毎回ひっくり返さない。
  const collapsed = craft(96); collapsed.careHistory[1].score = 56;
  const swept = run(entry(), collapsed);
  assert.equal(swept.rounds[2].rows[0].id, "hajime");
  assert.equal(swept.p.result.win, true, "Sweeping all three earlier polls secures the title");
  // 途中が接戦なら、同じ支持と最後の調整だけの差で勝者が変わる。
  const contested = craft(96); contested.servedQuality = 89; contested.careHistory[0].score = 100;
  const maintained = run(entry(), contested);
  const slipped = structuredClone(contested); slipped.careHistory[1].score = 20;
  const lost = run(entry(), slipped);
  assert.equal(lost.rounds[2].rows[0].id, "hajime", "A contested lead can still be lost on the final poll");
  assert.equal(maintained.p.result.win, true);
  assert.equal(lost.p.result.win, false);
  assert.equal(lost.p.result.rows[0].id, "naru", "Naru remains a possible champion, not a fixed lower-ranked rival");
  const pressured = run(entry(), craft(90));
  assert.deepEqual(pressured.rounds.slice(1, 3).map(row => row.rows[0].id), ["naru", "naru"]);
  assert.equal(pressured.p.result.rows[0].id, "naru");
  const short = run(entry(), craft(85));
  assert.equal(short.p.result.rows[0].id, "sheikh", "Sheikh can take the title on the final poll");
  assert.equal(short.rounds[0].rows.find(row => row.id === "master_hookah").points, 4,
    "The steady master can receive early support; no rival is forced to zero votes");
  const comeback = craft(100);
  comeback.holes = craft(90).holes; comeback.heat = craft(89).heat; comeback.servedQuality = 96;
  const recovered = run(entry(), comeback);
  assert.notEqual(recovered.rounds[0].rows[0].id, "hajime");
  assert.equal(recovered.p.result.win, true, "A late recovery can win; the first poll is not a hard gate");

  let old = entry(), cs = craft(89);
  startChapterFourCraft(old, cs);
  useLegacyRules(chapterFourMatch(old), undefined);
  delete chapterFourMatch(old).baseVotes;
  for (let step = 0; step < 9; step++) { beginChapterFourStep(old); finishChapterFourStep(old, cs); }
  const committed = structuredClone(chapterFourMatch(old).votes);
  beginChapterFourStep(old);
  old = JSON.parse(JSON.stringify(old)); recoverChapterFourStep(old);
  const p = chapterFourMatch(old);
  assert.equal(p.rulesVersion, undefined);
  assert.deepEqual(p.votes, committed, "Loading a legacy match never withdraws or recalculates its committed votes");
  for (let step = p.step; step < 11; step++) {
    beginChapterFourStep(old); const c = structuredClone(cs); if (step === 10) finalize(c); finishChapterFourStep(old, c);
  }
  assert.equal(p.result.rulesVersion, 1); assert.equal(p.result.win, true);
  for (const judge of chapterFourJudges(p)) assert.equal(Object.values(p.votes[judge]).reduce((sum, n) => sum + n, 0), 10);
  const result = structuredClone(p.result), history = structuredClone(p.history);
  chapterFourMatch(old); assert.deepEqual(p.result, result); assert.deepEqual(p.history, history);

  // すべての投票境界と結果保存をJSON往復。旧規則を新規則で再採点せず、二重投票もしない。
  for (const version of [1, 2, 3, 4]) {
    const savedVersion = version === 1 ? undefined : version;
    const make = () => {
      const value = entry(); startChapterFourCraft(value, craft(89));
      const match = chapterFourMatch(value);
      useLegacyRules(match, savedVersion);
      if (version < 4) delete match.baseVotes;
      return value;
    };
    const advance = (value, until) => {
      setState(value);
      for (let step = chapterFourMatch(value).step; step < until; step++) {
        beginChapterFourStep(value); const c = craft(89); if (step === 10) finalize(c);
        finishChapterFourStep(value, c);
      }
    };
    const straight = make(); advance(straight, 11);
    const expected = structuredClone(chapterFourMatch(straight).result);
    for (const boundary of [7, 8, 9, 10, 11]) {
      let value = make(); advance(value, boundary);
      const votes = structuredClone(chapterFourMatch(value).votes);
      if (boundary < 11) beginChapterFourStep(value);
      value = JSON.parse(JSON.stringify(value)); setState(value); recoverChapterFourStep(value);
      const loaded = chapterFourMatch(value);
      assert.deepEqual(loaded.votes, votes, `v${version} boundary ${boundary} keeps committed votes`);
      assert.deepEqual(chapterFourJudges(loaded), ["sensu", "da_silva", "emil"]);
      startChapterFourCraft(value, craft(100)); // 保存済みの一台は上書きしない。
      assert.equal(loaded.rulesVersion, savedVersion);
      advance(value, 11);
      assert.deepEqual(loaded.result, expected, `v${version} boundary ${boundary} matches uninterrupted result`);
      assert.deepEqual(Object.keys(loaded.result.votes), chapterFourJudges(loaded));
      assert.equal(loaded.result.rows.reduce((sum, row) => sum + row.points, 0), version === 4 ? 34 : 30);
    }
  }
  // 新基準にも既存NG+の底上げを各回適用。最高の一台は持ち込み最大でも通せる。
  const ng = entry(); ng.cycle = 2;
  ng.cycleStartStats = { technique: 100, sense: 100, guts: 100, charm: 100, insight: 100 };
  const observed = []; setRivalScoreObserver(row => observed.push(row));
  const ngMatch = run(ng, craft(100)).p; setRivalScoreObserver(null);
  assert.equal(ngMatch.result.win, true);
  assert.equal(observed.length, 12);
  observed.forEach((row, index) => {
    const round = Math.floor(index / 3), id = Object.keys(CH4_V3_RIVAL_CURVE)[index % 3];
    assert.equal(row.rival, CH4_V3_RIVAL_CURVE[id][round]); // run() は版2のシナリオ（版2・版3の曲線）
    assert.equal(row.p, 1); assert.equal(row.lifted, liftRivalScore(row.rival, 1, 4));
  });

  const failed = entry(); startChapterFourCraft(failed, craft());
  const prior = chapterFourMatch(failed);
  useLegacyRules(prior, undefined);
  beginChapterFourStep(failed); finishChapterFourStep(failed, { ...craft(), failed: "burnt" });
  assert.equal(prior.result.rulesVersion, 1);
  assert(resetChapterFourCraft(failed));
  assert.equal(prior.rulesVersion, CH4_RULES_VERSION); assert.equal(prior.result, null);
  assert.equal(prior.history[0].rulesVersion, 1, "Retry keeps the legacy result history");
  startChapterFourCraft(failed, craft()); assert.equal(prior.rulesVersion, CH4_RULES_VERSION);
  assert.deepEqual(Object.keys(prior.votes), CH4_JUDGES);

  const mistakes = entry();
  const retry = chapterFourMatch(mistakes);
  mistakes.flags._ch4.attempts = 99;
  retry.history = [{ win: false }, { win: true }, {}, { win: false }, { win: false }];
  assert.equal(chapterFourRetryContext(mistakes).losses, 3);
  assert.equal(chapterFourRetryContext(mistakes).retryAssist, false);
  retry.history = [];
  assert.equal(chapterFourRetryContext(mistakes).losses, 0, "Old attempt counters do not invent known losses");
}
// 不正な採点・保存は工程や一部の票を進める前に拒否する。
{
  for (const invalid of [null, 0, CH4_RULES_VERSION + 1, "2", NaN]) {
    const value = entry(); chapterFourMatch(value).rulesVersion = invalid;
    assert.throws(() => chapterFourMatch(value), /採点規則/);
  }
  for (const invalid of [NaN, Infinity, -Infinity, -1, 101, "90", null]) {
    const value = entry(), cs = craft(); startChapterFourCraft(value, cs);
    for (let i = 0; i < 7; i++) { beginChapterFourStep(value); finishChapterFourStep(value, cs); }
    beginChapterFourStep(value); cs.heat.score = invalid;
    const before = structuredClone(chapterFourMatch(value));
    assert.throws(() => finishChapterFourStep(value, cs), /工程成績/);
    assert.deepEqual(chapterFourMatch(value), before);
  }
  const value = entry(), cs = craft(); startChapterFourCraft(value, cs);
  for (let i = 0; i < 10; i++) { beginChapterFourStep(value); finishChapterFourStep(value, cs); }
  beginChapterFourStep(value); cs.total = Infinity;
  const before = structuredClone(chapterFourMatch(value));
  assert.throws(() => finishChapterFourStep(value, cs), /総合成績/);
  assert.deepEqual(chapterFourMatch(value), before, "Invalid final total cannot commit the final poll");
  cs.total = 96; chapterFourMatch(value).votes.emil.hajime += 1;
  const badVotes = structuredClone(chapterFourMatch(value));
  assert.throws(() => finishChapterFourStep(value, cs), /持ち点/);
  assert.deepEqual(chapterFourMatch(value), badVotes, "One malformed judge cannot partially commit the others");
}
// 最終評価だけの試合（FVO03・2026-12-12 オーナー「中間で点数を入れるのはやめます。最終評価で決定にします」）:
// 新しい一台は途中の3回に票を入れず、最後に各審査員が4台を最終評価の順に並べて 4・3・2・1 点を配る。
{
  const value = entry(), cs = craft(96);
  const p = startCurrentChapterFourCraft(value, cs);
  assert.equal(p.finalOnly, true);
  assert.equal(p.comparisonBallot, false);
  for (let step = 1; step <= 11; step++) {
    beginChapterFourStep(value);
    const c = structuredClone(cs);
    if (step === 11) finalize(c);
    finishChapterFourStep(value, c);
    assert.equal(p.voted, chapterFourVoteSteps(p.craft).filter(boundary => boundary <= step).length, `step ${step} advances the round`);
    if (step < 11) for (const judge of CH4_JUDGES)
      assert(CH4_CONTESTANTS.every(id => p.votes[judge][id] === 0 && p.judged[judge][id] === 0), `step ${step}: no points before the final`);
  }
  assert.deepEqual(p.roundVotes.slice(0, 3), [null, null, null]);
  for (const judge of CH4_JUDGES) {
    assert.equal(CH4_CONTESTANTS.reduce((sum, id) => sum + p.votes[judge][id], 0), 10);
    assert.deepEqual(CH4_CONTESTANTS.map(id => p.judged[judge][id]).sort((a, b) => b - a), [4, 3, 2, 1], `${judge} ranks the four cups once`);
  }
  assert.equal(p.result.win, true);
  assert.deepEqual(p.result.rows.map(row => row.id), chapterFourStandings({ ...p, votes: p.judged }).map(row => row.id));
  const [top, next] = p.result.rows;
  assert(top.points - next.points >= 1 && top.points - next.points <= 3, "The shown votes stay a close race");
  assert.deepEqual(chapterFourMatch(JSON.parse(JSON.stringify(value))), p, "Null mid rounds keep their shape through a save");
  // 最後の回の前に票が入っている保存は、一部の票も確定せずに拒否する。
  const broken = entry(), bc = craft(96); startCurrentChapterFourCraft(broken, bc);
  for (let i = 0; i < 10; i++) { beginChapterFourStep(broken); finishChapterFourStep(broken, bc); }
  beginChapterFourStep(broken); finalize(bc); chapterFourMatch(broken).votes.sensu.naru += 1;
  const held = structuredClone(chapterFourMatch(broken));
  assert.throws(() => finishChapterFourStep(broken, bc), /持ち点/);
  assert.deepEqual(chapterFourMatch(broken), held);
  // 途中の回の出来は票にしない: 途中の回の相手の調子（保存の quality）を書き換えても、最後の票は変わらない。
  const a = entry(), b = entry(), ac = craft(93), bcs = craft(93);
  startCurrentChapterFourCraft(a, ac); startCurrentChapterFourCraft(b, bcs);
  for (let step = 1; step <= 11; step++) {
    for (const [v, c] of [[a, ac], [b, bcs]]) {
      beginChapterFourStep(v);
      const copy = structuredClone(c);
      if (step === 11) finalize(copy);
      finishChapterFourStep(v, copy);
    }
    if (step < 11) chapterFourMatch(b).quality = { hajime: 0, naru: 100, master_hookah: 100, sheikh: 100 };
  }
  assert.deepEqual(chapterFourMatch(a).votes, chapterFourMatch(b).votes);
  // 負けて再挑戦した一台も、最終評価だけで決める。
  const lost = entry(), lc = craft(45); startCurrentChapterFourCraft(lost, lc);
  for (let step = 1; step <= 11; step++) {
    beginChapterFourStep(lost); const copy = structuredClone(lc);
    if (step === 11) finalize(copy);
    finishChapterFourStep(lost, copy);
  }
  assert.equal(chapterFourMatch(lost).result.win, false);
  assert(resetChapterFourCraft(lost));
  completeChapterFourScene(lost, "ch4_tournament_start");
  assert.equal(startCurrentChapterFourCraft(lost, craft()).finalOnly, true);
}
console.log("PASS: Chapter 4 real scores, old/new rules, final recovery/collapse, votes, failure/retry, rollback and feedback");
