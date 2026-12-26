// 第4章runnerから共通の実制作へ。工程ごとに保存し、LOADでは未確定工程だけ巻き戻す。
import { state, save } from "../core/state.js";
import { DB, loadTournamentCraftDialogue } from "../core/data.js";
import { awardTournamentExp } from "../core/growth.js";
import { levelGrowth } from "../core/growth-mode.js";
import { gainBattleMastery } from "../core/flavor-mastery.js";
import { notifyMastery } from "../core/mastery-notice.js";
import { maxStamina } from "../core/stats.js";
import { chooseRetryAssist, applyRetryAssistChoice } from "./retry-assist.js";
import { chosenAssistLevel } from "../craft/retry-assist-level.js";
import { applyAssistRecovery } from "./tournament-resources.js";
import { play } from "../vn/engine.js";
import { modal, retireScreen } from "../core/ui.js";
import { playBgm } from "../core/audio.js";
import { newSession, openBench, waitBenchReady, benchRoot } from "../craft/session.js";
import { tournamentFormat } from "../craft/tournament-format.js";
import { CRAFT_STEPS } from "../craft/practice.js";
import { stepSetup, stepMix, stepPack, stepPlace, stepSteamTime } from "../craft/steps.js";
import { stepWater } from "../craft/water-view.js";
import { runHoles } from "../craft/holes.js";
import { runHeat } from "../craft/heat.js";
import { runSteamDodge } from "../craft/steam.js";
import { runPull, runCare } from "../craft/pull.js";
import { computeShisha, finalize } from "../craft/score.js";
import { block, clearComments } from "../craft/broadcast.js";
import { playTournamentEvent } from "../craft/tournament-story.js";
import { TOURNAMENT_STORY_STEPS } from "../craft/tournament-story-data.js";
import { chapterFourMorningCheers } from "./ch4-morning.js";
import { showChapterFourStandings, chapterFourNameOf } from "./ch4-standings.js";
import { liveOf, intervalCard } from "../craft/tournament-show.js";
import { CH4_JUDGES, chapterFourMatch, chapterFourStepCount, startChapterFourCraft, recoverChapterFourStep, chapterFourRetryContext,
  beginChapterFourStep, finishChapterFourStep, chapterFourStandings, takeChapterFourRetryChoice } from "./ch4-tournament-state.js";
import { chapterFourCraftAdvice, chapterFourCustomerLines } from "./ch4-verdict.js";
import { readChapterFourStaffCheckpoint } from "./ch4-staff-work.js";
import { CH4_STAFF_IDS } from "./ch4-staff-work-progress.js";

const setup = async cs => { await stepSetup(cs); await stepWater(cs); };
const STEPS = [setup, stepMix, stepPack, runHoles, stepPlace, runHeat, stepSteamTime, runSteamDodge,
  runPull, ...[1, 2, 3].map(round => cs => runCare(cs, { round }))];
const STEP_IDS = ["setup", "mix", "pack", "foil", "place", "coalfire", "steam", "steam", "pull", "adjust", "adjust", "adjust"];

