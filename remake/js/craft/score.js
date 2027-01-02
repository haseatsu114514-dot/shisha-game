import { usesVersusBalance } from "./versus-balance.js";
import { careRounds, careRecords, tournamentFormat } from "./tournament-format.js";
import { drawFeel } from "./draw-feel.js";
import { mixMasteryProfile } from "../core/flavor-mastery.js";
// 完成品の性能と総合評価。
//   穴あけ・炭焼き・配合・蒸らし・吸い出し・熱管理 → 完成品ステータス（shishaStats）
//   総合には各工程の重み付き平均を使う。採点した水入れには小さな重みを加える。
import { clamp } from "../core/util.js";
import { DB } from "../core/data.js";
import { state } from "../core/state.js";
import { growthPerks, growthSkill, growthLesson, precisionBonuses, grapeReceptionBonus, LESSON_TUNING, SKILL_TUNING } from "../core/growth-effects.js";
import { levelGrowth } from "../core/growth-mode.js";
import { soulBonus } from "../core/recipe-book.js";
import { rememberGrowthCraft } from "../core/growth-memory.js";
import { refreshBench } from "./session.js";
import { cumulativeRankScore, cumulativeRankFloors, guardedRankValue, careOperated, expireCareStartGuard } from "./cumulative-rank.js";
import { craftRankProgress, CRAFT_GRADES } from "./rank-hud.js";
import { gradeOf, craftRankThresholds } from "./common.js";
import { grantAwards } from "../core/awards.js";
import { steamSecondsOf, steamOpening, steamBurnRisk } from "./steam-time.js";
import { foilHeatProfile, effectiveOpenings } from "./holes_logic.js";
import { temperatureBands, makerMixProfile, equipSpecOf, isRainbowTemperature } from "./temperature-model.js";
import { bowlAromaBonus, recordedTemperatureState } from "./temperature-records.js";
import { coalWarmth } from "./coals.js";
import { waterComfort } from "./water.js";
import { calculateDrawWeight, drawWeightLabel, hagalTypeOf, waterWeightRatio } from "./weight.js";
import { mixFinish } from "./mix-impression.js";
import { LEAF_DAMAGE, leafDamageRatio, leafKeepBonus } from "./flavor-life.js";

const WATER_TASTE_FACTOR = .5;

/**
 * 攻めた構成の見返りと代償（CRN・P7）。完成品の計算と、選ぶ画面の札の両方がこの表を読む（二重管理しない）。
 * 値は完成品ステータス（0〜100）へ足す量。
 */
export const CONFIG_EFFECTS = Object.freeze({
  place: Object.freeze({ four: Object.freeze({ smoke: 14, burnRisk: 11 }) }),
  pack: Object.freeze({
    fluffy: Object.freeze({ draw: 12, taste: -6, burnRisk: 3 }),
    normal: Object.freeze({}),
    firm: Object.freeze({ draw: -12, taste: 10, duration: 10 }),
  }),
});
const EFFECT_WORDS = { smoke: "煙", burnRisk: "焦げやすさ", draw: "吸い心地の軽さ", taste: "味の濃さ", duration: "持ち" };
/** 選ぶ画面の札の文字（例: 「煙＋14・焦げやすさ＋16」） */
export function configEffectLabel(group, value) {
  const fx = CONFIG_EFFECTS[group]?.[value];
  if (!fx) return "";
  return Object.entries(fx).map(([key, n]) => `${EFFECT_WORDS[key] || key}${n >= 0 ? "＋" : "−"}${Math.abs(n)}`).join("・");
}

// 6工程の重み（再設計 FB §1-1）。水入れは採点された一台だけ scoreWeights が有効化する。
export const WEIGHTS = { water: .20, holes: .30, heat: .25, shisha: .15, care1: .05, care2: .05 };
/** 千翠が持ち点を動かす基準（これ未満なら千翠票は入らず、普通に負ける） */
export const SENSU_BAR = 90.8; // MEASURE.md: 第1章・mid 初回突破率 74.2%（742/1000）。

/** 同系統フレーバー（ミントとクールミント等）の合計グラム数 */
export function flavorFamilyGrams(mix, family, flavorById = DB.flavorById) {
  if (!mix || !family) return 0;
  return Object.entries(mix).reduce((sum, [id, g]) => {
    if (!Number.isFinite(g) || g <= 0) return sum;
    const f = flavorById?.[id];
    return (id === family || f?.family === family) ? sum + g : sum;
  }, 0);
}

