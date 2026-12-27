import { playDuel, playDuelResult } from "./battle-versus.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { craftContinueContext, recordContinueContext, clearContinueHistory } from "./continue-context.js";
// 第1章「煙がつなぐ街（スモーク・アンド・タイズ）」── SMOKE CROWN CUP 編 の台本。
// 章の流れはこのファイルを上から読めば追えるようにしてある（正史: brand/story_and_structure.md 第1章）。
import { el, sleep, yen } from "../core/util.js";
import { completionActions } from "../core/chapter-actions.js";
import { playEntrance, CH1_EVE_NOTES } from "./tournament-entrance.js";
import { playTournamentArrival } from "./ch1-arrival.js";
import { DB, bgUrl, faceIconUrl, realName, displayName, loadTournamentCraftDialogue } from "../core/data.js";
import { mountColdOpen } from "../scenes/coldopen.js";
import { playChapterPoem, preparePoemPanel } from "../scenes/chapter-poem.js";
import { playTonariOpening } from "../scenes/tonari-opening.js";
import { layers, modal, showScreen, clearScreen, setBg, smokeWipe, dayCard, roundCut, toast, bannersIdle, retire, retireScreen, withSceneLoading, withChapterLoading } from "../core/ui.js";
import { portraitOnly } from "../core/portrait-mode.js";
import { sceneMoment } from "../core/scene-motions.js";
import { defeatFade, retryStroke } from "../core/transitions.js";
import { state, save, markMet, setFlag, flag, requestResumeOnBoot, config } from "../core/state.js";
import { difficultyForRun } from "../core/ngplus-difficulty.js";
import { difficultyEvidence } from "../core/cycle-start.js";
import { voteStyleFrom } from "../core/vote-style.js";
import { addMoney, maxStamina, addStamina, gainStat } from "../core/stats.js";
import { gainBattleMastery } from "../core/flavor-mastery.js";
import { hasRivalWin, recordRivalWin } from "../core/growth-lessons.js";
import { notifyMastery } from "../core/mastery-notice.js";
import { awardTournamentExp, awardChapterClearExp } from "../core/growth.js";
import { levelGrowth } from "../core/growth-mode.js";
import { playBgm, preloadBgm, stopBgm, SE } from "../core/audio.js";
import { play, hooks } from "../vn/engine.js";
import { runDaily } from "../daily/calendar.js";
import { loadMapArt, warmMapArt } from "../daily/next-map.js";
import { openMenu } from "../daily/menu.js";
import { syncNightQueue, runNightPlan, finishDeferredNights } from "../daily/night-events.js";
import { initHud, showHud, daysLeft } from "../daily/hud.js";
import { TOURNAMENT_DAY } from "../core/rules.js";
import { chapterDay } from "../core/chapter-clock.js";
import { deliverLimeMessage, morningMessages, openLime } from "../daily/phone.js";
import { chapterGrowthChart } from "../daily/status.js";
import { onDialogueEnter } from "../daily/romance.js";
import { recordRomanceChoice, bondCondition } from "../daily/bonds.js";
import { tasteDistant } from "../daily/taste-distant.js";
import { storySeen, storyCount } from "../daily/spots.js";
import { recordCg } from "../scenes/gallery.js";
import { newSession, openBench, tickerSay, waitBenchReady, warmBenchEntry, runDrill } from "../craft/session.js";
import * as bc from "../craft/broadcast.js";
import { playTournamentEvent, playLive } from "../craft/tournament-story.js";
import { servedEvaluationLines, servedMixWords, servedLemonOnly } from "../craft/served-eval.js";
import { naruTastingLine } from "../craft/naru-tasting.js";
import { stepSetup, stepMix, stepPack, stepPlace, stepSteamTime, regulationFor } from "../craft/steps.js";
import { stepWater } from "../craft/water-view.js";
import { runHoles } from "../craft/holes.js";
import { runHeat } from "../craft/heat.js";
import { runSteamDodge } from "../craft/steam.js";
import { runPull } from "../craft/pull.js";
import { runCare } from "../craft/care.js";
import { buildGameOver, warmGameOver } from "./gameover.js";
import { captureEntryResources, restoreEntryResources, applyAssistRecovery } from "./tournament-resources.js";
import { runFullPractice, CRAFT_STEPS, recordPractice } from "../craft/practice.js";
import { practiceScore } from "../craft/practice-score.js";
import { basicsExperienced, fullPracticeToday, careExperienced, recommendedDrill } from "../craft/practice-history.js";
import { prepareFlavorStock } from "../daily/preparation.js";
import { chooseDrill } from "../daily/tonari.js";
import { playTsumugiStory, playTsumugiSketch } from "./tsumugi-story.js";
import { meetHiyoriAtTonari } from "../daily/hiyori.js";
import { computeShisha, finalize } from "../craft/score.js";
import { outcomeOf, showStandings, resultCountdown, sensuCutin, resultTable, ch1LiveStandings } from "../craft/result.js";
import { drawRivalForm } from "./tournament-ballot.js";
import { formatForChapter, lastBallot } from "../craft/tournament-format.js";
import { CH1_RIVALS, beginCh1Votes, castCh1Votes, isSakuraiVotes } from "../craft/ch1-votes.js";
import { craftRecognition } from "../craft/recognition.js";
import { flavorCardButton } from "../craft/flavor-card-share.js";
import { playCh1Title } from "./ch1-title-motion.js";
import { giveSumiRig, giveEarlyHomeRig } from "../daily/home-rig.js";
import { judgeNaruMatch, legacyMidPreparation, naruDuelOpen, naruDuelResultLines, naruDuelReviewLines, naruMatchReviewLines } from "./naru-match.js";
import { configureFirstBrew, firstBrewOrder, rememberFirstBrew, serveFirstBrew } from "./first-brew.js";
import { recordTournamentLoss, retryAssistOffer, applyRetryAssistChoice } from "./retry-assist.js";
import { chosenAssistLevel } from "../craft/retry-assist-level.js";

const BG = (name) => `res://assets/backgrounds/${name}.png`;
const TONARI = BG("bg_tonari_inside");
const TONARI_N = BG("bg_tonari_inside_night");
const KEMURIYA = BG("kemurikusa");
const TOWN_BGM = "kansetsu_shomei_to_black_coffee";
const STAGE = BG("bg_tournament_stage");
const PRIZE = 50000;

// ---------------------------------------------------------------- 会話フック

export function setupHooks() {
  hooks.onEnter = onDialogueEnter; // 告白の返事（accept/reject）・set_romance
  hooks.onCg = recordCg;           // 見たCGはギャラリーで見返せる
  hooks.interpolate = (t) => t.replace(/\{daysLeft\}/g, String(daysLeft() ?? "")).replace(/\{day\}/g, String(chapterDay(state)))
    .replace(/\{tsumugiFollowers\}/g, typeof DB.characters.tsumugi?.art_sns?.followers === "number" ? `${DB.characters.tsumugi.art_sns.followers / 10000}万` : "たくさん")
    .replace(/\{tsumugiContestTheme\}/g, DB.characters.tsumugi?.art_contest?.theme || "光");
  // 交友の締めくくり: lover / romance_open。story_seen は固有会話を読んだか（約束・既知の話の分岐）
  // taste_distant は物語の味覚不調の間か（daily/taste-distant.js。#5258）
  hooks.evalCondition = (line) => {
    if (line.condition_type === "first_brew_still_dry") {
      // 初回も調整後も煙を出せなかった時だけ、褒め言葉の代わりに返事を待ったことを思い出す。
      const brew = state.flags._ch1_opening?.firstBrew;
      return brew?.finish === "dry" && ["dry", "failed"].includes(brew.adjustment?.finish);
    }
    if (line.condition_type === "story_seen") return storySeen(line.dialogue);
    if (line.condition_type === "taste_distant") return tasteDistant();
    return bondCondition(line);
  };
  hooks.onChoice = (dialogueId, choiceId, branch, nextId, choice, line) => {
    // 途中の質問・締めくくりの最後の質問（choice.romance＝隠し恋愛値。選択肢 id ごとに一度だけ）
    recordRomanceChoice(line, choice);
    // 下描きの実回答だけを保存する。旧セーブの読了・好感度からは補わない。
    if (dialogueId === "ch1_tsumugi_work_in_progress" && choiceId === "tsumugi_contest_draft"
      && ["draft_window", "draft_hands"].includes(branch)) {
      state.flags._tsumugi_contest_draft_window = branch === "draft_window";
      state.flags._tsumugi_contest_draft_hands = branch === "draft_hands";
      save();
    }
    // クラウドの♥1「月光花」の実回答。♥2で選んだ一枚を渡す時の返事を出し分ける（#5258）。旧セーブの読了からは補わない。
    if (dialogueId === "ch2_kuraudo_second" && choiceId === "ch2_kuraudo_moonflower"
      && ["moon_scene", "moon_listen"].includes(branch)) {
      state.flags._kuraudo_moonflower_scene = branch === "moon_scene";
      state.flags._kuraudo_moonflower_listen = branch === "moon_listen";
      save();
    }
    // 後日の反応は、実際に選んだ接し方とDAY2の読了だけを根拠にする。
    if (dialogueId === "ch1_salaryman_regular" && choiceId === "salaryman_first_serve"
      && ["regular_order", "regular_water"].includes(branch)) {
      state.flags._salaryman_service_order = branch === "regular_order";
      state.flags._salaryman_service_water = branch === "regular_water";
      save();
    }
    // 初回提供の二択の記録。大会後のスミの一言は、才能ルート（顔を見ろと言われた側）を実際に選んだ時だけ変える。
    if (dialogueId === "ch1_tutorial_oneesan" && choiceId === "oneesan_praise_feel"
      && ["op_talent", "op_report"].includes(branch)) {
      state.flags._op_praise_talent = branch === "op_talent";
      state.flags._op_praise_report = branch === "op_report";
      save();
    }
    // 練習を選んだ直後に閉じても、再開時に選択を変えたり接客を飛ばしたりしない。
    if (dialogueId === "remake_tutorial_offer" && branch === "practice") {
      const progress = openingProgress();
      progress.tutorialChoice = branch;
      setFlag("_tutorial_requested");
      save();
    }
    // サクッとジム入会（入会から半年無料。お金は引き落とさない・#5577・2026-12-19 オーナー決定）
    if (dialogueId === "ch1_choizap_first" && branch === "register") setFlag("_gym_member");
    // 選択だけを保存する。報酬・補正・読了は、実際の練習/会話を終えてから。
    if (dialogueId === "ch1_day7_last_night" && choiceId === "night_before_choice") {
      state.flags._ch1_eve = { choice: branch };
      save();
    }
    const preparationKey = { remake_preparation_review: "_ch1_early", remake_preparation_retry: "_ch1_early", remake_midcheck_review: "_ch1_mid" }[dialogueId];
    if (preparationKey) {
      (state.flags[preparationKey] ||= {}).choice = branch;
      save();
    }
  };
}

