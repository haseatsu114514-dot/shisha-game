import { elapsedMinutes, tournamentFormat } from "./tournament-format.js";
// TH77〜82: 赤い葉。使用中の1枚だけが赤→茶→黒→消えると進む。
// hp は次に使える赤い葉の残数。最後の赤が茶色になったら、その一台は失敗。
// 耐久度（2026-12-20 オーナー仕様 / Astra 6.3 high 設計）: 開始時の葉の枚数は配合の耐久度
// （mix_life のグラム加重平均）で 3〜5枚（0.5刻み）に変わる。葉の大きさの並び（sizes）が正で、
// hp・burn・steps は dmg と sizes から導く派生値として同期する（syncLeaf）。
// 半葉は最初に傷む側へ置き、最後の葉は必ず通常葉（失敗点 = 総容量 3N−2 が保たれる）。
import { levelGrowth } from "../core/growth-mode.js";
import { growthPerks, growthSkill, SKILL_TUNING } from "../core/growth-effects.js";
import { state } from "../core/state.js";
import { DB } from "../core/data.js";
import { steamSecondsOf } from "./steam-time.js";

export const LEAF_MAX = 5;
// 赤5枚を赤→茶→黒→消で使い切るまでの焦げ段階の総数。最後の赤が茶になった時点で失敗する。
export const LEAF_FAIL_STEPS = LEAF_MAX * 3 - 2; // 13

// #1106: 葉ダメージの蓄積で難しくするための係数は、全部ここ1か所に集める。
// 数値はすべて仮で、オーナーが実プレイで調整する前提。既定（mix_life 未設定・8分以下の蒸らし）は現状の難しさと同じ。
export const LEAF_DAMAGE = Object.freeze({
  mixLifeDefault: 1,     // mix_life 未設定フレーバーの耐久度。葉枚数の換算（leafCountFromLife）に使う。
  perOverPull: 0.8125,   // 通常蒸らしでの過吸い1回あたりの基準ダメージ。標準4枚（容量10・総段階16）で
                         // 従来（5枚・体力1.0・過吸い13回で失敗）と同じペース感になるよう 13/16 倍。
                         // 耐久度はダメージ量ではなく開始枚数（容量）で効く（二重定義にしない）。
  bandNarrow: 0.4,       // 満身創痍（ratio=1）で適温帯が縮む最大割合。0.4=最大40%細くなる（2026-12-23に0.3から変更）。
  longSteamFrom: 480,    // ここ（8分）までは長時間蒸らしのダメージ増がない。
  longSteamTo: 600,      // 10分で蒸らしダメージ倍率が最大。
  longSteamMult: 1.5,    // 10分蒸らしでの過吸いダメージ倍率。
  versusSecondsPerStep: 20, // VSは8分を超えた時間だけ、20秒あたり1段階傷む。
  versusQualityLoss: 20,   // VSの完成品質から、消耗率に比例して最大20点引く。
  // 調整の炭替え（2026-12-11 オーナー「一気に4個変えても大幅に温度は上がるので、大幅な変化は葉っぱへのダメージになる」）。
  // 交換で上がる温度（0〜1の物差し）が swapJumpFrom 以上なら吸いすぎ1回分、そこから swapJumpPerStep 上がるごとにもう1回分、葉を傷める。
  // 目安（標準の焼き炭の上がり幅: 2個≈0.10・3個≈0.20・4個≈0.27）: 3個までは傷まず、4個で吸いすぎ swapHits 回分。
  // 焼けのいい炭で上がり幅が大きいと、3個でも傷むことがある。配合の体力・詰め方・蒸らしの長さは過吸いと同じく効く。
  swapJumpFrom: 0.22,
  swapJumpPerStep: 0.1,
  // 葉の持ちを気にする所（2026-12-23 オーナー「葉っぱの持ちも少し気にする必要あるバランスにはしたい　今あってないようなものだし」）。
  // それまでは、4個替えても吸いすぎ1回分（0.81）で葉の色が1段も変わらず、調整の2口までは何も減らなかった。
  swapHits: 2,           // 一気の炭替えで傷む量（吸いすぎの回数分）。1段も色が変わらないことがないように2回分。
  tasteStage: 0.25,      // 大会で席に出ている15分ごとに、何もしなくても減る量（段階）。前は1。操作で減る分を増やしたぶん、待つだけで減る分を1/4にした。
  careSip: 1.25,         // 調整の一口が使う量（吸いすぎの回数分）。標準の葉の色がちょうど1段変わる。温度を寄せるほど葉が減る。安全な口数を超えた一口は、これに吸いすぎ1回分が重なる。
});

