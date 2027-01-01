// 単体ページでは本編の起動・設定・セーブを経由しない。
import { DB, useManifest, faceIconUrl, preload } from "../core/data.js";
import { el } from "../core/util.js";
import { enterEphemeralState, newState, state } from "../core/state.js";
import { buildGameOver, nextSumiPortraits } from "../chapters/gameover.js";
import { initLayers, showScreen, clearScreen } from "../core/ui.js";
import { initStageFit } from "../core/stage-fit.js";
import { initSideArea } from "../core/side-area.js";
import { loadSeBuffer, preloadVersusAudio, unlockAudio } from "../core/audio.js";
import { setActive } from "../looks/vertical.js";
import * as sceneModule from "../looks/vertical/scenes-versus.js";
import { playDuel, playDuelResult } from "../chapters/battle-versus.js";
import { showRivalBallots } from "../daily/rival-vote-show.js";
import { voteBroadcast } from "./vote.js";
import { judgePortrait, regularArt, selectionPortrait } from "./guests.js";
import { duelFaceUrl } from "./duel-face.js";
import { expressionFrame } from "./duel-portraits.js";
import { bustOf, showMoves } from "../craft/tournament-show.js";
import { FLAVORS, shortFlavor, FINAL, TRUE_FINAL, RIVALS, judge, stats, steamStage, isFinalBattle } from "./rules.js";
import { intro, meetCoach, beforeVote, outro } from "./story.js";
import { storyHint } from "./feedback.js";
import { chooseEquipment } from "./equipment.js";
import { runVersusCraft } from "./craft.js";
import { storyRefresh } from "./level-benefits.js";
import { bgm, initVersusBgm } from "./bgm.js";
import { useVersusGear } from "./gear-art.js";
import { createJudgeData } from "./judge-data.js";

export { bgm };
export { victoryPortrait } from "./vote.js";
// 公開版では入口と対戦が別々にビルドされる。獲得と配合の目印は対戦側で共有する。
export { markNewFlavor } from "./prize.js";
export { prepareIntro, ending } from "./story.js";
export { flavorPackageArt } from "../daily/shop-product-art.js";

export const prepareFreeBattle = () => import("./duel.js");

export async function freeBattle(options, config, start) {
  unlockAudio({ warm: false });
  const { playFree } = await prepareFreeBattle();
  return playFree(options, config, start);
}

export async function init(earlyAudio = null) {
  initVersusBgm(earlyAudio);
  const [leaves, gear, blends, cast, manifest, broadcast] = await Promise.all(
    ["flavors", "equipment", "recipes", "characters", "manifest", "broadcast"].map(async name => {
      const base = ["manifest", "broadcast"].includes(name) ? "data/" : "../data/";
      const response = await fetch(base + name + ".json", { signal: AbortSignal.timeout?.(25000) });
      if (!response.ok) throw new Error(name);
      return response.json();
    }));
  const byId = rows => Object.fromEntries(rows.map(row => [row.id, row]));
  const flavors = leaves.flavors.filter(f => FLAVORS[f.id])
    .map(f => ({ ...f, name: shortFlavor(f.id), short_name: shortFlavor(f.id) }));
  Object.assign(DB, { flavors, flavorById: byId(flavors), equipment: gear.equipment,
    equipById: byId(gear.equipment), recipes: blends.recipes, characters: byId(cast), broadcast });
  useManifest(manifest, document.body.classList.contains("versus") ? useVersusGear() : null);
  enterEphemeralState(newState());
  for (const rival of [...RIVALS, FINAL]) state.met[rival.id] = true;
  const stage = document.getElementById("stage");
  initStageFit(stage);
  initSideArea({ stage, standalone: true, readSettings: false });
  initLayers();
  await setActive(true, { sceneModule });
}

// 結果で記録済みの経験値を引き継ぐ。VSの結果曲を流したまま選ぶ。
export function continueMatch(rival, losses, retry, back, hint) {
  const leave = next => { clearScreen(); next(); };
  const screen = buildGameOver({
    opponent: rival.name, context: { lossOrdinal: losses }, soundEffects: false,
    onRetry: () => leave(retry), onTitle: () => leave(back),
  });
  if (hint) screen.append(el("p.go-limit-note.sv-continue-tip", [el("b", hint.cause), el("span", hint.action)]));
  showScreen("end", screen);
}

// 本編の人物表には加えない試作機。入場の頭の位置は headOf と同じく原画の幅を100とする。
function duelProfile(rival) {
  if (rival.id !== TRUE_FINAL.id) return;
  return {
    id: rival.id, name: "ダークメカ", label: rival.shop, skipNames: true,
    portrait: selectionPortrait(rival.id), head: [45.5, 24.5, 33], face: duelFaceUrl(rival.id),
  };
}

