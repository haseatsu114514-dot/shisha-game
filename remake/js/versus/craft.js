// 本編の作業台を一台だけ借りる。審査・報酬と保存は水煙VS側で行う。
import { config, state } from "../core/state.js";
import { maxStamina } from "../core/stats.js";
import { retireScreen } from "../core/ui.js";
import { imgFileUrl } from "../core/img-file.js";
import { mountCraftMusic } from "../core/audio.js";
import { createRankMusic } from "../craft/rank-music.js";
import { craftRankProgress } from "../craft/rank-hud.js";
import { cumulativeRankFloors } from "../craft/cumulative-rank.js";
import { newSession, openBench } from "../craft/session.js";
import { WATER } from "../craft/water.js";
import { stepMix } from "../craft/steps.js";
import { runHeat } from "../craft/heat.js";
import { runSteamDodge } from "../craft/steam.js";
import { runPull } from "../craft/pull.js";
import { FLAVORS } from "./rules.js";

const STEPS = [["mix", "MIX"], ["heat", "HEAT"], ["steam", "STEAM"], ["pull", "PULL"]];

function coachFor(first, retry, effectiveIds) {
  const mixTip = effectiveIds.length > 1 ? "4人の味をそれぞれ2g以上入れると有利だ"
    : effectiveIds.length ? `${FLAVORS[effectiveIds[0]]}を2g以上入れると有利だ`
    : first ? "好きな味を合わせて、ちょうど12gですッ！" : "好きな味を合わせて、ちょうど12gだ";
  function lesson(brief, instructions) {
    const lines = retry ? [[instructions[0][0], brief]] : instructions;
    const steps = lines.map(([target, say], i) => i === lines.length - 1 ? { target, say }
      : { target, say, skippable: true, startLabel: "とばす" });
    return { brief, steps, detail: steps.map(s => s.say).join("。") };
  }
  const lessonHelp = {
    mix: lesson(mixTip, [
      ["shelf", first ? "まずは味ですッ！ 棚の葉を押すと1g入ります" : "棚の葉を押すと1g入る"],
      ["selected", first ? "＋と−で、合計12gにしてくださいね〜♪" : "＋と−で合計12gにしよう"],
      ["summary", first ? "常連さんのひとことが、次の配合のヒントですよ〜♪" : mixTip],
    ]),
    heat: lesson(first ? "白く光ったらタッチですッ！" : "白く光った炭をタッチしよう", [
      ["coal", first ? "炭が白く光った瞬間に、タッチですッ！" : "白く光った瞬間にタッチしよう"],
      ["coals", first ? "早すぎても遅すぎてもダメ。三つとも焼きますよ〜♪" : "三つとも、光った順に取ろう"],
    ]),
    steam: lesson(first ? "ハートの白い丸を守ってくださいッ！" : "ハートの白い丸を守ろう", [
      ["core", first ? "ハートの白い丸に、雑念を当てないでくださいね〜♪" : "白い丸に雑念が当たると減点だ"],
      ["pad", first ? "スティックを指で動かして、よけるんですッ！" : "スティックを動かしてよけよう"],
    ]),
    pull: lesson(first ? "「吸う」で針を止めて、虹を狙いますッ！" : "「吸う」で針を止めて、虹を狙おう", [
      ["gauge", first ? "最後は吸い出しですッ！ 「吸う」で針を止めます" : "「吸う」で針を止めよう"],
      ["thermo", first ? "左で止めると冷めて、右で温まりますよ〜♪" : "左で冷めて、右で温まる。虹が目標だ"],
      ["ctrl", first ? "2口吸ったら、虹に合わせて「提供する」ですッ！" : "2口以上吸って、虹に合わせたら提供しよう"],
    ]),
  };
  const lessonCoach = {
    name: first ? "ココタン" : "はじめ",
    face: imgFileUrl(`ui/face_icons/new/face_${first ? "pakki" : "hajime"}.webp`),
    hint(id, step) {
      if (id === "pull" && step) {
        if (!first) return null; // 2戦目からは温度・残り回数に応じた本編の案内。
        if (step.canServe && (step.tone === "optimal" || !step.canPull)) return "今ですッ！ 「提供する」を押しましょう";
        if (step.rainbowStops?.length) return "虹の目盛りで「吸う」ですよ〜♪";
        if (["cool", "cold"].includes(step.tone)) return "右の赤で温めましょうッ！";
        if (["hot", "danger"].includes(step.tone)) return "左の青で冷ましましょうッ！";
      }
      return lessonHelp[id]?.brief;
    },
  };
  return { lessonCoach, lessonHelp };
}

export async function runVersusCraft({ rivalId, flavorIds, stats, first, retry, effectiveIds = [] }) {
  // 専用ページの一時状態。連戦しても前の一台の疲労を持ち越さない。
  Object.assign(state.stats, stats);
  state.stamina = maxStamina();
  config.statEffectColors = false;
  const cs = newSession(first ? "tutorial" : "practice");
  const effective = effectiveIds.filter(id => flavorIds.includes(id));
  Object.assign(cs, {
    practiceKind: "versus", audienceIds: [],
    previewDuel: effective.length <= 1, previewCup: effective.length > 1,
    orderFlavorIds: [...effective, ...flavorIds.filter(id => !effective.includes(id))],
    effectiveIds: effective,
    ...coachFor(first, retry, effective),
    water: WATER.neutral, pack: "normal", place: "triangle",
    holes: { total: 24, outer: 24, middle: 0, outerEven: 1 },
    steamSeconds: 8 * 60,
  });
  try {
    const bench = openBench(cs, { steps: STEPS });
    const music = createRankMusic({ openingUrl: `../assets/audio/craft/themes/${rivalId}.mp3` });
    bench.releaseMusic = mountCraftMusic(music);
    // 水煙VSではランクを表示しない。投票と同じ重み（炭2・蒸らし1・吸い出し2）で
    // 完了した工程だけを平均し、次の工程の曲を決める。吸い出し後は投票へ移る。
    const floors = cumulativeRankFloors(cs);
    await bench.ready;
    await stepMix(cs);
    await runHeat(cs);
    music.setGrade(craftRankProgress(cs.heat.score, floors).grade);
    await runSteamDodge(cs);
    music.setGrade(craftRankProgress((2 * cs.heat.score + cs.steam.score) / 3, floors).grade);
    await runPull(cs);
    return { mix: cs.mix, heat: cs.heat.score, steam: cs.steam.score, pull: cs.pull.score, burnt: !!cs.burnt };
  } finally {
    retireScreen();
  }
}