/**
 * 贈られた専用ハガル（equipment.json の gift）の効き。この一台の機材（cs.equip）で所持していて、
 * 染み付いた香りのフレーバーを min_grams 以上詰めたときだけ、香りが少し開き総合に小さく乗る。
 * 対象外の配合・未所持・装備していない一台には何もしない（一律の強化にしない）
 */
export function giftBowlEffect(cs) {
  const bowl = DB.equipById[cs?.equip?.bowl];
  const gift = bowl?.gift;
  if (!gift || !state?.owned?.includes(bowl.id)) return null;
  if (flavorFamilyGrams(cs?.mix, gift.flavor) < (gift.min_grams || 1)) return null;
  return { aroma: gift.aroma || 0, bonus: gift.bonus || 0, note: `${bowl.name}に染みた香り` };
}

export function computeShisha(cs) {
  const h = cs.holes || { outerEven: 0.6 };
  const c = cs.heat || { heatPower: 50, heatStability: 50, burnRisk: 30, aromaRetention: 55, score: 60 };
  const m = cs.mixInfo || { score: 60, intensity: 5, total: 12 };
  const bands = temperatureBands(cs);
  const maker = makerMixProfile(cs);
  const coal = coalWarmth(cs);
  const p = cs.pull || { score: 60, temp: bands.center, pulls: 3 };
  // 提供後に葉が傷み、適温帯が狭まっても、提供済みの一口を過熱扱いにしない。
  const served = recordedTemperatureState(p);
  const overheated = served === true ? false : served === false && typeof p.over === "boolean"
    ? p.over : Number.isFinite(p.temp) ? p.temp > bands.ideal[1] : !!p.over;
  const st = cs.steam || { min: 5, hits: 2, score: 70 };
  const care = cs.careHistory?.length ? { score: cs.careHistory.reduce((sum, item) => sum + item.score, 0) / cs.careHistory.length } : cs.care || { score: 60 };
  // 仕上げの上位2回を従来の配合点の枠内で評価。途中集計や再表示で二重に足さない。
  const finish = mixFinish(cs);
  const mixScore = finish?.mixScore ?? m.score;
  // 規定量は全出場者が同じ。量の違いは蒸らし・葉の耐久・試喫の経過時間に反映する。
  const extraGrams = tournamentFormat(cs) ? 0 : (m.total || 12) - 12;
  const packFx = CONFIG_EFFECTS.pack[cs.pack] || {};
  const packDraw = packFx.draw || 0;
  const four = cs.place === "four";
  const fourFx = four ? CONFIG_EFFECTS.place.four : {};
  // HMDの熱安定は性能表（equipSpecOf の stabilityBonus）を正とする。表示と採点で値をずらさない。
  const hms = equipSpecOf(cs.equip?.hms)?.stabilityBonus || 0;
  const steamSeconds = steamSecondsOf(cs);
  const opening = steamOpening(steamSeconds);

  // 穴の配置は熱安定に、詰め方は吸い心地に反映する。
  const baseDraw = 78 + packDraw;
  const drawW = cs.waterResult?.drawFeel ? 0 : waterComfort(cs.water).drawW;
  const draw = clamp(baseDraw + maker.bonuses.draw + drawW, 0, 100);
  const smoke = clamp(baseDraw * 0.45 + c.heatPower * 0.35 + (fourFx.smoke || 0) + opening * 6 + coal.smokeBonus + maker.bonuses.smoke, 0, 100);
  const baseHeatStability = h.outerEven * 45 + c.heatStability * 0.38 + care.score * 0.12 + hms + foilHeatProfile(h).stability;
  const heatStability = clamp(baseHeatStability + maker.bonuses.heatStability, 0, 100);
  const safePulls = 3 + (maker.safePullsBonus || 0);
  const extraPulls = Math.max(0, (p.pulls || 3) - safePulls);
  const overheatedRisk = overheated ? Math.round(12 * (1 - 0.5 * (maker.makerWeights?.dobaj || 0))) : 0;
  const burnRisk = clamp(8 + c.burnRisk * 0.55 + (fourFx.burnRisk || 0) + steamBurnRisk(steamSeconds) + overheatedRisk + (packFx.burnRisk || 0) + extraPulls * 5 + coal.burnRisk, 0, 100);
  const gift = giftBowlEffect(cs);
  const mastery = mixMasteryProfile(cs.masteryAtStart ? { flavorMastery: cs.masteryAtStart } : state, cs.mix, DB.flavorById);
  // 慣れた葉ほど香りを再現しやすい。甘さ・清涼感などの強さを品質点にしない。
  const aroma = clamp(mixScore * 0.38 + c.aromaRetention * 0.28 + p.score * 0.22 + st.score * 0.12 - burnRisk * 0.2 + 10
    + (gift?.aroma || 0) + bowlAromaBonus(cs, bands) + maker.bonuses.aroma + mastery.aromaBonus, 0, 100);
  const taste = clamp(38 + extraGrams * 4 + (packFx.taste || 0) + opening * 8 + (m.intensity - 5) * 3 + maker.bonuses.taste + WATER_TASTE_FACTOR * drawW, 0, 100);
  const duration = clamp(baseHeatStability * 0.55 + extraGrams * 3 + (packFx.duration || 0) + care.score * 0.25 + maker.bonuses.duration, 0, 100);
  // 大会では十分に味が出た先の濃さは個性。濃さの実測値はそのまま残す。
  const flavorQuality = cs.tastingVersion === 1 ? Math.min(50, taste) : taste;
  // 提供の一口だけで判定。途中のランク予想ではその時点の温度を使う。
  const rainbowFinish = cs.pull && !cs.failed && !p.failed && !p.skipped
    && (p.inRainbow ?? isRainbowTemperature(p.temp, bands));
  // VSは葉の残量を完成品質にだけ反映。蒸らしの被弾点・吸い出しの温度点とは分ける。
  const leafPenalty = usesVersusBalance(cs) ? LEAF_DAMAGE.versusQualityLoss * leafDamageRatio(cs.leaf) : 0;
  const rawQuality = aroma * 0.25 + heatStability * 0.15 + (100 - burnRisk) * 0.15 + flavorQuality * 0.10 + smoke * 0.10
    + duration * 0.05 + draw * 0.05 + mixScore * 0.08 + p.score * 0.07 + (rainbowFinish ? maker.rainbowBonus : 0) - leafPenalty;
  const craftQuality = Math.round(clamp(rawQuality, 0, 100));
  // 重さ drawWeight（DESIGN-FA）。既存 draw とは独立で、後工程では再補正しない。
  // 水入れ未確定の一台は中立（補正0）、実効開口は穴あけ確定時点の値をそのまま使う。
  const weight = calculateDrawWeight({
    hagalType: hagalTypeOf(cs),
    waterWeightRatio: cs.waterResult ? waterWeightRatio(cs.water) : 0,
    packing: cs.pack ?? "normal",
    effectiveOpenings: effectiveOpenings(cs.holes),
  });
  const drawWeight = Math.round(weight.drawWeight * 10) / 10;
  return {
    ...finish,
    ...(cs.waterResult?.drawFeel ? { drawFeel: drawFeel(cs) } : {}),
    draw: Math.round(draw), smoke: Math.round(smoke), heatStability: Math.round(heatStability), burnRisk: Math.round(burnRisk),
    aroma: Math.round(aroma), taste: Math.round(taste), duration: Math.round(duration),
    craftQuality,
    craftQualityRaw: Math.round(clamp(rawQuality, 0, 100) * 1000) / 1000,
    drawWeight,
    drawWeightLabel: drawWeightLabel(drawWeight),
    drawWeightBreakdown: weight.breakdown,
    ...(Number.isFinite(cs.targetDrawWeight) ? {
      weightDelta: Math.round((drawWeight - cs.targetDrawWeight) * 10) / 10,
      weightError: Math.round(Math.abs(drawWeight - cs.targetDrawWeight) * 10) / 10,
    } : {}),
  };
}

