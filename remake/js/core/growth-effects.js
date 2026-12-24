// 通常のマス・色の台座の実効値。仮置きは含めず、確定した有効なIDを一度だけ数える。
import { careRecords, careRounds } from "../craft/tournament-format.js";
import { growthEnabled, levelGrowth } from "./growth-mode.js";
import { MAX_LEVEL } from "./rules.js";
import { levelFeature, levelPerks } from "./level-skills.js";
import { NODE_BY_ID, isCoreStat } from "./growth-board-layout.js";
import { STAT_SQUARES, SQUARE_PERKS, PERK_TIERS, GATE_TIER, NOTABLES, SKILLS, LESSONS, FEATURES } from "./growth-board-data.js";
import { STAMINA_CONDITIONS } from "./condition.js";

/** 調整用の初期値。通常マスの百分率とは別に重ねる（SPEC 2.5）。 */
export const SKILL_TUNING = Object.freeze({ sleep: .1, first: .2, mastery: .2, leaf: .2, holesSeconds: 6, strain: .75,
  forecastRead: .15, bargain: .1, critical: 1.5, criticalCap: 3, momentum: 2, chainedMomentum: 3, smokeRing: .5, doubleRing: 1, afterglowSeconds: 3, afterglowSpeed: .65,
  // SBD154: 聞き上手＝通いの小会話の好感度に足す点、くじ運＝後ろ半分の上の賞が前半へ移る確率
  listen: 2, kujiLuck: .2,
  // SBD157（店番）: 仕事が早い＝シャッフルにかかる刻みに掛ける割合（2秒→1秒）、売り上手＝歩合に足すポイント、波に乗る＝フィーバーが広がる卓の数に足す数
  quickShuffle: .5, commission: 3, feverTables: 1 });
const skillIds = new Set(SKILLS.map(s => s.id));
const lessonIds = new Set(LESSONS.map(s => s.id));
export const LESSON_TUNING = Object.freeze({
  mix: 4, lavenderSleep: .2, single: 4, deepHeat: .27, sharkRadius: 1.5, climateVariation: .5,
  callingSales: 1000, callingChance: 5, grapeReception: 2, volkIdeal: .4, dragonFinish: .6,
  precision: 1.2, crimson: 1.2, precisionCap: 2, stageOverlap: .36,
  mashiroDiscount: .15, freshMix: 1.5,
});
/** 人のマス（旧 授業）は灯したその場で身につく（SBD163。前は対面で相談を終えた記録も要った） */
export const growthLesson = (s, id) => growthEnabled() && lessonIds.has(id)
  && Array.isArray(s?.growth?.nodes) && s.growth.nodes.includes(id);

/** ましろ「肩の力を抜いて」。自分で一台作る行動だけ。根性・才能盤の補正と丸めは通常どおり staminaAfter で行う。 */
export const shishaStamina = (s, delta) => delta < 0 && growthLesson(s, "M-B5")
  ? delta * (1 - LESSON_TUNING.mashiroDiscount) : delta;

/** 葡萄の系統が単独で最多の一台。名称から系統を推測せず、同率最多には付けない。 */
export function grapeReceptionBonus(s, cs, flavors) {
  if (!growthLesson(s, "M-W8") || cs?.mode !== "tournament" || !cs.pullDone || cs.failed) return 0;
  const grams = new Map();
  for (const [id, amount] of Object.entries(cs.mix || {})) {
    const flavor = flavors?.[id];
    if (!Number.isFinite(amount) || amount < 0) return 0;
    if (amount === 0) continue;
    if (!flavor) return 0;
    const family = flavor.family || id;
    grams.set(family, (grams.get(family) || 0) + amount);
  }
  const grape = grams.get("grape") || 0;
  return grape > 0 && [...grams].every(([family, amount]) => family === "grape" || grape > amount)
    ? LESSON_TUNING.grapeReception : 0;
}
/** 店の追加注文分。基本給・呼び出し手当・既存の注文報酬は変更しない。 */
export const callingSalesBonus = (s, condition) => growthLesson(s, "M-B1")
  ? Math.round(LESSON_TUNING.callingSales * condition.bonusRate) : 0;
