import { recallTournamentEve } from "./tournament-eve.js";
import { playEntrance } from "./tournament-entrance.js";
import { defeatFade } from "../core/transitions.js";
import { sceneMoment } from "../core/scene-motions.js";
import { advanceTournamentCraft } from "./tournament-craft-runner.js";
// HAZE: NATIONAL TOKYO。四人同時の一試合を、確定した制作工程と票から再開する。
import { completionActions, createChapterActions } from "../core/chapter-actions.js";
import { createChapterMenu } from "../core/chapter-menu.js";
import { chapterRecoveryActions, chapterRetryAction } from "../core/chapter-recovery.js";
import { ChapterSaveError } from "../core/chapter-save.js";
import { difficultyForRun } from "../core/ngplus-difficulty.js";
import { difficultyEvidence } from "../core/cycle-start.js";
import { DB, bgUrl, displayName, faceIconUrl, portraitInfo, loadTournamentCraftDialogue } from "../core/data.js";
import { TOURNAMENT_VENUE_BG } from "../core/tournament-venues.js";
import { el, yen } from "../core/util.js";
import { state, save, markMet } from "../core/state.js";
import { layers, showScreen, setBg, enterScene, withSceneLoading } from "../core/ui.js";
import { chapterDay } from "../core/chapter-clock.js";
import { maxStamina } from "../core/stats.js";
import { recordTournamentLoss, retryAssistOffer, applyRetryAssistChoice } from "./retry-assist.js";
import { chosenAssistLevel } from "../craft/retry-assist-level.js";
import { buildGameOver, warmGameOver } from "./gameover.js";
import { craftContinueContext, recordContinueContext, clearContinueHistory } from "./continue-context.js";
import { applyAssistRecovery } from "./tournament-resources.js";
import { createChapterCard } from "../core/chapter-card.js";
import { play } from "../vn/engine.js";
import { playBgm, SE } from "../core/audio.js";
import { newSession, openBench, waitBenchReady, warmBenchEntry, benchRoot } from "../craft/session.js";
import { stepSetup, stepMix, stepPack, stepPlace, stepSteamTime } from "../craft/steps.js";
import { stepWater } from "../craft/water-view.js";
import { runHoles } from "../craft/holes.js";
import { runHeat } from "../craft/heat.js";
import { runSteamDodge } from "../craft/steam.js";
import { runPull, runCare } from "../craft/pull.js";
import { computeShisha, finalize } from "../craft/score.js";
import { evaluationOf, feedbackLine } from "../craft/feedback.js";
import { formatForChapter, careRounds, careRecords } from "../craft/tournament-format.js";
import { CRAFT_STEPS } from "../craft/practice.js";
import * as broadcast from "../craft/broadcast.js";
import { contestStack, contestScale, judgePanel, judgeLegend, craftReviewBlock, voteReasonBlock } from "../craft/tournament-graphics.js";
import { tournamentResultReason } from "../craft/tournament-result-reason.js";
import { craftReviewLines } from "../craft/advice.js";
import { playTournamentEvent } from "../craft/tournament-story.js";
import { tournamentStylesReady, contestCeremony, liveOf, intervalCard, resultSplash, countdownKind, showConfetti } from "../craft/tournament-show.js";
import { resultCountdown } from "../craft/result.js";
import { flavorCardButton } from "../craft/flavor-card-share.js";
import { TOURNAMENT_STORY_STEPS } from "../craft/tournament-story-data.js";
import { readDialogues } from "../core/chapter-data.js";
import { adjustmentLines, resultLines, defeatLines } from "./ch3-verdict.js";
import { awardTournamentExp } from "../core/growth.js";
import { gainBattleMastery } from "../core/flavor-mastery.js";
import { notifyMastery } from "../core/mastery-notice.js";
import { chapterThreeScenes, chapterThreeProgress } from "./ch3-progress.js";
import { chapterThreeWorkDialogue } from "./ch3-work-progress.js";
import { readTournamentCheers } from "./lover-entry.js";
import { chapterThreeCheers, chapterThreeCongratulations } from "./ch3-tournament-lime.js";
import { deliverLimeMessage, openLime } from "../daily/phone.js";
import { TOKYO_RESIDENT_IDS } from "./ch3-story-wiring.js";
import { syncTokyoVisits, visitingTokyo } from "../core/tokyo-visits.js";
import { JUDGES, CONTESTANTS, judgesFor, tournamentProgress, chapterThreeStepCount, restoreResources,
  startAttempt, recoverStep, beginStep, finishStep, castVotes, standings, recordResult } from "./ch3-tournament-state.js";

