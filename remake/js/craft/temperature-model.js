// 全工程で共有するゲーム内の実効温度帯。位置と許容幅を独立に計算する。
import { ROKURO_FAMILIES, SHAPE_IDS, hagalSpec, rokuroFamily, rokuroKey, rokuroShape } from "../core/rokuro.js";
import { DB } from "../core/data.js";
import { flavorFamily, mixMasteryProfile } from "../core/flavor-mastery.js";
import { leafDamageRatio, LEAF_DAMAGE } from "./flavor-life.js";
import { coalCount, coalWarmth } from "./coals.js";
import { matchingEquipmentStyle } from "./equipment-style.js";

// 基準帯は互換用の読み取り専用定数。一台の配合で上書きしない。
/** 本番の適温帯と採点の最適温帯にかかる幅の倍率。IDEAL・OPTIMAL は温度計を写すための基準。 */
export const BAND_TIGHTNESS = 0.7;
const STARTING_BAND_WIDTH = 0.84;
const SERVING_HEAT_SHIFT = .055;
const GREEN_RESERVE = .36;
// 適温の基準中央。提供時の熱量補正を含めた実際の位置から寄りを測る。
const BAND_REFERENCE_CENTER = .54;
// メーカー合成値のガード範囲（オーナー仕様 2026-12-20 / Astra 6.3 high 設計:
// バランスが良くなる範囲に収めるための上限・下限。合成は全て配合比の加重平均で、ここで丸める）。
const BAND_SHIFT_LIMIT = .012;      // 帯中心の寄りの絶対上限（温度比）
const BAND_WIDTH_MIN = .58;         // OPの個別偏差まで含む適温半幅の下限
const BAND_WIDTH_MAX = 1.18;        // 適温半幅の倍率の上限
const RAINBOW_FACTOR_MIN = .72;     // 虹幅の倍率の下限
const RAINBOW_FACTOR_MAX = 2.33;    // OPの個別偏差まで含む虹幅の上限
const PLATINUM_FACTOR_MIN = .88;    // 白金（金ゾーン）幅の倍率の下限
const PLATINUM_FACTOR_MAX = 1.22;   // 白金（金ゾーン）幅の倍率の上限

const clampBand = (value, min, max) => Math.min(max, Math.max(min, value));
export const IDEAL = Object.freeze([0.42, 0.66]);
export const OPTIMAL = Object.freeze([0.49, 0.59]);
export const DANGER_TEMP = 0.90;
export const BURST_TEMP = 1;
export const COLD_OUT = 0.06;

const mixEntries = mix => Object.entries(mix ?? {}).filter(([, g]) => Number.isFinite(g) && g > 0);

// 道具を持ち込む制作。店番・固定教材の熱の進み方はそれぞれの遊びに任せる。
export const usesCraftEquipment = cs => cs?.practiceKind === "versus" || ["tournament", "rehearsal", "practice"].includes(cs?.mode);

export const heatPreference = t => Number.isFinite(t) && t > 0 && t <= .95 ? "低温" : t >= 1.15 ? "高温" : "中温";

function isDelicateAmericanLeaf(id, catalog) {
  const leaf = catalog?.[id];
  return heatPreference(leaf?.heat_tolerance) === "低温"
    && ["forcefect", "fuwari"].includes(makerOfFlavor(id, catalog));
}

/** 正の有限なgを正規化。極端なgでも総量・積をオーバーフローさせない。 */
function weightedMix(entries) {
  const largest = entries.reduce((max, [, g]) => Math.max(max, g), 0);
  const weight = entries.reduce((sum, [, g]) => sum + g / largest, 0);
  return entries.map(([id, g]) => [id, g / largest / weight]);
}

/** 博士の試作HMD（授業 M-W9 で渡される機材）: 葉の傷みによる適温帯の縮み方を半分にする係数。
 * 「炭を替えても適温帯が狭まりにくい」（data/equipment.json の説明・SBD92）の最小接続。
 * 数値は仮置きで、オーナーが実プレイで調整する前提（判断点は PR 本文に明記）。 */
export const PROTO_HMD_ID = "dr_kemuri_proto_hmd";
export const PROTO_HMD_DAMAGE_RESIST = 0.5;

const bandCache = new WeakMap();
let defaultBands;

// 配合画面では同じオブジェクトの g を直接変更する。帯に使う葉の定義も含め、内容を照合する。
function sameBandMix(mix, inputs, flavorById, masteryAtStart) {
  let index = 0;
  for (const id in mix) {
    if (!Object.hasOwn(mix, id)) continue;
    const grams = mix[id];
    if (!Number.isFinite(grams) || grams <= 0) continue;
    const previous = inputs[index++];
    if (previous?.id !== id || previous.grams !== grams) return false;
    const flavor = flavorById?.[id];
    const family = flavorFamily(id, flavorById);
    if (!Object.is(flavor?.heat_tolerance, previous.tolerance) || !Object.is(flavor?.maker, previous.maker)
      || !Object.is(flavor?.thermal_expression?.quality, previous.quality)
      || !Object.is(varianceScore(flavor), previous.vscore)
      || family !== previous.family || !Object.is(masteryAtStart?.[family], previous.experience)) return false;
  }
  return index === inputs.length;
}

/** 未知の葉・不正な耐熱性は倍率1。空配合は初期の標準帯と未選択フラグを返す。 */
export function temperatureBands(cs, flavorById = DB.flavorById) {
  flavorById ??= {};
  if (cs == null) return defaultBands ??= computeBands(cs, [], 0, flavorById);
  const { mix, equip, mode, leaf, masteryAtStart } = cs;
  const damage = leafDamageRatio(leaf);
  const bowl = equip?.bowl, hms = equip?.hms, charcoal = equip?.charcoal;
  const cached = bandCache.get(cs);
  // 帯の境界は傷み・配合・制作開始時の熟練度・機材・モードで決まる。
  if (cached && cached.damage === damage && cached.mode === mode && cached.bowl === bowl
    && cached.hms === hms && cached.charcoal === charcoal && cached.coals.length === coalCount(cs)
    && cached.coals.every((id, i) => id === cs.coalTypes?.[i])
    && sameBandMix(mix, cached.inputs, flavorById, masteryAtStart)) return cached.bands;

  const mixGrams = mixEntries(mix);
  const bands = computeBands(cs, weightedMix(mixGrams), damage, flavorById);
  if (Object(cs) === cs) {
    const inputs = mixGrams.map(([id, grams]) => {
      const flavor = flavorById?.[id];
      const family = flavorFamily(id, flavorById);
      return {
        id, grams, tolerance: flavor?.heat_tolerance, maker: flavor?.maker, quality: flavor?.thermal_expression?.quality,
        vscore: varianceScore(flavor),
        family, experience: masteryAtStart?.[family],
      };
    });
    const coals = Array.from({ length: coalCount(cs) }, (_, i) => cs.coalTypes?.[i]);
    bandCache.set(cs, { damage, mode, bowl, hms, charcoal, coals, inputs, bands });
  }
  return bands;
}