// ---------------------------------------------------------------- 開幕

export async function startNewGame() {
  setupHooks();
  state.flags._ch1_opening = {};
  save();
  if (await openingPart() === false) return;
  await dailyPart();
}

// 能力の報酬の規定フレーズ（vn/engine.js の parseCue が読む「……【技術】が少し上がった。」）の行。
// 自分で選んだ訪問の段階会話を、強制の冒頭で流す時だけ除く（台詞の規範: 強制イベントに能力報酬を付けない）。
const isRewardCue = line => typeof line?.text === "string" && line.text.startsWith("……【") && line.text.includes("上がった");

function openingProgress() {
  // 旧版で opening が保存されるのは ch1_opening を読み終えてから。
  // 練習や接客の読了はここから推測せず、残りの場面を実際に読む。
  return state.flags._ch1_opening ||= { introDone: true };
}

async function openingPart() {
  const owner = state;
  const progress = openingProgress();
  clearScreen();
  if (!progress.introDone) {
    stopBgm();
    void preloadBgm("bgm_cold_open"); // 博士の場面で先に必要になる曲（#4999）。
    await setBg(null, { instant: true }); // 先に暗転を置いてから場面を重ねる（後から来た暗転に場面が隠れないように）
    // コールドオープン: 第5章の前、博士がある大会の録画を見ている（COP01〜。リードしている一人にスポット、調整する手元。スチルは拡大しない。録画の手・口元・後ろ姿と煙だけ。目元・客・会場の全景は見せない）。
    // 場面は背景レイヤーに置く＝会話の文字より奥（手前に置くと文字が隠れて真っ暗に見えていた）
    const scene = mountColdOpen();
    void scene.ready.then(() => preparePoemPanel(1)); // コールドオープンを読んでいる間に、続く巻頭ポエムの横長の漫画を読んでおく（OSP20）。この場面の絵の後（#6012）
    // Decorative images keep loading alongside narration; decoding them must not
    // hold the first dialogue window (the cold-open lines need no portraits/bg).
    const co = DB.dialogues.ch1_cold_open;
    playBgm("bgm_cold_open"); // 博士の場面の間だけ鳴らす（#4999）。続く詩の残響に重ならないよう、下で必ず止める。
    await play(co ? { ...co, metadata: { ...(co.metadata || {}), effect: "" } } : "ch1_cold_open"); // 下の煙もやは場面側で描く
    stopBgm(0.4); // 詩でミュートする前に、600msの暗転の中で曲を消し切る。
    scene.stop();
    void preloadBgm("tonari"); // 詩と章題の間に店の曲を準備する。
    await sleep(600);
    if (!await playChapterPoem(1) || state !== owner) return false; // 章タイトルの前の巻頭ポエム（序詩を兼ねる。brand/chant_poems.md）
    const titleResult = await playCh1Title();
    if (titleResult.cancelled || state !== owner) return false;
    await playTonariOpening({ onRoomReady: () => {
      if (state === owner) playBgm("tonari");
    } });
    if (state !== owner) return false;
    progress.introDone = true;
    progress.nameLater = true; // 鉄仮面さんの通り名は講座の後に聞く冒頭（#4716 OPF06。core/title-art-unlock.js）
    save();
  }
  playBgm("tonari");
  await playTsumugiStory(1); // 初日に取材と連絡先交換。配達・他店のイベントより先に関係を作る。
  // スミさんの講座は、店を描くことになったつむぎの「どういう仕組みなんですか」から（2026-12-14 オーナー）。取材の直後、帰る前に流す。
  if (!progress.departureDone && await sumiLecture(progress, owner) === false) return false;
  if (!progress.departureDone) {
    await play("ch1_tsumugi_departure", { bg: TONARI });
    progress.departureDone = true;
    save();
  }
  // 旧版で一台を完成済み・新しい注文記録なしなら、接客だけ従来どおり続ける。
  const legacyLesson = flag("_tutorial_done") && !progress.firstOrderDone && !progress.firstBrew;
  if (!legacyLesson && await firstBrewOrder(progress) === false) return false;
  // 冒頭の一台は必修。未完了の旧「skip」保存も、注文済みの配合を使ってレッスンへ戻す。
  // 既に日常へ進んだ保存は openingPart を通らないので、完了した冒頭を繰り返さない。
  if (progress.tutorialChoice === "skip" && !flag("_tutorial_done")) progress.offerDone = false;
  const resumeChoice = progress.tutorialChoice === "practice" || flag("_tutorial_done");
  progress.tutorialChoice = "practice";
  setFlag("_tutorial_requested");
  delete state.flags._tutorial_skipped;
  if (!progress.offerDone) {
    const offer = DB.dialogues.remake_tutorial_offer;
    await play(resumeChoice ? { ...offer, lines: offer.branches.practice, branches: {} } : offer, { bg: TONARI });
    progress.offerDone = true;
    save();
  }
  if (await tutorial(progress) === false) return false;
  // 仕事帰りの会話の間に、このあと初めて開く地図の絵を読んでおく（#6012）
  void warmMapArt();
  if (!progress.oneesanDone) {
    if (legacyLesson) await play("ch1_tutorial_oneesan", { bg: TONARI });
    else if (await serveFirstBrew(progress) === false) return false;
    progress.oneesanDone = true;
    save();
  }
  // 鉄仮面さんの通り名とカットインは、お姉さんへの一台の後に仕事帰りで戻った所（#4716 OPF06。冒頭では奥の席の常連として名前を出さない）。
  // 旧版の冒頭（名前とカットインを冒頭で出した版。nameLater の無い introDone）を通った保存には流さない。
  if (!progress.nicknameDone) {
    if (progress.nameLater && !flag("_intro_salaryman")) {
      const result = await play("ch1_salaryman_nickname", { bg: TONARI });
      if (result?.cancelled || state !== owner) return false;
    }
    progress.nicknameDone = true;
    save();
  }
  // つむぎが帰った後まで進んでいた保存（講座が鉄仮面さんの後にあった頃の冒頭）は、ここで講座を読む。
  if (await sumiLecture(progress, owner) === false) return false;
  state.phase = "daily";
  state.statsAtChapterStart = { ...state.stats };
  save();
}

// スミさんの講座（#4878）: シーシャの仕組みを図つきで話す。好感度の段階会話（ch1_sumi_basics）と同じ台本を、
// 強制の場面なので能力の報酬の文だけ除いて流す。読んだ保存では、段階の2本目を続きの会話に替えて講座を二度読ませない
// （core/affinity-stages.js の visitStoryScene）。新しい冒頭を読んだ保存（nameLater）だけに流す。
async function sumiLecture(progress, owner) {
  if (!progress.nameLater || progress.lectureDone) return true;
  const lecture = DB.dialogues.ch1_sumi_basics;
  if (lecture?.lines && storyCount("sumi") < 2) {
    const result = await play({ ...lecture, lines: lecture.lines.filter(line => !isRewardCue(line)) }, { bg: TONARI });
    if (result?.cancelled || state !== owner) return false;
  }
  progress.lectureDone = true;
  save();
  return true;
}

export async function resumeGame() {
  setupHooks();
  // タイトルの #screen を残したまま、会話より先に出るモーダル（今日の注文・初回ココタン・受け取り）が重なると
  // ぼかした背後にタイトルが透ける。新規開始（openingPart）と同じく、再開の入口で先に片付ける。
  clearScreen();
  // ロード画面を見ている間に、このあと開く地図を読み始める。タイトルで読み終えていれば何もしない（#6012）
  if (state.phase === "daily") loadMapArt();
  if (state.chapter === 2) return resumeChapterModule(() => import("./ch2.js"), m => m.resumeChapterTwo(), "第2章の街へ戻っています…");
  if (state.chapter === 3) return resumeChapterModule(() => import("./ch3.js"), m => m.resumeChapterThree(), "第3章へ戻っています…");
  if (state.chapter === 4) return resumeChapterModule(() => import("./ch4.js"), m => m.resumeChapterFour(), "第4章へ戻っています…");
  if (state.chapter === 5) return resumeChapterModule(() => import("./ch5.js"), m => m.resumeChapterFive(), "第5章へ戻っています…");
  // 第1章の保存からの再開も決まった場面: プレイヤーの既定では漫画のロード画面を出してから続ける（core/ui.js）。
  try {
    await withChapterLoading(() => state.phase === "tournament" && state.tournament?.victory && !state.tournament.victory.revealed
      ? withMinigameStyles("tournament") : null, "続きを準備しています…");
  } catch {
    // 優勝発表のスタイルを取得できなくても、タイトルを片付けたまま止めない。
    return showResumeError();
  }
  if (state.phase === "cleared") return showClear();
  if (state.phase === "aftermath") return finishAfterTournament();
  // 第1章の制作途中は保存しない。大会本体のLOADは当日冒頭から入場と一台をやり直す。
  if (state.phase === "tournament" && state.tournament?.victory) return resumeVictory();
  if (state.phase === "tournament") return tournamentDay();
  if (state.phase === "opening" && await openingPart() === false) return;
  await dailyPart();
}

// SAVEからの再開で、次章モジュールの動的 import をロード表示付きで待つ（A-1）。セーブからの再開は決まった場面で、
// プレイヤーの既定では待ちがなくても漫画のロード画面を出す（core/ui.js の withChapterLoading）。
// 取得に失敗（通信断・デプロイ直後のキャッシュ不整合）しても無反応で止めず、
// 「もう一度試す／タイトルへ戻る」で操作可能に戻す。章の中身の失敗は各章側が扱う。
async function resumeChapterModule(load, run, label) {
  try { return await run(await withChapterLoading(load, label)); }
  catch { return showResumeError(); }
}