// 一台勝負では仕上げの2工程も採点する。本編は調整2回、水煙VSは蒸らしと吸い出し。
export function rivalCraftScore(cs, shisha, finish = cs.careHistory) {
  if (cs.failed) return 0;
  const parts = [cs.holes?.score, cs.heat?.score, shisha?.craftQuality,
    finish?.[0]?.score, finish?.[1]?.score].filter(Number.isFinite);
  return parts.length ? parts.reduce((sum, score) => sum + score, 0) / parts.length : 0;
}

/** ヴォルク「Точность」。提供・調整を終えた時の記録で判定し、グレープの王道と重なる分は半分にする。 */
export function volkStepBonus(cs, result, grape = grapeReceptionBonus(state, cs, DB.flavorById)) {
  if (cs?.mode !== "tournament" || !cs.pullDone || cs.failed || cs.pull?.failed
      || !growthLesson(state, "M-W5") || recordedTemperatureState(result) !== true) return 0;
  // 提供と全調整の合計上限は従来の3回分。
  return LESSON_TUNING.volkIdeal * (grape ? .5 : 1) * (3 / (1 + careRounds(cs)));
}

/** 章のボーナス（前日リハーサル・前夜の過ごし方・贈られたハガル） */
// 本番の一台だけを対象に、各章で確定した講評を読む。再計算や再挑戦で点数を蓄積しない。
export function preparationBonus(chapter, flags = {}) {
  const sources = [];
  const cap = chapter === 4 ? 3 : 1;
  let points = 0;
  if (chapter === 3) {
    for (const [key, name] of [["_ch3_trial_ayatori", "洞吹"], ["_ch3_trial_steve", "スティーブ"]]) {
      if (flags[key]?.result === "good") { points += .5; sources.push(name + "の試作"); }
    }
  } else if (chapter === 2 || chapter === 4) {
    const grade = chapter === 2 ? flags._ch2_prep_rehearsal_result : flags._ch4_rehearsal?.result;
    if (grade === "great" || grade === "good") {
      points = grade === "great" ? cap : cap / 2;
      sources.push(chapter === 2 ? "最後の通し" : "前日リハーサル");
    }
  } else return null;
  const eve = flags._tournament_eve;
  if (points < cap && eve?.chapter === chapter && eve.choice === "review") {
    points = Math.min(cap, points + .5);
    sources.push("前夜の手順確認");
  }
  return points ? { points, note: sources.join("・") + " +" + points + "点" } : null;
}