const REQUIRED = ["tournament_day", "national_craft", "national_adjustment", "national_result", "national_defeat"]
  .map(id => `ch3_${id}`);
const setupWithWater = async cs => {
  await stepSetup(cs);
  await waitBenchReady(cs, "water");
  if (benchRoot(cs)) await stepWater(cs);
};
const STEPS = [setupWithWater, stepMix, stepPack, runHoles, stepPlace, runHeat,
  stepSteamTime, runSteamDodge, cs => runPull(cs, { holdFailedResult: true }),
  ...[1, 2, 3].map(round => cs => runCare(cs, { round, holdFailedResult: true }))];
const STEP_IDS = ["setup", "mix", "pack", "foil", "place", "coalfire", "steam", "steam", "pull", "adjust", "adjust", "adjust"];
// 1・4票は工程確定直後、2・3票は対応する台詞の読了後に確定する。
// 台詞待ちの stage は既存 SAVE の再開地点でもあるため、そのまま保持する。
const voteBoundaries = craft => new Map([
  [8, { round: 0, after: "milestone" }],
  [9, { round: 1, after: "national_craft" }],
  [10, { round: 2, after: "national_adjustment" }],
  [chapterThreeStepCount(craft), { round: 3, after: "milestone" }],
]);
function voteAfterDialogue(p, stage) {
  const { round } = [...voteBoundaries(p.craft).values()].find(boundary => boundary.after === stage);
  const error = stage === "national_craft" ? "全国大会の提供後の投票地点を確認できません" : "全国大会の調整後の投票地点を確認できません";
  if (!castVotes(p, round, partialQuality(p.craft, round), difficultyForRun(state, difficultyEvidence(state)))) throw new Error(error);
}
const PART_LABELS = ["アルミ穴あけ", "炭の温度", "蒸らしと吸い出し", "一度目の調整", "二度目の調整", "三度目の調整"];
const clone = value => JSON.parse(JSON.stringify(value));
const id = name => `ch3-tournament-${name}`;
let session;
const live = owner => session === owner && owner.active && owner.state === state;
const progress = () => tournamentProgress(state);

const { button, perform } = createChapterActions({ card: true, current: live, test: id,
  logName: "[ch3 tournament]", renderError });

function menuButton(owner) {
  return el("button.btn.ch2-tournament-menu", { type: "button", text: "MENU",
    dataset: { test: id("menu") }, onclick: () => openMenu(owner) });
}

const openMenu = createChapterMenu({
  current: live, test: id, title: "全国大会 MENU", body: "途中の工程は、その工程の始めから再開できます。",
  rulesAvailable: () => true, rulesLabel: "大会の規則",
  onLeave: owner => owner.continueRoot?.cleanupContinue(),
});

function hud(owner, visible = false) {
  layers.hud.replaceChildren(...(visible ? [el("div.ch2-tournament-vn-menu", [menuButton(owner)])] : []));
  layers.hud.classList.toggle("show", visible);
}

const card = createChapterCard({ hud, screen: "ch3-tournament", test: id,
  heading: "第三章・DAY14 ／ HAZE: NATIONAL TOKYO", menuButton,
  chapterClear: false, includeScene: false, returnScreen: true });

// 台本は元の正本を変えず、プレイヤーの調整や実際の順位に反する固定文だけ実戦中に置き換える。
function matchDialogue(name) {
  const source = DB.dialogues[`ch3_${name}`];
  if (!source) throw new Error(`台本がありません: ch3_${name}`);
  const p = progress(), craft = p.craft;
  if (name === "national_result") return { ...source, lines: resultLines(source.lines, craft, state.flags._ch3_strategy) };
  if (name === "national_defeat") return { ...source, lines: defeatLines(source.lines, craft) };
  if (name === "national_craft") {
    const dialogue = chapterThreeWorkDialogue(state, source);
    const aroma = craft?.tournamentStory?.servedAroma;
    if (!judgesFor(p).includes("uezono") || !Number.isFinite(aroma)) return dialogue;
    const comment = source.branches[aroma >= 65 ? "uezono_aroma_good" : "uezono_aroma_work"];
    return { ...dialogue, lines: [...dialogue.lines, ...comment] };
  }
  if (name !== "national_adjustment") return source;
  // 最終評価だけの試合（FVO02）は、冒頭の中間投票の行を審査席の試喫の行（正本の branches.final_votes）に替える。
  const opening = p.finalOnly ? source.branches?.final_votes : null;
  const body = opening ? [...opening, ...source.lines.slice(opening.length)] : source.lines;
  const lines = body.map((line, index) => {
    if (index === body.length - 1) return { ...line, text: "二度目の調整へ。残りの葉と温度を確かめる。" };
    return line;
  });
  return { ...source, lines: adjustmentLines(lines, craft) };
}

