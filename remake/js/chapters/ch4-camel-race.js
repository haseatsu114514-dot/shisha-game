// 第4章ドバイ編・任意イベント「ラクダレース」（CAMEL RACE）の訪問の流れ（会話→レース→結果の会話・保存・報酬）。
// 進み具合・行き先・記録の純粋関数は ch4-camel-progress.js（地図の計算が DOM 無しで読めるように分けた）。遊びの本体は minigames/camel-chase.js。
import { state, save } from "../core/state.js";
import { grantAward } from "../core/awards.js";
import { paidAction } from "../core/stats.js";
import { toast } from "../core/ui.js";
import { growthEnabled } from "../core/growth.js";
import { runCamelRace, loadCamelArt } from "../minigames/camel-chase.js";
import { playArrival } from "../daily/venue-arrivals.js";
import { CAMEL_SCENES, CAMEL_STAGES, camelRaceRecord, camelRaceDestination, recordCamelRaceResult, consumeCamelRaceDaytime,
  advanceCamelRaceStage, resultSceneFor, availableCamelCups, camelTalkAfterRace, camelResultTalk,
  camelStableTalk, recordCamelStableTalk } from "./ch4-camel-progress.js";
export * from "./ch4-camel-progress.js";

/**
 * 地図からの訪問。段階に応じて会話→レース→結果の会話を進め、確定ごとに保存する。
 * @param read 会話を再生して読了なら true を返す関数（ch4.js の readScene）
 * @param replayIntro 第5章の未読の再会だけをレース前に読む（通常の再訪では false）
 * 通いの朝（二度目からの練習レース）は、レースの前にファーリスとハリールとのやり取りを一本読む
 * （VAR04。daily/venue-arrivals.js の camel_track。ch4_camel_replay もその束の一本。同じ昼に入り直した時は読まない）。
 * @param beforeRace レースを開く直前に呼ぶ（呼び出し側が中断用の controller を立てる）
 * 戻り値: { used, exerted, slotsUsed }（performSpot と同じ形。used は昼の行動を使ったか）。
 * 昼の枠はここで進めて記録と一緒に保存するので、日常ループには slotsUsed: 0 を返す（二重に進めない）。
 */