export const growthSkill = (s, id) => growthEnabled() && skillIds.has(id)
  && Array.isArray(s?.growth?.nodes) && s.growth.nodes.includes(id);

/** 執筆済みの普通の返答だけを示す。告白・関係の質問・強制場面・未知の選択肢へ正解を作らない。 */
export function growthChoiceIndex(s, dialogueId, line, hints, optional = false) {
  if (!optional || !growthSkill(s,"K07") || line?.choices?.length !== 2
    || /bond|confess|finale|lover|feelings/.test(dialogueId)) return -1;
  const hint = hints?.choices?.[`${dialogueId}:${line.id || ""}`];
  if (hint?.kind !== "conversation" || hint.options?.length !== 2) return -1;
  const options = line.choices.map(c => String(c.next || c.next_id || ""));
  if (hint.options.some((id,i) => id !== options[i])) return -1;
  const index = options.indexOf(hint.preferred), choice = line.choices[index];
  return !choice || choice.condition_type === "money" && s.money < Number(choice.threshold || 0) ? -1 : index;
}

/** 機能付きの通常マス。旧能力由来の解放は各使用箇所のOR条件で保持する。 */
export function growthFeature(s, key) {
  if (levelGrowth()) {
    // 「本番の心得」は、縦画面でも大会の一台に一度だけ保険が効く。
    if (key === "insurance") return growthSkill(s, "K10");
    return levelFeature(s?.growth?.level, key);
  }
  return growthEnabled() && Array.isArray(s?.growth?.nodes)
    && s.growth.nodes.some(id => typeof id === "string" && Object.hasOwn(NODE_BY_ID, id) && NODE_BY_ID[id].feature === key);
}

export const steamRecoveryBonus = s => growthFeature(s, "steamRecovery") ? FEATURES.steamRecovery.bonus : 0;

/** 大一番の胆力は本番の一台だけ。現在体力や日常の体調には書き戻さない。 */
export function growthCraftCondition(s, mode, condition) {
  if (mode !== "tournament" || !growthSkill(s, "K12")) return condition;
  return STAMINA_CONDITIONS[{ red: "yellow", yellow: "green", green: "green" }[condition.health]] || condition;
}

/** 表示と処理が共有する帯・要の倍率。 */
export const perkMultiplier = node => (node.kind === "gate" ? GATE_TIER.mult : PERK_TIERS[node.band]?.mult || 1)
  * (node.notable ? NOTABLES[node.notable]?.bonus || 1 : 1) * (node.worth || 1);

// スロットの上乗せには、学びで増えた行動経験値にさらに勘が掛かる。
// 灯す順に左右されないよう、各合計のうち近くのマス一つ分を超えた分だけ半分にする。
function experienceBonus(total, perk) {
  const near = perk.value * PERK_TIERS[1].mult;
  return total - Math.max(0, total - near) / 2;
}

export function boardPerks(nodes = []) {
  let stageFeature = 0;
  const sums = { stamina: 0, sleep: 0, charm: 0, stage: 0, heat: 0, pull: 0,
    dodge: 0, breath: 0, gauge: 0, leaf: 0, tongue: 0, coal: 0,
    exp: 0, luck: 0, floorRare: 0, floorTop: 0, floorMatch: 0 };
  for (const id of new Set(Array.isArray(nodes) ? nodes : [])) {
    if (typeof id !== "string" || !Object.hasOwn(NODE_BY_ID, id)) continue;
    const node = NODE_BY_ID[id];
    if (!node || !["stat", "gate"].includes(node.kind)) continue;
    // 舞台映えの✦は人柄とは別の加点。既存の華マスの加点・人柄を置き換えない。
    if (node.feature === "stage") stageFeature = FEATURES.stage.bonus;
    // 極み（盤の基礎の複合効果）は SBD162 で無くした。能力のマス・色のマスは決まった一つの恩恵だけ
    const perk = SQUARE_PERKS[node.board].perks[node.perk];
    if (perk) {
      const unit = Number(perk.value ?? /\{([\d.]+)\}/.exec(perk.text)?.[1] ?? 0); // 効果量の正は data の value（文には数字を書かない）
      if (Object.hasOwn(sums, node.perk)) sums[node.perk] += unit * perkMultiplier(node);
    }
  }
  // 華の最初の1点は満額。超過分は15%に抑え、✦は満額のまま足す。
  // 盤の表示と採点で値を共有し、0.1点単位で丸めて取得順による誤差を防ぐ。
  const tenths = Math.round(sums.stage * 10);
  const stage = Math.min(tenths, 10) + Math.round(Math.max(0, tenths - 10) * .15);
  sums.stage = (stage + Math.round(stageFeature * 10)) / 10;
  sums.exp = experienceBonus(sums.exp, SQUARE_PERKS.wisdom.perks.exp);
  sums.luck = experienceBonus(sums.luck, SQUARE_PERKS.sense.perks.luck);
  return sums;
}

