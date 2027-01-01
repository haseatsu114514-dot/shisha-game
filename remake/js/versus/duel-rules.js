// 水煙VSの対戦モード。CPU戦と合言葉の部屋で同じ審査を行う。進行・抽選・端末の保存には触れない。
import { DRAW_LEVELS, drawCenter, drawLabel, drawTarget, onDrawScale } from "../core/judge-preferences.js";
import { EQUIPMENT_STYLES } from "../craft/equipment-style.js";
import { appraise, favoriteTaste, FLAVORS, LEAF_TASTES, MIX_LIMIT } from "./rules.js";
import { SPECIALTIES as ROSTER_SPECIALTIES } from "./roster.js";
import { HOME_BENCH, balanceVote, duelVenue } from "./duel-panel.js";

const rated = ["holes", "heat", "steam", "pull"];
const leaves = Object.keys(FLAVORS);
const isRecord = v => v !== null && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;
const hasKeys = (v, keys) => isRecord(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
const points = x => Number.isFinite(x) && x >= 0 && x <= 100;
const stepSum = steps => rated.reduce((sum, k) => sum + steps[k], 0);

// 通信済みの一台も、検証と同じ式で5項目目を復元できる。
export const qualityOf = entry => entry.failed ? null : entry.score * 5 - stepSum(entry.steps);

/** 送信するのは一台の記録だけ。攻略の救済補正、任意の機材、未定義の葉は受け付けない。 */
export function isDuelEntry(value) {
  const keys = ["mix", "feel", "score", "failed", "equipment", "steps"];
  // 旧版の送信には区間だけがある。数値があれば目盛りの範囲内で区間とも一致すること。
  if (isRecord(value) && Object.hasOwn(value, "resistance")) {
    const { resistance } = value;
    if (!Number.isFinite(resistance) || resistance !== onDrawScale(resistance) || drawLabel(resistance) !== value.feel) return false;
    keys.push("resistance");
  }
  if (!hasKeys(value, keys)) return false;
  const { mix, feel, score, failed, equipment, steps } = value;
  if (!hasKeys(equipment, ["bowl", "hms"]) ||
      !EQUIPMENT_STYLES.some(kit => kit.bowl === equipment.bowl && kit.hms === equipment.hms)) return false;
  if (!isRecord(mix) || Object.keys(mix).length > MIX_LIMIT
      || !Object.entries(mix).every(([id, g]) => leaves.includes(id) && Number.isInteger(g) && g > 0 && g <= 12)
      || Object.values(mix).reduce((sum, g) => sum + g, 0) !== 12) return false;
  if (!hasKeys(steps, ["water", "pack", ...rated]) || !Object.values(steps).every(x => x === null || points(x))) return false;
  if (failed === true) return score === 0 && feel === null;
  if (failed !== false || !DRAW_LEVELS.includes(feel) || !points(score) || !rated.every(k => points(steps[k]))) return false;
  // rivalCraftScore は穴・炭・蒸らし・吸い出しと完成品質の平均。5項目目が範囲外なら成立しない。
  const quality = qualityOf(value);
  return quality >= -1e-8 && quality <= 100 + 1e-8;
}

// 得意・苦手の順。はじめとスミさんはどの配合でも補正なし。
export const SPECIALTIES = ROSTER_SPECIALTIES;

// 12gのうち、得意と苦手を相殺して半分を超えた分だけ。1gで0.1点、最大0.6点。
export const MAX_FLAVOR_EDGE = .6;

/** 定番の葉を含め、全員が棚に出る系統を等分して数える。 */
export function flavorEdge(character, mix) {
  if (!Object.hasOwn(SPECIALTIES, character)) return 0;
  const [good, weak] = SPECIALTIES[character];
  let grams = 0, edge = 0;
  for (const [id, weight] of Object.entries(mix)) {
    const leaf = LEAF_TASTES[id];
    grams += weight;
    for (const taste of leaf) {
      if (taste === good) edge += weight / leaf.length;
      if (taste === weak) edge -= weight / leaf.length;
    }
  }
  // 少量混ぜただけで三票とも動かないようにする。負のゼロは返さない。
  const excess = 2 * Math.abs(edge) - grams;
  if (excess <= 0) return 0;
  return Math.sign(edge) * Math.round(excess * MAX_FLAVOR_EDGE * 10 / grams) / 10;
}

// ゴースト戦は席の抽選なし。その店のいつもの三人が審査し、Bだけが好みを保ったまま2Pを応援する。
export const GHOST_SUPPORT = 1;
export const ghostBoost = series => series.wins[0] ? .5 : .2;

export function ghostVenue({ id }) {
  const shop = duelVenue({ shop: id, bench: HOME_BENCH });
  const [a, b, c] = shop.judges;
  const code = "CPU B", alias = "ゴースト推し";
  const fan = { ...b, code, alias, name: `${code}（${alias}）`, comment: `ゴーストに＋${GHOST_SUPPORT}点！`, lines: null };
  return { ...shop, seat: "ghost", judges: [a, fan, c] };
}

// 二台の差を0.1点まで見る。0.05点ちょうどが計算誤差で見送りにならないようにする。
const tied = diff => Math.round(Math.abs(diff) * 10 + 1e-9) === 0;

// 対戦では味と好物の差を合わせて2割抑える。選手の得意・苦手は表示どおりの点数で足す。
const DUEL_RECIPE_WEIGHT = .8;

// 開票と敗因の説明を同じ計算に揃える。正の値は a に有利。
export function voteGaps(guest, a, b, edge) {
  const left = appraise(guest, a), right = appraise(guest, b);
  const recipeGap = right.tasteLoss - left.tasteLoss + left.bonus - right.bonus;
  const gaps = [
    [recipeGap * DUEL_RECIPE_WEIGHT + edge, "味が好みに近い"],
    [right.feelLoss - left.feelLoss, "吸い感が好みに近い"],
    [left.work - right.work, "技術点が上"],
  ];
  return { gaps, left };
}

function vote(guest, a, b, edge, support) {
  if (a.failed || b.failed) {
    if (a.failed && b.failed) return { side: null, reason: "どちらも提供できず" };
    return { side: a.failed ? 1 : 0, reason: "一台を仕上げた" };
  }
  if (guest.id === "balance") return balanceVote(a, b);
  const { gaps } = voteGaps(guest, a, b, edge);
  const base = gaps.reduce((sum, [points]) => sum + points, 0);
  const diff = base - support;
  if (tied(diff)) return { side: null, reason: "甲乙つけがたい" };
  if (support && diff < 0 && (base >= 0 || tied(base))) return { side: 1, reason: `推しに＋${support}点` };
  const sign = Math.sign(diff);
  const [, reason] = gaps.reduce((best, gap) => sign * gap[0] > sign * best[0] ? gap : best);
  return { side: diff > 0 ? 0 : 1, reason: guest.verdict ?? reason };
}

/** 同じ名前や同じキャラでも席順で区別する。見送りは両者とも0票、同票は引き分け。 */
export function compareEntries(rival, a, b, players = []) {
  return compare(rival, a, b, players, null);
}

/** 開票前の勝ち数で本気かを決める。次の三本勝負には持ち越さない。 */
export function compareGhost(rival, a, b, players, series) {
  return compare(rival, a, b, players, series);
}

function compare(rival, a, b, players, ghostSeries) {
  if (!isDuelEntry(a) || !isDuelEntry(b) || (ghostSeries && b.failed)) throw new TypeError("一台の記録が不正です");
  const edge = flavorEdge(players[0]?.character, a.mix) - flavorEdge(players[1]?.character, b.mix);
  // 旧版の提出は区間の中央として扱い、位置を省いても満点にはしない。
  const left = { ...a, resistance: a.resistance ?? drawCenter(a.feel) };
  // 技術点は100点の記録でも、検証後の採点用コピーだけに加点。元の工程と点数は変えない。
  const right = { ...b, resistance: b.resistance ?? drawCenter(b.feel) };
  if (ghostSeries) right.score += ghostBoost(ghostSeries);
  const votes = rival.judges.map((guest, i) => vote(guest, left, right, edge, ghostSeries && i === 1 ? GHOST_SUPPORT : 0));
  const lead = votes.reduce((sum, { side }) => sum + (side === null ? 0 : side === 0 ? 1 : -1), 0);
  return { votes, winner: lead === 0 ? null : lead > 0 ? 0 : 1 };
}

// 目安は常連に配合と吸い感を合わせた場合の勝率5割付近（4店の席を抽選）。
export const CPU_DIFFICULTIES = {
  easy: { label: "やさしい", benchmark: 59, skill: 64, read: .2, miss: .05 },
  normal: { label: "ふつう", benchmark: 77, skill: 79, read: .55, miss: .03 },
  challenging: { label: "やや強い", benchmark: 85, skill: 85.5, read: .74, homeRead: .78, miss: .025 },
  hard: { label: "強い", benchmark: 90, skill: 91, read: .9, miss: .02 },
};
const balancedLeaves = ["lemon", "blueberry", "rose"];
const signatures = {
  hajime: balancedLeaves, sumi: balancedLeaves, naru: ["chocolate", "vanilla", "cola"],
  ageha: ["peach", "white_gummy_bear", "blueberry"], adam: ["double_apple"],
  minto: ["mint", "lemon"], kuraudo: ["blueberry", "lemon", "rose"],
  dr_charcoal: ["cola", "chocolate", "vanilla"],
  rio: ["blueberry", "peach"], samechan: ["mint", "blueberry"], hiyori: ["peach", "lemon"],
  mashiro: ["rose", "cola"], kumicho: ["chocolate", "vanilla"], ayatori: ["mint", "peach"],
};

/** CPUは相手の一台を見る前に作る。難易度で操作の精度と、客席の好みを読む確率を変える。 */
export function makeCpuEntry(character, difficulty, rival, random = Math.random) {
  if (!Object.hasOwn(signatures, character) || !Object.hasOwn(CPU_DIFFICULTIES, difficulty)) throw new TypeError("対戦設定が不正です");
  const { skill, read, homeRead, miss } = CPU_DIFFICULTIES[difficulty];
  const pick = ids => ids[Math.floor(random() * ids.length)];
  const minto = character === "minto", ageha = character === "ageha";
  // 常連A・Cの好む系統と吸い感を読めるか。好物の正解や相手の配合は見ない。
  // みんとは少し読みが鋭い。自店かどうかは一戦ごとの会場で決める。
  const home = homeRead != null && character === rival.id;
  const target = random() < (home ? homeRead : read) + (minto ? .02 : 0) ? rival.judges[0] : null;
  const taste = target ? favoriteTaste(target) : pick(["fruit", "sweet", "fresh", "deep"]);
  const main = pick(leaves.filter(id => LEAF_TASTES[id].length === 1 && LEAF_TASTES[id][0] === taste));
  // 6〜9gの主役に、各自の定番を1〜2gと、もう一つの葉を合わせる。重複分は同じ箱に足す。
  const signature = pick(signatures[character]), side = pick(leaves);
  let grams = 6 + Math.floor(random() * 4);
  const accent = 1 + Math.floor(random() * 2);
  // 自店でA・Cの好みを読めたとき、どちらかが苦手な葉が脇役だけで5gなら、2gを主役に戻す。
  // 定番の葉は残し、飛び入りのB席に合わせて作り直すことはしない。
  const other = rival.judges[2];
  if (home && target && other && favoriteTaste(other) === taste && 12 - grams - accent === 5
      && LEAF_TASTES[side].some(t => target.taste[t] === "苦手" || other.taste[t] === "苦手")) {
    grams += 2;
  }
  const mix = { [main]: grams };
  mix[signature] = (mix[signature] ?? 0) + accent;
  mix[side] = (mix[side] ?? 0) + (12 - grams - accent);
  const feel = target?.feel ?? pick(DRAW_LEVELS);
  const { bowl, hms } = pick(EQUIPMENT_STYLES);
  // CPUの工程精度。なるとひよりは安定、あげはと洞吹陣は振れ幅が大きい。失敗はあげはだけ。
  const spread = character === "naru" ? 7 : character === "hiyori" ? 9 : ageha || character === "ayatori" ? 16 : 13;
  const aim = skill + (ageha || character === "ayatori" ? 1 : character === "kuraudo" ? .5 : 0);
  const roll = (bonus = 0) => Math.max(0, Math.min(100, Math.round(aim + bonus + (random() * 2 - 1) * spread)));
  const steps = { water: roll(), pack: null, holes: roll(character === "kumicho" ? 2 : 0),
    heat: roll(character === "dr_charcoal" ? 3 : 0), steam: roll(character === "rio" ? 2 : 0),
    pull: roll(character === "mashiro" ? 2 : 0) };
  const failed = ageha && random() < miss;
  if (failed) steps.pull = 0;
  const score = failed ? 0 : (stepSum(steps) + roll()) / 5;
  const draw = failed ? { feel: null } : { feel, resistance: target ? drawTarget(target) : drawCenter(feel) };
  return { mix, ...draw, score, failed, equipment: { bowl, hms }, steps };
}