export async function visitCamelRace({ read, signal = null, isCurrent = () => true, beforeRace = () => {}, replayIntro = false, host = document.getElementById("stage"), options = null } = {}) {
  const value = state;
  const destination = camelRaceDestination(value);
  if (!destination || destination.ok === false) return { used: false, exerted: false };
  const camel = camelRaceRecord(value);
  if (camel.stage === CAMEL_STAGES.unknown || camel.stage === CAMEL_STAGES.met) {
    const id = camel.stage === CAMEL_STAGES.unknown ? CAMEL_SCENES.meet : CAMEL_SCENES.invite;
    if (!await read(id) || !isCurrent() || state !== value) return { used: false, exerted: false };
    if (advanceCamelRaceStage(value, id)) save();
    return { used: false, exerted: false };
  }
  // ここからはレースへ進む訪問。レースの絵は、前の会話を読んでいる間に読み始める（#3500 E-2）。
  void loadCamelArt();
  const first = camel.stage === CAMEL_STAGES.invited;
  if (first) {
    // 本番を見る場面は一度だけ。途中で中断・LOADしても、読み終えていれば次はレースから。
    if (!camel.watched) {
      if (!await read(CAMEL_SCENES.watch) || !isCurrent() || state !== value) return { used: false, exerted: false };
      if (advanceCamelRaceStage(value, CAMEL_SCENES.watch)) save();
    }
  } else if (replayIntro) {
    // 第5章で初めて会い直す時だけ、呼び出し側の再会場面を読む。
    if (!await read(CAMEL_SCENES.replay) || !isCurrent() || state !== value) return { used: false, exerted: false };
  } else if (!signal?.aborted && isCurrent() && state === value) {
    // 通いの朝のやり取り。読んでも読まなくても、続きは下の判定で決める（会話は時間を使わない）。
    await playArrival("camel_track", { read, save: value });
  }
  if (signal?.aborted || !isCurrent() || state !== value) return { used: false, exerted: false };
  beforeRace();
  const test = typeof window !== "undefined" ? window.__remake?.camelTest : null;
  const { value: outcome } = await paidAction(async () => {
    void import("../core/extra-games.js").then((m) => m.recordExtraPlay("camel")).catch(() => {}); // タイトルの EXTRA（EXT01）
    const result = await runCamelRace({ host, signal, story: true, tutorial: camel.plays === 0, best: camel.best, allowRetry: true,
      cups: availableCamelCups(value), cupRecords: { ...camel.cups, ...(camel.practiceBest ? { practice: { best: camel.practiceBest } } : {}) }, pilot: test?.pilot ?? null, timeScale: test?.timeScale ?? 1, ...(options || {}) });
    if (!result.completed || !result.best || !isCurrent() || state !== value) return { completed: false };
    // 総合最高点だけでなく、全完走を順に確定。大会ごとの認定を取り落とさない。
    let recorded = null;
    for (const run of result.runs) {
      const next = recordCamelRaceResult(value, run);
      if (next) recorded = { ...next, firstClear: recorded?.firstClear || next.firstClear, newBest: recorded?.newBest || next.newBest };
    }
    if (!recorded) return { completed: false };
    consumeCamelRaceDaytime(value);
    save();
    // アワード「砂上の一番乗り」（#4619）: 上級大会で1位（最高点の記録が別の回でも、1位の完走があれば）
    if (result.runs.some(run => run.cup === "expert" && Number(run.rank) === 1)) grantAward("camel_win");
    return { completed: true, ...recorded, result };
  }, { consumed: outcome => outcome.firstClear === true, exp: { key: "camel_race", place: "camel_track", person: "faris" } });
  if (!outcome.completed) return { used: false, exerted: false };
  const { best } = outcome.result;
  if (outcome.firstClear) toast(`初めてレースを走り切った。${best.rank}位・スコア ${best.total}（${best.grade}）。${growthEnabled() ? "……今夜の精算で、火種がひとつ届く。" : ""}`, { kind: "good" });
  else if (outcome.newBest) toast(`自己ベスト更新！ スコア ${best.total}（${best.grade}・${best.rank}位）`, { kind: "good" });
  if (!isCurrent() || state !== value) return { used: true, exerted: true, slotsUsed: 0 };
  // 結果の会話。読み切れなくても記録・消費は済んでいる（二重に付かない）。
  // 通算3回目・上級を初めて勝ち切った日は、結果の会話の代わりに一度だけの会話（SPC26）。読み終えた時だけ既読にする。
  const talk = first ? null : camelTalkAfterRace(value);
  if (talk) {
    if (await read(talk.scene) && isCurrent() && state === value) { value.flags[talk.flag] = true; save(); }
    return { used: true, exerted: true, slotsUsed: 0 };
  }
  // 二度目からは結果の会話を巡回する（#3097。2回目のレースは従来どおり replayBest・replayUsual）
  const talked = await read(first ? resultSceneFor(best.rank) : camelResultTalk(outcome.plays, outcome.newBest));
  // 二度目からは、結果の会話の後に待ち時間の場面を一本（#3097 計画 4-6）。三本を順に一度ずつ、読み終えたら出さない。
  // 記録・消費・報酬はもう済んでいる。読み終えた時だけ本数を進めて保存する（中断なら次の再訪で同じ回）。
  const stable = !first && talked && isCurrent() && state === value ? camelStableTalk(value) : null;
  if (stable && await read(stable) && isCurrent() && state === value && recordCamelStableTalk(value, stable)) save();
  return { used: true, exerted: true, slotsUsed: 0 };
}

