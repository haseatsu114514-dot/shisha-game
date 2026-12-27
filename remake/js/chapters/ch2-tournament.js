import { recallTournamentEve } from "./tournament-eve.js";
import { guardCompletionCardInput, trackCompletionTaps } from "./completion-card-input.js";
import { createChapterCard } from "../core/chapter-card.js";
import { ROOMS } from "./ch2-city-data.js";
import { playEntrance } from "./tournament-entrance.js";
import { defeatFade } from "../core/transitions.js";
import { advanceTournamentCraft } from "./tournament-craft-runner.js";
import { buildGameOver, warmGameOver } from "./gameover.js";
import { craftContinueContext, recordContinueContext, clearContinueHistory } from "./continue-context.js";
// HAZE: OPEN CLOUD。一試合の制作と、各工程の確定済み状態だけを保存する。
import { DB, bgUrl, displayName, faceIconUrl, portraitInfo, CHAPTER_DIALOGUE_FILES, loadTournamentCraftDialogue } from "../core/data.js";
import { TOURNAMENT_VENUE_BG } from "../core/tournament-venues.js";
import { el, yen } from "../core/util.js";
import { completionActions, createChapterActions } from "../core/chapter-actions.js";
import { createChapterMenu } from "../core/chapter-menu.js";
import { chapterRecoveryActions, chapterRetryAction } from "../core/chapter-recovery.js";
import { ChapterSaveError } from "../core/chapter-save.js";
import { state, save, markMet } from "../core/state.js";
import { difficultyForRun } from "../core/ngplus-difficulty.js";
import { difficultyEvidence } from "../core/cycle-start.js";
import { layers, showScreen, setBg, enterScene, imageReady, withChapterLoading } from "../core/ui.js";
import { maxStamina } from "../core/stats.js";
import { awardTournamentExp, awardChapterClearExp } from "../core/growth.js";
import { gainBattleMastery } from "../core/flavor-mastery.js";
import { notifyMastery } from "../core/mastery-notice.js";
import { recordTournamentLoss, retryAssistOffer, applyRetryAssistChoice } from "./retry-assist.js";
import { chosenAssistLevel } from "../craft/retry-assist-level.js";
import { applyAssistRecovery } from "./tournament-resources.js";
import { play } from "../vn/engine.js";
import { deliverLimeMessage, openLime } from "../daily/phone.js";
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
import { craftRecognition } from "../craft/recognition.js";
import { chapterGrowthChart } from "../daily/status.js";
import { levelGrowth } from "../core/growth-mode.js";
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
import { strawberryTournamentMemory } from "./ch2-story-data.js";
import { readDialogues } from "../core/chapter-data.js";
import { chapterTwoCheers, chapterTwoCongratulations, recordSentLime } from "./ch2-lime.js";
import { CH2_SCENE_BACKGROUNDS } from "../core/city-locations.js";
import { chapterTwoJudges, CONTESTANTS, byChapterTwoTie, tournamentProgress, restoreResources,
  startAttempt, recoverStep, beginStep, finishStep, castVotes, standings, recordResult } from "./ch2-tournament-state.js";

const REQUIRED = ["lobby", "entrance", "stations", "rules", "verdict", "farewell", "tasteless", "ageha_heart"].map(id => `ch2_tournament_${id}`);
// SETUPの確定境界に水を含める。途中LOADはSETUP先頭から、確定後はMIXから。
const setupWithWater = async cs => { await stepSetup(cs); await stepWater(cs); };
const STEPS = [setupWithWater, stepMix, stepPack, runHoles, stepPlace, runHeat,
  stepSteamTime, runSteamDodge, cs => runPull(cs, { holdFailedResult: true }),
  cs => runCare(cs, { round: 1, holdFailedResult: true }), cs => runCare(cs, { round: 2, holdFailedResult: true })];
const STEP_IDS = ["setup", "mix", "pack", "foil", "place", "coalfire", "steam", "steam", "pull", "adjust", "adjust"];
// 第2章の4票は各工程の確定直後に投入する（第3章の台詞読了待ちとは異なる）。
const VOTE_BOUNDARIES = new Map([[8, 0], [9, 1], [10, 2], [11, 3]]);
const clone = value => JSON.parse(JSON.stringify(value));
const id = name => `ch2-tournament-${name}`;
let session;
const live = owner => session === owner && owner.active && owner.state === state;
const progress = () => tournamentProgress(state);