function showResumeError() {
  return new Promise(() => {
    const title = "続きを読み込めませんでした", sub = "通信を確認して、もう一度お試しください。確定した進行は残っています。";
    let leaving = false, retry = null, home = null;
    // 同じ文書では失敗した import がキャッシュされ、再取得されないブラウザがある。
    // 既存のLOADと同じ起動経路で、保存済みの続きから文書ごと読み直す。
    const reload = (resume) => {
      if (leaving) return;
      leaving = true;
      if (retry) retry.disabled = home.disabled = true;
      if (resume) requestResumeOnBoot();
      location.reload();
    };
    // 縦だけの時は横の画面を作らず、縦のシート（looks/vertical/sheet-mirror.js）へ文と2つのボタンを渡す（#5702）
    if (portraitOnly()) {
      const root = el("div.end-screen");
      root.verticalEnd = { title, sub, actions: [
        { label: "もう一度試す", primary: true, test: "resume-retry", run: () => reload(true) },
        { label: "タイトルへ戻る", test: "resume-title", run: () => reload(false) },
      ] };
      showScreen("end", root);
      return;
    }
    retry = el("button.btn.primary", { text: "もう一度試す", dataset: { test: "resume-retry" }, onclick: () => reload(true) });
    home = el("button.btn", { text: "タイトルへ戻る", dataset: { test: "resume-title" }, onclick: () => reload(false) });
    const root = el("div.end-screen", [
      el("div.end-title", { text: title }),
      el("div.end-sub", { text: sub }),
      el("div.end-actions", [retry, home]),
    ]);
    showScreen("end", root);
    retry.focus({ preventScroll: true });
  });
}

// 自由行動の最初だけ。強制ガイドは使わず、行き先も消費もプレイヤーが決める。
function preparationTip() {
  if (state.slot !== 0 || !flag("_ev_first_practice") || flag("_ev_midcheck")) return "";
  if (state.day === 4) return "大会の配合候補を探すなら、Dr.fookahへ";
  if (state.day === 5) return "気になる店で一服して、店主のこだわりを聞こう";
  if (state.day !== 6) return "";
  if (state.stamina < maxStamina() / 2) return "明日は力試し。今日は体力を回復しておこう";
  return {
    holes: "穴あけはボタンが金色になったら離そう",
    heat: "炭焼きは、炭が光る瞬間を狙おう",
    steam: "蒸らしは、雑念を避けて集中を保とう",
    pull: "吸い出しは、適温の帯を意識しよう",
  }[recommendedDrill()];
}

async function dailyPart() {
  const owner = state;
  syncNightQueue(NIGHT_EVENTS);
  const deferFlags = state.deferredNightEvents.filter((entry) => entry.chapter === state.chapter).flatMap((entry) => entry.doneKeys || []);
  await playTsumugiStory(Math.max(1, state.day - 1), { sketch: sketchScene("ch1_tsumugi_sketch", TONARI_N), deferFlags });
  if (state !== owner) return;
  await runDaily({ nightEvents: NIGHT_EVENTS, beforeHomecoming: giveEarlyHomeRig,
    morningDeparture: naruDuelMorning,
    storyBattle: who => who === "naru" && naruDuelOpen(state) && playNaruDuel(),
    mapOptions: () => ({ dailyTip: preparationTip(),
      objectives: naruDuelOpen(state) ? { naru: { label: "なるに挑む", order: 0 } } : null }) });
  if (state !== owner) return;
  await tournamentDay();
}

// ---------------------------------------------------------------- チュートリアル（スミさんの手本つきの通し）

async function tutorial(progress = null) {
  if (!progress || !flag("_tutorial_done")) {
    const owner = state;
    void warmBenchEntry("tutorial", "water");
    const review = state.cycle > 1 || progress?.tutorialIntroRead || progress?.lectureDone || storySeen("ch1_sumi_basics");
    const intro = await play(review ? "remake_tutorial_intro_review" : "remake_tutorial_intro", { bg: TONARI });
    if (intro?.cancelled || state !== owner) return false;
    if (progress && !progress.tutorialIntroRead) {
      progress.tutorialIntroRead = true;
      save();
    }
    const cs = newSession("tutorial");
    if (progress) cs.onboarding = true;
    if (progress?.firstOrderDone) configureFirstBrew(cs);
    openBench(cs, { steps: TUTORIAL_STEPS, entryStep: "water" });
    await waitBenchReady(cs);
    await stepWater(cs);
    await stepMix(cs);
    await stepPack(cs);
    await runHoles(cs);
    await stepPlace(cs);
    await runHeat(cs);
    await stepSteamTime(cs);
    await runSteamDodge(cs);
    await runPull(cs);
    // 焦がしたら、スミさんが葉を詰め直して吸い出しからやり直す（TH06。レッスンはGAME OVERにしない）。
    while (cs.failed) {
      void warmBenchEntry("tutorial", "pull");
      await play(cs.failed === "burnt" ? "remake_tutorial_burnt" : "remake_tutorial_retry", { bg: TONARI });
      Object.assign(cs, { failed: null, burnt: false, pull: null, pullDone: false, leaf: null });
      openBench(cs, { steps: TUTORIAL_STEPS, entryStep: "pull" });
      await runPull(cs);
    }
    recordPractice(cs, "tutorial");
    if (progress?.firstOrderDone) rememberFirstBrew(progress, cs);
    state.flags._tutorial_done = true;
    delete state.flags._tutorial_skipped;
    save();
  }
  if (!progress?.tutorialResultRead) {
    await play("remake_tutorial_result", { bg: TONARI });
    if (progress) progress.tutorialResultRead = true;
    save();
  }
  retire(layers.screen.querySelector(":scope > .bench")); // 次の会話（お姉さん）の後ろに作業台を残さない
}

// ---------------------------------------------------------------- 夜の固定イベント
// pin=マップの「!」印／teaser=前日の就寝時の予感／beat=イベント前のつなぎ一行

const nightScene = (id, bg) => async (context) => {
  const dialogue = DB.dialogues[id];
  if ((bg || dialogue?.metadata?.bg || "").includes("tonari") && dialogue?.lines?.some((line) => line.speaker === "sumi")) await meetHiyoriAtTonari();
  // 配達報告から同じ来店で続く場合だけ、正本の冒頭から再入店の節を除く。
  // DB本体・残りの台詞・分岐・dialogue_idは変更せず、通常訪問には元の台本を使う。
  const opening = dialogue?.lines?.[0];
  const sameVisit = context?.returnedToTonari && id === "ch1_salaryman_regular" && typeof opening?.text === "string";
  const scene = sameVisit ? { ...dialogue, lines: [
    { ...opening, text: "夜のtonari。帰り際、スミさんに「悪い、カウンター頼めるか」と呼び止められた。" },
    ...dialogue.lines.slice(1),
  ] } : id;
  await play(scene, bg ? { bg } : {});
};
// 完成を告げる台詞の後、完成画を提示するところで描画演出を入れる。
const sketchScene = (id, bg) => async () => {
  return await playTsumugiSketch(id, bg);
};
const once = (key, fn) => ({ id: key, doneKeys: [key], run: async (context) => { await fn(context); setFlag(key); }, done: () => flag(key) });

export const NIGHT_EVENTS = {
  // #3819: DAY2は固定のシフトを入れない。常連さんの話は、次に入ったシフトの接客で読む（daily/calendar.js の regularCustomerStory）。
  // DAY7までシフトに入らなかった時だけ、DAY8以降の夜に読む（DAY10の「常連さんの変化」より前）。
  2: { label: "常連さんの話", schedule: "regular", freeNights: [2, 3, 4, 5, 6, 7], pin: "tonari", teaser: "tonari", beat: "夜。常連さんの話を聞きに、tonariへ──", ...once("_ev_salaryman", nightScene("ch1_salaryman_regular", TONARI_N)) },
  3: { id: "_ev_first_practice", doneKeys: ["_tsumugi_contest_progress", "_ev_first_practice"], schedule: "preparation", deadline: 6,
    label: "つむぎの下描き", pin: "tonari", teaser: "tonari", beat: "夜。つむぎの絵がどこまで進んだか、tonariへ見に行く──",
    done: () => flag("_tsumugi_contest_progress") && flag("_ev_first_practice"),
    run: earlyPractice },
  5: { label: "スミさんの話", schedule: "regular", pin: "tonari", teaser: "tonari", beat: "夜。スミさんの話を聞きに、閉店間際のtonariへ──", ...once("_ev_day5", nightScene("ch1_day5_sumi_story", TONARI_N)) },
  // #5938: 朝にスミさんが背中を押し、地図の「VS」から自分で挑みに行く（naruDuelMorning）。挑まないままDAY12の夜になった時だけ、ここから出向く。
  // 旧版の中間準備を読み始めた保存は、これまでどおり夜のtonariで最後まで進める。
  7: { get schedule() { return midLegacy() ? "preparation" : "visit"; }, get pin() { return midLegacy() ? "tonari" : "naru"; },
    get label() { return midLegacy() ? "中間準備" : "なるとの一台勝負"; }, teaser: "KEMURIYA",
    get beat() { return midLegacy() ? "大会への準備を確かめに、夜のtonariへ──" : "夜。なるに挑むなら、今夜のうちに。KEMURIYAへ──"; },
    deadline: 12, prerequisites: ["_ev_first_practice", "_tsumugi_contest_progress"], ...once("_ev_midcheck", midPreparation) },
  9: { label: "出場者説明会", pin: "c_station", teaser: "イベントホール", beat: "夜。C.STATIONと同じビルのイベントホールへ──", ...once("_ev_meet_rivals", nightScene("ch1_meet_rivals", BG("bg_c_station_night"))) },
  10: { label: "常連さんの変化", schedule: "regular", prerequisites: ["_ev_salaryman"], pin: "tonari", teaser: "tonari", beat: "夜。常連さんの様子が気になって、tonariへ──", ...once("_ev_salaryman_change", nightScene("ch1_salaryman_change", TONARI_N)) },
  11: { id: "_ev_tsumugi_sketch", doneKeys: ["_ev_tsumugi_sketch", "_tsumugi_contest_submitted"], label: "つむぎの提出", pin: "tonari", teaser: "tonari", beat: "夜。つむぎが描き終えた絵を見に、閉店間際のtonariへ──",
    done: () => flag("_ev_tsumugi_sketch") && flag("_tsumugi_contest_submitted"),
    run: async () => {
      await playTsumugiStory(11, { sketch: sketchScene("ch1_tsumugi_sketch", TONARI_N) });
      setFlag("_ev_tsumugi_sketch");
    } },
  [TOURNAMENT_DAY - 1]: { id: "_ev_rehearsal", doneKeys: ["_ev_last_night", "_tsumugi_contest_eve"], label: "大会前夜", pin: "tonari", teaser: "tonari", beat: "夜。大会前夜のtonariへ。今夜の過ごし方を考える──",
    done: () => flag("_ev_last_night") && flag("_tsumugi_contest_eve"),
    run: async () => {
      await playTsumugiStory(TOURNAMENT_DAY - 1);
      await lastNight();
    } },
};