async function read(owner, name) {
  if (!live(owner)) return false;
  showScreen("none", null);
  // 大会場面内で初めて名乗る人物の表示名を解禁する。未読で中断したら戻す。
  const reveals = name === "tournament_day" ? ["ayatori", "steve", "volk", ...JUDGES] : [];
  const newlyMet = reveals.filter(who => !state.met[who]);
  const newMetFlags = reveals.filter(who => !state.flags[`_met_${who}`]);
  for (const who of reveals.filter(who => who !== "emil")) markMet(who);
  hud(owner);
  const controller = new AbortController();
  owner.controller = controller;
  let completed = false;
  try {
    const result = await play(matchDialogue(name), { signal: controller.signal });
    completed = live(owner) && !!result && !result.cancelled;
    if (completed && name === "tournament_day") markMet("emil");
    return completed;
  } finally {
    if (owner.controller === controller) owner.controller = null;
    if (!completed && live(owner)) {
      for (const who of newlyMet) delete state.met[who];
      for (const who of newMetFlags) delete state.flags[`_met_${who}`];
    }
  }
}

function checkpoint(stage) { progress().stage = stage; save(); }

async function commentary(owner, event) {
  hud(owner);
  const controller = new AbortController(); owner.controller = controller;
  // 会話には中継の枠を付ける（TSH05。票が出てからは順位の札も）。台本の選び方・既読の記録は変えない。
  const p = progress();
  // 最終評価だけの試合（FVO02）は、結果発表まで順位の札を出さない。
  const rows = p.step >= 9 && p.voted && !p.finalOnly ? standings(p) : [];
  const result = await playTournamentEvent(owner.cs, event, { signal: controller.signal,
    live: liveOf("HAZE: NATIONAL TOKYO", event, rows, who => displayName(who, state)),
    // 合間の掛け合いの前にアイキャッチ（TSH11。いまの順位つき。既読なら出さない）。
    card: intervalCard(event, rows) });
  if (owner.controller === controller) owner.controller = null;
  if (!live(owner) || !result) return false;
  progress().craft = clone(owner.cs);
  save();
  return true;
}

// 課題フレーバー（第3章＝AH チョコレート）は大会が supply で無制限に支給するので、
// 私物を1gも持たずに来てもミックスで課題量を満たせる。0g到着の詰みは steps.js の supply 扱いで解消済み。
// 支給分は在庫を増やさず持ち越さないので、ここで在庫を補填しない（オーナー決定 2026-10-28 13:29）。

export async function runChapterThreeTournament() {
  if (state?.chapter !== 3 || (!state.flags._ch3_tournament &&
    (chapterDay(state) < 14 || chapterThreeProgress(state).stage < chapterThreeScenes(state).length))) return false;
  if (session) { session.active = false; session.continueRoot?.cleanupContinue(); session.controller?.abort(); }
  const owner = session = { state, active: true, busy: false, menuBusy: false, controller: null, cs: null };
  document.body.classList.remove("ch3-intro", "ch2-city", "ch2-main");
  document.body.classList.add("ch2-tournament", "ch3-tournament");
  window.addEventListener("pagehide", () => { owner.active = false; owner.continueRoot?.cleanupContinue(); owner.controller?.abort(); }, { once: true });
  await perform(owner, async () => {
    await Promise.all([loadTournamentCraftDialogue(), tournamentStylesReady()]);
    // 必要な場面が揃うまで、保存・日付・大会の試行回数を変更しない。
    const dialogues = await readDialogues("ch3_main", REQUIRED);
    if (!live(owner)) return;
    Object.assign(DB.dialogues, Object.fromEntries(REQUIRED.map(key => [key, dialogues[key]])));
    recoverStep(state);
    save();
    await enterScene(bgUrl(TOURNAMENT_VENUE_BG[3], "day"));
    if (live(owner)) await drive(owner);
  });
}

/**
 * 大会の朝、会場へ向かう前に届く恋人の応援（第1・2章の大会の朝と同じ形・IR19）。
 * 地元にいる恋人は配信で見る側の文面。東京に住む恋人（ましろ）と、訪問で東京に来ている恋人はいつもの文面。
 * 一度読めば既読になり、LOAD・再挑戦で重ねて届かない。
 */
async function morningCheers(owner) {
  syncTokyoVisits(state);
  const away = (state.lovers || []).filter(who => !TOKYO_RESIDENT_IDS.includes(who) && !visitingTokyo(state, who));
  showScreen("none", null);
  // 恋人の応援の後に、地元の店で中継を流す知らせ（#4688 案C）を同じ画面で読む。
  await readTournamentCheers({ away, others: chapterThreeCheers() });
  return live(owner);
}