export function bonusOf(cs = null) {
  let b = 0;
  const notes = [];
  // 再調整（2026-12-14）: 調整の世話を放棄した一台には、前日準備とフレーバー熟練のボーナスを乗せない。
  // 再設計FBで調整の重みが各5%に下がっても、「世話をしない一台は最大準備・最大熟練でも勝ち切れない」
  // という従来のバランス目標を保つため。規定の全調整に記録があり、すべて40以上の一台だけが対象。
  const care = careRecords(cs);
  const careKept = !cs || care.every(v => Number.isFinite(v?.score) && v.score >= 40);
  if (cs?.pullDone && cs.pull?.dragonSmoke && !cs.failed && !cs.pull.failed) {
    b += LESSON_TUNING.dragonFinish;
    notes.push(`龍の煙 +${LESSON_TUNING.dragonFinish}`);
  }
  const soul = soulBonus(cs);
  if (soul) { b += soul; notes.push(`魂の一台「${cs.mixInfo.soulName}」 +${soul}`); }
  const grape = grapeReceptionBonus(state, cs, DB.flavorById);
  if (grape) { b += grape; notes.push(`グレープの王道・受け止め +${grape.toFixed(1)}`); }
  const volk = [cs?.pull, ...care]
    .reduce((sum, result) => sum + volkStepBonus(cs, result, grape), 0);
  if (volk) { b += Math.round(volk * 10) / 10; notes.push(`Точность +${volk.toFixed(1)}`); }
  if (cs?.mode === "tournament" && !cs.failed && cs.pullDone && !cs.pull?.failed && cs.pull?.smokeRings > 0 && growthSkill(state, "K21")) {
    const twin = levelGrowth() && cs.pull.doubleRing && cs.pull.smokeRings >= 2;
    const points = twin ? SKILL_TUNING.doubleRing : SKILL_TUNING.smokeRing;
    b += points;
    notes.push(`${twin ? "双煙リング" : "煙の輪"} +${points}`);
  }
  let impression = cs?.mode === "tournament" ? growthPerks(state)?.stage || 0 : 0;
  if (cs && cs.mode !== "tutorial" && !cs.failed) {
    // 葉を守った: 吸い出し・調整で葉を傷めすぎず、赤い葉が残っているほど総合に足す（2026-12-11 オーナー）
    const kept = leafKeepBonus(cs);
    if (kept.bonus > 0) { b += kept.bonus; notes.push(`葉を守った（赤い葉${kept.red}枚） +${kept.bonus.toFixed(1)}`); }
    const { precision, crimson } = precisionBonuses(state, cs);
    if (precision) { b += precision; notes.push(`キルショット +${precision.toFixed(1)}`); }
    if (crimson) { b += crimson; notes.push(`紅炎 +${crimson.toFixed(1)}`); }
    // 手動成功が重なるほど、第一印象の上積みを緩やかにする。単独ならそのまま、全取得時は2点＋0.6点。
    impression = Math.round(impression * (1 - (precision + crimson) * LESSON_TUNING.stageOverlap) * 10) / 10;
  }
  if (impression > 0) { b += impression; notes.push(`${levelGrowth() ? "" : "盤の"}第一印象 +${impression.toFixed(1)}`); }
  // この2記録は第1章の準備。後章の旧セーブに残っていても、その章の加点にはしない。
  if ((cs?.chapter ?? state?.chapter) === 1 && careKept) {
    if (state?.rehearsal === "great") { b += 3; notes.push("前日リハーサルの手応え"); }
    else if (state?.rehearsal === "good") { b += 1.5; notes.push("前日リハーサルの手応え"); }
    if (state?.flags?._last_night === "practice") { b += 2; notes.push("前夜の最終調整"); }
    // 前夜に苦手工程を反復し、★1つ以上で終えた（#2091）。記録の無い旧セーブは加点しない。
    if (state?.flags?._last_night === "drill" && (state?.flags?._ch1_eve?.drillTier ?? 0) >= 1) { b += 1; notes.push("前夜の反復"); }
  }
  const gift = cs && giftBowlEffect(cs);
  if (gift?.bonus) { b += gift.bonus; notes.push(gift.note); }
  // 世界大会と最終決戦は、特定の葉の練習量による直接加点を半分にする。香り・適温幅・予測は維持。
  const mastery = cs && cs.mode === "tournament" && careKept
    ? mixMasteryProfile(cs.masteryAtStart ? { flavorMastery: cs.masteryAtStart } : state, cs.mix, DB.flavorById).bonus
      * (cs.levelFinal ? .5 : 1) : 0;
  if (mastery > 0) { b += mastery; notes.push(`フレーバーの熟練度 +${mastery.toFixed(1)}`); }
  // 審査も読む総合点へ一度だけ加える。第4章では総合点が最終評価の一部を占める。
  const preparation = cs?.mode === "tournament" && careKept && !cs.failed
    ? preparationBonus(cs.chapter, state?.flags) : null;
  if (preparation) { b += preparation.points; notes.push(preparation.note); }
  return preparation ? { bonus: b, notes, preparation } : { bonus: b, notes };
}