async function lastNight() {
  // 旧セーブの読了は維持。通し練習がなくても、過ごし方を終えた夜へ戻さない。
  if (flag("_ev_last_night")) return;
  const owner = state, chapter = owner.chapter, day = owner.day, slot = owner.slot;
  const requireCurrent = () => {
    if (state !== owner || owner.chapter !== chapter || owner.day !== day || owner.slot !== slot) {
      throw new DOMException("Tournament eve interrupted", "AbortError");
    }
  };
  // 早寝も含め、前夜の選択より先に参拝。選択済みの旧セーブは巻き戻さない。
  if (!owner.flags._ch1_eve) {
    const firstMeeting = !owner.flags._ev_ageha_cameo;
    const scenes = ["ch1_kannon_eve", ...(firstMeeting ? ["ch1_ageha_encounter"] : []), "ch1_kannon_prayer"];
    for (const id of scenes) {
      const result = await play(id);
      requireCurrent();
      if (!result || result.cancelled) throw new DOMException("Tournament eve interrupted", "AbortError");
    }
    if (firstMeeting) {
      setFlag("_ev_ageha_cameo");
      setFlag("_ev_ageha_kannon");
    }
    owner.flags._ch1_eve = { kannonDone: true };
    save();
  }
  const dialogue = DB.dialogues.ch1_day7_last_night;
  let progress;
  for (;;) {
    if (!owner.flags._ch1_eve?.choice) {
      // 戻った後の保存も、導入を繰り返さず元の問いと二段階の選択から再開する。
      const choiceAt = dialogue.lines.findIndex(line => line.id === "night_before_category");
      const lines = owner.flags._ch1_eve?.menuShown ? dialogue.lines.slice(choiceAt - 1, choiceAt + 1) : dialogue.lines;
      // ここでは選択だけを表示し、各結末は練習などの処理を終えてから再生する。
      const { eve_practice_menu, eve_other_menu } = dialogue.branches;
      const result = await play({ ...dialogue, lines, branches: { eve_practice_menu, eve_other_menu } }, { bg: TONARI_N });
      requireCurrent();
      if (!result || result.cancelled) throw new DOMException("Tournament eve interrupted", "AbortError");
    }
    progress = owner.flags._ch1_eve;
    if (progress.choice !== "drill" || progress.practiceDone || progress.drill) break;
    // 直近の通し練習でいちばん低かった工程をおすすめし、反復の効き目を先に伝える（#2091）。
    const drill = await chooseDrill({ allowBack: true, recommended: recommendedDrill(),
      lead: "今夜の練習で★1以上を取って、明日の大会で調整を決めると、総合評価が少し上がります。" });
    requireCurrent();
    if (owner.flags._ch1_eve !== progress) throw new DOMException("Tournament eve selection changed", "AbortError");
    if (drill !== null) { progress.drill = drill; save(); break; }
    delete progress.choice;
    progress.menuShown = true;
    save();
  }
  if (progress.choice === "practice") await rehearsal(progress);
  requireCurrent();
  if (progress.choice === "drill" && !progress.practiceDone) {
    beginEvePractice(progress);
    const tier = await runDrill(progress.drill);
    requireCurrent();
    state.best[progress.drill] = Math.max(state.best[progress.drill] ?? -1, tier);
    progress.drillTier = tier; // ★1つ以上なら本番に「前夜の反復」+1（craft/score.js bonusOf）
    progress.practiceDone = true;
    save();
  }
  // 報酬キューは分岐の末尾でVNが一度だけ適用する（コード側では加算しない）。
  let lines = dialogue.branches[progress.choice];
  if (progress.choice === "drill" && Number.isInteger(progress.drillTier)) {
    const text = progress.drillTier >= 1
      ? `自主練 ★${progress.drillTier}。明日の大会で調整に成功すると、総合評価に加点。`
      : "自主練 ★0。今回は前夜の練習による加点はなし。";
    lines = [{ speaker: "", text }, ...lines];
  }
  const result = await play({ dialogue_id: `${dialogue.dialogue_id}_${progress.choice}`, lines }, { bg: TONARI_N });
  requireCurrent();
  if (!result || result.cancelled) throw new DOMException("Tournament eve interrupted", "AbortError");
  state.flags._last_night = progress.choice;
  if (progress.choice === "sleep_early") {
    addStamina(maxStamina() - state.stamina);
    state.flags._home_tonight = true;
    // #2088: 早寝は休養と同じく、溜めた発熱予約を消し、今夜の告白も後回しにする
    delete state.flags._cold_pending;
    delete state.flags._overwork;
    state.flags._eve_slept = state.day;
  }
  setFlag("_ev_last_night");
  save();
}

function beginEvePractice(progress) {
  // 中断した制作は初めから。保存途中の消耗を重ねず、完了済みの制作は呼ばない。
  progress.staminaBefore ??= state.stamina;
  state.stamina = progress.staminaBefore;
  save();
}

// DAY3だけを直列化する。LOAD後の別stateには旧taskを再利用しない。
const earlyPracticeRuns = new WeakMap();
function earlyPractice() {
  const owner = state, chapter = owner.chapter, day = owner.day, slot = owner.slot, phase = owner.phase;
  if (earlyPracticeRuns.has(owner)) return earlyPracticeRuns.get(owner);
  const task = Promise.resolve().then(async () => {
    let progress;
    const requireCurrent = () => {
      if (state !== owner || owner.chapter !== chapter || owner.day !== day || owner.slot !== slot || owner.phase !== phase
        || progress && owner.flags._ch1_early !== progress) {
        throw new DOMException("DAY3 practice owner changed", "AbortError");
      }
    };
    const read = async (scene) => {
      requireCurrent();
      const result = await play(scene, { bg: TONARI_N });
      requireCurrent();
      if (!result || result.cancelled) throw new DOMException("DAY3 dialogue interrupted", "AbortError");
    };
    requireCurrent();
    await playTsumugiStory(3);
    requireCurrent();
    if (flag("_ev_first_practice")) return;
    // 初日に一台を提供済みなら、今夜は絵だけ。旧保存で開始済みの制作・講評は最後まで進める。
    // _ev_first_practice は夜の進行用。作っていない練習を履歴や経験値に加えない。
    if (flag("_tutorial_done") && !owner.flags._ch1_early) {
      setFlag("_ev_first_practice");
      return;
    }
    progress = owner.flags._ch1_early ||= {};
    // 現在の通し制作を提供・講評まで終えた保存なら、同じ一台を作り直さない。
    if (!progress.feedbackRead) {
      if (!progress.practiceDone) {
        void warmBenchEntry("tutorial");
        if (!progress.choice) {
          const id = basicsExperienced() ? "remake_preparation_review"
            : fullPracticeToday() ? "remake_preparation_retry" : "remake_preparation_first";
          await read(id);
          // 今回のfull-only導線を読み終えた地点を保存する。既存のchoiceを変換しない。
          progress.choice = "full";
          save();
        }
        beginEvePractice(progress);
        const cs = await runFullPractice({ coached: true, adjustments: false, kind: "early",
          isCurrent: () => { requireCurrent(); return true; } });
        requireCurrent();
        // 実runnerは提供記録のない中断時にthrowする。false/cancelも完了へ変えない。
        if (!cs || cs.cancelled || !cs.pullDone) throw new DOMException("DAY3 practice interrupted", "AbortError");
        progress.failed = cs.failed || null;
        progress.practiceDone = true;
        save();
      }
      if (progress.failed) await read("remake_preparation_failed_day3");
      await read("remake_preparation_first_end");
      progress.feedbackRead = true;
      save();
    }
    requireCurrent();
    setFlag("_ev_first_practice");
  }).finally(() => earlyPracticeRuns.delete(owner));
  earlyPracticeRuns.set(owner, task);
  return task;
}

const midLegacy = () => legacyMidPreparation(state.flags._ch1_mid);

// 旧版の途中保存は読み始めた流れを最後まで: スミさんがなるをtonariへ呼ぶ一台勝負（#1089・naruMatch）か、
// さらに前の中間準備（introRead。仕入れだけ／通し）。それ以外はKEMURIYAへ挑みに行く（#5938）。
async function midPreparation() {
  if (!midLegacy()) return naruDuel(beginNaruDuel());
  const progress = state.flags._ch1_mid;
  if (progress.naruMatch) return naruMatch(progress);
  if (!progress.practiceDone && progress.choice === "full") void warmBenchEntry("rehearsal");
  if (!progress.introRead) {
    await play("remake_midcheck_intro", { bg: TONARI_N });
    progress.introRead = true;
    save();
  }
  if (!progress.stockDone) { await prepareFlavorStock(); progress.stockDone = true; save(); }
  if (!progress.choice) {
    if (careExperienced()) await play({ ...DB.dialogues.remake_midcheck_review, branches: {} }, { bg: TONARI_N });
    else { progress.choice = "full"; save(); }
  }
  if (!progress.practiceDone && progress.choice !== "stock") {
    beginEvePractice(progress);
    const cs = await runFullPractice({ kind: "midcheck" });
    progress.failed = cs.failed || null;
    if (cs.failed) progress.midBranch = null;
    else {
      const shisha = computeShisha(cs);
      const score = practiceScore(cs, shisha.craftQuality);
      // リハーサルの good / rough 境界で中間講評を二択に分ける。
      progress.midBranch = score >= 68 ? "mid_good" : "mid_rough";
    }
    progress.practiceDone = true;
    save();
  }
  if (!progress.feedbackRead) {
    if (progress.failed) await play("remake_preparation_failed", { bg: TONARI_N });
    const midcheck = DB.dialogues.remake_midcheck;
    const branch = progress.midBranch ? midcheck?.branches?.[progress.midBranch] : undefined;
    // 旧セーブなど分岐記録がない場合は、従来の会話をそのまま読む。
    if (branch) await play({ ...midcheck, lines: [...branch, ...midcheck.lines], branches: {} }, { bg: TONARI_N });
    else await play("remake_midcheck", { bg: TONARI_N });
    progress.feedbackRead = true;
    save();
  }
  // 家シーシャ（#638）: まだ台がないときは、中盤の修行のあとにスミさんからミャアの卓上台を借りる
  await giveSumiRig({ bg: TONARI_N });
}