// 葉を守った加点（2026-12-11 オーナー「葉っぱのダメージを受けすぎず余ってると、最後に点数になる」）。
// 吸い出しまで終えた一台で、残った赤い葉1枚ごとに perRedLeaf 点を総合に足す（5枚残しで最大 1.5）。数値は仮で、実プレイで調整する前提。
export const LEAF_KEEP_BONUS = Object.freeze({ perRedLeaf: 0.3 });

const DEFAULT_LEAF_SIZES = Object.freeze([1, 1, 1, 1, 1]);

/** 耐久度（mix_life）から開始時の葉の枚数（0.5刻み・3〜5）。弱い≈3〜3.5、中間≈4、強い≈4.5〜5。 */
export function leafCountFromLife(life) {
  const value = Number.isFinite(life) && life > 0 ? life : LEAF_DAMAGE.mixLifeDefault;
  return Math.min(LEAF_MAX, Math.max(3, Math.round(10 * value - 2 + 1e-9) / 2));
}

/** 開始枚数ぶんの葉の大きさ（傷む順）。半葉は最初に傷む側へ置く（最後の葉は必ず通常葉）。 */
export function leafSizesForCount(count) {
  const n = Math.min(LEAF_MAX, Math.max(3, Math.round(count * 2) / 2));
  const sizes = [];
  if (n % 1 !== 0) sizes.push(0.5);
  for (let i = 0; i < Math.floor(n); i++) sizes.push(1);
  return sizes;
}

/** 失敗までの総ダメージ容量。最後の葉が茶になる時点 = 全葉の段階合計 − 最後の葉の2段階ぶん。 */
export function leafCapacityForSizes(sizes) {
  const list = sizes?.length ? sizes : DEFAULT_LEAF_SIZES;
  return list.reduce((sum, s) => sum + 3 * s, 0) - 2 * list[list.length - 1];
}

export function leafSizesOf(leaf) {
  return Array.isArray(leaf?.sizes) && leaf.sizes.length ? leaf.sizes : DEFAULT_LEAF_SIZES;
}

export function leafCapacityOf(leaf) {
  return Number.isFinite(leaf?.capacity) && leaf.capacity > 0 ? leaf.capacity : leafCapacityForSizes(leafSizesOf(leaf));
}

/** 各葉の焦げ段階（0=赤,1=茶,2=黒,3=消滅）を dmg と sizes から導く。 */
export function leafStageIndexes(leaf) {
  const sizes = leafSizesOf(leaf);
  let rest = Number.isFinite(leaf?.dmg) ? Math.max(0, leaf.dmg) : 0;
  return sizes.map(size => {
    const stage = Math.min(3, Math.floor(rest / size + 1e-9));
    rest = Math.max(0, rest - stage * size);
    return stage;
  });
}

/** hp・burn・steps を dmg と sizes から導いて同期する（この3つは派生値）。 */
function syncLeaf(leaf) {
  const stages = leafStageIndexes(leaf);
  leaf.hp = stages.filter(s => s === 0).length;
  leaf.burn = stages.find(s => s === 1 || s === 2) ?? 0;
  leaf.steps = stages.reduce((sum, s) => sum + s, 0);
  return leaf;
}

/** 大会の保険で最後の赤い葉を戻す。標準の吸いすぎ1回分だけ失敗点から戻す。 */
export function restoreLeafForInsurance(leaf) {
  leaf.dmg = leafCapacityOf(leaf) - LEAF_DAMAGE.perOverPull;
  return syncLeaf(leaf);
}

