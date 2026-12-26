import { careRounds, elapsedMinutes, tournamentFormat } from "./tournament-format.js";
import { assistEffect } from "./retry-assist-level.js";

// 大会の試喫。工程の成績・持ち点は動かさず、投票先を決める評価だけを作る。
// 0=準備、1=提供、2以降が各調整。どの審査員も同じ見方で採点し、人ごとの違いは好み（judge-liking.js）だけにする。
const quality = value => Math.max(0, Math.min(100, value));
const valid = record => record && !record.failed && !record.skipped &&
  Number.isFinite(record.score) && (record.inZone === true ||
    (record.inZone === false && (record.over === true || record.under === true)));
const warmthOf = record => record.inZone ? 100 : quality(Number.isFinite(record.thermal) ? record.thermal : record.score);
const facets = ["aroma", "taste", "smoke", "draw", "duration", "heatStability"];

/**
 * 提供時の数値を固定し、その時点までの記録だけを使う。調整で変わる cs.stats や
 * 傷んで狭くなった現在の適温帯から、過去の一口を判定し直さない。
 */
export function tastingAt(cs, round) {
  if (cs?.tastingVersion !== 1 || !Number.isInteger(round) || round < 1 || round > 1 + careRounds(cs)) return null;
  const s = cs.pull?.tasting;
  if (!s || ![...facets, "burnRisk"].every(key => Number.isFinite(s[key]))) return null;
  const records = [cs.pull, ...(cs.careHistory || [])].slice(0, round);
  if (records.length !== round || !records.every(valid)) return null;

  const now = records.at(-1);
  const heat = now.inZone ? "ideal" : now.over ? "hot" : "cool";
  const recovered = round > 1 && !records.at(-2).inZone && now.inZone;
  // 適温の中では低めも高めも同じ。適温外はその一口の落ち込みだけを使い、
  // 葉の傷み・吸いすぎを別途引かない。調整で熱を戻せば再び香りが開く。
  const warmth = warmthOf(now);
  // 詰め方による立ち上がりは最終回までに落ち着く。香りの持ちは葉1gあたりの経過分数で見る。
  // 30分・15gを旧来の最終回と同じ基準にする。大会の規定がない一台では従来どおり。
  const format = tournamentFormat(cs);
  const progress = (round - 1) / careRounds(cs);
  const elapsed = format ? elapsedMinutes(cs, round - 1) / (2 * format.grams) : progress;
  const opening = cs.pack === "fluffy" ? 5 : cs.pack === "firm" ? -5 : 0;
  const body = quality(s.taste * 2);
  const balance = Number.isFinite(cs.mixInfo?.score) ? cs.mixInfo.score : s.aroma;
  const lasting = quality(s.duration * 100 / 70);
  // ふんわりは立ち上がりが早く、しっかり詰めた葉は後から開く。持ちのよい台ほど香りが残る。
  const first = s.aroma + opening;
  // 持ちが十分な時は、後から開く香りの加点をどの大会でも同じにする。
  const fading = (85 - lasting) * .4 * (lasting > 85 ? progress : elapsed);
  const aroma = quality(first - progress * opening - fading - (100 - warmth) * .4);
  const taste = quality(balance * .6 + body * .2 + aroma * .2);
  const smoke = quality(Math.min(100, s.smoke * 100 / 75) - (heat === "cool" ? (100 - warmth) * .5 : 0));
  // 軽さ自体を競わない。好みの照合は judge-liking.js が担当。
  const draw = quality(Math.min(100, s.draw * 100 / 80) * .4 + (100 - s.burnRisk) * .3
    + (heat === "hot" ? warmth : 100) * .3);
  const heatStability = quality(s.heatStability * .5 + warmth * .5);
  const duration = quality(lasting * .5 + warmth * .5);
  return { aroma, taste, smoke, draw, duration, heatStability, heat, recovered,
    faded: round > 1 && aroma < quality(first - (100 - warmthOf(cs.pull)) * .4) - 6 };
}

/** 一台の出来。提供からは、工程の出来（common）が8割、その回の一口が2割。 */
export function tastingScore(cs, round, common) {
  const cup = tastingAt(cs, round);
  if (!cup) return common;
  // 減点の一部だけを審査で大目に見る。元の工程点と一口の点、同点判定の出来栄えはそのまま。
  const { reliefRate, reliefCap } = assistEffect(cs);
  const relief = cs.failed || common <= 0 || common >= 100 ? 0 : Math.min(reliefCap, (100 - common) * reliefRate);
  return (common + relief) * .8 + facets.reduce((sum, key) => sum + cup[key], 0) / facets.length * .2;
}