// 本編のDAY7だけの見張り。LOADや日付の変化で、古い場面の続きを新しい保存へ書き込まない。
function midScene(progress) {
  const owner = state, chapter = owner.chapter, day = owner.day, slot = owner.slot;
  const current = () => state === owner && owner.chapter === chapter && owner.day === day && owner.slot === slot && owner.flags._ch1_mid === progress;
  const requireCurrent = () => {
    if (!current()) throw new DOMException("DAY7 naru match interrupted", "AbortError");
  };
  const read = async (scene, bg = TONARI_N) => {
    requireCurrent();
    const result = await play(scene, { bg });
    requireCurrent();
    if (!result || result.cancelled) throw new DOMException("DAY7 naru match dialogue interrupted", "AbortError");
  };
  const stock = async () => {
    if (progress.stockDone) return;
    await prepareFlavorStock();
    requireCurrent();
    progress.stockDone = true;
    save();
  };
  return { current, requireCurrent, read, stock };
}

function beginNaruDuel() {
  const progress = state.flags._ch1_mid ||= {};
  if (!progress.duel) { Object.assign(progress, { naruMatch: true, duel: true }); save(); }
  return progress;
}

/** 朝の出がけ（DAY7〜12）。スミさんに背中を押されてから、行き先は自分で選ぶ。勝負の後で閉じた保存は、講評から続ける。 */
async function naruDuelMorning() {
  const queued = state.deferredNightEvents.some(entry => entry.chapter === 1 && entry.id === "_ev_midcheck");
  if (!queued || midLegacy()) return;
  if (state.flags._ch1_mid?.practiceDone) { await playNaruDuel(); return; }
  if (state.slot >= 2 || !NIGHT_EVENTS[7].prerequisites.every(key => flag(key))) return;
  const progress = beginNaruDuel();
  const { read, stock } = midScene(progress);
  await stopIfLoaded(async () => {
    if (!progress.sendoffRead) {
      playBgm("tonari");
      await read("remake_naru_duel_sendoff", state.slot === 0 ? TONARI : TONARI_N);
      progress.sendoffRead = true;
      save();
      playBgm(TOWN_BGM);
    }
    await stock();
  });
}

// 場面の途中で別の保存を読み込んだ時は、日常の進行（daily/calendar.js）が新しい保存から続ける。
async function stopIfLoaded(run) {
  try { await run(); return true; } catch (error) {
    if (error?.name !== "AbortError") throw error;
    return false;
  }
}

/** 地図の「VS」から挑む。終わればDAY7の予定も済む。行動・体力・お金・葉は使わない。 */
async function playNaruDuel() {
  const owner = state;
  if (await stopIfLoaded(() => naruDuel(owner.flags._ch1_mid))) {
    setFlag("_ev_midcheck");
    syncNightQueue(NIGHT_EVENTS);
    save();
  }
  if (state === owner) playBgm(TOWN_BGM);
  return true;
}

async function naruDuel(progress) {
  const { current, requireCurrent, read, stock } = midScene(progress);
  await stock();
  if (!progress.practiceDone) {
    void warmBenchEntry("rehearsal");
    playBgm("bgm_rival_shop");
    if (!progress.inviteRead) {
      await read("remake_naru_duel_open", KEMURIYA);
      progress.inviteRead = true;
      save();
    }
    const { runRivalBattle } = await import("../daily/rival-battle.js");
    requireCurrent();
    await runRivalBattle("naru", { isCurrent: current, bg: KEMURIYA,
      resultLines: match => naruDuelResultLines(DB.dialogues.remake_naru_duel_result, match),
      // 勝敗・経験値と同じ保存に残す。読み直しても勝負はやり直さず、同じ講評を読む。
      onDecided: (match, cs) => {
        progress.match = { ...judgeNaruMatch(cs, cs.failed ? null : computeShisha(cs)), result: match.result };
        progress.practiceDone = true;
      } });
    requireCurrent();
    if (!progress.practiceDone) throw new DOMException("DAY7 naru duel interrupted", "AbortError");
  }
  const tonari = state.slot === 0 ? TONARI : TONARI_N;
  if (!progress.feedbackRead) {
    playBgm("tonari");
    const review = DB.dialogues.remake_naru_duel_review;
    await read({ ...review, lines: naruDuelReviewLines(review, progress.match), branches: {} }, tonari);
    progress.feedbackRead = true;
    save();
  }
  await giveSumiRig({ bg: tonari });
  requireCurrent();
}

// 旧版の途中保存だけ: なるの一台は操作させず、工程の節目に短い一言だけ並べる（二台目の作業台は作らない）。
const NARU_MATCH_ASIDES = {
  mix: "なる「俺はいつもの線でいく。崩れねえのが取り柄だ」",
  heat: "なる「立ち上がりの三分は我慢だ。そこ越えたら化ける」",
  pull: "なる「……っし、出した。お前は？」",
};

async function naruMatch(progress) {
  const { current, requireCurrent, read, stock } = midScene(progress);
  if (!progress.practiceDone) void warmBenchEntry("rehearsal");
  await stock();
  if (!progress.practiceDone) {
    await playDuel("naru");
    requireCurrent();
    beginEvePractice(progress);
    const cs = await runFullPractice({ kind: "midcheck", orderId: "naru_match", note: "なるとの一台勝負（スミさん審査）",
      onStep: (step) => { if (NARU_MATCH_ASIDES[step]) toast(NARU_MATCH_ASIDES[step], { ms: 3200, kind: "naru-match" }); },
      isCurrent: () => { requireCurrent(); return true; } });
    requireCurrent();
    if (!cs || cs.cancelled) throw new DOMException("DAY7 naru match interrupted", "AbortError");
    // 提供前に崩れても勝負は講評まで進む（負け扱い）。結果は保存して、LOAD後も同じ講評を読む。
    progress.failed = cs.failed || null;
    progress.match = judgeNaruMatch(cs, cs.failed ? null : computeShisha(cs));
    if (progress.match.result === "win") {
      if (!hasRivalWin(state, "naru")) recordRivalWin(state, "naru"); // 1対1の勝利として残す（#5938）
      notifyMastery(gainBattleMastery(state, cs.mix, DB.flavorById), cs.mix);
    }
    progress.practiceDone = true;
    save();
    await playDuelResult("naru", progress.match, current);
    requireCurrent();
  }
  if (!progress.feedbackRead) {
    if (progress.failed) await read("remake_preparation_failed");
    const review = DB.dialogues.remake_naru_match_review;
    await read({ ...review, lines: naruMatchReviewLines(review, progress.match || { result: "draw", heat: "naru", served: "unknown" }), branches: {} });
    progress.feedbackRead = true;
    save();
  }
  await giveSumiRig({ bg: TONARI_N });
  requireCurrent();
}

// 前日リハーサルは本番と同じ規定。旧セーブにも仕入れの機会を用意する。
async function rehearsal(progress = null) {
  // 旧 _ev_rehearsal は実制作・結果会話まで完了済み。二台目を強制しない。
  if (progress && flag("_ev_rehearsal") && !progress.practiceDone) return;
  let result = progress?.result;
  if (!progress?.practiceDone) {
    void warmBenchEntry("rehearsal");
    await prepareFlavorStock();
    await play("remake_rehearsal_intro", { bg: TONARI_N });
    if (progress) beginEvePractice(progress);
    const cs = await runFullPractice({ kind: "rehearsal" });
    if (cs.failed) {
      state.rehearsal = "rough";
      result = "burnt";
    } else {
      const shisha = computeShisha(cs);
      const score = practiceScore(cs, shisha.craftQuality);
      result = state.rehearsal = score >= 85 ? "great" : score >= 68 ? "good" : "rough";
    }
    if (progress) {
      Object.assign(progress, { practiceDone: true, result });
      setFlag("_ev_rehearsal"); // 実制作の記録。会話・睡眠・ドリルでは立てない。
      save();
    }
  }
  if (progress?.feedbackRead) return;
  await play(`remake_rehearsal_${result}`, { bg: TONARI_N });
  if (progress) { progress.feedbackRead = true; save(); }
}

// ---------------------------------------------------------------- 大会当日

const STEPS_R1 = CRAFT_STEPS.filter(([id]) => !["pull", "care1", "care2"].includes(id));
// チュートリアルは吸い出し・提供まで同じ作業台で進むため、進捗ヘッダーにも pull を含める（大会R1用の STEPS_R1 とは分ける）。
export const TUTORIAL_STEPS = CRAFT_STEPS.filter(([id]) => !["care1", "care2"].includes(id));
const STEPS_ALL = CRAFT_STEPS;
// 中間順位の出来栄えは、ある工程の点だけで平均する（ロートスでアルミを飛ばすと穴あけの点が無い）。
const avgScore = (...values) => { const f = values.filter(Number.isFinite); return f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0; };

// 一覧から途中で閉じたら次の未読・返信待ちを開く。LOAD後は古い章の続きを動かさない。
async function readTournamentInbox(items, { time, title }) {
  const owner = state;
  let next;
  while (state === owner && (next = items.find(item => !item.done))) {
    await openLime({ sender: next.account || next.msg.sender, story: { items, time, title, onRead: save } });
    if (state === owner) save();
  }
}