/** 配合の耐久度から葉の枚数を決める配合テキスト（グラム加重の mix_life → 枚数）。 */
export function mixLeafCount(cs, flavorById = DB.flavorById) {
  return leafCountFromLife(flavorMixLife(cs, flavorById));
}

/**
 * 未使用の葉に、配合の耐久度ぶんの枚数（容量）を適用する。
 * 大会の葉量はダメージの進み方、銘柄の配合は枚数に反映。試遊専用の耐久設定は保持する。
 * 傷んだ葉の容量は変えない。配合が変わるたびに（未使用の間は）追随する。
 */
export function applyLeafCapacity(cs, flavorById = DB.flavorById) {
  const leaf = cs?.leaf;
  if (!leaf || cs.mode === "tutorial") return leaf;
  const format = tournamentFormat(cs);
  if (format) leaf.durability = format.grams / 10;
  else if (Number.isFinite(leaf.durability) && leaf.durability > 0) return leaf;
  if ((leaf.dmg ?? 0) > 0 || (leaf.steps ?? 0) > 0) return leaf;
  // 旧形式の葉（hp/burn だけで dmg と対応しない記録）は新品扱いに戻さず、そのまま触らない。
  const stages = leafStageIndexes(leaf);
  const derivedHp = stages.filter(s => s === 0).length;
  const derivedBurn = stages.find(s => s === 1 || s === 2) ?? 0;
  if (leaf.hp !== derivedHp || (leaf.burn ?? 0) !== derivedBurn) return leaf;
  const entries = Object.entries(cs.mix ?? {}).filter(([, g]) => Number.isFinite(g) && g > 0);
  const signature = entries.map(([id, g]) => `${id}:${g}`).join("|");
  if (leaf.capacitySignature === signature) return leaf;
  leaf.capacitySignature = signature;
  leaf.sizes = entries.length ? leafSizesForCount(mixLeafCount(cs, flavorById)) : [...DEFAULT_LEAF_SIZES];
  leaf.capacity = leafCapacityForSizes(leaf.sizes);
  leaf.startCount = leaf.sizes.reduce((sum, s) => sum + s, 0);
  return syncLeaf(leaf);
}

export function ensureFlavorLife(cs, flavorById = DB.flavorById) {
  cs.leaf ??= { hp: LEAF_MAX, max: LEAF_MAX, burn: 0 };
  cs.leaf.max = LEAF_MAX;
  cs.leaf.burn ??= 0;
  cs.leaf.dmg ??= 0;   // 連続ダメージの累積（段階換算）。帯の縮みの計算に使う。
  cs.leaf.steps ??= 0; // これまでに進めた焦げ段階の数。
  if (!Array.isArray(cs.leaf.sizes) || !cs.leaf.sizes.length) cs.leaf.sizes = [...DEFAULT_LEAF_SIZES];
  cs.leaf.capacity ??= leafCapacityForSizes(cs.leaf.sizes);
  cs.leaf.startCount ??= cs.leaf.sizes.reduce((sum, s) => sum + s, 0);
  applyLeafCapacity(cs, flavorById);
  return cs.leaf;
}

/** 客席の15分につき標準の一吸いぶん。時間だけで最後の葉は失わない。
 * 途中の再描画・再開で同じ区間のダメージを二重に加えない。
 */
export function advanceTastingTime(cs, round) {
  if (!tournamentFormat(cs) || !round) return;
  const leaf = ensureFlavorLife(cs);
  const minutes = elapsedMinutes(cs, round);
  const delta = minutes - (cs.tastedMinutes || 0);
  if (delta <= 0) return;
  cs.tastedMinutes = minutes;
  const margin = Math.max(0, leafCapacityOf(leaf) - 1 - leaf.dmg);
  applyLeafDamage(leaf, Math.min(LEAF_DAMAGE.tasteStage * delta / 15, margin * leaf.durability));
}