/** 最終採点と暫定表示で同じ重みを使う。 */
export function scoreWeights(cs) {
  // 水入れは採点された一台だけ重みを持つ（未採点の一台では重み自体を外す）。
  // アルミ穴あけを飛ばした一台は穴あけの重みを外す。第1章大会だけ完成品の比重を上げる。
  const foilSkipped = !!cs.holes?.skipped;
  const weights = { ...WEIGHTS };
  if (!Number.isFinite(cs.waterResult?.score)) delete weights.water;
  if (foilSkipped) {
    delete weights.holes;
    if ((cs?.chapter ?? state?.chapter) === 1 && cs.mode === "tournament") {
      weights.shisha = .45;
    }
  }
  // 熱管理の合計配点を保ったまま、すべての調整に等分する。
  const count = careRounds(cs);
  const share = (weights.care1 + weights.care2) / count;
  if (count === 1) delete weights.care2;
  for (let i = 1; i <= count; i++) weights[`care${i}`] = share;
  return weights;
}

const GRADE_STAGE_LABELS = { water: "水入れ", holes: "穴あけ", heat: "炭焼き", shisha: "完成品", care1: "調整1回目", care2: "調整2回目", care3: "調整3回目" };
/**
 * 完成品ランク（再設計 FB §2）。S = ボーナス抜きの総合92以上＋穴90以上＋他工程すべて80以上。
 * A = 80以上 / B = 65以上 / C = 65未満。総合92以上で S にならない場合は理由（gradeNote）を返す。
 * 進行度用途の cumulativeRankScore / craftRankProgress とは分離する（FB §2-2）。
 */