// 入場の確定地点。応援の組は先頭の1通に記録し、LOADでその朝の抽選をやり直さない。
async function enterTournamentDay(group) {
  const owner = state;
  state.phase = "tournament";
  state.tournament.rulesVersion = 2;
  state.day = TOURNAMENT_DAY;
  state.slot = 0;
  showHud(true);
  playBgm("kansetsu_shomei_to_black_coffee");
  if (!group) {
    await dayCard(`DAY ${TOURNAMENT_DAY}`, "SMOKE CROWN CUP 当日");
    if (state !== owner) return;
    const cheers = morningMessages({ tournamentDay: true }).map(deliverLimeMessage);
    if (cheers.length) {
      group = cheers[0];
      group.requiredMessageIds = cheers.map(item => item.id);
      save();
    }
  }
  if (group) {
    const items = owner.inbox.filter(item => group.requiredMessageIds.includes(item.id));
    await readTournamentInbox(items, { time: "AM 7:40", title: "大会当日" });
    if (state !== owner) return;
  }
  captureEntryResources(state); // 初回制作前に一度だけ。在庫と体力を同じ境界で保存。
  save();
  toast("大会直前のデータをセーブした");
}

// 入場後の一台に備える試行境界。現行順どおり、資源・試行・票は入場演出前に確定する。
function prepareTournamentAttempt(newTournament) {
  restoreEntryResources(state);
  applyAssistRecovery(state, state.tournament.retryAssist, maxStamina());
  // 版の無い旧SAVEは旧配点で完走。敗北後の再挑戦は新しい試合として始める。
  if (!newTournament && state.tournament.rulesVersion == null) state.tournament.rulesVersion = state.tournament.lastRank == null ? 1 : 2;
  if (state.tournament.lastRank != null) state.tournament.rulesVersion = 2;
  // 挑戦の回数は、初めての入場と、前の挑戦が敗北で終わった後の再挑戦でだけ数える（#3558）。
  // 途中で再読み込みして同じ挑戦を大会当日の頭からやり直した時まで数えると、周回の通算記録（cycle-meta）が水増しされていた。
  // 敗北の記録（lastLossAttempt）を持たない旧セーブは、挑戦が終わったか分からないので従来どおり数える。
  const t = state.tournament;
  const resumedSameAttempt = !newTournament && t.attempts > 0 && t.lastLossAttempt !== undefined && t.lastLossAttempt !== t.attempts;
  if (!resumedSameAttempt) t.attempts++;
  const savedVote = resumedSameAttempt ? t.voteAttempt : null;
  t.voteAttempt = t.rulesVersion >= 2 ? null : undefined;
  // 審査の方式（いままで／桜井式・SKR04）は、この試合を始める時の設定で決め、試合の途中では変えない。
  if (t.rulesVersion >= 2) beginCh1Votes(t, {
    format: formatForChapter(1),
    style: savedVote ? savedVote.style : voteStyleFrom(config),
    personalBallots: savedVote ? !!savedVote.personalBallots : true,
    comparisonBallot: savedVote ? !!savedVote.comparisonBallot : true,
    rivalForm: savedVote ? savedVote.rivalForm : drawRivalForm(Object.keys(CH1_RIVALS), state.weatherSeed, 1, t.attempts),
  });
  save();
}

// 入場演出の後、一台の制作を始める。制作中の工程状態はSAVEに持たない。
function startTournamentCraft() {
  const cs = newSession("tournament");
  cs.retryAssist = state.tournament.retryAssist === true;
  cs.retryAssistLevel = chosenAssistLevel(state.tournament); // 選んだ段を今回の一台だけに適用する（WIN13）
  // 桜井式の試合だけ、吸い出し・調整の温度計に「攻めの帯」を出す（craft/attack-band.js）。
  if (isSakuraiVotes(state.tournament.voteAttempt)) cs.voteStyle = "sakurai";
  return cs;
}

function openTournamentBench(cs) {
  openBench(cs, { steps: STEPS_ALL });
  showHud(true);
}

function openTournamentMenu() {
  const inBench = () => state?.phase === "tournament" && document.body.dataset.screen === "bench";
  if (!inBench()) return;
  return openMenu({ canSave: inBench, current: inBench, saveRule: "このセーブから再開すると、大会の作業は最初からやり直す。" });
}

// 会場での会話に付ける中継の枠（TSH04）。順位は確定済みの票を読むだけで、票・進行には触れない。
let livePhase = "";
/** 会場の会話の共通の指定（舞台の背景＋中継の枠）。場面の名前を渡すと、以後の会話の帯にも残る。 */
function venue(scene = null, extra = {}) {
  if (scene) livePhase = scene;
  // 最終票は演出より先に確定する。集計を待つ会話で結果を先に見せない。
  if (state.tournament?.voteAttempt?.result && livePhase !== "結果発表") {
    return { bg: STAGE, live: { event: "SMOKE CROWN CUP", phase: livePhase }, ...extra };
  }
  return { bg: STAGE, live: { event: "SMOKE CROWN CUP", phase: livePhase, standings: ch1LiveStandings(state.tournament) }, ...extra };
}
/** 合間のアイキャッチ。いまの順位（票が出ている時だけ）を一行添える。 */
function interval(sub, title = "INTERVAL") {
  const mine = ch1LiveStandings(state.tournament).find((row) => row.me);
  return { title, sub, note: mine ? `はじめ 現在${mine.rank}位 ・ ${mine.points}pt` : "" };
}

// 入場前と開会式前は別々の待ち。試行・票を確定した後で CSS が失敗しても
// 大会そのものや到着会話をやり直さず、失敗した地点の通信だけを再試行する。
async function waitTournamentResource(owner, load, label, title) {
  while (state === owner) {
    try {
      await withSceneLoading(load(), label);
      return state === owner;
    } catch {
      if (state !== owner) return false;
      const retry = await modal({
        title,
        body: "通信を確認して、もう一度お試しください。",
        options: [
          { label: "もう一度試す", value: true, primary: true, test: "tournament-retry" },
          { label: "タイトルへ戻る", value: false, test: "tournament-title" },
        ],
      });
      if (state !== owner) return false;
      if (!retry) { location.reload(); return false; }
    }
  }
  return false;
}