/** 使用中の葉を1段階進める（dmg を次の段階境界まで進めて同期する）。 */
export function burnFlavorLeaf(leaf) {
  if (!leaf) return;
  const sizes = leafSizesOf(leaf);
  const stages = leafStageIndexes(leaf);
  if (!stages.includes(0)) return; // 赤い葉が尽きたら、それ以上は傷まない
  if (!Number.isFinite(leaf.dmg)) leaf.dmg = 0;
  let start = 0;
  for (let i = 0; i < sizes.length; i++) {
    if (stages[i] < 3) {
      leaf.dmg = start + (stages[i] + 1) * sizes[i];
      break;
    }
    start += 3 * sizes[i];
  }
  syncLeaf(leaf);
}

/**
 * 連続ダメージを溜め、葉を焦がす。段階は dmg と sizes から導く。
 * amount=1（既定）は過吸い1回ぶん。5枚・容量13では従来の burnFlavorLeaf と同じ進み方になる。
 */
export function applyLeafDamage(leaf, amount = 1) {
  if (!leaf) return;
  if (!leafStageIndexes(leaf).includes(0)) return; // 赤い葉が尽きたら、それ以上は傷まない
  if (!Number.isFinite(leaf.dmg)) leaf.dmg = 0;
  // 吸いすぎ・急な炭替え・暴走を同じ耐久で受ける。大会の葉量耐久指定がある一台はそちらで割る。
  const durability = Number.isFinite(leaf.durability) && leaf.durability > 0 ? leaf.durability : 1;
  leaf.dmg += Math.max(0, Number.isFinite(amount) ? amount : 0) / durability;
  syncLeaf(leaf);
}

/** 0〜1。葉がどれだけ傷んだか（容量比）。ダメージが少ないうちは0付近で、増えるほど1へ近づく。 */
export function leafDamageRatio(leaf) {
  const dmg = Number.isFinite(leaf?.dmg) ? leaf.dmg : 0;
  return Math.max(0, Math.min(1, dmg / leafCapacityOf(leaf)));
}

// 赤い葉の枚数では見えない半端な傷みも伝える。最後の赤が残る間は0%にしない。
export function leafHpPercent(leaf) {
  return leaf?.hp === 0 ? 0 : Math.max(1, Math.round(100 * (1 - leafDamageRatio(leaf))));
}

// 水煙VSの蒸らし予測。配合で容量を決めてから、8分を超えた10秒ごとに半段階傷む。
// 時間の選び直しで消耗しないよう、確定まではコピーだけを更新する。
export function versusSteamedLeaf(cs, seconds) {
  const leaf = ensureFlavorLife({ ...cs, leaf: cs.leaf && { ...cs.leaf } });
  const extra = Math.max(0, seconds - LEAF_DAMAGE.longSteamFrom);
  if (extra) applyLeafDamage(leaf, extra / LEAF_DAMAGE.versusSecondsPerStep);
  return leaf;
}

/** 配合のグラム比で合成した体力（mix_life）。未設定の葉は既定1.0。高いほど傷みにくい。 */
export function flavorMixLife(cs, flavorById = DB.flavorById) {
  const entries = Object.entries(cs?.mix ?? {}).filter(([, g]) => Number.isFinite(g) && g > 0);
  if (!entries.length) return LEAF_DAMAGE.mixLifeDefault;
  let total = 0, weighted = 0;
  for (const [id, g] of entries) {
    const value = flavorById?.[id]?.mix_life;
    const life = Number.isFinite(value) && value > 0 ? value : LEAF_DAMAGE.mixLifeDefault;
    total += g;
    weighted += g * life;
  }
  return total > 0 ? weighted / total : LEAF_DAMAGE.mixLifeDefault;
}

/** 「余熱の勘」は蒸らしの温度と長時間の蒸らしによる葉の傷みの両方に効く。 */
export const hasResidualHeatSense = cs => cs?.mode !== "tutorial" && levelGrowth() && growthSkill(state, "K18");

/** 8分を超える蒸らしは過吸いダメージを少し増やす。8分以下は1.0。 */
export function steamDamageMult(cs) {
  const seconds = steamSecondsOf(cs);
  const { longSteamFrom: from, longSteamTo: to, longSteamMult: mult } = LEAF_DAMAGE;
  if (seconds <= from) return 1;
  const extra = (mult - 1) * Math.min(1, (seconds - from) / (to - from));
  return 1 + extra * (hasResidualHeatSense(cs) ? .5 : 1);
}

