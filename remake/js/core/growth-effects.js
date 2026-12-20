// 通常のマス・色の台座の実効値。仮置きは含めず、確定した有効なIDを一度だけ数える。
import { growthEnabled } from "./growth-mode.js";
import { NODE_BY_ID, isCoreStat } from "./growth-board-layout.js";
import { STAT_SQUARES, SQUARE_PERKS, PERK_TIERS, GATE_TIER, NOTABLES, SKILLS, LESSONS, FEATURES } from "./growth-board-data.js";
import { STAMINA_CONDITIONS } from "./condition.js";

/** 調整用の初期値。通常マスの百分率とは別に重ねる（SPEC 2.5）。 */
export const SKILL_TUNING = Object.freeze({ sleep: .1, first: .2, mastery: .2, leaf: .2, holesSeconds: 6, strain: .75,
  forecastRead: .15, bargain: .1, critical: 1.5, criticalCap: 3, momentum: 2, smokeRing: .5, afterglowSeconds: 3, afterglowSpeed: .65,
  // SBD154: 聞き上手＝通いの小会話の好感度に足す点、くじ運＝後ろ半分の上の賞が前半へ移る確率
  listen: 2, kujiLuck: .2,
  // SBD157（店番）: 仕事が早い＝シャッフルにかかる刻みに掛ける割合（2秒→1秒）、売り上手＝歩合に足すポイント、波に乗る＝フィーバーが広がる卓の数に足す数
  quickShuffle: .5, commission: 3, feverTables: 1 });
const skillIds = new Set(SKILLS.map(s => s.id));
const lessonIds = new Set(LESSONS.map(s => s.id));
export const LESSON_TUNING = Object.freeze({ stamina: 20, mix: 4, lavenderSleep: .2, single: 4, flowerLayer: 2, smokeScreen: .5, smokeScreenCap: 4, dragonMaxPulls: 2, dragonBonus: .5, deepHeat: .27, sharkRadius: 1.5, climateVariation: .5, callingSales: 1000, grapeReception: 2 });
/** 人のマス（旧 授業）は灯したその場で身につく（SBD163。前は対面で相談を終えた記録も要った） */
export const growthLesson = (s, id) => growthEnabled() && lessonIds.has(id)
  && Array.isArray(s?.growth?.nodes) && s.growth.nodes.includes(id);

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
/**
 * 煙幕（M-B3・洞吹）: 大会の一台で、いちばん点の低かった工程を、ほかの工程の平均へ半分だけ近づけた分を足す。
 * 総合点（finalize）と同じ重み・同じ点の読み方で数える。ボタンや選択はなく、灯せば大会でいつも効く。
 */
export function smokeScreenBonus(s, cs, parts, weights) {
  if (!growthLesson(s, "M-B3") || cs?.mode !== "tournament" || cs.failed) return null;
  const keys = Object.keys(weights || {}).filter(k => weights[k] > 0);
  if (keys.length < 2) return null;
  const score = k => parts?.[k] ?? 0;
  const part = keys.reduce((low, k) => score(k) < score(low) ? k : low);
  const total = keys.reduce((sum, k) => sum + weights[k], 0);
  const rest = keys.filter(k => k !== part);
  const restWeight = rest.reduce((sum, k) => sum + weights[k], 0);
  const gap = rest.reduce((sum, k) => sum + score(k) * weights[k], 0) / restWeight - score(part);
  if (!(gap > 0)) return null;
  const bonus = Math.min(LESSON_TUNING.smokeScreenCap, weights[part] / total * gap * LESSON_TUNING.smokeScreen);
  return { part, bonus };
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
export const growthFeature = (s, key) => growthEnabled() && Array.isArray(s?.growth?.nodes)
  && s.growth.nodes.some(id => typeof id === "string" && Object.hasOwn(NODE_BY_ID, id) && NODE_BY_ID[id].feature === key);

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
export const growthPerks = s => growthEnabled() ? boardPerks(s?.growth?.nodes) : null;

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
    floorRead: growthSkill(s, "K30"),
  };
}

/** 才能盤の能力マスの進み具合。台座・追加マス・仮置きは数えない。 */
export function bodyStaminaBonuses(s) {
  if (!growthEnabled() || !Array.isArray(s?.growth?.nodes)) return null;
  const filled = new Set(s.growth.nodes.filter(id => {
    const node = NODE_BY_ID[id];
    return isCoreStat(node) && node.board === "body";
  }));
  const progress = filled.size / STAT_SQUARES.body;
  return { base: Math.floor(15 * progress), discount: .15 * progress };
}

/** 会心は実際のジャスト帯の中央2割。自動落下・教材・無効な時刻は対象にしない。 */
export function growthCritical(s, error, width, { tutorial = false, automatic = false } = {}) {
  return !tutorial && !automatic && growthSkill(s,"K15") && Number.isFinite(error)
    && Number.isFinite(width) && width > 0 && Math.abs(error) <= width * .1 + 1e-9;
}

/** 一つ前の確定工程の手応えだけを読む。基礎点を一台へ保存し、再評価・LOADで積み増さない。 */
export function settleGrowthPhase(s, cs, key, result, precise = false) {
  if (!growthSkill(s,"K16") || cs.mode !== "tournament" || !result || !Number.isFinite(result.score)) return result?.score;
  const sequence = ["mix", ...(cs.holes?.skipped ? [] : ["holes"]), "heat", "steam", "pull", "care1", "care2"];
  const index = sequence.indexOf(key);
  if (index < 0) return result.score;
  const base = Number.isFinite(result.growthBaseScore) ? result.growthBaseScore : result.score;
  cs.growthPhases ??= {};
  const previous = cs.growthPhases[sequence[index-1]];
  const bonus = !result.failed && base > 0 && previous?.precise === true ? SKILL_TUNING.momentum : 0;
  result.growthBaseScore = base;
  result.growthPhaseBonus = bonus;
  result.score = Math.min(100, Math.max(0, base + bonus));
  if (Object.hasOwn(result,"grade")) result.grade = result.score >= 90 ? "S" : result.score >= 80 ? "A" : result.score >= 65 ? "B" : result.score >= 50 ? "C" : "D";
  cs.growthPhases[key] = { precise: !result.failed && !!precise, base, bonus, score: result.score };
  return result.score;
}

/** 保険は本番の一台で一度だけ。記録をcsへ残すので熱管理・LOADをまたいでも戻らない。 */
export function useGrowthInsurance(s, cs, kind) {
  if (cs?.mode !== "tournament" || cs.growthInsuranceUsed || !["burnt","cold","leaf"].includes(kind) || !growthFeature(s,"insurance")) return false;
  cs.growthInsuranceUsed = true; cs.growthInsuranceKind = kind;
  return true;
}

/** 異なる花の系統を重ねる。銘柄違いの同じ花を二種とは数えない。 */
export function floralLayers(s,cs,flavors) {
  if(!growthLesson(s,"M-B2"))return [];
  const flowers=new Map();
  for(const [id,grams] of Object.entries(cs?.mix||{})){
    const f=flavors?.[id];if(!Number.isFinite(grams)||grams<=0||f?.category!=="floral")continue;
    const family=f.family||id,old=flowers.get(family);
    if(!old||grams>old.grams)flowers.set(family,{id,family,grams,name:f.short_name||f.name||id});
  }
  return flowers.size>=2?[...flowers.values()].sort((a,b)=>b.grams-a.grams||a.id.localeCompare(b.id)):[];
}