// 優勝の場面の最後（まずスマホを探した）に続けて、地元から届いた反応を読む（#4688 案C）。届いていなければ何もしない。
async function victoryLime(owner) {
  const due = chapterThreeCongratulations();
  if (!due.length) return live(owner);
  const items = due.map(deliverLimeMessage);
  await openLime({ story: { items, title: "優勝のあと", time: "夕方", sequential: true } });
  if (!live(owner)) return false;
  save();
  return true;
}

function renderEntry(owner) {
  card(owner, "entry", "全国大会の朝。", "はじめ・洞吹・スティーブ・ヴォルク。四人が同時に一台を仕上げる。", [
    button(owner, "会場へ向かう", "start", async () => { checkpoint("opening"); await drive(owner); }, true),
  ], "審査員は千翠・チャコール博士・エミル・上園。最後に一人10点を投じる。");
}

function renderReady(owner) {
  void warmBenchEntry("tournament");
  void warmBenchEntry("tournament", "water");
  const { grams, minutes, rounds } = formatForChapter(3);
  card(owner, "ready", "一台で、最後まで。", `四人とも葉は${grams}g。提供後の${minutes}分間に${rounds}回調整して、最後の一口まで香りを保とう。`, [
    button(owner, "制作を始める", "craft-start", async () => {
      const p = progress();
      void warmGameOver();
      if (p.entry) restoreResources(state, p.entry);
      const assisted = p.retryAssist === true, assistLevel = chosenAssistLevel(p);
      startAttempt(state, null);
      applyAssistRecovery(state, assisted, maxStamina());
      owner.cs = newSession("tournament");
      owner.cs.eventTitle = "HAZE: NATIONAL TOKYO";
      owner.cs.audienceIds = ["sensu", ...judgesFor(p).filter(judge => judge !== "sensu")];
      owner.cs.retryAssist = assisted;
      owner.cs.retryAssistLevel = assistLevel;
      p.craft = clone(owner.cs);
      save();
      await drive(owner);
    }, true),
  ]);
}

function partialQuality(cs, round) {
  if (round === 3) return finalize(cs).total;
  // アルミを飛ばした一台は穴あけの点が無いので、ある工程だけで平均する。
  const parts = [cs.holes?.score, cs.heat?.score].filter(Number.isFinite);
  if (round >= 1) parts.push(computeShisha(cs).craftQuality);
  if (round >= 2) parts.push(cs.careHistory[0].score);
  return parts.reduce((sum, value) => sum + value, 0) / (parts.length || 1);
}

function partScores(cs, round) {
  if (!cs) return [];
  const parts = [cs.holes?.score, cs.heat?.score];
  if (round >= 1) parts.push(computeShisha(cs).craftQuality);
  if (round >= 2) parts.push(cs.careHistory?.[0]?.score);
  if (round >= 3) parts.push(...careRecords(cs).slice(1).map(care => care?.score));
  return parts.map((score, index) => ({ label: PART_LABELS[index], score }))
    .filter(part => Number.isFinite(part.score));
}

function contestantAvatar(who) {
  const icon = faceIconUrl(who), portrait = portraitInfo(who, "normal");
  if (!icon && !portrait) {
    return el("span.ch2-contest-avatar", { style: { display: "grid", placeItems: "center", background: "#393044",
      color: "#f7e7c2", fontSize: "13px", fontWeight: "800" }, "aria-hidden": "true",
    text: displayName(who, state).slice(0, 2) });
  }
  const image = el("img", { src: icon || portrait?.src, alt: "" });
  if (!icon && portrait) Object.assign(image.style, { width: "171px", height: "auto",
    left: `${18 - portrait.ax * 171}px`, top: `${2.7 - (1 - portrait.h - portrait.b) * 171 / portrait.aspect}px`, position: "absolute" });
  return el("span.ch2-contest-avatar", [image]);
}