export async function runChapterFourCraft({ isCurrent, menuButton }) {
  const owner = state;
  const live = () => state === owner && isCurrent();
  const requireCurrent = () => { if (!live()) throw new DOMException("World tournament owner changed", "AbortError"); };
  requireCurrent();
  // 制作中の掛け合いの台本が揃うまで、保存と大会の開始地点に触れない（第3章と同じ順）。
  await loadTournamentCraftDialogue();
  requireCurrent();
  const p = recoverChapterFourStep(state);
  if (!p.craft && !p.result) {
    // 第1〜3章と同じ補助を次の一台だけに適用。中断再開では聞き直さない。
    // 難易度はコンティニュー画面で選んだもの（WIN14）。画面の選択を持たない旧保存だけ、ここで聞く。
    const retry = chapterFourRetryContext(state);
    const picked = takeChapterFourRetryChoice(state);
    const assisted = picked === null ? await chooseRetryAssist(retry, () => live() && !p.craft && !p.result)
      : applyRetryAssistChoice(retry, picked);
    requireCurrent();
    if (assisted === null) return false;
    applyAssistRecovery(state, assisted, maxStamina());
    const cs = newSession("tournament");
    cs.levelFinal = levelGrowth();
    cs.audienceIds = [...CH4_JUDGES];
    cs.retryAssist = assisted === true;
    cs.retryAssistLevel = chosenAssistLevel(retry); // 選んだ段を今回の一台だけに適用する（WIN13）
    cs.eventTitle = "HAZE: GRAND SMOKE";
    const format = tournamentFormat(cs);
    cs.eventNote = format ? `世界大会・${format.grams}g・${format.minutes}分・調整${format.rounds}回` : "世界大会・一台を二度調整";
    if (!startChapterFourCraft(state, cs)) throw new Error("世界大会の開始地点を確認できません");
    save();
  }
  while (live() && !p.result) {
    playBgm("bgm_tournament_craft", { continueCraft: true });
    // 制作中の掛け合い（#2031）。工程の前に一度だけ読み、既読は制作保存に残す（再挑戦では最初から）。
    // 作り始める直前（開始前）と吸い出しの前（審査員への提供開始）の掛け合い（#3060）。
    // 吸い出しの前は、4人の心の声（interlude_pull。#3097 第2弾）の後に提供の掛け合い。
    const stepEvent = p.step === 8 ? "serve" : p.step === 9 ? "interlude1" : p.step === 10 ? "interlude2" : TOURNAMENT_STORY_STEPS.get(p.step);
    const stepEvents = p.step === 0 ? ["prestart", stepEvent] : p.step === 8 ? ["interlude_pull", stepEvent] : [stepEvent];
    for (const event of stepEvents) {
      if (!event || p.craft.tournamentStory?.seen?.includes(event)) continue;
      // 心の声は提供の掛け合いより前だけ。提供の掛け合いを読んだ保存には、後から出さない。
      if (event === "interlude_pull" && p.craft.tournamentStory?.seen?.includes("serve")) continue;
      // 台本は直前に見せた途中順位と同じ並び（はじめの順位・先頭・先頭と同じ持ち点か）だけを語る。
      // 最終評価だけの試合（FVO03）は途中の票が無いので、なるの一台の出来がはじめより上かだけを渡す（客席の反応で見せる）。
      const rows = chapterFourStandings(p);
      const me = rows.find(row => row.id === "hajime"), top = rows[0];
      const context = p.finalOnly ? { finalOnly: true, naruAhead: (p.quality?.naru ?? -Infinity) > (p.quality?.hajime ?? Infinity) }
        : { rank: me?.rank ?? null, leader: top?.id ?? null,
          tied: rows[1]?.points === top?.points, level: me?.points === top?.points };
      const publishedRows = p.step >= 9 && p.voted && !p.finalOnly ? rows : [];
      // 会話には中継の枠を付ける（TSH05。票が出てからは順位の札も）。
      const told = await playTournamentEvent(p.craft, event, { context,
        // 審査員の一言に続く客席の声（大会の朝に一言をくれた人。恋人が先。提供後は二人目、調整1回目の後は一人目）。
        supporters: chapterFourMorningCheers(state).cheers.slice(0, 2),
        live: liveOf("HAZE: GRAND SMOKE", event, publishedRows, chapterFourNameOf),
        // 合間の掛け合いの前にアイキャッチ（TSH11。いまの順位つき。既読なら出さない）。
        card: intervalCard(event, publishedRows) });
      requireCurrent();
      if (!told) return false;
      save();
    }
    if (p.step === 1) {
      const told = await readChapterFourStaffCheckpoint(CH4_STAFF_IDS.echo, { isCurrent: live });
      requireCurrent();
      if (!told) return false;
    }
    // 助言の読了も工程前に保存し、再開で同じ問いを繰り返さない。
    const adviceKey = `step${p.step}`;
    if (!p.craft.ch4AdviceSeen?.[adviceKey]) {
      const hints = chapterFourCraftAdvice(state, p.step);
      if (hints.length) {
        clearComments();
        const read = await play({ dialogue_id: `ch4_craft_advice_${p.step}`,
          lines: hints.map(text => ({ speaker: "", face: "", text })) });
        requireCurrent();
        if (!read || read.cancelled) return false;
      }
      if (p.step >= 9) {
        const round = p.step - 8;
        const ask = await modal({ title: `調整${round}回目の前に`, body: "吸っていた時間で熱は変わる。今の一口を確かめよう。", options: [
          { label: "吸い心地を聞く", value: true, primary: true, test: "ch4-customer-ask" },
          { label: "温度を見て調整する", value: false, test: "ch4-customer-temperature" },
        ] });
        requireCurrent();
        if (ask) {
          const read = await play({ dialogue_id: `ch4_customer_${round}`, lines: chapterFourCustomerLines(p.craft, round) });
          requireCurrent();
          if (!read || read.cancelled) return false;
        }
        p.craft.customerChecks ||= [];
        p.craft.customerChecks[round - 1] = ask === true;
      }
      p.craft.ch4AdviceSeen ||= {};
      p.craft.ch4AdviceSeen[adviceKey] = true;
      save();
    }
    const cs = beginChapterFourStep(state);
    save();
    openBench(cs, { steps: CRAFT_STEPS });
    await waitBenchReady(cs);
    requireCurrent();
    benchRoot(cs)?.querySelector(".bench-top")?.append(menuButton());
    block(cs, STEP_IDS[p.step]);
    const completed = await STEPS[p.step](cs);
    requireCurrent();
    if (completed === false) { recoverChapterFourStep(state); save(); return false; }
    if (p.step === 8 && !cs.failed) cs.servedQuality = computeShisha(cs).craftQuality;
    if (p.step + 1 === chapterFourStepCount(cs) && !cs.failed) { cs.stats = computeShisha(cs); finalize(cs); }
    const votedBefore = p.voted, votesBefore = structuredClone(p.votes);
    // 提供票が入る直前の準備順位を控え、工程確定後に二つの発表を順に見せる。
    // 最終評価だけの試合（FVO03）は途中の板を出さない。
    const prepStandings = p.step === 8 && !cs.failed && !p.finalOnly ? { ...p, votes: votesBefore } : null;
    finishChapterFourStep(state, cs);
    if (p.result) { if (p.result.rank === 1) notifyMastery(gainBattleMastery(state, cs.mix, DB.flavorById), cs.mix); awardTournamentExp(p.result.rank, cs); }
    save();
    // 投票が動いた工程の後は、第2・3章と同じく途中順位を見せる（最後の票は結果画面が見せる）。
    if (prepStandings) { await showChapterFourStandings(prepStandings, { before: {} }); requireCurrent(); }
    if (p.voted > 1 && p.voted > votedBefore && !p.result && !p.finalOnly) { await showChapterFourStandings(p, { before: votesBefore }); requireCurrent(); }
    // 最後の票は結果の画面が見せる。その出発点（最後の回を入れる前の票）を、この場の結果表示へ渡す（保存はしない）。
    else if (p.voted > votedBefore && p.result) lastVotesBefore = votesBefore;
  }
  requireCurrent();
  // 結果発表前の掛け合い（#3060）。最後の票の画面の前に一度だけ読み、既読は制作保存に残す。
  if (p.result && !p.result.failure && p.craft && !p.craft.tournamentStory?.seen?.includes("preresult")) {
    const told = await playTournamentEvent(p.craft, "preresult", { live: liveOf("HAZE: GRAND SMOKE", "preresult", [], chapterFourNameOf) });
    requireCurrent();
    if (!told) return false;
    save();
  }
  clearComments();
  retireScreen();
  return chapterFourMatch(state).result;
}

// この場で最後の票を入れた時だけ残る、入れる前の票（結果の画面の「票が入る進行」の出発点）。LOAD 後の再表示では空。
let lastVotesBefore = null;
/** 結果の画面が一度だけ受け取る。 */
export function takeChapterFourLastVotes() {
  const votes = lastVotesBefore;
  lastVotesBefore = null;
  return votes;
}