export function craftGrade(total, parts = {}) {
  if (!Number.isFinite(total)) return { grade: "C", gradeNote: "" };
  if (total >= 92) {
    const failing = [];
    if (Number.isFinite(parts.holes) && parts.holes < 90)
      failing.push(`${GRADE_STAGE_LABELS.holes} ${parts.holes.toFixed(1)} / 必要 90.0`);
    for (const key of ["water", "heat", "shisha", "care1", "care2", "care3"]) {
      if (Number.isFinite(parts[key]) && parts[key] < 80)
        failing.push(`${GRADE_STAGE_LABELS[key]} ${parts[key].toFixed(1)} / 必要 80.0`);
    }
    if (!failing.length) return { grade: "S", gradeNote: "" };
    return { grade: "A", gradeNote: `Sランクまで：${failing.join("・")}` };
  }
  if (total >= 80) return { grade: "A", gradeNote: "" };
  if (total >= 65) return { grade: "B", gradeNote: "" };
  return { grade: "C", gradeNote: "" };
}

const careParts = (cs, missing) => Object.fromEntries(careRecords(cs).map((record, i) => [`care${i + 1}`, record?.score ?? missing]));

function measuredCraftParts(cs) {
  return {
    water: cs.waterResult?.score,
    holes: cs.holes?.skipped ? undefined : cs.holes?.score,
    heat: cs.heat?.score,
    shisha: cs.pullDone ? (cs.stats || computeShisha(cs)).craftQuality : undefined,
    ...careParts(cs),
  };
}

/** 確定した項目だけの暫定平均。未実施項目と完成時のボーナスは含めない。状態は変更しない。 */
export function provisionalCraftScore(cs) {
  const parts = measuredCraftParts(cs);
  const entries = Object.entries(scoreWeights(cs)).filter(([key]) => Number.isFinite(parts[key]));
  const weight = entries.reduce((sum, [, w]) => sum + w, 0);
  if (!weight) return null;
  const average = entries.reduce((sum, [key, w]) => sum + parts[key] * (w / weight), 0);
  // 重みの丸め誤差だけで境目をまたがないよう、climbingCraftScore と同じ精度で丸める。
  return clamp(Math.round(average * 1e6) / 1e6, 0, 100);
}

/**
 * 工程の暫定平均を、実際に進めた分だけランク帯へ反映する（CRN01・CRN12）。
 * 操作中の工程は、採点済みの割合に応じて重みと進み具合に加わる。
 * 蒸らしは合計点の独立した項目ではないので、提供までは蒸らしの工程点でゲージへの寄与を縮める。
 * 提供後は完成品の評価に蒸らしの点が入る。
 */