function voteReason(p, cs, judges) {
  const last = p.lastVotes;
  if (!last) return null;
  const got = judges.reduce((sum, judge) => sum + (last[judge]?.points?.hajime || 0), 0);
  const names = ids => ids.map(judge => displayName(judge, state)).join("・");
  const first = judges.filter(judge => last[judge]?.first === "hajime");
  const second = judges.filter(judge => last[judge]?.second === "hajime");
  const secondPick = p.comparisonBallot ? "比較票で" : "二番手に";
  const who = [first.length ? `${names(first)}が一番に` : "", second.length ? `${names(second)}が${secondPick}` : ""]
    .filter(Boolean).join(" ");
  const noVotes = p.comparisonBallot ? "今回は本命票も比較票も入らなかった。" : "今回は、どの審査員の上位2人にも入らなかった。";
  // 最終評価だけの試合（FVO02）は票が一度きりなので「今回」と言わない。
  const gained = p.finalOnly ? `持ち点 +${got}点。` : `今回 +${got}点。`;
  const lines = [got > 0 ? `${gained}${who ? ` ${who}推した。` : ""}` : noVotes];
  const parts = partScores(cs, p.voted - 1);
  if (parts.length) {
    const weakest = parts.reduce((low, part) => part.score < low.score ? part : low);
    const step = weakest.label === "アルミ穴あけ" ? "holes" : weakest.label === "炭の温度" ? "heat" : weakest.label.includes("調整") ? "care" : "pull";
    const judge = step === "pull" ? "emil" : "dr_charcoal";
    lines.push(`${weakest.label}：${evaluationOf(weakest.score).mark}　${displayName(judge, state)}「${feedbackLine(judge, step, evaluationOf(weakest.score))}」`);
  }
  const affected = judges.filter(judge => last[judge]?.tactic?.affected);
  if (affected.length) {
    const judge = affected.find(who => last[who].tactic.affected === "hajime") || affected[0];
    const tactic = last[judge].tactic;
    const target = displayName(tactic.affected, state);
    const contrast = tactic.delta > 0 ? "香りが強く映った" : "香りが薄く映った";
    const others = affected.filter(who => who !== judge);
    lines.push(`千翠は水を飲んだ。${names([judge])}は水を挟まず、洞吹の直後に${target}を試喫。鋭い苦みの余韻で${contrast}（比較${tactic.delta > 0 ? "+" : ""}${tactic.delta}）。${others.length ? `${names(others)}にも残った。` : ""}`);
  } else if (judges.some(judge => last[judge]?.tactic)) {
    lines.push("千翠は水を飲んだ。ほかの席も試喫順と給水が噛み合わず、洞吹の鋭い苦みは直後の比較に残らなかった。");
  }
  return lines;
}