export async function fight(rival, progress, retry, sound, onPause) {
  unlockAudio({ warm: false });
  const first = progress.xp === 0;
  const learning = !progress.defeated.length;
  state.flavors = [...progress.flavors];
  state.flavorStock = Object.fromEntries(state.flavors.map(id => [id, 12]));
  bgm(isFinalBattle(rival.id) ? "lab" : "shop");
  const profile = duelProfile(rival);
  if (!retry) {
    if (showMoves()) void preloadVersusAudio(null, {
      rushOnly: true, duel: ["hajime", rival.id], clearCalls: true, skipNames: profile?.skipNames,
    });
    await intro(rival);
  }
  await playDuel(rival.id, undefined, "タップでスキップ", profile);
  bgm("gear");
  // SHISHA MAKE START の風切りと打音。機材を選んでいる間に読んでおく。
  for (const file of ["ui_whoosh.wav", "axe_throw/cue_drum.wav"]) loadSeBuffer(file);
  const judges = createJudgeData(rival, { sound, onPause, beginner: learning && !progress.clears });
  let craft;
  try {
    // 作業中にこの店の常連だけを順に読む。決勝の店主は本編の bustOf が描く。
    preload(rival.judges.filter(guest => guest.code).map(guest => regularArt(guest).src), 0);
    const equipment = await chooseEquipment(rival, first, sound, judges);
    bgm("craft");
    // 二周目の初戦でも作り方は教えるが、もう知っている相手なので名乗らない。
    if (first && !progress.clears) await meetCoach(rival);
    craft = await runVersusCraft({
      rival, judges, again: retry, previousMix: retry ? progress.mix : null,
      equipment, stage: steamStage(progress), difficulty: progress.difficulty, refreshBonus: storyRefresh(progress.xp).bonus,
      flavorIds: state.flavors, stats: stats(progress.xp), first: learning, retry: learning && !first,
      final: isFinalBattle(rival.id),
    });
  } finally {
    judges.dispose();
  }
  const votes = judge(rival, progress, craft);
  const runoff = votes.playerVotes === votes.rivalVotes;
  const won = runoff ? Math.random() < .5 : votes.playerVotes > votes.rivalVotes;
  return { ...votes, mix: craft.mix, failed: craft.failed, hint: won ? null : storyHint(votes, craft), won, runoff };
}

// 開票中の顔札と、結果から読み返す票で同じ絵を使う。
export const ballotIcon = (rival, guest) =>
  isFinalBattle(rival.id) ? faceIconUrl(guest.id) : judgePortrait(guest);

// 博士戦の店主と常連の影絵を、目の位置と顔の大きさを合わせて置く。
function judgeBust(guest, options) {
  const { cls, face = "normal" } = options;
  const art = guest.code ? regularArt(guest) : expressionFrame(guest.id, face);
  if (!art) return bustOf(guest.id, options);
  const { src, eye: [x, y], unit } = art;
  return el("span.ts-bust" + cls, { "aria-hidden": "true", dataset: { who: guest.id } }, [
    el("img", { src, alt: "", decoding: "async", draggable: "false", style: {
      width: `calc(var(--ballot-face, min(39cqw, 38cqh)) * ${896 / unit})`,
      left: "var(--ballot-eye-x, 50%)", top: "var(--ballot-eye-y, 35%)",
      transform: `translate(${-100 * x / 896}%, ${-100 * y / 1200}%)`,
    } }),
  ]);
}

export async function announce(rival, match, first) {
  const isCurrent = () => true; // 単体ページには対戦を中断するロード・章移動がない。
  const final = isFinalBattle(rival.id);
  if (!match.won) preload(nextSumiPortraits(), 0);
  bgm("vote");
  if (first) await beforeVote(rival);
  const seats = new Map(rival.judges.map(guest => [guest.id, guest]));
  const profile = duelProfile(rival);
  await showRivalBallots(rival.id, match, {
    bg: rival.bg, isCurrent, autoAdvanceMs: 2350,
    panel: {
      profile,
      broadcast: voteBroadcast(rival, match, profile?.name),
      noun: final ? "店主" : "審査員",
      portrait: id => ballotIcon(rival, seats.get(id)),
      // 右上は顔札、投票中は大会と同じ目の位置で立ち絵を見せる。
      bustOf: (id, options) => judgeBust(seats.get(id), options),
    },
  });
  if (match.runoff) await playDuelResult(rival.id, { result: match.won ? "win" : "lose", runoff: true }, isCurrent, profile);
  // 勝利の講評は落ち着いた曲で聞かせ、結果の大見出しで勝利曲に切り替える。
  bgm(match.won ? "afterglow" : "result");
  await outro(rival, { ...match, first });
}