async function tournamentDay({ retry = false } = {}) {
  const owner = state;
  if (!await waitTournamentResource(owner, loadTournamentCraftDialogue,
    "大会の会話を読み込んでいます…", "大会の会話を読み込めませんでした")) return;
  // DAY14から再開しても、実際に延期した準備だけを本番の前に救済する。
  syncNightQueue(NIGHT_EVENTS, { resting: false });
  await runNightPlan(NIGHT_EVENTS, async () => {
    await play({ dialogue_id: "remake_rest_preparation_catchup", lines: [{ speaker: "", text: "大会に出る前に、スミさんと残っていた準備を確かめた。" }] });
  });
  await playTsumugiStory(TOURNAMENT_DAY - 1, { sketch: sketchScene("ch1_tsumugi_sketch", TONARI_N) });
  // 旧セーブでDAY14の日常から再開しても、前夜の会話を落とさず大会へ進める。
  if (state.phase !== "tournament") await lastNight();
  // SKIPで会場の会話がすぐ終わっても、操作は素材の準備完了まで始めない。
  const assetsReady = warmBenchEntry("tournament", "setup", { timeout: 15000 });
  clearScreen();
  initHud({ menu: () => openTournamentMenu() });
  const newTournament = state.phase !== "tournament";
  const group = !newTournament && !state.tournament.entryResources && state.inbox.find(item =>
    item.chapter === 1 && item.day === TOURNAMENT_DAY && Array.isArray(item.requiredMessageIds));
  if (newTournament || group) await enterTournamentDay(group);
  if (state !== owner) return;
  showHud(false);
  prepareTournamentAttempt(newTournament);
  const carryP = difficultyForRun(state, difficultyEvidence(state));
  for (const id of ["naru", "adam", "minto", "sensu", "uezono", "dr_charcoal"]) markMet(id);
  const craftBgmReady = preloadBgm("bgm_tournament_craft");
  void warmGameOver();
  // 再挑戦の操作から来たときだけ選ぶ。セーブ復帰・初戦は従来の入場から。
  const direct = retry && await modal({
    title: "大会に再挑戦",
    body: "「制作から」は準備の最初から。「入場から」は審査員紹介と規定も見られます。",
    options: [
      { label: "制作から", value: true, primary: true, test: "retry-craft" },
      { label: "入場から", value: false, test: "retry-entrance" },
    ],
  });
  if (state !== owner) return;
  const format = formatForChapter(1);
  if (direct) {
    if (!await waitTournamentResource(owner, () => withMinigameStyles("tournament", null, undefined, 15000),
      "大会の準備をしています…", "大会の画面を読み込めませんでした")) return;
  } else {
    const openingBgmReady = preloadBgm("bgm_tournament_edm");
    void preloadBgm("bgm_tournament_wait"); // 会場に切り替わる煙の幕の間に待機曲を読む。
    await smokeWipe(() => playBgm("bgm_tournament_wait"), { color: "dark" });
    await playTournamentArrival();
    const openingReady = () => Promise.all([openingBgmReady, withMinigameStyles("tournament", null, undefined, 15000)]);
    if (!await waitTournamentResource(owner, openingReady,
      "開会式を準備しています…", "開会式の画面を読み込めませんでした")) return;
    playBgm("bgm_tournament_edm");
    await playLive("ch1_tournament_opening", venue("開会"));
    const regulation = regulationFor({ mode: "tournament" });
    const challenge = regulation?.flavor === "mint" ? "ミント" : "レモン";
    const source = regulation?.supply ? `${challenge}は主催者が支給！ 他の葉は持ち込みです！` : "葉は自分で持ち込むこと！";
    await playLive({ dialogue_id: "ch1_tournament_rule_recap", lines: [
      { speaker: "pakki", face: "excited", text: `本日の規定は全員${format.grams}g！ そのうち${challenge}を2g以上！ ${source}` },
      { speaker: "pakki", face: "excited", text: `提供から${format.minutes}分後、調整のチャンスは一度だけッ！ 最後の一口まで香りを残せるか！？` },
      ...(state.tournament.voteAttempt?.baseVotes ? [
        { speaker: "pakki", face: "normal", text: "全員に基礎票が1点！ 一台を出したら、まず準備の票、次に提供の票を発表しますッ！" },
        { speaker: "pakki", face: "normal", text: "審査員の色つきマスは、まだ使っていない持ち点ですッ！" },
      ] : []),
      // 桜井式の試合だけ、票の取り方を先に伝える（SKR04・#171 How to Play）。
      ...(isSakuraiVotes(state.tournament.voteAttempt) ? SAKURAI_RULE_LINES : []),
    ] }, venue());
  }
  await withSceneLoading(Promise.all([assetsReady, craftBgmReady]), "大会の準備をしています…");
  if (!direct) await entrance();

  // ROUND 1 ── 準備
  playBgm("bgm_tournament_craft");
  const cs = startTournamentCraft();
  // 開始前の掛け合い（#3060）。入場のあと、4台の前で合図を待つ。
  if (!direct) await playTournamentEvent(cs, "prestart", venue("ROUND 1 ／ 準備"));
  await roundCut("ROUND 1", "準備");
  await playLive("remake_round1_intro", venue("ROUND 1 ／ 準備"));
  await playTournamentEvent(cs, "opening", venue());
  openTournamentBench(cs);
  await waitBenchReady(cs);
  tickerSay(`ココタン「規定は${format.grams}g、審査は${format.minutes}分！ さあ4人一斉にスタートッ！」`);
  // 工程の頭でココタンが前振り、出来に応じて観客のコメントが流れる（生放送レイヤー）。
  await stepSetup(cs);
  await stepWater(cs);
  bc.block(cs, "mix");
  await stepMix(cs);
  bc.judge(cs, bc.judgeOf(cs.mixInfo.score), "配合");
  bc.block(cs, "pack");
  await stepPack(cs);
  await playTournamentEvent(cs, "packed", venue());
  bc.burst(cs, "good", 1);
  bc.block(cs, "foil");
  await runHoles(cs);
  await stepPlace(cs);
  bc.block(cs, "coalfire");
  await runHeat(cs);
  await stepSteamTime(cs);
  await playTournamentEvent(cs, "waiting", venue());
  bc.block(cs, "steam");
  await runSteamDodge(cs);
  await sleep(900);
  bc.clearComments();
  await playLive("ch1_tournament_match", venue());
  await playLive("ch1_tournament_r1_end", venue());

  // ROUND 2 ── 吸い出し・提供
  await roundCut("ROUND 2", "吸い出し・提供");
  openTournamentBench(cs);
  await waitBenchReady(cs);
  bc.block(cs, "pull");
  if (await runPull(cs, { holdFailedResult: true }) === false) return;
  if (cs.failed) return failedOut(cs.failed, cs);
  // 固定の「個性も薄い」ではなく、実配合と提供時の温度から一口の感想を2行だけ差し込む。
  const served = DB.dialogues.ch1_tournament_served;
  const servedLines = served.lines.slice();
  servedLines.splice(1, 0, ...servedEvaluationLines(cs));
  await playLive({ ...served, lines: servedLines }, venue("ROUND 2 ／ 吸い出し・提供"));
  cs.tournamentStory.servedAroma = computeShisha(cs).aroma;
  bc.burst(cs, "serve", 1);
  await sleep(900);
  bc.clearComments();
  // 審査員への提供開始の掛け合い（#3060）。4台が審査席に並び、一口目を待つ間。
  await playTournamentEvent(cs, "serve", venue());
  await showStandings(1, avgScore(cs.holes.score, cs.heat.score), cs, state.tournament, carryP);
  save();
  await playTournamentEvent(cs, "interlude1", venue("準備工程の中間発表", { card: interval("準備工程の得票") }));
  await playLive("ch1_tournament_r2_end", venue("ROUND 2 ／ 吸い出し・提供"));
  cs.stats = computeShisha(cs);
  await showStandings(2, avgScore(cs.holes.score, cs.heat.score, cs.stats.craftQuality), cs, state.tournament, carryP);
  save();
  await playTournamentEvent(cs, "interlude2", venue("ROUND 2 終了", { card: interval("ROUND 2 → ROUND 3") }));

  // ROUND 3 ── 第1章は提供後に一度だけ調整し、この台で最終審査に進む。
  await roundCut("ROUND 3", `提供から${format.minutes}分 ／ 最後の調整`);
  openTournamentBench(cs);
  await waitBenchReady(cs);
  bc.block(cs, "adjust");
  await runCare(cs, { round: 1, holdFailedResult: true });
  if (cs.failed) return failedOut(cs.failed, cs);
  await sleep(900);
  bc.clearComments();
  cs.stats = null;
  await playLive("ch1_tournament_r3_end", venue("ROUND 3 ／ 調整"));
  await playLive("remake_round4_end", venue("全工程 終了")); // 審査前の掛け合いは従来の台本IDを維持。

  await playTournamentEvent(cs, "interlude3", venue("全工程 終了", { card: interval("全工程 終了", "FINAL JUDGING") }));

  // 審査は完成品と調整の実績で決まる。
  playBgm("bgm_judging");
  await playLive("remake_judging_intro", venue("最終審査"));
  finalize(cs);
  await playTournamentEvent(cs, "tasting", venue());
  // 最終工程と試飲の表示後に最終票を確定。最後の1点・同点規則はVOTE01に委ねる。
  const usesVotes = state.tournament.rulesVersion >= 2;
  if (usesVotes) castCh1Votes(state.tournament, lastBallot(cs) - 1, cs, { carryP });
  const out = outcomeOf(cs.total, usesVotes ? state.tournament.voteAttempt.result.rank : undefined);
  state.tournament.lastRank = out.rank;
  state.tournament.lastTotal = cs.total;
  awardTournamentExp(out.rank, cs);
  save();

  if (out.rank === 1) {
    state.tournament.victory = { step: 0, revealed: false, voteMix: { ...cs.mix } };
    notifyMastery(gainBattleMastery(state, cs.mix, DB.flavorById), cs.mix);
    save();
    // 千翠の二口 →「もうだめだ」→ 10カウント → プチュン → 千翠の持ち点10が先頭のはじめへ入り、優勝を締める（逆転ではない・#1282）
    // 審査待ちのなるの一言は、実際の調整実績（安定／立て直し／終盤帯外／記録不足）に合わせて差し替える。
    const judging = DB.dialogues.ch1_tournament_judging;
    const judgingLines = judging.lines.map(line =>
      line.cue === "naru_tasting" ? { ...line, text: naruTastingLine(cs) } : line);
    await playLive({ ...judging, lines: judgingLines }, venue());
    // 結果発表前の掛け合い（#3060）。会長の二口と選手席の待ち時間の後、みんととアダムが集計を待つ。
    await playTournamentEvent(cs, "preresult", venue("まもなく結果発表", { context: { win: true } }));
    await resultCountdown(cs, out.kind, state.tournament);
    retireScreen(); // カウント画面は次の場面で片付く
    playBgm("bgm_aftermath");
    await sensuCutin(1, state.tournament, cs);
    await playLive("ch1_tournament_reveal", venue("結果発表"));
    await resultTable(cs, 1, state.tournament);
    state.tournament.victory.revealed = true;
    save();
    await victory(cs);
  } else {
    // 結果発表前の掛け合い（#3060）。届かなかった流れは講評の直後、選手席で集計を待つ。
    await playTournamentEvent(cs, "preresult", venue("まもなく結果発表"));
    await resultCountdown(cs, out.kind, state.tournament);
    retireScreen();
    await sensuCutin(out.rank, state.tournament, cs);
    await resultTable(cs, out.rank, state.tournament);
    await playLive("ch1_tournament_defeat", venue("結果発表"));
    await play("remake_defeat_follow", { bg: TONARI_N });
    await showGameOver({ rank: out.rank, cs });
  }
}

// 桜井式の審査（SKR04）の説明。
const SAKURAI_RULE_LINES = Object.freeze([
  { speaker: "pakki", face: "excited", text: "今日の票は、毎回その工程だけで勝負ッ！ 出だしでつまずいても、取り返せますよ〜♪" },
  { speaker: "pakki", face: "excited", text: "提供からは、吸い感と味の好みも効きますよ〜♪ 3人のうち2人を取れば勝ちが見えるッ！" },
  { speaker: "pakki", face: "excited", text: "温度計の桃色の帯は『攻めの帯』ッ！ そこで出せば審査がグッと伸びる！ ただし越えたら味が崩れるッ！" },
]);

/** 入場（ライバル → 主人公）。はじめの心の声つき。共有部品 tournament-entrance.js（#2031） */
const entrance = () => playEntrance(1, { heroNote: CH1_EVE_NOTES[state.flags._last_night] || null });

// ---------------------------------------------------------------- 優勝のあと