/** splash: この場で結果が決まった時だけ、票が出そろった後に大見出しを出す（TSH10） */
function renderVotes(owner, final = false, { splash = false } = {}) {
  playBgm("bgm_judging");
  // 途中の持ち点は判の一打、最終結果は会場の拍手（1位はファンファーレも）。第1章の結果発表（craft/result.js）とそろえる。
  const reaction = () => {
    if (final) { SE.crowd?.(2.4); if (progress().result?.rank === 1) SE.fanfare?.(); }
    else SE.stamp?.();
  };
  const p = progress(), judges = judgesFor(p), rows = final ? p.result.rows : standings(p);
  const craft = owner.cs || (p.craft ? clone(p.craft) : null);
  const reason = voteReasonBlock(voteReason(p, craft, judges), id("vote-reason"), final);
  const verdict = final ? tournamentResultReason(rows, { rounds: p.roundVotes, quality: p.quality, careCount: careRounds(craft) }) : null;
  // 最終結果だけに、実際の記録から2行を添える（第1章の結果表と同じ判定）。
  const review = final ? craftReviewBlock(craftReviewLines(craft), id("craft-review")) : null;
  const row = value => el(`li.ch2-contest-rival${value.id === "hajime" ? ".me" : ""}`, {
    dataset: { contestant: value.id, rank: String(value.rank) },
  }, [
    el("b.rank-medal", { text: String(value.rank) }), contestantAvatar(value.id),
    el("span", { text: displayName(value.id, state) }), contestStack(p.votes, value.id, judges, p.baseVotes || {}),
    el("strong", [String(value.points), el("small", { text: "pt" })]),
  ]);
  const judgeFace = judge => { const face = contestantAvatar(judge); face.classList.add("judge-face"); return face; };
  const panel = judgePanel(p.votes, judges, { cls: ".ch2-contest-judges", face: judgeFace, craft: final ? craft : null });
  const cardAction = final ? flavorCardButton({ mix: craft?.mix, event: "HAZE: NATIONAL TOKYO" }) : null;
  const screen = card(owner, final ? "result" : "votes", final ? "全国大会の結果" : "いま、動いた持ち点。",
    verdict ? el("div.ch2-contest-description.tournament-result-reason", { text: verdict, dataset: { test: "tournament-result-reason" } })
      : final ? `はじめは${p.result.rank}位。審査員${judges.length}人、それぞれの10点が出揃いました。`
      : ["全台の提供が終わりました。まずは準備工程の得票です。", "提供を終えた一台。次は客席での調整。",
        "一度目の調整を終え、同じ一台をもう一度確かめます。"][p.voted - 1], [
      cardAction,
      button(owner, final ? "結果を受け止める" : p.voted === 1 ? "提供の評価へ" : "続きを作る", "continue", async () => {
        if (!final && p.voted === 1) {
          checkpoint("national_craft");
          return drive(owner);
        }
        if (final && p.result.rank === 1) clearContinueHistory(state);
        checkpoint(final ? p.result.rank === 1 ? "victory" : "defeat" : "craft");
        await drive(owner);
      }, true),
    ].filter(Boolean), "", "", [
      final ? null : reason,
      p.baseVotes ? el("p.ch2-contest-note", { text: "全出場者に基礎票1点" }) : null,
      el("section.ch2-contest-board", { style: contestScale(rows, judges) }, [judgeLegend(judges), el("ol.ch2-contest-ranking", rows.map(row))]),
      panel,
      final ? reason : null, review,
      el("p.ch2-contest-note", { text: p.finalOnly ? "同点なら一台の出来栄えで順位を決める。" : "一度入れた点は戻らない。同点なら一台の出来栄えで順位を決める。" }),
    ]);
  // 票が入る瞬間（TSH05）: 審査員ごとに票が飛び、点が数え上がり、並びが入れ替わる。同じ回を見せるのは一度だけ（再表示は出そろった板から）。
  const shown = `${p.attempts ?? 0}:${p.voted}:${final ? "result" : "votes"}`;
  const show = owner.votesShown === shown ? { moved: false } : contestCeremony({
    ballot: { chapter: 3, round: final ? 4 : p.voted, event: "HAZE: NATIONAL TOKYO", craft, finalOnly: !!p.finalOnly },
    root: screen, judges, contestants: CONTESTANTS, votes: p.votes, last: p.lastVotes, base: p.baseVotes || {}, rows, quality: p.quality || {},
    buttons: [...screen.querySelectorAll(".ch2-contest-actions button")],
    late: [...screen.querySelectorAll(`.ch2-contest-reason${final ? ", .ch2-contest-description" : ""}`)],
    sting: { eyebrow: "HAZE: NATIONAL TOKYO", title: final ? "FINAL VOTE" : "JUDGES' VOTE", sub: final && !p.finalOnly ? "最後の票が入ります" : "審査員の票が入ります" },
  });
  owner.votesShown = shown;
  // 票が出そろったら（TSH10）: この場で結果が決まった時だけ大見出し、優勝なら板に紙吹雪。押す所へフォーカスを戻す。
  const finish = async () => {
    if (!live(owner) || !screen.isConnected) return;
    reaction();
    if (!final || !splash) return;
    const rank = p.result.rank;
    await resultSplash(rank, { event: "HAZE: NATIONAL TOKYO" });
    if (!live(owner) || !screen.isConnected) return;
    if (rank === 1) showConfetti(screen, { count: 90 });
    screen.querySelector(".ch2-contest-actions .btn.primary")?.focus({ preventScroll: true });
  };
  if (show.moved) show.done.then(finish);
  else finish();
}

async function renderDefeat(owner, variant = null) {
  const p = progress();
  broadcast.clearComments();
  if (p.result && !p.defeatRead) {
    if (!await read(owner, "national_defeat")) return;
    p.defeatRead = true;
    save();
  }
  // 同じ敗北の再表示では数え直さない。第1・2章と同じ20秒のCONTINUE画面へ（#1909）。
  recordTournamentLoss(p);
  save();
  owner.continueRoot?.cleanupContinue();
  const context = recordContinueContext(owner.state, p, p.attempts,
    craftContinueContext(p.craft, { chapter: 3, reason: p.failure || "rank", rank: p.result?.rank }));
  await warmGameOver();
  if (!live(owner)) return;
  hud(owner, true); // MENU は SAVE/LOAD を残す。モーダル中は共通の時計と音が止まる。
  // 1敗目からは、再挑戦を押した同じ画面で難易度を選ぶ（WIN14）。
  const root = buildGameOver({ context, variant, difficulty: retryAssistOffer(p),
    onRetry: level => perform(owner, async () => {
      if (!live(owner) || !root.isConnected || progress() !== p) return;
      applyRetryAssistChoice(p, level);
      owner.cs = null;
      checkpoint("ready");
      renderReady(owner);
    }),
    onTitle: () => { if (live(owner)) { owner.active = false; owner.controller?.abort(); location.reload(); } },
  });
  owner.continueRoot = root;
  root.dataset.test = id("defeat");
  root.querySelector(".go-retry").dataset.test = id("retry");
  // この場で負けが決まった時だけ、色が抜けて煙が途切れる入り（#2688 A19）。再表示・LOAD後は出さない
  const fade = (owner.resultShown && !owner.defeatFaded && (owner.defeatFaded = true) && await defeatFade()) || (async () => {});
  if (!live(owner)) { await fade(); return; }
  showScreen("end", root);
  await fade();
}

