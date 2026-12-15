// 完成品の新規パラメータ「重さ」drawWeight（DESIGN-FA）。
// W = clamp(50 + ハガル補正 + 水入れ補正 + パッキング補正 + 穴あけ補正, 0, 100)。工程間の相互作用はなし。
// 計算はこの1か所に集約し、作り工程のプレビュー・完成品生成・評価参照で同じ式を使う。
// 内部計算では小数を維持し、整数への丸めは画面表示時のみ。
import { DB } from "../core/data.js";
import { effectiveOpenings, STANDARD_OPENINGS } from "./holes_logic.js";
import { WATER, waterQuantity } from "./water.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const WEIGHT_CONFIG = Object.freeze({
  base: 50,
  min: 0,
  max: 100,
  hagal: Object.freeze({ silicone: -16, phunnel: 0, straight: 8, other: 0 }),
  water: Object.freeze({ maxOffset: 12 }),
  packing: Object.freeze({ fluffy: -16, normal: 0, firm: 16 }),
  holes: Object.freeze({ neutralOpenings: 24, openingRange: 12, maxOffset: 6 }),
});

/**
 * ハガル種別は装備データの種別項目（family）だけで判定する。系統・装備名・レアリティからは判定しない。
 * 既存種別が silicone / phunnel / straight のいずれでもなければ other（補正0）。
 */
export function hagalTypeOf(cs) {
  const family = DB.equipById[cs?.equip?.bowl]?.family;
  return Object.hasOwn(WEIGHT_CONFIG.hagal, family) ? family : "other";
}

/**
 * 方向付き水量の正規化（-1〜+1）。waterComfort（品質値）からは逆算せず、実水量から直接求める。
 * 適量未満は (x - x0) / (x0 - xmin)、適量以上は (x - x0) / (xmax - x0) の区分線形。
 */
export function waterWeightRatio(quantity, minWater = 0, idealWater = WATER.neutral, maxWater = 1) {
  if (!Number.isFinite(quantity)) return 0;
  const x = waterQuantity(quantity);
  const ratio = x < idealWater
    ? (x - idealWater) / Math.max(1e-9, idealWater - minWater)
    : (x - idealWater) / Math.max(1e-9, maxWater - idealWater);
  return clamp(ratio, -1, 1);
}

/**
 * 重さの単一の計算処理。未実施工程は呼び出し側が中立値で渡す
 * （水入れ ratio 0 / パッキング normal / 実効開口 24）。
 */
export function calculateDrawWeight({ hagalType = "other", waterWeightRatio: ratio = 0, packing = "normal", effectiveOpenings: openings = STANDARD_OPENINGS } = {}) {
  const config = WEIGHT_CONFIG;
  const hagal = config.hagal[hagalType] ?? config.hagal.other;
  const water = clamp(Number.isFinite(ratio) ? ratio : 0, -1, 1) * config.water.maxOffset;
  const pack = config.packing[packing] ?? config.packing.normal;
  const holes = clamp((config.holes.neutralOpenings - (Number.isFinite(openings) ? openings : config.holes.neutralOpenings)) / config.holes.openingRange, -1, 1) * config.holes.maxOffset;
  const drawWeight = clamp(config.base + hagal + water + pack + holes, config.min, config.max);
  return { drawWeight, breakdown: { base: config.base, hagal, water, packing: pack, holes } };
}

/** 表示用ラベル（FA §1.4）。評価計算は分類前の数値で行う */
export function drawWeightLabel(weight) {
  if (!Number.isFinite(weight)) return "";
  if (weight < 20) return "かなり軽い";
  if (weight < 45) return "軽め";
  if (weight <= 55) return "バランス";
  if (weight <= 80) return "重め";
  return "かなり重い";
}

const round1 = (value) => Math.round(value * 10) / 10;

/**
 * 一台（cs）から重さを算出する。プレビューと完成品で同じ入口を使う。
 * 水入れ未実施なら補正0（cs.waterResult が確定した一台だけ実水量を使う）、
 * パッキング未選択なら normal、穴あけ未実施なら実効開口24相当。
 */
export function drawWeightFor(cs) {
  const result = calculateDrawWeight({
    hagalType: hagalTypeOf(cs),
    waterWeightRatio: cs?.waterResult ? waterWeightRatio(cs.water) : 0,
    packing: cs?.pack ?? "normal",
    effectiveOpenings: cs?.holes ? effectiveOpenings(cs.holes) : STANDARD_OPENINGS,
  });
  const target = cs?.targetDrawWeight;
  return {
    ...result,
    ...(Number.isFinite(target) ? {
      targetDrawWeight: target,
      weightDelta: round1(result.drawWeight - target),
      weightError: round1(Math.abs(result.drawWeight - target)),
    } : {}),
  };
}
