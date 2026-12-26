// 投票の講評。配合、各工程で記録した温度、完成した一台の制作ランクを読む。
import { lastBallot, ballotTastingRound } from "./tournament-format.js";
import { likingRemarks } from "./judge-liking.js";
import { tastingAt } from "./tasting.js";
import { DB } from "../core/data.js";
import { pickFresh } from "../core/util.js";
import { flavorFamily } from "../core/flavor-mastery.js";
import { mixPercents } from "./mix-ratio.js";
import { judgeTastingNote } from "./feedback.js";
import { recordedTemperatureState, temperatureStateAtFinish } from "./temperature-records.js";
import { temperatureBands } from "./temperature-model.js";
import { CRAFT_GRADES } from "./rank-hud.js";

const recentByPool = new WeakMap();

function describeBlend(leaves, requiredFlavor) {
  const total = leaves.reduce((sum, leaf) => sum + leaf.grams, 0);
  const required = leaves.filter(leaf => leaf.family === requiredFlavor);
  const requiredGrams = required.reduce((sum, leaf) => sum + leaf.grams, 0);
  if (requiredGrams > 0 && required.length < leaves.length) {
    const side = leaves.filter(leaf => leaf.family !== requiredFlavor);
    const categories = [...new Set(side.map(leaf => leaf.category))].join("と");
    const { base } = mixPercents({ base: requiredGrams, side: total - requiredGrams });
    return `課題の葉が${base}％、残りは${categories}`;
  }

  const groups = new Map();
  for (const { category, grams } of leaves) groups.set(category, (groups.get(category) || 0) + grams);
  if (required.length === leaves.length || groups.size === 1) {
    const ratio = Object.values(mixPercents(Object.fromEntries(leaves.map(({ id, grams }) => [id, grams])))).join("対");
    const label = required.length ? "課題と同系統の葉" : leaves[0].category;
    return `${label}どうしで${ratio}`;
  }

  const [[category, grams], ...side] = [...groups].sort((a, b) => b[1] - a[1]);
  const { base } = mixPercents({ base: grams, side: total - grams });
  return `${category}が${base}％、残りは${side.map(([name]) => name).join("と")}`;
}

export function ballotFlavorComment(judge, mix, requiredFlavor) {
  const entries = Object.entries(mix || {}).filter(([, grams]) => Number.isFinite(grams) && grams > 0)
    .sort((a, b) => b[1] - a[1]);
  if (!entries.length || entries.some(([id]) => !DB.flavorById[id])) return null;
  const leaves = entries.map(([id, grams]) => ({ id, grams, family: flavorFamily(id, DB.flavorById),
    category: DB.broadcast.ballotCategories?.[DB.flavorById[id].category] || "ほかの系統" }));
  const kind = entries.length === 1 ? "single" : "mix";
  const pool = DB.broadcast.judgeBallot?.[judge]?.[kind];
  if (!pool?.length) return null;
  if (!recentByPool.has(pool)) recentByPool.set(pool, []);
  const template = pickFresh(pool, recentByPool.get(pool), 2);
  const [first] = leaves;
  return kind === "single"
    ? template.replaceAll("{base}", first.family === requiredFlavor ? "課題の葉" : first.category)
    : template.replaceAll("{blend}", describeBlend(leaves, requiredFlavor));
}

/**
 * 好みの一言。はじめに票を入れた時は合った所を、いちばんにしなかった時は合わなかった所を話す。
 * 途中でも投票する試合では、提供で一つ、次の回でもう一つを話し、同じ文を繰り返さない。最後だけの試合は一番大きい一つ。
 */
export function ballotLikingComment(judge, round, craft, recipients, finalOnly = false) {
  const index = ballotTastingRound(craft, round);
  if (index < 1) return null;
  const mine = recipients.find(gift => gift.id === "hajime")?.points || 0;
  const { good, bad } = likingRemarks(judge, craft), turn = finalOnly ? 0 : index - 1;
  // 熱が外れた一口は、好みより先に温度の感想を話す。
  const missed = recipients.some(gift => gift.points > mine) && tastingAt(craft, index)?.heat === "ideal";
  const key = missed && bad[turn] || mine > 0 && good[turn];
  return key ? DB.broadcast.judgeBallot?.[judge]?.[key] ?? null : null;
}

/** 投票の回は準備が1、試喫の回は準備が0。本人が話す一口の回だけ、配合やランクに代えて感想を出す。 */
export function ballotTastingComment(judge, round, craft, finalOnly = false) {
  // 最後にだけ投票する試合では、提供や調整1回目の一口を話す人もここで振り返る。
  const note = finalOnly && round === lastBallot(craft) ? judgeTastingNote(craft, judge) : judgeTastingNote(craft, judge, ballotTastingRound(craft, round));
  return note?.ballot ?? null;
}

export function ballotTemperatureComment(judge, round, craft) {
  const index = ballotTastingRound(craft, round);
  const result = index === 1 ? craft?.pull : craft?.careHistory?.[index - 2];
  const voice = DB.broadcast.judgeBallot?.[judge];
  if (!voice || result?.failed || result?.skipped || !Number.isFinite(result?.temp)) return null;
  const saved = recordedTemperatureState(result);
  // 工程終了時の判定を優先する。判定の記録がない旧版だけ適温帯を引く。
  const bands = saved === null ? temperatureBands(craft) : null;
  const ideal = saved ?? temperatureStateAtFinish(result, bands);
  if (ideal === null) return null;
  if (ideal) return voice.ideal;
  if (result.over ?? (bands && result.temp > bands.ideal[1])) return voice.hot;
  if (result.under ?? (bands && result.temp < bands.ideal[0])) return voice.cold;
  return voice.outside;
}

export function ballotRankComment(judge, grade) {
  const voice = DB.broadcast.judgeBallot?.[judge];
  const rankIndex = CRAFT_GRADES.indexOf(grade);
  if (!voice || rankIndex < 0) return null;
  return rankIndex >= CRAFT_GRADES.indexOf("B") ? voice.rankGood : voice.rankLow;
}