const { button, perform } = createChapterActions({ card: true, current: live, test: id, logName: "[ch2 tournament]", renderError });
function menuButton(owner) {
  return el("button.btn.ch2-tournament-menu", { type: "button", text: "MENU", dataset: { test: id("menu") }, onclick: () => openMenu(owner) });
}
const openMenu = createChapterMenu({
  current: live, test: id, title: "県大会 MENU", body: "再開は中断した工程の始めから。再挑戦は制作の最初からです。",
  rulesAvailable: () => true, rulesLabel: "大会の規則",
  onLeave: owner => owner.continueRoot?.cleanupContinue(),
});
function hud(owner, visible = false) {
  layers.hud.replaceChildren(...(visible ? [el("div.ch2-tournament-vn-menu", [menuButton(owner)])] : []));
  layers.hud.classList.toggle("show", visible);
}
const card = createChapterCard({ hud, screen: "ch2-tournament", test: id,
  heading: "第二章・DAY14 ／ HAZE: OPEN CLOUD", menuButton, guardCompletionCardInput,
  includeScene: false, returnScreen: true });

async function read(owner, name) {
  if (!live(owner)) return false;
  const key = `ch2_tournament_${name}`;
  if (!DB.dialogues[key]) throw new Error(`台本がありません: ${key}`);
  showScreen("none", null); hud(owner, true);
  const controller = new AbortController(); owner.controller = controller;
  const script = name === "stations" ? strawberryTournamentMemory(DB.dialogues[key], state) : key;
  const taps = name === "ageha_heart" ? trackCompletionTaps() : null;
  const result = await play(script, { signal: controller.signal, onAdvanceInput: taps?.record });
  if (result && !result.cancelled) owner.completionTaps = taps;
  if (owner.controller === controller) owner.controller = null;
  return live(owner) && !!result && !result.cancelled;
}
// others: スミさんの連絡と一緒に読む応援・祝福。受信箱を閉じても、全通の読了まで章を進めない。
async function message(owner, suffix, lines, others = () => []) {
  hud(owner);
  const key = `ch2_tournament_sumi_${suffix}`;
  let notice = state.inbox.find(item => item.id === key);
  if (!notice) {
    const before = others().map(m => state.inbox.find(item => item.id === m.id) || deliverLimeMessage(m));
    notice = deliverLimeMessage({ id: key, sender: "sumi", type: "message", messages: lines, afterClose: [] });
    // スミさんを先に読んで閉じたりLOADしても、未読の応援・返事待ちの祝福を飛ばさない。
    // 旧保存にはこの欄がなく、その時点で先行トークは読了済みなので追加しない。
    notice.requiredMessageIds = before.map(item => item.id);
    save();
  }
  const required = [...(notice.requiredMessageIds || []), key];
  const pending = () => required.find(id => !state.inbox.find(item => item.id === id)?.done);
  const next = pending();
  if (!next) return true;
  const item = state.inbox.find(item => item.id === next);
  await openLime({ sender: item?.account || item?.msg.sender || "sumi" });
  if (!live(owner)) return false;
  save();
  return !pending();
}
function checkpoint(stage) { progress().stage = stage; save(); }
// 東京への連絡カードの案内文。次に開くのが未読の祝福なら、スミさんのトークが先に開くように見せない（#5656）。
function tokyoMessageGuide() {
  const key = "ch2_tournament_sumi_tokyo";
  const notice = state.inbox.find(item => item.id === key);
  if (!notice) return "スミさんからのLIMEを読んで、次の行き先を確かめよう。";
  const required = [...(notice.requiredMessageIds || []), key];
  const next = required.find(id => !state.inbox.find(item => item.id === id)?.done);
  if (!next || next === key) return "スミさんからのLIMEを読んで、次の行き先を確かめよう。";
  return "みんなからのLIMEを確認してから、スミさんの連絡で次の行き先を確かめよう。";
}