async function victory(cs) {
  const owner = state;
  // #2088: 優勝後の余韻は長いので、段ごとに保存して途中から再開できるようにする（賞金・能力加算は一度だけ）。
  const v = owner.tournament.victory ||= { step: 0, revealed: true };
  if (!v.paid) {
    clearContinueHistory(owner);
    owner.tournament.retryAssist = false;
    v.comment = (cs ? craftRecognition(cs) : null)?.comment || null;
    // 優勝の夜にスミさんへ答える配合（#3916）。旧保存・記録なしは台本の中立文のまま。
    v.mix = (cs ? servedMixWords(cs) : null) || null;
    // レモンだけで勝った保存は、スミさんが昔の自分の話を他人事として笑い、第4章で会長が明かす。
    if (cs && servedLemonOnly(cs)) setFlag("_ch1_lemon_single");
    addMoney(PRIZE);
    delete owner.tournament.stockSnap;
    delete owner.tournament.entryResources;
    v.paid = true;
    save();
  }
  // スミさんの祝福LIMEは、閉店後のtonariで祝杯を交わす前に届く。tonariへ戻る背景切替の手前で場面を区切る。
  const after = DB.dialogues.ch1_tournament_after;
  const tonariAt = after.lines.findIndex(line => line.type === "bg" && line.bg?.includes("bg_tonari_inside"));
  const lobby = BG("bg_c_station_lobby");
  // 優勝の夜、スミさんに答える配合（#3916）。記録が無ければ台本の中立文のまま。
  const withMix = lines => lines.map(line => line.cue === "ch1_mix" && v.mix
    ? { ...line, text: `${v.mix}${flag("_ch1_lemon_single") ? "だけ" : ""}です` } : line);
  // 大会後の数日は日常のslotを進めず描く。LOADでも各段の場所・時間を背景から確立する。
  const inScene = (bg, run) => async () => {
    await setBg(bgUrl(bg));
    if (state !== owner) return; // 背景の準備中にLOADされたら、古い会話・電話・報酬を始めない。
    return run();
  };
  const readNotice = async (message, display, beforeDelivery) => {
    let item = owner.inbox.find(item => item.id === message.id);
    if (!item) {
      if (beforeDelivery) await beforeDelivery();
      if (state !== owner) return;
      item = deliverLimeMessage(message);
      save();
    }
    await readTournamentInbox([item], display);
  };
  const steps = [
    inScene(lobby, () => play({ ...after, lines: after.lines.slice(0, tonariAt) }, { bg: lobby })),
    inScene(lobby, () => readNotice({
      id: "_sys_sumi_scoresheet", sender: "sumi", messages: [
        "おう。優勝、見事だった",
        ...(v.comment ? [v.comment] : []),
        "最後の調整まで、よく作りきったな",
        "今日は喜べ。帰ったら、一緒に一服しよう",
      ], close_label: "……はい。ありがとうございます、スミさん",
    }, { time: "PM 6:52", title: "表彰式のあと" })),
    inScene(TONARI_N, () => play({ ...after, lines: withMix(after.lines.slice(tonariAt)) })),
    inScene(TONARI_N, () => play("interval_day1_naru_lime")),
    inScene(TONARI_N, () => gainStat("guts", 1)),
    // 優勝の夜。記録を続ける博士の伏線へ。
    // 横線のノイズで見出しが「???」に置き換わってから文面が出る（#2688 A6。第5章の挑戦状と9000の伏線）
    inScene(TONARI_N, () => readNotice({
      id: "_sys_unknown_recorded", sender: "???", messages: [
        "本日のあなたの試合データは、すべて記録させていただきました。",
      ], close_label: "……誰？",
    }, { time: "PM 11:47", title: "優勝の夜" }, () => sceneMoment("scanGlitch", { from: "LIME", to: "???" }))),
    // 優勝の夜までの保存を区切りにする。旧保存の段番号や日付は進めない。
    inScene(BG("bg_home_day"), async () => {
      await dayCard("翌朝", "はじめの部屋", { ms: 1600 });
      if (state === owner) await play("interval_day1_morning_win");
    }),
    inScene(BG("kemurikusa"), () => play("ch1_naru_promise")),
    inScene(BG("kemurikusa"), () => play("interval_day2_adam_lime")),
    inScene(BG("kemurikusa"), () => gainStat("insight", 1)),
    inScene(TONARI_N, () => play("interval_day5_eve")),
  ];
  while (v.step < steps.length) {
    await steps[v.step]();
    if (state !== owner) return;
    v.step += 1;
    save();
  }
  if (state !== owner) return;
  // 章クリアの画面でフレーバーカードにする優勝の一台（#4793）。余韻の記録を消しても配合だけ残す。
  if (v.voteMix) owner.tournament.winningMix = { ...v.voteMix };
  delete owner.tournament.victory;
  owner.phase = "aftermath";
  save();
  await finishAfterTournament();
}

/** #2088: 優勝確定後に閉じたセーブは、大会を作り直さず余韻の続きから */
async function resumeVictory() {
  const owner = state;
  clearScreen(); // LOADを選んだタイトルを、続きのLIMEの背後にも残さない。
  showHud(false);
  playBgm("bgm_aftermath");
  const v = owner.tournament.victory;
  if (!v.revealed) {
    await sensuCutin(1, state.tournament, { mix: v.voteMix, tournamentFormat: owner.tournament.voteAttempt?.tournamentFormat });
    if (state !== owner) return;
    await play("ch1_tournament_reveal", { bg: STAGE });
    if (state !== owner) return;
    v.revealed = true;
    save();
  }
  if (state !== owner) return;
  await victory(null);
}

async function finishAfterTournament() {
  const owner = state;
  showHud(false);
  state.restDay = null; // 大会を終え、体調が戻った後の補完。発病当日の参加はここまで。
  setFlag("_rest_after_tournament");
  await finishDeferredNights(NIGHT_EVENTS, async () => {
    await play({ dialogue_id: "remake_rest_after_tournament", lines: [{ speaker: "", text: "大会を終えて、体調が戻った後。休養で見送ったtonariの予定を、改めて訪ねた。" }] });
  });
  if (state !== owner) return;
  delete state.flags._rest_after_tournament;
  owner.phase = "cleared";
  awardChapterClearExp();
  save();
  await bannersIdle();
  if (state !== owner) return;
  await showClear();
}

export async function showClear() {
  const owner = state;
  playBgm("bgm_aftermath");
  showHud(false);
  await setBg(bgUrl("bg_tonari_inside", "night"), { tint: "dim" });
  if (state !== owner) return;
  let busy = false;
  const canAct = () => !busy && root.isConnected && state === owner;
  const next = el("button.btn.primary", { text: "第2章へ進む", dataset: { test: "end-chapter2" }, onclick: async () => {
    if (!canAct()) return;
    busy = true; next.disabled = true;
    try {
      const chapter = await withChapterLoading(() => import("./ch2.js"), "第2章の街へ向かっています…");
      if (root.isConnected && state === owner) await chapter.beginChapterTwo();
    } catch { toast("第2章を読み込めなかった。通信を確認して、もう一度試してください"); }
    finally { busy = false; next.disabled = false; }
  } });
  const button = (_, text, name, onclick) => el("button.btn", { type: "button", text, dataset: { test: name }, onclick });
  const actions = completionActions(owner, button, next, {
    prefix: "end",
    onTitle: () => location.reload(),
  });
  // 章の節目に、優勝した一台のフレーバーカードを保存・共有できる（#4793）。配合の記録が無い旧保存では出さない。
  const card = flavorCardButton({ mix: owner.tournament?.winningMix, event: "SMOKE CROWN CUP", milestone: "第1章クリア", test: "end-flavor-card" });
  if (card) actions.splice(1, 0, card);
  const root = el("div.end-screen.clear.chapter-clear", [
    el("div.end-title", { text: "第1章 クリア" }),
    el("div.end-sub", { text: `SMOKE CROWN CUP 優勝 ・ 賞金${yen(PRIZE)}獲得` }),
    el("div.end-body", [
      el("div.end-radar", [chapterGrowthChart(state, 300)]),
      el("div.end-notes", [
        el("p", { text: levelGrowth() ? "章のはじめ → いま。レベルと覚えた技は第2章に引き継ぐ。" : "この章で伸びたもの ── 淡い面が章のはじめ、明るい面がいまの自分。" }),
        el("div.next-teaser", [el("small", { text: "NEXT CHAPTER" }), el("b", { text: "第二章『才能の壁』" }), el("span", { text: "ホロウ・クラウン / HAZE: OPEN CLOUD 編" })]),
      ]),
    ]),
    el("p.clear-last-line", { text: "あなたの煙は、誰に届いている？" }),
    el("div.end-actions", actions),
  ]);
  showScreen("end", root);
}

/** 一台を焦がした大会は、審査を待たずにその場でGAME OVER（TH06）。再挑戦は通常の敗北と同じ。 */
/** 一台がダメになった大会は、審査を待たずにその場でGAME OVER（TH06・TH18〜TH20）。 */
async function failedOut(reason, cs) {
  bc.clearComments();
  awardTournamentExp(4, cs);
  save();
  // 色が抜けて一筋の煙が途切れる入り（showGameOver・#2688 A19）。暗い煙ワイプはタイトル→開始と会場入りだけ（F4）
  await showGameOver({ reason, cs });
}

/**
 * 大会コンティニュー。スミさん3台本／交際中の恋人が語りかけ、選択後の一言を見せる。
 * 声なしの立ち絵・字幕・SE・BGMを gameover.js から制御し、再挑戦なら大会の頭へ。
 */
async function showGameOver({ rank = 0, reason = "rank", variant = null, cs = null, preview = false } = {}) {
  const owner = state;
  const tournament = owner?.tournament;
  if (!preview && state?.phase === "tournament") {
    recordTournamentLoss(state.tournament);
    save();
  }
  await warmGameOver(); // BGM・表情・枠の準備中は選択期限を消費しない。
  if (state !== owner) return; // 準備待ち中にLOADした旧画面を、新しい保存の上へ出さない。
  showHud(false);
  stopBgm();
  SE.miss();
  const root = buildGameOver({
    reason, rank, variant,
    context: !preview && owner?.phase === "tournament"
      ? recordContinueContext(owner, owner.tournament, owner.tournament.attempts, craftContinueContext(cs, { chapter: 1, reason, rank }))
      : craftContinueContext(cs, { chapter: 1, reason, rank }),
    // 1敗目からは、再挑戦を押した同じ画面で難易度を選ぶ（WIN14）。
    difficulty: tournament ? retryAssistOffer(tournament) : 0,
    onRetry: async level => {
      if (!owner) { location.reload(); return; }
      if (state !== owner || owner.tournament !== tournament || !root.isConnected) return;
      applyRetryAssistChoice(tournament, level);
      save();
      retire(root);
      // 再挑戦は、一筆を逆向きに流して色を戻す（#2688 A19・F4。暗い煙ワイプはタイトル→開始と会場入りだけ）
      retryStroke(() => { if (state === owner) tournamentDay({ retry: true }); });
    },
    onTitle: () => location.reload(),
  });
  // 敗北から GAME OVER へ: 中心から色が抜けて一筋の煙が途切れ、灰色が晴れると画面が出ている（#2688 A19）
  const fade = (!preview && await defeatFade()) || (async () => {});
  if (state !== owner) { await fade(); return; }
  showScreen("end", root);
  await fade();
}

/** 開発用: 大会当日から始める（__remake.dev.tournament()） */
export function devTournament() {
  setupHooks();
  return tournamentDay();
}

/** テスト用: レッスン（スミさんの手本つきの通し）と前日リハーサルを単体で始める */
export function devTutorial() {
  setupHooks();
  return tutorial();
}
export function devRehearsal() {
  setupHooks();
  return rehearsal();
}
/** テスト・確認用: 大会のGAME OVER画面だけを出す（reason: rank / burnt / cold / leaf） */
export function devGameOver(reason = "burnt", rank = 2, variant = null) {
  setupHooks();
  return showGameOver({ reason, rank, variant, preview: true });
}