/** 旧能力の保存値は保持し、確定済みの盤の恩恵を各使用箇所で加算する。 */
export function growthPerks(s) {
  if (levelGrowth()) return levelPerks(s?.growth?.level);
  return growthEnabled() ? boardPerks(s?.growth?.nodes) : null;
}

/**
 * 店番（フロア営業）に渡す盤の効き目（SBD157）。能力のマスの恩恵（レア客・トップ替え・注文の読み）に、店番のスキルの効き目を足した形。
 * 保存できる値だけ（営業の state にそのまま入る）。盤が無効なら null（店番は素の決まりで動く）。
 * - shuffleScale: シャッフルにかかる長さに掛ける割合（仕事が早い K27）
 * - commission: 歩合に足すポイント（売り上手 K28）
 * - feverTables: フィーバーが広がる卓に足す数（波に乗る K29）
 * - floorRead: シャッフルが、注文を待つほかの卓の気分も読む（フロアを読む K30）
 */
export function growthFloorPerks(s) {
  const perks = growthPerks(s);
  if (!perks) return null;
  return {
    floorRare: perks.floorRare, floorTop: perks.floorTop, floorMatch: perks.floorMatch,
    shuffleScale: growthSkill(s, "K27") ? SKILL_TUNING.quickShuffle : 1,
    commission: growthSkill(s, "K28") ? SKILL_TUNING.commission : 0,
    feverTables: growthSkill(s, "K29") ? SKILL_TUNING.feverTables : 0,
    ...(levelGrowth() && growthSkill(s, "K29") ? { feverEncore: true } : {}),
    floorRead: growthSkill(s, "K30"),
    ...(growthLesson(s, "M-B1") ? { calling: LESSON_TUNING.callingChance } : {}),
    ...(growthLesson(s, "M-B7") ? { welcoming: true } : {}),
    ...(growthLesson(s, "M-B3") ? { deliciousLie: true, ...(levelGrowth() ? { autoDeliciousLie: true } : {}) } : {}),
  };
}

/** 才能盤の能力マスの進み具合。台座・追加マス・仮置きは数えない。 */
export function bodyStaminaBonuses(s) {
  if (levelGrowth() || !growthEnabled() || !Array.isArray(s?.growth?.nodes)) return null;
  const filled = new Set(s.growth.nodes.filter(id => {
    const node = NODE_BY_ID[id];
    return isCoreStat(node) && node.board === "body";
  }));
  const progress = filled.size / STAT_SQUARES.body;
  return { base: Math.floor(15 * progress), discount: .15 * progress };
}

/** 会心はジャスト帯の中央2割。Lv.99の奥義で中央4割まで広がる。自動落下・教材・加点上限はそのまま。 */
export function criticalRatio(s, tutorial = false) {
  if (tutorial || !growthSkill(s, "K15")) return 0;
  return levelGrowth() && s?.growth?.level >= MAX_LEVEL && growthSkill(s, "K08") ? .4 : .2;
}
export function growthCritical(s, error, width, { tutorial = false, automatic = false } = {}) {
  const ratio = criticalRatio(s, tutorial);
  return !automatic && ratio > 0 && Number.isFinite(error)
    && Number.isFinite(width) && width > 0 && Math.abs(error) <= width * ratio / 2 + 1e-9;
}