function renderComplete(owner) {
  const p = progress();
  if (p.result?.rank !== 1 || !state.flags._ch3_tournament_won)
    throw new Error("全国大会の勝利記録を確認できません");
  playBgm("bgm_aftermath");
  const next = button(owner, "第三章の続きへ", "aftermath", async () => {
    const mod = await withSceneLoading(import("./ch3-aftermath.js"), "第三章の続きを準備しています…");
    await mod.runChapterThreeAftermath();
  }, true);
  const actions = completionActions(owner, button, next, { onTitle: () => { save(); location.reload(); } });
  card(owner, "complete", "全国大会・優勝／日本第一代表", "四人の一試合で、はじめが日本の第一代表になった。東京で伝えることが、まだ残っている。", actions, "", "", [
    // 賞金は recordResult で優勝確定時に一度だけ加算済み。ここでは受け取ったことだけを見せる（#1658 ⑦）。
    p?.prizePaid ? el("p.ch2-contest-note", { dataset: { test: id("prize") }, text: Number.isFinite(p.prizeReceived)
      ? p.prizeReceived > 0 ? `優勝賞金 ${yen(p.prizeReceived)} を受け取った。` : "優勝賞金は所持金の上限に達したため加算されなかった。"
      : "優勝賞金を受け取った。" }) : null,
  ]);
}

function renderError(owner, error) {
  broadcast.clearComments();
  card(owner, "error", "全国大会を再開できませんでした", "通信と保存地点を確認してください。確定した工程から再開できます。", [
    button(owner, "もう一度読み込む", "reload", chapterRetryAction(error, () => runChapterThreeTournament()), true),
    ...chapterRecoveryActions(error, owner, button, chapterThreeProgress),
  ]);
}