async function commentary(owner, event) {
  hud(owner, true);
  const controller = new AbortController(); owner.controller = controller;
  // 掛け合いは保存済みの実際の票を読んで台詞を選ぶ（#1649）。会話には中継の枠を付ける（TSH05。票が出てからは順位の札も）。
  const p = progress();
  // 最終評価だけの試合（FVO01）は、結果発表まで順位の札を出さない。
  const rows = p.step >= 9 && p.voted && !p.finalOnly ? standings(p) : [];
  const result = await playTournamentEvent(owner.cs, event, { signal: controller.signal, context: { progress: clone(p) },
    live: liveOf("HAZE: OPEN CLOUD", event, rows, who => displayName(who, state)),
    // 合間の掛け合いの前にアイキャッチ（TSH11。いまの順位つき。既読なら出さない）。
    card: intervalCard(event, rows) });
  if (owner.controller === controller) owner.controller = null;
  if (!live(owner) || !result) return false;
  progress().craft = clone(owner.cs); save();
  return true;
}

export async function runChapterTwoTournament() {
  if (session) { session.active = false; session.continueRoot?.cleanupContinue(); session.controller?.abort(); }
  const owner = session = { state, active: true, busy: false, menuBusy: false, cs: null };
  document.body.classList.remove("ch2-city");
  document.body.classList.add("ch2-tournament");
  window.addEventListener("pagehide", () => { owner.active = false; owner.continueRoot?.cleanupContinue(); owner.controller?.abort(); }, { once: true });
  await perform(owner, async () => {
    await Promise.all([loadTournamentCraftDialogue(), tournamentStylesReady()]);
    // 全場面が揃うまでDAY14の保存や在庫を変更しない。
    const dialogues = await readDialogues(CHAPTER_DIALOGUE_FILES.ch2Tournament, REQUIRED);
    if (!live(owner)) return;
    Object.assign(DB.dialogues, Object.fromEntries(REQUIRED.map(key => [key, dialogues[key]])));
    recoverStep(state);
    save();
    await enterScene(bgUrl(TOURNAMENT_VENUE_BG[2], "day"));
    if (live(owner)) await drive(owner);
  });
}