// フレーバー個別偏差 δ の素点。耐熱・煙の厚みが強く、主張が弱い葉ほど「扱いやすく虹が広い」側へ寄る。
function varianceScore(flavor) {
  const s = flavor?.stats;
  if (!s || !Number.isFinite(s.heat_resistance) || !Number.isFinite(s.smoke_body) || !Number.isFinite(s.assertiveness)) return null;
  return 2 * s.heat_resistance + s.smoke_body - s.assertiveness;
}

const varianceDeltaCache = new WeakMap();

/**
 * フレーバー個別偏差 δ ∈ [-1, 1]（メーカー内順位の正規化）。
 * stats の無い葉は偏差なし（δ=0）で、メーカー内順位にも数えない
 * （小さいテストカタログ等で従来挙動を保つため。本番カタログは全葉に stats がある）。
 */
export function flavorVarianceDelta(id, flavorById = DB.flavorById) {
  if (!flavorById || typeof flavorById !== "object") return 0;
  let deltas = varianceDeltaCache.get(flavorById);
  if (!deltas) {
    deltas = computeVarianceDeltas(flavorById);
    varianceDeltaCache.set(flavorById, deltas);
  }
  return deltas.get(id) ?? 0;
}

function computeVarianceDeltas(flavorById) {
  const groups = new Map();
  for (const [id, flavor] of Object.entries(flavorById)) {
    const score = varianceScore(flavor);
    if (score == null) continue;
    const maker = makerOfFlavor(id, flavorById);
    if (!groups.has(maker)) groups.set(maker, []);
    groups.get(maker).push({
      id, score,
      hr: flavor.stats.heat_resistance, sb: flavor.stats.smoke_body, as: flavor.stats.assertiveness,
    });
  }
  const deltas = new Map();
  for (const list of groups.values()) {
    list.sort((a, b) => a.score - b.score || a.hr - b.hr || a.sb - b.sb || b.as - a.as
      || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const n = list.length;
    list.forEach((entry, rank) => deltas.set(entry.id, n <= 1 ? 0 : 2 * rank / (n - 1) - 1));
  }
  return deltas;
}

/**
 * メーカー個性を配合比（グラム）で加重合成する。
 * 各葉の実効係数はメーカー値にフレーバー個別偏差 δ を重ねたもの
 * （幅 W+Vδ・虹 R−Vδ・白金 P−0.5Vδ。δ>0 の葉は扱いやすいが虹は狭まる）。
 * 合成値はガード範囲へ丸める。旧仕掛け（寄り→虹補償・同メーカー互換）はオーナー仕様と矛盾するため廃止。
 */
export function makerBandProfile(entries, flavorById) {
  const leaves = [];
  for (const [id, w] of entries) {
    if (!Number.isFinite(w) || w <= 0) continue;
    const maker = makerOfFlavor(id, flavorById);
    leaves.push({ id, w, maker, spec: MAKER_SPECS[maker] });
  }
  if (!leaves.length) {
    return { makerCount: 0, makerWidth: 1, centerShift: 0, rainbowFactor: 1, platinumFactor: 1, steamRate: 1, onePanShare: 0 };
  }
  let makerWidth = 0, centerShift = 0, rainbowFactor = 0, platinumFactor = 0;
  let steamRate = 1, onePanShare = 0;
  const makers = new Set();
  for (const leaf of leaves) {
    makers.add(leaf.maker);
    const spec = leaf.spec;
    if (leaf.maker === "onepan") onePanShare += leaf.w;
    const a = spec.varianceGain * flavorVarianceDelta(leaf.id, flavorById);
    makerWidth += leaf.w * (spec.widthFactor + a);
    // 表情対応のAHは下の spread で既に虹が広がる。通常葉の拡大を重ねない。
    const expression = spec.expressionFactor && flavorById?.[leaf.id]?.thermal_expression?.quality === "range";
    rainbowFactor += leaf.w * (expression ? spec.expressionFactor : spec.rainbowFactor - a);
    platinumFactor += leaf.w * (expression ? spec.expressionFactor : spec.platinumFactor - .5 * a);
    centerShift += leaf.w * spec.centerShift;
    steamRate += leaf.w * ((spec.steamRate ?? 1) - 1);
  }
  return {
    makerCount: makers.size, steamRate, onePanShare,
    makerWidth: clampBand(makerWidth, BAND_WIDTH_MIN, BAND_WIDTH_MAX),
    centerShift: clampBand(centerShift, -BAND_SHIFT_LIMIT, BAND_SHIFT_LIMIT),
    rainbowFactor: clampBand(rainbowFactor, RAINBOW_FACTOR_MIN, RAINBOW_FACTOR_MAX),
    platinumFactor: clampBand(platinumFactor, PLATINUM_FACTOR_MIN, PLATINUM_FACTOR_MAX),
  };
}

/**
 * 表情対応の葉の割合とメーカー係数から虹・白金の幅を決める。
 * 基準の虹は「メーカー幅を含まない適温帯」から切り出す（テクニカル系の狭い帯でも
 * 虹は絶対幅で広くなるように）。実際に確保できる緑の残りで共通に縮める安全弁つきで、
 * 白金の外周が適温帯の外へ出ることはない。
 */
export function rainbowBandProfile({ halfIdeal, baseHalfIdeal, halfIdealNoMaker, baseHalfIdealNoMaker, masteryWidth, expressionWeight, rainbowFactor = 1, platinumFactor = 1, onePanShare = 0 }) {
  // 表情を作り分ける葉が多いほど虹を広げる（従来の変換を維持）。
  const spread = expressionWeight >= .999 ? 1 : Math.min(1, .4 * expressionWeight / (1 - expressionWeight));
  const maxHalfRainbowBase = Math.max(0, halfIdealNoMaker - baseHalfIdealNoMaker * masteryWidth * GREEN_RESERVE) / 3;
  const baseHalfRainbow = maxHalfRainbowBase * (.5 + .5 * spread);
  const rainbowDesired = baseHalfRainbow * rainbowFactor;
  const platinumDesired = baseHalfRainbow * 3 * platinumFactor;
  const avail = Math.max(0, halfIdeal - baseHalfIdeal * masteryWidth * GREEN_RESERVE);
  let capScale = 1;
  if (platinumDesired > 0) capScale = Math.min(capScale, avail / platinumDesired);
  // 緑を確保した内側のうち、虹の上限は通常1/2、OPだけなら2/3。少量を混ぜた時も連続的に変える。
  if (rainbowDesired > 0) capScale = Math.min(capScale, avail / ((2 - .5 * onePanShare) * rainbowDesired));
  capScale = Math.max(0, capScale);
  const halfRainbow = rainbowDesired * capScale;
  const halfNearRainbow = platinumDesired * capScale;
  return { spread, baseHalfRainbow, halfRainbow, halfNearRainbow };
}

function computeBands(cs, entries, damage, flavorById) {
  let t = entries.reduce((sum, [id, w]) => {
    const value = flavorById?.[id]?.heat_tolerance;
    const tolerance = Number.isFinite(value) && value > 0 ? value : 1;
    return sum + tolerance * w;
  }, 0);
  const validBand = (base) => Number.isFinite(base[1] * t) && base[0] * t > 0 && base[1] * t > base[0] * t;
  if (!Number.isFinite(t) || t <= 0 || !validBand(IDEAL) || !validBand(OPTIMAL)) t = 1;
  // メーカー個性は配合比で加重合成する（中心の寄り・帯幅・虹・白金）。
  const makerBand = makerBandProfile(entries, flavorById);
  const makerWidth = makerBand.makerWidth;
  const equippedCraft = usesCraftEquipment(cs);
  const bowl = thermalModel(cs?.equip?.bowl);
  const vessel = equippedCraft ? bowlSpec(bowl) : null;
  const bowlWidth = equippedCraft ? vessel?.widthFactor : EQUIP_WIDTH_FACTORS.bowl[bowl];
  // 教材は表示用の装備を切り替える。持ち込み制作でだけ、実際に置いた混合炭の幅を使う。
  const coalWidth = equippedCraft ? coalWarmth(cs).widthFactor : EQUIP_WIDTH_FACTORS.charcoal[cs?.equip?.charcoal];
  const equipWidth = (bowlWidth ?? 1) * (EQUIP_WIDTH_FACTORS.hms[thermalModel(cs?.equip?.hms)] || 1) * (coalWidth ?? 1.04);
  const delicateShare = vessel?.aroma === "delicate"
    ? entries.reduce((sum, [id, w]) => sum + (isDelicateAmericanLeaf(id, flavorById) ? w : 0), 0) : 0;
  const totalWidthScale = makerWidth * equipWidth * (1 + .12 * delicateShare);
  // 中心は耐熱性の加重平均に、メーカーの寄り（AH の高温寄り等）を加えてガード範囲へ丸める。
  const center = clampBand(BAND_REFERENCE_CENTER * t + SERVING_HEAT_SHIFT + makerBand.centerShift, .37, .769);
  // #1106: 葉が傷むほど適温帯を段階的に細くする。中心は動かさず、幅だけを縮める（温度計・ダイヤルで見て分かる）。
  // 試作HMD装備中は、熱が蓋全体に回る分だけこの縮みが半分になる（M-W9）。
  const damageResist = cs?.equip?.hms === PROTO_HMD_ID ? PROTO_HMD_DAMAGE_RESIST : 1;
  const damageScale = 1 - LEAF_DAMAGE.bandNarrow * damage * damageResist;
  // 本番では適温帯と採点の最適温帯を狭める。レッスンは幅を広く取る。
  const tightness = cs?.mode === "tutorial" ? 1 : BAND_TIGHTNESS;
  const { progress } = mixMasteryProfile({ flavorMastery: cs?.masteryAtStart }, cs?.mix, flavorById);
  const masteryWidth = STARTING_BAND_WIDTH + (1 - STARTING_BAND_WIDTH) * progress;
  const baseHalfIdealRaw = .12 * tightness * totalWidthScale * damageScale;
  // 基準帯が危険域（DANGER_TEMP）へはみ出さないよう、半幅そのものを上限で丸める（#5747 のガード）。
  // 中心の寄り・広い装備・レッスン幅が重なった極端な一台でも、適温の上端は危険の手前に止まる。
  const baseHalfIdeal = Math.min(baseHalfIdealRaw, Math.max(0, DANGER_TEMP - 1e-6 - center));
  // 上限を危険の手前に収めてから、熟練度に応じて全ての帯を中心から同じ割合で縮める。
  const extraIdeal = Math.min(baseHalfIdeal * .18, Math.max(0, DANGER_TEMP - (center + baseHalfIdeal) - 1e-6));
  const halfIdeal = (baseHalfIdeal + extraIdeal) * masteryWidth;
  // 表情対応の葉だけをグラム比で反映。少量を足して全配合の中央狙いを消せない。
  const expressionWeight = entries.reduce((sum, [id, w]) =>
    sum + (flavorById?.[id]?.thermal_expression?.quality === "range" ? w : 0), 0);
  // 虹の基準幅はメーカー幅を含まない帯から切り出す（メーカーの虹係数を絶対幅で効かせるため）。
  const baseHalfIdealNoMaker = makerWidth > 0 ? baseHalfIdeal / makerWidth : baseHalfIdeal;
  const extraIdealNoMaker = Math.min(baseHalfIdealNoMaker * .18,
    Math.max(0, DANGER_TEMP - (center + baseHalfIdealNoMaker) - 1e-6));
  const halfIdealNoMaker = (baseHalfIdealNoMaker + extraIdealNoMaker) * masteryWidth;
  const { spread, baseHalfRainbow, halfRainbow, halfNearRainbow } = rainbowBandProfile({
    halfIdeal, baseHalfIdeal, halfIdealNoMaker, baseHalfIdealNoMaker, masteryWidth, expressionWeight,
    rainbowFactor: makerBand.rainbowFactor, platinumFactor: makerBand.platinumFactor, onePanShare: makerBand.onePanShare,
  });
  // OPは表示の虹が従来の採点帯より広い。虹の端でも吸いすぎ等の減点前に90点を確保する。
  const halfOptimal = Math.max(.05 * tightness * totalWidthScale * damageScale * masteryWidth,
    makerBand.onePanShare > 0 ? halfRainbow : 0);
  const rainbow = [center - halfRainbow, center + halfRainbow];
  const nearRainbow = [center - halfNearRainbow, center + halfNearRainbow];
  // 配合プレビューと札には、実際の帯に使った補正値を渡す。
  const bandTuning = Object.freeze({
    makerCount: makerBand.makerCount,
    makerWidth,
    equipmentMakerWidth: equipWidth * makerWidth,
    centerShift: makerBand.centerShift,
    rainbowFactor: makerBand.rainbowFactor,
    platinumFactor: makerBand.platinumFactor,
    totalWidthScale,
    expressionWeight,
    spread,
    baseHalfRainbow,
  });
  return Object.freeze({
    t, center, selected: entries.length > 0, steamRate: makerBand.steamRate, makerWidth, equipWidth, totalWidthScale, expressionWeight, damageScale, delicateShare,
    centerShift: makerBand.centerShift, rainbowFactor: makerBand.rainbowFactor, platinumFactor: makerBand.platinumFactor,
    baseHalfRainbow, bandTuning,
    ideal: Object.freeze([center - halfIdeal, center + halfIdeal]),
    optimal: Object.freeze([center - halfOptimal, center + halfOptimal]),
    rainbow: Object.freeze(rainbow),
    nearRainbow: Object.freeze(nearRainbow),
  });
}

export const isIdealTemperature = (temp, bands = temperatureBands()) => temp >= bands.ideal[0] && temp <= bands.ideal[1];
export const isOptimalTemperature = (temp, bands = temperatureBands()) => temp >= bands.optimal[0] && temp <= bands.optimal[1];

/** 温度計・背景の虹の範囲にあるか（表示用。採点は isOptimalTemperature / temperatureFitness）。 */
export const isRainbowTemperature = (temp, bands = temperatureBands()) => temp >= bands.rainbow[0] && temp <= bands.rainbow[1];

export function nearRainbowSide(temp, bands = temperatureBands()) {
  if (temp >= DANGER_TEMP) return "";
  if (temp >= bands.nearRainbow[0] && temp < bands.rainbow[0]) return "low";
  if (temp > bands.rainbow[1] && temp <= bands.nearRainbow[1]) return "high";
  return "";
}

/** 帯の全境界と中心を共有帯へ写す。危険.90以降は絶対値のまま。 */
export function visualTemperature(at, bands = temperatureBands()) {
  if (at >= DANGER_TEMP) return at;
  const from = [0, IDEAL[0], OPTIMAL[0], .54, OPTIMAL[1], IDEAL[1], DANGER_TEMP];
  const to = [0, bands.ideal[0], bands.optimal[0], bands.center, bands.optimal[1], bands.ideal[1], DANGER_TEMP];
  const i = Math.max(1, from.findIndex(value => value >= at));
  return to[i - 1] + (to[i] - to[i - 1]) * ((at - from[i - 1]) / (from[i] - from[i - 1]));
}

/** 温度だけの適合度。表情対応の葉は良好帯内で同品質、帯外では連続して低下する。 */
export function temperatureFitness(temp, bands = temperatureBands()) {
  const distance = Math.abs(temp - bands.center);
  const narrow = (bands.optimal[1] - bands.optimal[0]) / 2;
  const safe = (bands.ideal[1] - bands.ideal[0]) / 2;
  const focused = distance <= narrow ? 100 - 10 * distance / narrow
    : distance <= safe ? 90 - 25 * (distance - narrow) / (safe - narrow)
      : 65 - (distance - safe) * 360;
  const expressive = 100 - Math.max(0, distance - safe) * 360;
  const weight = Number.isFinite(bands.expressionWeight) ? Math.max(0, Math.min(1, bands.expressionWeight)) : 0;
  const value = focused + (expressive - focused) * weight;
  return Math.max(0, Math.min(100, value));
}

// ---------------------------------------------------------------- メーカープロファイル・混合帯幅モデル

// メーカー個性（オーナー仕様 2026-12-20 / Astra 6.3 high 設計）:
//   centerShift … 帯中心の寄り（温度比）。AH はやや高温寄り、アフサールは少しだけ高温寄り。
//   widthFactor … 適温帯の幅。ドバジは広め（使いやすい）、テクニカル系は狭め。
//   rainbowFactor / platinumFactor … 虹と、その両側の金までを含む幅。ドバジは虹を絞って金を広く取る。
//   varianceGain … フレーバー個別偏差 δ の効き。アフサールが個性として大きく、AH は控えめ。
//   ミックス時は全て配合比（グラム）で加重平均し、ガード範囲へ丸める（makerBandProfile）。
export const MAKER_SPECS = Object.freeze({
  // BANGBANG。通常加算は+1.5に抑え、吸い出しを虹で終えた一台だけ完成品質を上げる。
  onepan: Object.freeze({
    id: "onepan", label: "ONE PAN", centerShift: 0, widthFactor: .61, rainbowFactor: 2.30, platinumFactor: 1.10, varianceGain: .025,
    rainbowBonus: 4,
    bonuses: Object.freeze({ aroma: 4, heatStability: 0, taste: 3, smoke: 2, duration: 0, draw: 0 }),
  }),
  af: Object.freeze({
    id: "af", label: "アルファーヘブン", centerShift: .010, widthFactor: 1.00, rainbowFactor: 1.32, platinumFactor: 1.09, expressionFactor: 1.03, varianceGain: .02,
    bonuses: Object.freeze({ aroma: 4, heatStability: 4, taste: 4, smoke: 3, duration: 2, draw: 2 }),
  }),
  dobaj: Object.freeze({
    id: "dobaj", label: "ドバジ", centerShift: 0, widthFactor: 1.18, rainbowFactor: .72, platinumFactor: 1.14, varianceGain: 0, safePullsBonus: 1,
    bonuses: Object.freeze({ aroma: 2, heatStability: 1, taste: 1, smoke: 0, duration: 1, draw: 0 }),
  }),
  afsahr: Object.freeze({
    id: "afsahr", label: "アフサール", centerShift: .006, widthFactor: 0.98, rainbowFactor: 1.36, platinumFactor: 1.15, varianceGain: .08,
    bonuses: Object.freeze({ aroma: 5, heatStability: 2, taste: 6, smoke: 2, duration: 3, draw: 0 }),
  }),
  forcefect: Object.freeze({
    id: "forcefect", label: "フォースフェクタ", centerShift: 0, widthFactor: 0.72, rainbowFactor: 1.72, platinumFactor: 1.22, varianceGain: 0,
    bonuses: Object.freeze({ aroma: 8, heatStability: 0, taste: 3, smoke: 1, duration: 0, draw: 2 }),
  }),
  // フワリ（実在 Fumari のパロディ）。性質は同じアメリカ系のフォースフェクタに準じる（オーナー決定 2026-10-28）。
  // シロップが多い葉の立ち上がりの遅さは蒸らしだけに反映。耐熱や葉の持ちとは別に扱う。
  fuwari: Object.freeze({
    steamRate: .94,
    id: "fuwari", label: "フワリ", centerShift: 0, widthFactor: 0.72, rainbowFactor: 1.72, platinumFactor: 1.22, varianceGain: 0,
    bonuses: Object.freeze({ aroma: 8, heatStability: 0, taste: 3, smoke: 1, duration: 0, draw: 2 }),
  }),
  // ジビィエール。低めに寄せ、適温幅と引き換えに虹を広げる。基本加算は主要各社と同じ。
  jibier: Object.freeze({
    id: "jibier", label: "ジビィエール", centerShift: -.008, widthFactor: .87, rainbowFactor: 1.56, platinumFactor: 1.15, varianceGain: .04,
    bonuses: Object.freeze({ aroma: 6, heatStability: 1, taste: 4, smoke: 3, duration: 2, draw: 1 }),
  }),
  nightside: Object.freeze({
    id: "nightside", label: "ナイトサイド", centerShift: 0, widthFactor: 0.75, rainbowFactor: 1.44, platinumFactor: 1.20, varianceGain: 0,
    bonuses: Object.freeze({ aroma: 4, heatStability: 0, taste: 7, smoke: 5, duration: 6, draw: 0 }),
  }),
});

/** フレーバーの明示メーカーを定義済みキーと照合する。 */
export function flavorMakerProblems(items) {
  return items.flatMap((f) => {
    if (!Object.hasOwn(f, "maker")) return [{ id: f.id, reason: "missing maker" }];
    if (typeof f.maker !== "string" || !Object.hasOwn(MAKER_SPECS, f.maker)) {
      return [{ id: f.id, reason: `invalid maker: ${String(f.maker)}` }];
    }
    return [];
  });
}

// 形ごとの熱特性は同じ。器の構造による違いは本編共通のHMDとの相性で反映する。
const rokuroSpecs = ROKURO_FAMILIES.flatMap(family =>
  SHAPE_IDS.map(shape => hagalSpec({ family, shape, grade: "C" })));

export const EQUIP_WIDTH_FACTORS = Object.freeze({
  bowl: Object.freeze({
    ...Object.fromEntries(rokuroSpecs.map(spec => [spec.id, spec.widthFactor])),
    silicone_bowl: 1.00, hagal_80beat: 1.08, nightside_premier_hagal: 1.12, kumogama_phunnel: 1.10,
    frost_silicone: 1.08, moon_phunnel: 1.15, celestial_phunnel: 1.18, obsidian_straight: 1.06,
    suyaki_hagal: 0.90, suyaki_minto: 0.90, suyaki_adam: 0.90, suyaki_naru: 0.90,
    suyaki_sumi: 0.90, suyaki_tsumugi: 0.90, suyaki_rio: 0.90, suyaki_hiyori: 0.90, suyaki_samechan: 0.90,
    suyaki_ageha: 0.90, suyaki_kumicho: 0.90, suyaki_rei: 0.90,
    suyaki_mashiro: 0.90, suyaki_saku: 0.90, suyaki_noor: 0.90, suyaki_steve: 0.90, suyaki_volk: 0.90,
    suyaki_master_hookah: 0.90, suyaki_da_silva: 0.90, suyaki_sheikh: 0.90,
  }),
  hms: Object.freeze({
    lotos_hagal: 1.00, tanukish_lid: 1.08, winkwink_hagal: 1.05, amaburst_hms: 0.88, lotos_plus: 1.04,
    dr_kemuri_proto_hmd: 1.06,
    amber_amaburst: 1.00, flare_amaburst: 1.02, crown_lid: 1.12, aurora_lotos: 1.10,
  }),
  charcoal: Object.freeze({
    flat_charcoal: 1.04, cube_charcoal: 0.94, dense_flat_charcoal: 1.06, dense_cube_charcoal: 0.96,
  }),
});

const MAKER_SYNERGY_SCALE = [1.00, 1.00, 0.90, 0.78, 0.65];

/**
 * 共有温度帯とグラム重み付きメーカー加算。社数減衰は得点側だけに適用する。
 * 単一メーカー時は主要4社で craftQuality 寄与が +2.50、初心者安定枠のドバジで +0.80 になるよう設計されている。
 */
export function makerOfFlavor(id, flavorById = DB.flavorById) {
  const explicit = flavorById?.[id]?.maker;
  if (explicit && MAKER_SPECS[explicit]) return explicit;
  const s = String(id || "");
  if (s.startsWith("fuwari_")) return "fuwari";
  if (s.startsWith("forcefect_")) return "forcefect";
  if (s.startsWith("nightside_")) return "nightside";
  if (s.startsWith("dobaj_")) return "dobaj";
  if (s.startsWith("absal_") || s.startsWith("afsahr_")) return "afsahr";
  return "af";
}

export function makerMixProfile(cs, flavorById = DB.flavorById) {
  const entries = weightedMix(mixEntries(cs?.mix));
  const baseBands = temperatureBands(cs, flavorById);
  const makerWeights = {};
  if (entries.length) {
    for (const [id, w] of entries) {
      const key = makerOfFlavor(id, flavorById);
      makerWeights[key] = (makerWeights[key] || 0) + w;
    }
  } else {
    makerWeights.af = 1;
  }
  const makers = Object.keys(makerWeights);
  const makerCount = makers.length || 1;
  const synergyScale = MAKER_SYNERGY_SCALE[Math.min(4, makerCount)];
  let rainbowBonus = 0;
  const bonuses = { aroma: 0, heatStability: 0, taste: 0, smoke: 0, duration: 0, draw: 0 };
  for (const m of makers) {
    const w = makerWeights[m] * synergyScale;
    rainbowBonus += w * (MAKER_SPECS[m].rainbowBonus || 0);
    const b = MAKER_SPECS[m].bonuses;
    for (const k of Object.keys(bonuses)) bonuses[k] += w * b[k];
  }
  const qualityCeilingDelta =
    bonuses.aroma * 0.25 + bonuses.heatStability * 0.15 + bonuses.taste * 0.10
    + bonuses.smoke * 0.10 + bonuses.duration * 0.05 + bonuses.draw * 0.05;
  const safePullsBonus = Math.round(makers.reduce((sum, m) => sum + (makerWeights[m] || 0) * (MAKER_SPECS[m].safePullsBonus || 0), 0));
  return Object.freeze({
    ...baseBands,
    makerCount,
    makerWeights: Object.freeze(makerWeights),
    widthPenalty: 1, // 旧呼び出しとの互換。社数減衰は得点側だけに適用する。
    synergyScale,
    safePullsBonus, rainbowBonus,
    bonuses: Object.freeze(bonuses),
    qualityCeilingDelta: Math.round(qualityCeilingDelta * 1000) / 1000,
  });
}

// ---------------------------------------------------------------- 機材性能比較・初心者向けリアル用語ガイド

export const EQUIP_CATEGORY_GUIDE = Object.freeze({
  bowl: "ボウル（ハガル）：フレーバー（葉）を詰める器。容量と材質で「適温の広さ・味の濃さ・温まる速さ」が変わる。",
  hms: "HMD（ヒートマネジメント）：ボウルの上に載せて炭を入れる金属製の蓋。適温帯の広さや熱安定が変わる。",
  charcoal: "炭（チャコール）：熱源。フラット（平型）とキューブ（角型）では、熱の持ちと燃える時間が違う。",
});

const flatThreePower = coalWarmth({ equip: { charcoal: "flat_charcoal" } }).power;
export const EQUIP_THERMAL_SPECS = Object.freeze({
  ...Object.fromEntries(rokuroSpecs.map(spec => {
    const structure = spec.family === "phunnel" ? "中央1穴のファンネル" : "底に5穴あるストレート";
    return [spec.id, Object.freeze({ ...spec, type: "bowl", bowlType: spec.family, warmup: `容量${spec.capacity}g`, hold: `示温釉・${spec.quirk}`,
      summary: `自分で挽いた${structure}。熱で藍から朱へ色が移る示温釉で、蒸らし温度の目安が洞察★${spec.insightBonus}つ分細かく読める。${spec.quirkNote}。` })];
  })),
  silicone_bowl: Object.freeze({
    id: "silicone_bowl", type: "bowl", bowlType: "phunnel", capacity: 12, widthFactor: 1.00,
    steamRate: .94, pullRate: .84, aroma: "delicate",
    warmup: "標準（12g）", hold: "標準（基準）",
    summary: "中央1穴のシリコン製ファンネル。熱が穏やかに入り、適温帯の感覚を掴みやすい。",
  }),
  frost_silicone: Object.freeze({
    id: "frost_silicone", type: "bowl", bowlType: "phunnel", capacity: 14, widthFactor: EQUIP_WIDTH_FACTORS.bowl.frost_silicone,
    steamRate: .94, pullRate: .84, wobbleRate: .70, aroma: "delicate",
    warmup: "穏やか（14g）", hold: "味+8・持続+6",
    summary: "シリコンの穏やかな熱の入り方を保ち、適温幅を8%広げる。低温向きのアメリカ系の葉は、適温の低めで香りが立つ。",
  }),
  hagal_80beat: Object.freeze({
    id: "hagal_80beat", type: "bowl", bowlType: "phunnel", capacity: 15, widthFactor: 1.08,
    steamRate: 1.05, pullRate: 1.08,
    warmup: "やや穏やか（15g）", hold: "高め（味+12・持続+9）",
    summary: "中央1穴のファンネル構造。シロップが落ちず適温帯が+8%広がり、味の厚みと持ちも伸びる。",
  }),
  nightside_premier_hagal: Object.freeze({
    id: "nightside_premier_hagal", type: "bowl", bowlType: "phunnel", capacity: 15, widthFactor: 1.12,
    pullRate: .82, coolingRate: .90, wobbleRate: .55,
    warmup: "やや穏やか（15g）", hold: "高め（味+12・持続+9）",
    summary: "適温帯が+12%広がる精密ファンネルボウル。繊細なミックスでも温度を保ちやすい。",
  }),
  kumogama_phunnel: Object.freeze({
    id: "kumogama_phunnel", type: "bowl", bowlType: "phunnel", capacity: 16, widthFactor: 1.10,
    steamRate: .98, pullRate: .97, coolingRate: .92, aroma: "firstCare",
    warmup: "やや穏やか（16g）", hold: "高め（味+16・持続+12）",
    summary: "中央の筒が高く、シロップが葉の下へ落ちにくいファンネル。適温帯が10%広く、16gまで詰められる。",
  }),
  moon_phunnel: Object.freeze({
    id: "moon_phunnel", type: "bowl", bowlType: "phunnel", capacity: 18, widthFactor: EQUIP_WIDTH_FACTORS.bowl.moon_phunnel,
    steamRate: .98, pullRate: .97, coolingRate: .86, aroma: "firstCare",
    warmup: "やや穏やか（18g）", hold: "味+24・持続+18",
    summary: "適温幅が15%広く、提供後も温かさが続く。提供と最初の調整を近い適温で終えるほど香りが残る。",
  }),
  celestial_phunnel: Object.freeze({
    id: "celestial_phunnel", type: "bowl", bowlType: "phunnel", capacity: 19, widthFactor: EQUIP_WIDTH_FACTORS.bowl.celestial_phunnel,
    steamRate: .98, pullRate: .97, coolingRate: .82, aroma: "firstCare",
    warmup: "やや穏やか（19g）", hold: "味+28・持続+21",
    summary: "適温幅が18%広く、月白よりも冷めにくい。提供と最初の調整を近い適温で終えるほど香りが残る。",
  }),
  suyaki_hagal: Object.freeze({
    id: "suyaki_hagal", type: "bowl", bowlType: "straight", capacity: 20, widthFactor: 0.90,
    steamRate: .90, pullRate: .90, coolingRate: .78,
    warmup: "ゆっくり（大容量20g）", hold: "最大（味+32・持続+24）",
    fitNote: "タヌキッシュリッド装着不可（ロートスHMD／アマバースト等を使用）",
    summary: "底に5穴あるストレートハガル。適温帯が10%狭く、芯まで温めると厚みのある味を出せる。",
  }),
  obsidian_straight: Object.freeze({
    id: "obsidian_straight", type: "bowl", bowlType: "straight", capacity: 20, widthFactor: EQUIP_WIDTH_FACTORS.bowl.obsidian_straight,
    steamRate: .90, pullRate: .90, coolingRate: .72, wobbleRate: .75,
    warmup: "ゆっくり（20g）", hold: "味+32・持続+24",
    fitNote: "タヌキッシュリッド装着不可",
    summary: "20gのストレート。適温幅が基準より6%広く、冷めにくい。調整中の温度のぶれを25%抑える。",
  }),
  lotos_hagal: Object.freeze({
    id: "lotos_hagal", type: "hms", widthFactor: 1.00, stabilityBonus: 2,
    fitNote: "全ボウル対応・アルミなし可",
    summary: "適温帯の広さの基準になるHMD。熱安定を+2補正する。",
  }),
  lotos_plus: Object.freeze({
    id: "lotos_plus", type: "hms", widthFactor: 1.04, stabilityBonus: 4,
    pullRate: .90, wobbleRate: .65,
    fitNote: "全ボウル対応・アルミなし可",
    summary: "ロートスより適温帯が4%広く、熱安定が2高い。",
  }),
  aurora_lotos: Object.freeze({
    id: "aurora_lotos", type: "hms", widthFactor: EQUIP_WIDTH_FACTORS.hms.aurora_lotos, stabilityBonus: 8,
    pullRate: .90, wobbleRate: .45,
    fitNote: "全ボウル対応",
    summary: "熱安定+8。適温幅が10%広く、ロートスプラスと同じ穏やかな一口で温度のぶれをさらに抑える。",
  }),
  tanukish_lid: Object.freeze({
    id: "tanukish_lid", type: "hms", widthFactor: 1.08, stabilityBonus: 5,
    fitNote: "通常容量20gのストレートハガルを除くボウル",
    summary: "ロートスより適温帯が8%広く、熱安定が3高い。",
  }),
  winkwink_hagal: Object.freeze({
    id: "winkwink_hagal", type: "hms", widthFactor: 1.05, stabilityBonus: 4,
    steamRate: .94, pullRate: .94, coolingRate: .82, exchangeTime: 1.45,
    fitNote: "全ボウル対応",
    summary: "20gのストレートにも載る大型タヌキッシュ。適温帯は基準より5%広く、熱安定を+4補正する。",
  }),
  crown_lid: Object.freeze({
    id: "crown_lid", type: "hms", widthFactor: EQUIP_WIDTH_FACTORS.hms.crown_lid, stabilityBonus: 6,
    steamRate: .94, pullRate: .94, coolingRate: .80,
    fitNote: "全ボウル対応",
    summary: "20gのストレートにも載る保温蓋。適温幅を12%広げ、熱安定+6。炭交換は標準の速さ。",
  }),
  amaburst_hms: Object.freeze({
    id: "amaburst_hms", type: "hms", widthFactor: 0.88, stabilityBonus: 0,
    steamRate: 1.08, pullRate: 1.15,
    fitNote: "全ボウル対応",
    summary: "適温帯は基準より12%狭い。熱安定の補正は0。",
  }),
  amber_amaburst: Object.freeze({
    id: "amber_amaburst", type: "hms", widthFactor: EQUIP_WIDTH_FACTORS.hms.amber_amaburst, stabilityBonus: 2,
    steamRate: 1.08, pullRate: 1.15,
    fitNote: "全ボウル対応",
    summary: "アマバーストの高火力を保ち、適温幅は標準まで広がる。熱安定+2。炭交換は標準の速さ。",
  }),
  flare_amaburst: Object.freeze({
    id: "flare_amaburst", type: "hms", widthFactor: EQUIP_WIDTH_FACTORS.hms.flare_amaburst, stabilityBonus: 3,
    steamRate: 1.08, pullRate: 1.15, exchangeTime: .75,
    fitNote: "全ボウル対応",
    summary: "アマバーストと同じ高火力で、炭の交換時間を25%短縮。適温幅は基準より2%広く、熱安定+3。",
  }),
  dr_kemuri_proto_hmd: Object.freeze({
    id: "dr_kemuri_proto_hmd", type: "hms", widthFactor: 1.06, stabilityBonus: 4,
    fitNote: "全ボウル対応",
    summary: "チャコール博士の試作の銀の蓋。適温帯が+6%広がり、葉が傷んだときの適温帯の縮みを半分にする。",
  }),
  flat_charcoal: Object.freeze({
    id: "flat_charcoal", type: "charcoal", widthFactor: 1.04, power: flatThreePower, response: 1.00, burnRisk: 0, smokeBonus: 0,
    warmup: `穏やか・安定（火力×${flatThreePower.toFixed(2)}）`, responseLabel: "標準（1口ずつ微調整しやすい）",
    summary: "平型のココナッツ炭。適温帯が広く（×1.04）、追加の焦げリスクが0。香りを守り、低温〜標準帯の葉を丁寧に仕上げるのに向く。",
  }),
  dense_flat_charcoal: Object.freeze({
    id: "dense_flat_charcoal", type: "charcoal", widthFactor: 1.06, power: flatThreePower, response: 1.00, burnRisk: 0, smokeBonus: 0,
    warmup: `穏やか・安定（火力×${flatThreePower.toFixed(2)}）`, responseLabel: "標準（1口ずつ微調整しやすい）",
    summary: "フラット炭の上位版（PRO）。火力と焦げやすさは同じで、適温帯が少し広い（×1.06）。熱が長持ちし、短い蒸らしでも温まりやすい。",
  }),
  cube_charcoal: Object.freeze({
    id: "cube_charcoal", type: "charcoal", widthFactor: 0.94, power: 1.13, response: 1.12, burnRisk: 7.5, smokeBonus: 6,
    warmup: "強い（火力×1.13・煙量+6）", responseLabel: "強め（吸引で熱が上がりやすい）",
    summary: "角型の高火力炭。煙の量（+6）と立ち上がりに優れる反面、適温帯が狭まり（×0.94）焦げリスク（+7.5）も上がるため温度管理が重要。",
  }),
  dense_cube_charcoal: Object.freeze({
    id: "dense_cube_charcoal", type: "charcoal", widthFactor: 0.96, power: 1.13, response: 1.12, burnRisk: 7.5, smokeBonus: 6,
    warmup: "強い（火力×1.13・煙量+6）", responseLabel: "強め（吸引で熱が上がりやすい）",
    summary: "キューブ炭の上位版（PRO）。火力・煙量・焦げリスクはキューブと同じで、適温帯はキューブ（×0.94）より少し広い（×0.96）。熱が長持ちし、短い蒸らしでも温まりやすい。",
  }),
});

// 限定色の所持・装備は固有IDのまま。熱特性と適温幅だけ元の機材から引く。
function thermalModel(id) {
  return DB.equipById?.[id]?.base ?? id;
}

function bowlSpec(id) {
  const spec = EQUIP_THERMAL_SPECS[id];
  return spec?.type === "bowl" ? spec : id?.startsWith?.("suyaki_") ? EQUIP_THERMAL_SPECS.suyaki_hagal : null;
}

// 未指定の係数は等倍。実操作・予測・比較が同じ道具の係数を使う。
export function handlingFactor(cs, key) {
  if (!usesCraftEquipment(cs)) return 1;
  const equip = cs.equip;
  const style = matchingEquipmentStyle(DB.equipById[equip?.bowl], DB.equipById[equip?.hms]);
  const bowl = bowlSpec(thermalModel(equip?.bowl));
  const hms = EQUIP_THERMAL_SPECS[thermalModel(equip?.hms)];
  return (bowl?.[key] ?? 1) * (hms?.[key] ?? 1) * (style?.heat[key] ?? 1);
}

export function equipSpecOf(id, pieces) {
  const shape = rokuroShape(id);
  if (shape && pieces) {
    const family = rokuroFamily(id);
    const piece = pieces[rokuroKey(shape, family)];
    const spec = piece && hagalSpec({ family, shape, grade: piece.grade, tier: piece.tier, warped: piece.warped });
    if (spec) return { ...EQUIP_THERMAL_SPECS[id], ...spec };
  }
  const spec = EQUIP_THERMAL_SPECS[thermalModel(id)];
  if (spec) return spec.id === id ? spec : { ...spec, id };
  if (String(id || "").startsWith("suyaki_")) {
    return {
      ...EQUIP_THERMAL_SPECS.suyaki_hagal,
      id,
      summary: "使い込んだ専用の素焼きハガル。対応する系統の葉を3g以上詰めると、染み込んだ香りが立つ。",
    };
  }
  return null;
}

function formatRatioDelta(targetVal, currentVal, { widerIsEasier = true } = {}) {
  const diffPct = Math.round(((targetVal / currentVal) - 1) * 100);
  if (diffPct === 0) return `変化なし（×${targetVal.toFixed(2)}）`;
  const sign = diffPct > 0 ? `+${diffPct}%` : `${diffPct}%`;
  const note = widerIsEasier
    ? (diffPct > 0 ? "適温に収めやすくなる" : "繊細な温度合わせが必要")
    : (diffPct > 0 ? "熱が強く入る（煙量↑・過熱注意）" : "熱が穏やかになる（焦げにくい）");
  return `×${currentVal.toFixed(2)} → ×${targetVal.toFixed(2)}（${sign}・${note}）`;
}

/**
 * ショップ・準備画面用の装備比較データ生成。
 * 強く動くことが常に有利とは限らないため、単なる緑の上昇表示ではなくトレードオフを明記する。
 */
export function compareEquipment(targetId, currentId, pieces) {
  const target = equipSpecOf(targetId, pieces);
  const current = equipSpecOf(currentId, pieces) || target;
  if (!target) return null;
  const same = target.id === current?.id;
  const rows = [];
  rows.push({
    label: "適温帯の広さ",
    value: same
      ? `×${target.widthFactor.toFixed(2)}（現在の基準）`
      : formatRatioDelta(target.widthFactor, current.widthFactor, { widerIsEasier: true }),
    tone: same ? "neutral" : target.widthFactor > current.widthFactor ? "easy" : target.widthFactor < current.widthFactor ? "technical" : "neutral",
  });
  if (target.type === "bowl") {
    const capDiff = target.capacity - (current?.capacity || 12);
    rows.push({
      label: "容量・味の持ち",
      value: same || capDiff === 0
        ? `${target.capacity}g（${target.hold}）`
        : `${current.capacity}g → ${target.capacity}g（${capDiff > 0 ? "味と持続が伸びるが、蒸らしは長めが目安" : "少ない葉で素早く温まる"}）`,
      tone: "neutral",
    });
    rows.push({ label: "温まり方", value: target.warmup, tone: "neutral" });
  } else if (target.type === "hms") {
    const stabDiff = target.stabilityBonus - (current?.stabilityBonus || 0);
    rows.push({
      label: "熱安定",
      value: same
        ? `+${target.stabilityBonus}`
        : `+${current.stabilityBonus} → +${target.stabilityBonus}`,
      tone: stabDiff > 0 ? "easy" : stabDiff < 0 ? "technical" : "neutral",
    });
    rows.push({ label: "対応ボウル", value: target.fitNote, tone: "neutral" });
  } else if (target.type === "charcoal") {
    rows.push({
      label: "火力・吸引反応",
      value: same
        ? `${target.warmup} ／ ${target.responseLabel}`
        : formatRatioDelta(target.power, current.power, { widerIsEasier: false }),
      tone: target.power > current.power ? "technical" : "easy",
    });
    const riskDiff = target.burnRisk - (current?.burnRisk || 0);
    const smokeDiff = target.smokeBonus - (current?.smokeBonus || 0);
    rows.push({
      label: "煙の量・焦げリスク",
      value: same
        ? `煙量補正 +${target.smokeBonus} ／ 焦げリスク +${target.burnRisk}`
        : `煙量 ${smokeDiff >= 0 ? `+${smokeDiff}` : smokeDiff} ／ 焦げリスク ${riskDiff >= 0 ? `+${riskDiff}` : riskDiff}（${riskDiff > 0 ? "太い煙が出るが過熱に注意" : "焦げにくく香りを保ちやすい"}）`,
      tone: riskDiff > 0 ? "technical" : "easy",
    });
  }
  return {
    same,
    categoryGuide: EQUIP_CATEGORY_GUIDE[target.type] || "",
    summary: target.summary,
    fitNote: target.fitNote || null,
    rows,
  };
}

/** フレーバーの耐熱性・メーカー特性を初心者にも分かりやすく説明するガイド */
export function flavorThermalGuide(flavor) {
  if (!flavor) return null;
  const makerKey = makerOfFlavor(flavor.id, { [flavor.id]: flavor });
  const maker = MAKER_SPECS[makerKey] || MAKER_SPECS.af;
  const t = Number(flavor.heat_tolerance) || 1.0;
  const preference = heatPreference(t);
  const tempBandLabel = preference === "高温"
    ? `高温向き（耐熱 ${t.toFixed(2)}）：しっかり熱を入れると香りが立つ`
    : preference === "低温"
      ? `低温・繊細（耐熱 ${t.toFixed(2)}）：穏やかな熱で香りを引き出す`
      : `標準温度帯（耐熱 ${t.toFixed(2)}）：まずは中ほどの熱を目安にする`;
  const widthLabel = maker.widthFactor >= 1.20
    ? `非常に広め（×${maker.widthFactor.toFixed(2)}・初心者向け・適温に収めやすい）`
    : maker.widthFactor >= 1.10
      ? `広め（×${maker.widthFactor.toFixed(2)}・初心者でも適温に収めやすい）`
      : maker.widthFactor <= 0.80
        ? `狭め（×${maker.widthFactor.toFixed(2)}・ピンポイントの温度合わせで香りが跳ねる上級者向け）`
        : `標準（×${maker.widthFactor.toFixed(2)}）`;
  const traitLabel = maker.safePullsBonus > 0
    ? "高耐久（吸引許容4回・焦げリスク半減）：多少の過熱や吸いすぎでも失敗しづらい安心設計"
    : null;
  return {
    makerLabel: maker.label,
    tempBandLabel,
    widthLabel,
    traitLabel,
  };
}

/** 札に出す単品時の帯の特徴（メーカー個性の一言）。温度ラベルやドバジの耐久説明は flavorThermalGuide に任せる。 */
const MAKER_TRAIT_LINES = Object.freeze({
  af: "虹が広めで、金と緑はやや狭い",
  afsahr: "虹が広めで、葉によって帯の幅が変わる",
  dobaj: "AHよりやや低温寄り。虹は細く、金と緑が広い",
  forcefect: "低温寄り。虹が特に広く、金と緑は狭い",
  fuwari: "じっくり温まる低温向きの葉。金と緑が狭く、虹を狙いやすい",
  jibier: "やや低温寄り。虹が広く、葉によって適温の幅が変わる",
  nightside: "高温寄りのテクニカル型。虹が広めで、金と緑が狭い",
  onepan: "虹が特に広く、金と緑はごく狭い。虹で提供すると、OPの割合が多いほど完成品質が上がる",
});

export function flavorBandHint(flavor) {
  if (!flavor) return "";
  const makerKey = makerOfFlavor(flavor.id, { [flavor.id]: flavor });
  const hint = [MAKER_TRAIT_LINES[makerKey] || MAKER_TRAIT_LINES.af];
  if (flavor.thermal_expression?.quality === "range") hint.push("適温の中なら、低めも高めも同じ評価で作り分けられる");
  return hint.join("。") + "。";
}