async function drive(owner) {
  while (live(owner)) {
    const p = progress();
    if (p.stage === "entry") {
      if (!await morningCheers(owner)) return;
      renderEntry(owner);
      return;
    }
    if (p.stage === "opening") {
      // 第2章と同じく、開会の会話は待機曲、入場で大会曲へ切り替える（#6027）。
      playBgm("bgm_standby");
      if (!await read(owner, "tournament_day")) return;
      playBgm("bgm_tournament_edm");
      await playEntrance(3);
      if (!live(owner)) return;
      if (!await recallTournamentEve() || !live(owner)) return;
      checkpoint("ready");
    } else if (p.stage === "ready") { renderReady(owner); return; }
    else if (p.stage === "craft") {
      owner.cs ||= clone(p.craft);
      const cs = owner.cs;
      playBgm("bgm_tournament_craft", { continueCraft: true });
      // 投票の後、調整に入る合間の掛け合い（#1290）。見た目は commentary と同じ経路で一度だけ。
      // 作り始める直前（開始前）と吸い出しの前（審査員への提供開始）の掛け合い（#3060）。
      const interlude = p.step === 0 ? "prestart" : p.step === 8 ? "serve" : p.step === 9 ? "interlude1" : p.step === 10 ? "interlude2" : null;
      if (interlude && !await commentary(owner, interlude)) return;
      const event = TOURNAMENT_STORY_STEPS.get(p.step);
      if (event && !await commentary(owner, event)) return;
      hud(owner);
      openBench(cs, { steps: CRAFT_STEPS });
      await waitBenchReady(cs);
      if (!live(owner)) return;
      const top = benchRoot(cs)?.querySelector(".bench-top");
      if (!top?.querySelector(`[data-test="${id("menu")}"]`)) top?.append(menuButton(owner));
      beginStep(state);
      save();
      broadcast.block(cs, STEP_IDS[p.step]);
      const completed = await STEPS[p.step](cs);
      if (!live(owner)) return;
      if (completed === false) {
        // 吸い出しの画面離脱は敗北ではない。工程前の資源と制作保存地点へ戻す。
        recoverStep(state);
        owner.cs = null;
        save();
        renderError(owner);
        return;
      }
      if (!advanceTournamentCraft({ state, progress: p, craft: cs, finishStep, milestones: voteBoundaries(cs), onMilestone: boundary => {
        p.craft = clone(cs);
        if (boundary.after !== "milestone") {
          // 最終評価だけの試合（FVO02）は途中の板を出さず、提供後の場面へそのまま進む。
          p.stage = boundary.after === "national_craft" && !p.finalOnly ? "votes" : boundary.after;
        } else {
          const { round } = boundary;
          const quality = partialQuality(cs, round);
          // Final scoring creates parts/total; persist them before the tasting save boundary.
          p.craft = clone(cs);
          if (!castVotes(p, round, quality, difficultyForRun(state, difficultyEvidence(state)))) throw new Error("全国大会の投票地点を確認できません");
          p.stage = round === 0 ? "craft" : "tasting";
          if (p.stage === "tasting") { const result = recordResult(state, cs.total); if (result.rank === 1) notifyMastery(gainBattleMastery(state, cs.mix, DB.flavorById), cs.mix); awardTournamentExp(result.rank, cs); }
        }
      } })) continue;
    } else if (p.stage === "national_craft") {
      if (!await read(owner, "national_craft")) return;
      voteAfterDialogue(p, "national_craft");
      checkpoint(p.finalOnly ? "craft" : "votes");
    } else if (p.stage === "national_adjustment") {
      if (!await read(owner, "national_adjustment")) return;
      voteAfterDialogue(p, "national_adjustment");
      checkpoint(p.finalOnly ? "craft" : "votes");
    } else if (p.stage === "tasting") {
      owner.cs ||= clone(p.craft);
      playBgm("bgm_judging");
      // 最後の調整の後、手を離した四人の待ち時間（#3097 第2弾。第2章の interlude3 に当たる）。講評を読んだ保存には後から出さない。
      if (!owner.cs.tournamentStory?.seen?.includes("tasting") && !await commentary(owner, "interlude3")) return;
      if (!await commentary(owner, "tasting")) return;
      // 結果発表前の掛け合い（#3060）。
      if (!await commentary(owner, "preresult")) return;
      // この場で結果が決まった（LOAD後の再表示ではない）。結果の板の前に10カウントを流す印（TSH10）。
      owner.revealNow = progress().attempts ?? true;
      checkpoint("result");
      owner.hush = true; // この場で発表へ進んだ時だけ、結果の前に会場の光を絞る（#3965）。再開では出さない
    } else if (p.stage === "votes") {
      // 旧セーブの準備票は確定済み。吸い出しから再開して、提供後に公開する。
      if (p.step === 8) { checkpoint("craft"); continue; }
      renderVotes(owner); return;
    } else if (p.stage === "result") {
      // この場で結果を出したことを覚える。敗北の入り（#2688 A19）は、この場で負けが決まった時だけ出す
      if (p.result) owner.resultShown = true;
      playBgm("bgm_judging");
      // この場で結果が決まった時だけ、板の前に10カウント（TSH10）。LOAD後の再表示・旧保存では流さない。
      const reveal = !!p.result && owner.revealNow === (p.attempts ?? true);
      owner.revealNow = null;
      // この場で発表へ進んだ時だけ、結果の前に会場の光を絞る（#3965 TMG62）。
      const hush = owner.hush;
      owner.hush = false;
      if (reveal) {
        hud(owner);
        // 光が絞られて暗くなった所に10カウントの画面を置き、光が開くと数え始める（TMG62 と TSH10 をつなぐ）。
        let counting = null;
        const startCount = () => {
          counting = resultCountdown(owner.cs || clone(p.craft), countdownKind(p.result.rank), null, { contestants: CONTESTANTS, progress: p,
            event: "HAZE: NATIONAL TOKYO", sub: `審査員${judgesFor(p).length}人、${p.finalOnly ? "" : "最後の"}持ち点の行方。`, nameOf: who => displayName(who, state) });
        };
        if (hush) await sceneMoment("stageHush", startCount);
        else startCount();
        await counting;
        if (!live(owner)) return;
        playBgm("bgm_judging"); renderVotes(owner, true, { splash: true }); return;
      }
      // 光を絞り、暗い間に結果の画面を出す。見せるだけで、順位・点・保存地点は変えない
      if (hush) await sceneMoment("stageHush", () => { if (live(owner)) renderVotes(owner, true); });
      else renderVotes(owner, true);
      return;
    }
    else if (p.stage === "defeat") { await renderDefeat(owner); return; }
    else if (p.stage === "victory") {
      if (p.result?.rank !== 1) throw new Error("全国大会の結果と勝利場面が一致しません");
      playBgm("bgm_aftermath");
      if (!await read(owner, "national_result")) return;
      if (!await victoryLime(owner)) return;
      state.flags._ch3_tournament_won = true;
      state.flags._ch3_japan_first_representative = true;
      state.phase = "aftermath";
      checkpoint("complete");
    } else if (p.stage === "complete") { renderComplete(owner); return; }
    else throw new ChapterSaveError(3, `不明な全国大会の保存地点: ${p.stage}`, "_ch3_tournament.stage");
  }
}