function renderEntry(owner) {
  const notice = state.inbox.find(item => item.id === "ch2_tournament_sumi_morning");
  const remaining = notice && [...(notice.requiredMessageIds || []), notice.id]
    .filter(id => !state.inbox.find(item => item.id === id)?.done).length;
  const guide = remaining ? `応援のLIMEがあと${remaining}件。トーク一覧から全部読んで、スマホを閉じよう。`
    : "はじめ・あげは・神崎竜二・クラウド。4人一斉、一台を仕上げる一発勝負。";
  card(owner, "entry", "県大会の朝。", guide, [
    button(owner, "LIMEを読んで会場へ", "start", async () => { checkpoint("morning"); await drive(owner); }, true),
  ], "課題はストロベリー。アフサールの新作を主催者が支給。制作から提供、その後の調整まで同じ一台で行います。");
}
function renderReady(owner) {
  void warmBenchEntry("tournament");
  card(owner, "ready", "一台で、最後まで。", "全員15gで制作。提供後の30分間に、同じ一台を2回調整します。", [
    button(owner, "制作を始める", "craft-start", async () => {
      const p = progress();
      void warmGameOver();
      if (p.entry) restoreResources(state, p.entry);
      const assisted = p.retryAssist === true, assistLevel = chosenAssistLevel(p);
      startAttempt(state, null);
      applyAssistRecovery(state, assisted, maxStamina());
      owner.cs = newSession("tournament");
      owner.cs.eventTitle = "HAZE: OPEN CLOUD";
      state.flags._ch2_samechan_judge = chapterTwoJudges(p)[0] === "samechan";
      owner.cs.retryAssist = assisted; // 救済は次の一台だけ（#590）
      owner.cs.retryAssistLevel = assistLevel; // 選んだ段を今回の一台だけに適用する（WIN13）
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
function contestantAvatar(who) {
  const icon = faceIconUrl(who), portrait = portraitInfo(who, "normal");
  const image = el("img", { src: icon || portrait?.src, alt: "" });
  // 顔アイコン未制作の2人も、既存立ち絵の頭部を同じ枠に収める。
  if (!icon && portrait) Object.assign(image.style, { width: "171px", height: "auto",
    left: `${18 - portrait.ax * 171}px`, top: `${2.7 - (1 - portrait.h - portrait.b) * 171 / portrait.aspect}px`, position: "absolute" });
  return el("span.ch2-contest-avatar", [image]);
}
/** 工程の得点。partialQuality と同じ順・同じ値（表示用の名前だけ足す）。 */
const PART_LABELS = ["アルミ穴あけ", "炭の温度", "蒸らしと吸い出し", "一度目の調整", "二度目の調整"];
function partScores(cs, round) {
  if (!cs) return [];
  const parts = [cs.holes?.score, cs.heat?.score];
  if (round >= 1) parts.push(computeShisha(cs).craftQuality);
  if (round >= 2) parts.push(cs.careHistory?.[0]?.score);
  if (round >= 3) parts.push(cs.careHistory?.[1]?.score);
  return parts.map((score, i) => ({ label: PART_LABELS[i], score })).filter(part => Number.isFinite(part.score));
}
/** #909: 票が動いた理由を、実際の票と工程の得点だけから2行で。記録の無い旧保存では出さない。 */
export function voteReason(p, cs, final = false) {
  const last = p.lastVotes;
  if (!last) return null;
  const judges = chapterTwoJudges(p);
  const got = judges.reduce((sum, j) => sum + (last[j]?.points?.hajime || 0), 0);
  const names = list => list.map(j => displayName(j, state)).join("・");
  const firsts = judges.filter(j => last[j]?.first === "hajime"), seconds = judges.filter(j => last[j]?.second === "hajime");
  const secondPick = p.comparisonBallot ? "比較票で" : "二番手に";
  const who = [firsts.length ? `${names(firsts)}が一番に` : "", seconds.length ? `${names(seconds)}が${secondPick}` : ""].filter(Boolean).join("、");
  const noVotes = p.comparisonBallot ? "今回は本命票も比較票も入らなかった。" : "今回は、どの審査員の上位2人にも入らなかった。";
  // 最終評価だけの試合（FVO01）は票が一度きりなので「今回」と言わない。
  const gained = p.finalOnly ? `持ち点 +${got}点。` : `今回 +${got}点。`;
  const lines = [got > 0 ? `${gained}${who ? `${who}推した。` : ""}` : noVotes];
  if (final && p.finalOnly) lines[0] += "顔の下の目盛りは残りの持ち点。全員が10点を使い切った。";
  const parts = partScores(cs, p.voted - 1);
  if (parts.length) {
    const weakest = parts.reduce((low, part) => part.score < low.score ? part : low);
    const step = weakest.label === "アルミ穴あけ" ? "holes" : weakest.label === "炭の温度" ? "heat" : weakest.label.includes("調整") ? "care" : "pull";
    const judge = step === "pull" ? judges[0] : "dr_charcoal";
    lines.push(`${weakest.label}：${evaluationOf(weakest.score).mark}　${displayName(judge, state)}「${feedbackLine(judge, step, evaluationOf(weakest.score))}」`);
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
  const p = progress(), rows = final ? p.result.rows : standings(p);
  const seats = chapterTwoJudges(p);
  const craft = owner.cs || (p.craft ? clone(p.craft) : null);
  const reason = voteReasonBlock(voteReason(p, craft, final), id("vote-reason"), final);
  const verdict = final ? tournamentResultReason(rows, { rounds: p.roundVotes, quality: p.quality }) : null;
  // 最終結果だけに、実際の記録から2行を添える（第1章の結果表と同じ判定）。
  const review = final ? craftReviewBlock(craftReviewLines(craft), id("craft-review")) : null;
  const row = value => el(`li.ch2-contest-rival${value.id === "hajime" ? ".me" : ""}`, { dataset: { contestant: value.id, rank: String(value.rank) } }, [
    el("b.rank-medal", { text: String(value.rank) }), contestantAvatar(value.id),
    el("span", { text: displayName(value.id, state) }), contestStack(p.votes, value.id, seats, p.baseVotes || {}),
    el("strong", [String(value.points), el("small", { text: "pt" })]),
  ]);
  const judgeFace = judge => { const face = contestantAvatar(judge); face.classList.add("judge-face"); return face; };
  const judges = judgePanel(p.votes, seats, { cls: ".ch2-contest-judges", face: judgeFace, craft: final ? craft : null });
  const cardAction = final ? flavorCardButton({ mix: craft?.mix, event: "HAZE: OPEN CLOUD" }) : null;
  const screen = card(owner, final ? "result" : "votes", final ? "県大会の結果" : "いま、動いた持ち点。",
    verdict ? el("div.ch2-contest-description.tournament-result-reason", { text: verdict, dataset: { test: "tournament-result-reason" } })
      : final ? `はじめは${p.result.rank}位。審査員3人、それぞれの10点が出揃いました。` : ["全台の提供が終わりました。まずは準備工程の得票です。", "提供を終えた一台。次は客席での調整。", "一度目の調整を終え、同じ一台をもう一度確かめます。"][p.voted - 1], [
      cardAction,
      button(owner, final ? (p.result.rank === 1 ? "結果を受け止める" : "再挑戦するか選ぶ") : p.voted === 1 ? "提供の評価へ" : "続きを作る", "continue", async () => {
        if (!final && p.voted === 1) {
          castVotes(p, 1, partialQuality(p.craft, 1), difficultyForRun(state, difficultyEvidence(state)));
          checkpoint("votes");
          return drive(owner);
        }
        if (final && p.result.rank === 1) clearContinueHistory(state);
        checkpoint(final ? p.result.rank === 1 ? "farewell" : "defeat" : "craft"); await drive(owner);
      }, true),
    ].filter(Boolean), "", "", [final ? null : reason,
      p.baseVotes ? el("p.ch2-contest-note", { text: "全出場者に基礎票1点" }) : null,
      el("section.ch2-contest-board", { style: contestScale(rows, seats) }, [judgeLegend(seats), el("ol.ch2-contest-ranking", rows.map(row))]), judges,
      final ? reason : null, review,
      el("p.ch2-contest-note", { text: p.finalOnly ? "同点の場合は一台の出来栄えで順位を決めます。" : "投入された点は戻りません。同点の場合は一台の出来栄えで順位を決めます。" })]);
  // 票が入る瞬間（TSH05）: 審査員ごとに票が飛び、点が数え上がり、並びが入れ替わる。同じ回を見せるのは一度だけ（再表示は出そろった板から）。
  const shown = `${p.attempts ?? 0}:${p.voted}:${final ? "result" : "votes"}`;
  const show = owner.votesShown === shown ? { moved: false } : contestCeremony({
    ballot: { chapter: 2, round: final ? 4 : p.voted, event: "HAZE: OPEN CLOUD", craft, finalOnly: !!p.finalOnly },
    root: screen, judges: seats, contestants: CONTESTANTS, votes: p.votes, last: p.lastVotes, base: p.baseVotes || {}, rows, quality: p.quality || {},
    tie: byChapterTwoTie,
    buttons: [...screen.querySelectorAll(".ch2-contest-actions button")],
    late: [...screen.querySelectorAll(`.ch2-contest-reason${final ? ", .ch2-contest-description" : ""}`)],
    sting: { eyebrow: "HAZE: OPEN CLOUD", title: final ? "FINAL VOTE" : "JUDGES' VOTE", sub: final && !p.finalOnly ? "最後の票が入ります" : "審査員の票が入ります" },
  });
  owner.votesShown = shown;
  // 票が出そろったら（TSH10）: この場で結果が決まった時だけ大見出し、優勝なら板に紙吹雪。押す所へフォーカスを戻す。
  const finish = async () => {
    if (!live(owner) || !screen.isConnected) return;
    reaction();
    if (!final || !splash) return;
    const rank = p.result.rank;
    await resultSplash(rank, { event: "HAZE: OPEN CLOUD", face: rank === 1 ? "normal" : null });
    if (!live(owner) || !screen.isConnected) return;
    if (rank === 1) showConfetti(screen, { count: 90 });
    screen.querySelector(".ch2-contest-actions .btn.primary")?.focus({ preventScroll: true });
  };
  if (show.moved) show.done.then(finish);
  else finish();
}
async function renderDefeat(owner, variant = null) {
  const p = progress(); broadcast.clearComments();
  // 同じ敗北の再表示では数え直さない。1敗目から第1章と同じ救済を選べる（#590）。
  recordTournamentLoss(p); save();
  owner.continueRoot?.cleanupContinue();
  const context = recordContinueContext(owner.state, p, p.attempts,
    craftContinueContext(p.craft, { chapter: 2, reason: p.failure || "rank", rank: p.result?.rank }));
  await warmGameOver();
  if (!live(owner)) return;
  hud(owner, true); // MENU retains SAVE/LOAD; its modal pauses the shared clock/audio.
  // 1敗目からは、再挑戦を押した同じ画面で難易度を選ぶ（WIN14）。
  const root = buildGameOver({ context, variant, difficulty: retryAssistOffer(p),
    onRetry: level => perform(owner, async () => {
      if (!live(owner) || !root.isConnected || progress() !== p) return;
      applyRetryAssistChoice(p, level);
      owner.cs = null;
      checkpoint("ready"); renderReady(owner);
    }),
    onTitle: () => { if (live(owner)) { owner.active = false; location.reload(); } },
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
  const next = button(owner, "第三章・東京へ", "chapter-three", async () => {
    const mod = await withChapterLoading(() => import("./ch3.js"), "第3章の東京へ向かっています…");
    await mod.beginChapterThree();
  }, true);
  const actions = completionActions(owner, button, next, { onTitle: () => { save(); location.reload(); } });
  card(owner, "complete", "第二章・完", "優勝トロフィーと、東京行きの切符。味のしない舌は、そのままだった。", actions, "", "", [
    // 賞金は recordResult で優勝確定時に一度だけ加算済み。ここでは受け取ったことだけを見せる。
    state.flags._ch2_tournament?.prizePaid ? el("p.ch2-contest-note", { dataset: { test: id("prize") }, text: Number.isFinite(state.flags._ch2_tournament.prizeReceived)
      ? state.flags._ch2_tournament.prizeReceived > 0 ? `優勝賞金 ${yen(state.flags._ch2_tournament.prizeReceived)} を受け取った。` : "優勝賞金は所持金の上限に達したため加算されなかった。"
      : "優勝賞金を受け取った。" }) : null,
    // 第1章のクリア画面と同じ成長レーダー。淡い面が章のはじめ、明るい面がいま。
    el("div.ch2-contest-growth", { dataset: { test: id("growth") } }, [
      chapterGrowthChart(state, 220),
      el("p.ch2-contest-note", { text: levelGrowth() ? "章のはじめ → いま。覚えた技は次の章の地図で「MENU」→「育成」へ。" : "この章で伸びたもの ── 淡い面が章のはじめ、明るい面がいまの自分。" }),
    ]),
    el("p.ch2-contest-note", { text: "これまでの交流は「人間関係」→「交流の記録」で振り返れます。" }),
  ]);
}
function renderError(owner, error) {
  broadcast.clearComments();
  card(owner, "error", "県大会を再開できませんでした", "通信と保存地点を確認してください。確定した工程から再開できます。", [
    button(owner, "もう一度読み込む", "reload", chapterRetryAction(error, () => runChapterTwoTournament()), true),
    ...chapterRecoveryActions(error, owner, button),
  ]);
}
async function drive(owner) {
  while (live(owner)) {
    const p = progress();
    if (p.stage === "entry") { renderEntry(owner); return; }
    if (p.stage === "morning") {
      if (!await message(owner, "morning", [
        state.flags._ch2_no_audience ? "今日は来ないでくれ、って話は聞いた。店で見てる" : "応援は届いてる。返事は終わってからでいい",
        "手順を確かめろ。無理なら止めていい。帰ったら飯にするぞ",
      ], chapterTwoCheers)) { if (live(owner)) renderEntry(owner); return; }
      checkpoint("lobby");
    } else if (p.stage === "lobby") {
      playBgm("bgm_standby");
      if (!await read(owner, "lobby")) return;
      markMet("ageha"); checkpoint("entrance");
    } else if (p.stage === "entrance") {
      playBgm("bgm_tournament_edm");
      state.flags._ch2_samechan_judge = chapterTwoJudges(p).includes("samechan");
      if (!await read(owner, "entrance")) return;
      await playEntrance(2);
      if (!live(owner)) return;
      for (const who of ["kumicho", "kuraudo", ...chapterTwoJudges(p)]) markMet(who);
      state.flags._ch2_kumicho_public_reveal = true;
      checkpoint("stations");
    } else if (p.stage === "stations") {
      // 4台の前で開始を待つ掛け合い。追加前に "rules" 以降へ進んだ保存では読まない。
      if (!await read(owner, "stations")) return;
      checkpoint("rules");
    } else if (p.stage === "rules") {
      if (!await read(owner, "rules")) return;
      if (!await recallTournamentEve() || !live(owner)) return;
      checkpoint("ready");
    } else if (p.stage === "ready") { renderReady(owner); return; }
    else if (p.stage === "craft") {
      owner.cs ||= clone(p.craft);
      const cs = owner.cs;
      cs.audienceIds = ["sensu", chapterTwoJudges(p)[0], "dr_charcoal"];
      playBgm("bgm_tournament_craft", { continueCraft: true });
      // 吸い出しの前は4人の心の声。提供後と調整後は、発表した票に合わせて掛け合う。
      const interlude = p.step === 8 ? "interlude_pull" : p.step === 9 ? "interlude1" : p.step === 10 ? "interlude2" : null;
      if (interlude && !await commentary(owner, interlude)) return;
      // 心の声の後、審査員への提供開始を声に出す掛け合い（#3060）。
      if (p.step === 8 && !await commentary(owner, "serve")) return;
      const event = TOURNAMENT_STORY_STEPS.get(p.step);
      if (event && !await commentary(owner, event)) return;
      hud(owner); openBench(cs, { steps: CRAFT_STEPS }); await waitBenchReady(cs);
      if (!live(owner)) return;
      const top = benchRoot(cs)?.querySelector(".bench-top");
      if (!top?.querySelector(`[data-test="${id("menu")}"]`)) top?.append(menuButton(owner));
      beginStep(state); save();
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
      if (!advanceTournamentCraft({ state, progress: p, craft: cs, finishStep, milestones: VOTE_BOUNDARIES, onMilestone: round => {
        // 吸い出し成功後、まず準備票を公開し、読了後に提供票を入れる。最終評価だけの試合（FVO01）は途中の板を出さない。
        if (round === 1 && !p.finalOnly) { p.stage = "votes"; return; }
        const quality = partialQuality(cs, round);
        // finalizeの完成品と2回のcareを同じcsに残し、追加投票だけを確定する。
        p.craft = clone(cs);
        castVotes(p, round, quality, difficultyForRun(state, difficultyEvidence(state)));
        p.stage = p.step === STEPS.length ? "tasting" : round === 0 || p.finalOnly ? "craft" : "votes";
        if (p.stage === "tasting") { const result = recordResult(state, cs.total); if (result.rank === 1) notifyMastery(gainBattleMastery(state, cs.mix, DB.flavorById), cs.mix); awardTournamentExp(result.rank, cs); }
      } })) continue;
    } else if (p.stage === "tasting") {
      owner.cs ||= clone(p.craft);
      playBgm("bgm_judging");
      // 講評の前に、手を離した4人の待ち時間（第1章の interlude3 に対応）。
      if (!await commentary(owner, "interlude3")) return;
      if (!await commentary(owner, "tasting")) return;
      // 結果発表前の掛け合い（#3060）。開始前は stations が受け持つ。
      if (!await commentary(owner, "preresult")) return;
      // 優勝のときだけ、結果カードの前に決着の間を置く。歓声より先に、口の中の空白を見せる。
      if (p.result?.rank === 1 && !await read(owner, "verdict")) return;
      // この場で結果が決まった（LOAD後の再表示ではない）。結果の板の前に10カウントを流す印（TSH10）。
      owner.revealNow = progress().attempts ?? true;
      checkpoint("result");
    } else if (p.stage === "votes") {
      // 旧セーブの準備票は確定済み。吸い出しから再開して、提供後に公開する。
      if (p.step === 8) { checkpoint("craft"); continue; }
      renderVotes(owner); return;
    } else if (p.stage === "result") {
      // この場で結果を出したことを覚える。敗北の入り（#2688 A19）は、この場で負けが決まった時だけ出す
      if (p.result) owner.resultShown = true;
      // この場で結果が決まった時だけ、板の前に10カウント（TSH10）。LOAD後の再表示・旧保存では流さない。
      const reveal = !!p.result && owner.revealNow === (p.attempts ?? true);
      owner.revealNow = null;
      if (reveal) {
        hud(owner);
        await resultCountdown(owner.cs || clone(p.craft), countdownKind(p.result.rank), null, { contestants: CONTESTANTS, progress: p,
          event: "HAZE: OPEN CLOUD", sub: p.finalOnly ? "審査員3人、持ち点の行方。" : "審査員3人、最後の持ち点の行方。", nameOf: who => displayName(who, state) });
        if (!live(owner)) return;
      }
      playBgm("bgm_judging"); renderVotes(owner, true, { splash: reveal }); return;
    }
    else if (p.stage === "defeat") { await renderDefeat(owner); return; }
    else if (p.stage === "farewell") {
      playBgm("bgm_aftermath");
      state.phase = "aftermath"; state.slot = 1; save();
      if (!await read(owner, "farewell")) return;
      checkpoint("tasteless");
    } else if (p.stage === "tasteless") {
      if (!await read(owner, "tasteless")) return;
      state.flags._ch2_taste_distant = true;
      recordSentLime(state, "tasteless");
      checkpoint("tokyo");
    } else if (p.stage === "tokyo") {
      // 第1章と同じく、実際の制作から一つだけ認める（票・順位には触れない）。
      const recognition = craftRecognition(p.craft)?.comment;
      if (!await message(owner, "tokyo", [...(recognition ? [recognition] : []), "東京に行ったら、mukaiのムカイさんを頼れ", "──それと、飯はちゃんと食え"], chapterTwoCongratulations)) { if (live(owner)) card(owner, "tokyo", "東京への連絡", tokyoMessageGuide(), [button(owner, "LIMEを開く", "tokyo-message", () => drive(owner), true)]); return; }
      state.flags._ch2_cleared = true; state.flags._ch2_tokyo_invitation = true;
      awardChapterClearExp();
      state.phase = "cleared"; checkpoint("complete");
    } else if (p.stage === "complete") {
      // 章の最後に、はじめのいない店であげはの心の声（#929）。読了時だけ記録し、クリア済みの旧セーブにも一度だけ出す。
      // 完了カードも閉店後のMELTY PUFFのまま出す（昼の大会ステージへ戻さない）。
      const closedRoom = bgUrl(CH2_SCENE_BACKGROUNDS.agehaClosed);
      const loaded = await imageReady(closedRoom, 15000);
      if (!live(owner)) return;
      if (!loaded) console.warn("[ch2 tournament] 閉店後のMELTY PUFFを読み込めませんでした", closedRoom);
      const fallback = !loaded && await imageReady(ROOMS.ageha, 1800) ? ROOMS.ageha : null;
      if (!live(owner)) return;
      await enterScene(loaded ? closedRoom : fallback, { tint: fallback ? "night" : null });
      if (!live(owner)) return;
      if (!state.flags._ch2_read_ch2_tournament_ageha_heart) {
        if (!await read(owner, "ageha_heart")) return;
        state.flags._ch2_read_ch2_tournament_ageha_heart = true; save();
      }
      renderComplete(owner); return;
    }
    else throw new ChapterSaveError(2, `不明な県大会の保存地点: ${p.stage}`, "_ch2_tournament.stage");
  }
}