export function climbingCraftScore(cs, steps = null, thresholds = [0, 50, 65, 80, 90, 93, 96], live = null) {
  const parts = measuredCraftParts(cs);
  const planned = Array.isArray(steps) && steps.length ? new Set(steps) : null;
  const stepOf = { water: "setup", shisha: "pull" };
  const entries = Object.entries(scoreWeights(cs)).filter(([key]) => !planned || planned.has(stepOf[key] ?? key) || (key === "water" && planned.has("water")));
  const steamPlanned = !planned || planned.has("steam");
  const top = thresholds.length - 1;
  const units = Math.max(tournamentFormat(cs) ? 1 : top, entries.length + (steamPlanned ? 1 : 0));
  let completed = 0, weight = 0, points = 0;
  for (const [key, w] of entries) {
    const active = live?.step === key;
    const score = active ? (live.pull ? computeShisha({ ...cs, pull: live.pull }).craftQuality : live.score) : parts[key];
    if (!Number.isFinite(score)) continue;
    const fraction = active ? live.progress : 1;
    completed += fraction;
    weight += w * fraction;
    points += score * w * fraction;
  }
  if (!weight) return null;
  // 加重平均の丸め誤差だけでランク境目をまたがないようにする。
  const average = clamp(Math.round(points / weight * 1e6) / 1e6, 0, 100);
  const steam = live?.step === "steam" ? live : cs.steam;
  const elapsed = !steamPlanned || !steam ? 0 : steam.progress ?? 1;
  const retained = cs.pullDone || live?.step === "shisha" || !Number.isFinite(steam?.score) ? 1 : clamp(steam.score / 100, 0, 1);
  const ceiling = progress => {
    const g = Math.min(top, progress / units * top), i = Math.floor(g);
    if (i === top) return 100;
    return thresholds[i] + (g - i) * (thresholds[i + 1] - thresholds[i]);
  };
  const cap = ceiling(completed + elapsed);
  if (!live && completed + elapsed >= units && retained === 1) return Math.round(average * 10) / 10;
  // 被弾の減点は蒸らし1工程分に対する割合。残り時間を進めても、被弾済みの減点は増減しない。
  const steamLoss = (ceiling(completed + 1) - ceiling(completed)) * (1 - retained);
  return Math.max(0, Math.min(average, cap) - steamLoss);
}

export function finalize(cs) {
  cs.stats = cs.stats || computeShisha(cs);
  const { bonus, notes, preparation } = bonusOf(cs);
  const parts = {
    ...(Number.isFinite(cs.waterResult?.score) ? { water: cs.waterResult.score } : {}),
    ...(cs.holes?.skipped ? {} : { holes: cs.holes?.score ?? 0 }),
    heat: cs.heat?.score ?? 0,
    shisha: cs.stats.craftQuality,
    ...careParts(cs, 0),
  };
  const weights = scoreWeights(cs);
  const foilSkipped = !!cs.holes?.skipped;
  const wsum = Object.values(weights).reduce((sum, w) => sum + w, 0) || 1;
  // ランク判定用スコアはボーナス抜きの重み付き平均（FB §1-2）。cs.total は従来どおりボーナス込みで、
  // 大会の進行や表示の互換を保つ。未確定工程は0点として扱い、重みの再正規化で飛ばさない。
  const gradeScore = clamp(Object.entries(weights).reduce((s, [k, w]) => s + (parts[k] ?? 0) * (w / wsum), 0), 0, 100);
  cs.gradeScore = Math.round(gradeScore * 10) / 10;
  const total = clamp(gradeScore + bonus, 0, 100);
  cs.total = Math.round(total * 10) / 10;
  if (cs.rankSteps?.length) {
    cs.rankScore = cumulativeRankScore(cs, DB.flavorById);
    // 調整開始時点の保護（#5958）は最終判定には残さない。調整を済ませた一台は実点で判定する。
    expireCareStartGuard(cs, careOperated(cs, cs.rankGuard?.careStartKey));
    cs.rank = craftRankProgress(guardedRankValue(cs, cs.rankScore), cumulativeRankFloors(cs)).grade;
    cs.gradeNote = "";
  } else {
    const graded = craftGrade(cs.gradeScore, parts);
    cs.rank = graded.grade;
    cs.gradeNote = graded.gradeNote;
  }
  cs.parts = parts;
  cs.foilSkipped = foilSkipped;
  cs.bonusNotes = notes;
  if (preparation) cs.preparationNote = preparation.note;
  else delete cs.preparationNote;
  rememberGrowthCraft(state, cs, DB.flavorById);
  // アワード「煙の一つ星・二つ星・三つ星」（#4619）: 完成した一台の最終制作ランク（結果表の「総合」と同じ求め方）が S・SS・SSS 以上。
  // 試遊・確認用のページ（craft-preview.html など）は core/awards.js が記録しない。
  const grade = Number.isFinite(cs.rankScore) ? cs.rank : craftRankProgress(cs.total, craftRankThresholds(cs)).grade;
  if (!cs.failed && cs.mode !== "tutorial") {
    const reached = CRAFT_GRADES.indexOf(grade);
    grantAwards([["craft_s", "S"], ["craft_ss", "SS"], ["smoke_three_stars", "SSS"]]
      .filter(([, at]) => reached >= CRAFT_GRADES.indexOf(at)).map(([id]) => id));
  }
  refreshBench();
  return cs;
}