/** 過吸い1回あたりのダメージ量。耐久度は開始枚数（容量）で効くため、ここでは割らない（二重定義の回避）。長い蒸らしほど大きい。 */
export function leafDamagePerPull(cs, flavorById = DB.flavorById) {
  const packDamage = cs?.pack === "firm" ? .85 : cs?.pack === "fluffy" ? 1.15 : 1;
  return LEAF_DAMAGE.perOverPull * packDamage * steamDamageMult(cs) * (1 - (growthPerks(state)?.leaf || 0) / 100)
    * (growthSkill(state, "K17") ? 1 - SKILL_TUNING.leaf : 1);
}

/** 調整の炭替えで温度が rise だけ一気に上がったときの葉のダメージ（段階数）。小さな上げ幅は 0。大きいと吸いすぎ1回分ずつ。 */
export function leafDamageForSwap(cs, rise, flavorById = DB.flavorById) {
  const over = (Number.isFinite(rise) ? rise : 0) - LEAF_DAMAGE.swapJumpFrom;
  if (over < 0) return 0;
  return (LEAF_DAMAGE.swapHits + Math.floor(over / LEAF_DAMAGE.swapJumpPerStep)) * leafDamagePerPull(cs, flavorById);
}

/** 一口で葉が減る量。吸い出しは安全な口数を超えた分だけ、調整は確かめの一口から減る。レッスンの調整では減らさない。 */
export function leafDamageForPull(cs, { care = false, over = false } = {}, flavorById = DB.flavorById) {
  const hits = (over ? 1 : 0) + (care && cs?.mode !== "tutorial" ? LEAF_DAMAGE.careSip : 0);
  return hits ? hits * leafDamagePerPull(cs, flavorById) : 0;
}

// 読み上げと加点の両方で、半葉を0.5枚として数える。hp は残り枠数。
function leafAmounts(leaf) {
  const sizes = leafSizesOf(leaf);
  const stages = leafStageIndexes(leaf);
  const red = sizes.reduce((sum, size, i) => sum + (stages[i] === 0 ? size : 0), 0);
  const startCount = Number.isFinite(leaf?.startCount) && leaf.startCount > 0
    ? leaf.startCount : sizes.reduce((sum, s) => sum + s, 0);
  return { red, startCount };
}

export function flavorLeafDescription(leaf) {
  const { red, startCount } = leafAmounts(leaf);
  const burn = leaf?.burn;
  return `フレーバー：赤い葉が残り${red}/${startCount}枚${burn ? ` 使用中の葉は${burn === 1 ? "茶色" : "黒い焦げ"}` : ""}`;
}

/** 残った赤い葉の数（半葉は0.5）と、葉を守った加点。開始枚数で割るので、5枚開始のとき従来値と一致する。
 * 吸い出しを終えていない・失敗した・チュートリアルの一台は 0。 */
export function leafKeepBonus(cs) {
  if (!cs?.leaf || !cs.pullDone || cs.failed || cs.mode === "tutorial") return { red: 0, bonus: 0 };
  const { red, startCount } = leafAmounts(cs.leaf);
  const bonus = startCount > 0 ? red * (LEAF_KEEP_BONUS.perRedLeaf * LEAF_MAX) / startCount : 0;
  return { red, bonus };
}

/** 葉5枠ぶんの段階名。半葉は half-red / half-brown / half-black、足りない枠は gone（空き枠として描く）。 */
export function flavorLeafStages(leaf) {
  const sizes = leafSizesOf(leaf);
  const stages = leafStageIndexes(leaf);
  const names = sizes.map((size, i) => {
    const stage = stages[i];
    if (stage >= 3) return "gone";
    const name = ["red", "brown", "black"][stage];
    return size < 1 ? `half-${name}` : name;
  });
  while (names.length < LEAF_MAX) names.push("gone");
  return names.slice(0, LEAF_MAX);
}