/** 継ぎ火は直前の連続2工程まで。基礎点から採点し直し、再評価・LOADで積み増さない。 */
export function settleGrowthPhase(s, cs, key, result, precise = false) {
  if (!growthSkill(s,"K16") || cs.mode !== "tournament" || !result || !Number.isFinite(result.score)) return result?.score;
  const sequence = ["mix", ...(cs.holes?.skipped ? [] : ["holes"]), "heat", "steam", "pull", ...Array.from({ length: careRounds(cs) }, (_, i) => `care${i + 1}`)];
  const index = sequence.indexOf(key);
  if (index < 0) return result.score;
  const base = Number.isFinite(result.growthBaseScore) ? result.growthBaseScore : result.score;
  cs.growthPhases ??= {};
  const levels = levelGrowth();
  const previous = cs.growthPhases[sequence[index - 1]]?.precise === true;
  const chained = levels && cs.growthPhases[sequence[index - 2]]?.precise === true;
  const valid = !result.failed && !cs.failed && base > 0;
  const hit = valid && !!precise;
  const points = valid && previous ? (chained ? SKILL_TUNING.chainedMomentum : SKILL_TUNING.momentum) : 0;
  const bonus = levels ? Math.min(points, Math.max(0, 100 - base)) : points;
  if (levels) result.growthNextBonus = hit && index + 1 < sequence.length
    ? (previous ? SKILL_TUNING.chainedMomentum : SKILL_TUNING.momentum) : 0;
  result.growthBaseScore = base;
  result.growthPhaseBonus = bonus;
  result.score = Math.min(100, Math.max(0, base + bonus));
  if (Object.hasOwn(result,"grade")) result.grade = result.score >= 90 ? "S" : result.score >= 80 ? "A" : result.score >= 65 ? "B" : result.score >= 50 ? "C" : "D";
  cs.growthPhases[key] = { precise: hit, base, bonus, score: result.score };
  return result.score;
}

/** 保険は本番の一台で一度だけ。記録をcsへ残すので熱管理・LOADをまたいでも戻らない。 */
export function useGrowthInsurance(s, cs, kind) {
  if (cs?.mode !== "tournament" || cs.growthInsuranceUsed || !["burnt","cold","leaf"].includes(kind) || !growthFeature(s,"insurance")) return false;
  cs.growthInsuranceUsed = true; cs.growthInsuranceKind = kind;
  return true;
}

/**
 * 手動のジャストだけを総合へ。穴数・炭数の多い配置でも満点を同じにする。
 * キルショットを穴・炭・吸い方に等分し、吸い方は初回2口分、調整は各1口分まで。
 * 紅炎との合計は一台の上限を設け、工程点やジャスト帯には触れない。
 */
export function precisionBonuses(s, cs) {
  const none = { precision: 0, crimson: 0 };
  if (!cs || cs.failed || cs.mode === "tutorial" || cs.mode === "drill") return none;
  const kill = growthLesson(s, "M-B4"), red = growthLesson(s, "M-B2");
  if (!kill && !red) return none;
  const hits = result => !result?.failed && result?.manualJusts > 0 ? result.manualJusts : 0;
  const fraction = (result, count) => count > 0 ? Math.min(1, hits(result) / count) : 0;
  const heat = fraction(cs.heat, cs.heat?.timings?.length);
  const holes = cs.holes?.skipped ? 0 : fraction(cs.holes, cs.holes?.targets);
  const care = careRecords(cs);
  const draw = (Math.min(2, hits(cs.pull)) + care.reduce((sum, record) => sum + Math.min(1, hits(record)), 0)) / (2 + care.length);
  // 総合の表示単位（0.1点）で計算。最初の1回も結果に出す。
  const unit = LESSON_TUNING.precision * 10 / 3;
  const crimson = red ? Math.round(LESSON_TUNING.crimson * 10 * heat) : 0;
  const earned = kill ? Math.ceil(unit * holes) + Math.round(unit * heat) + Math.round(unit * draw) : 0;
  return { precision: Math.min(LESSON_TUNING.precisionCap * 10 - crimson, earned) / 10, crimson: crimson / 10 };
}


