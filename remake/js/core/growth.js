import { careRounds } from "../craft/tournament-format.js";
import { shareCatSouvenir } from "../daily/tetsuko-souvenirs.js";
// レベル制の育成。経験値と★5でその場で習得する。旧盤の処理は旧セーブとの比較用。
import { BOARD_VERSION, migratePersonLessons } from "./growth-lessons.js";
export { BOARD_VERSION };
import { state, save } from "./state.js";
import { emit, on } from "./bus.js";
import { setExpHooks, recordActionExp, affinityLevel, affinityLevelIn, AFFINITY_RANK_PTS } from "./stats.js";
import { BOARD_KEYS, BOARD_PREFIX, BOARD_SHAPES, STAT_SQUARES, SKILLS, STAT_UPGRADES, LESSONS, LESSON_COST, CHAR_TYPE, PLAY_REWARDS, KUJI_LAST_ONE_GIFT, BOARD_NODE_IDS } from "./growth-board-data.js";
import { growthEnabled, levelGrowth, levelSystem, growthRules } from "./growth-mode.js";
import { syncLevelSkills, migratedSkills, skillIdAt, REVIEW_EXP } from "./level-skills.js";
import { growthPerks, bodyStaminaBonuses, growthSkill, growthLesson, SKILL_TUNING, LESSON_TUNING } from "./growth-effects.js";
import { masteryHooks } from "./flavor-mastery.js";
import { syncRespecOpportunity, closeRespecOpportunity } from "./growth-respec.js";
import { colorRoom, foldSpareColor } from "./growth-color.js";
import { KUJI_LIMITED_GRADES, MAX_LEVEL } from "./rules.js";
import { syncPlayMastery, masteryRecord, masteryLine, PLAY_MASTERY } from "./play-mastery.js";
import { syncPlayTiers, tierCleared, TIER_GAMES, TIER_LABEL } from "./play-tiers.js";
export { growthEnabled } from "./growth-mode.js";

// 旧5能力の検査用。端末設定には保存せず、本編からは呼ばない。
export function setGrowthPreview(on) {
  growthRules.enabled = !!on;
  emit("hud");
}

// ---------------------------------------------------------------- 数値（SPEC 1.2〜1.5）

export { MAX_LEVEL };
/** 盤の全部（能力のマス＋関門＋スキル。v3 で約270）。これ以上の火種は渡さない（1.5「盤は埋まった」） */
export const BOARD_TOTAL = BOARD_KEYS.reduce((n, b) => n + STAT_SQUARES[b]
  + BOARD_SHAPES[b].cells.filter(([, kind]) => kind === "gate").length, 0) + [...SKILLS,...STAT_UPGRADES].reduce((n, s) => n + s.cost, 0)
  + LESSONS.length * LESSON_COST; // 人のマスも火種で灯す（SBD163）
/**
 * レベルアップ1回でもらう万能の火種（1.5）。2026-10-30 オーナー「いろんな盤をあけてく爽快感も欲しい」→「1レベル2つ・盤を細かく」（SBD60）:
 * どのレベルも2つ。盤は204（3盤とも68。v15 でユニークなスキルを各盤1つ足した。その前は198）で、1周目（中央 Lv.57、約140＋優勝などの上乗せ）で3つの盤どれも約7割。
 */
export const HIDANE_PER_LEVEL = 2;
export const hidaneForLevel = () => levelSystem() ? 0 : HIDANE_PER_LEVEL;
export const COLOR_LIMIT = 5; // 1系統4台座と予備1つ。各系統の累計は周回をまたいで保つ。手持ちの色の火は、まだ灯していない色のマスの数まで（growth-color.js・SBD169）
export const COLORED_GIFT = 2;      // 各章の大会の色つきの火種（1.5）
/**
 * 節目のレベルと♥5の贈り物は「色の火1＋火種1」（2026-11-11 オーナーが推奨を採用。SBD109）。
 * 色の火でしか開かない色の台座は12個なのに、色の火2つずつでは最大65も入って余っていた。色の火を鍵として希少にし、数は火種で保つ。
 */
export const KEY_GIFT = Object.freeze({ color: 1, any: 1 });
/** 大会で優勝した時の火種（章ごとに一度。2026-11-11 オーナー「大会の優勝でも火種ボーナスで欲しい」SBD110） */
export const WIN_HIDANE = 3;
export const MILESTONE_LEVELS = [10, 20, 30, 40, 50, 60, 70, 80, 90];
const isMilestone = level => MILESTONE_LEVELS.includes(level) || (levelSystem() && level === MAX_LEVEL);
export const CHAPTER_MULT = { 1: 1, 2: 1.25, 3: 1.5, 4: 1.75, 5: 2 };
export const EXP = { action: 30, firstPerson: 40, firstPlace: 40, affinityStep: 30, recipe: 30, golden: 20, scene: 20, revisitScene: 10, tutorial: 10 };
/**
 * 絆の深い相手（恋人・締めくくりを読んだ相手）からの誘いに乗った行動の倍率（LM11・2026-11-12 オーナー
 * 「絆深い相手の誘いは経験値多い」）。新鮮さでは減らさず、同じ相手の店へ通う回数にも数えない。
 */
export const BOND_INVITE_MULT = 1.5;
export const CH5_PRACTICE_MULT = 1.25;
/** 1日1回の店でも4日連続で通った時に初めて減る。1日空ければ毎日1回の訪問は満額に戻る。 */
const FRESHNESS_DAYS = 4;
export const FRESHNESS = [1, 1, 1, 0.8, 0.6, 0.4];
export const freshness = (count) => FRESHNESS[Math.min(FRESHNESS.length, Math.max(1, count)) - 1];

// 地図と心得の盤では、満額の回を一つにまとめて同じ倍率表を使う。
const fullVisits = FRESHNESS.findIndex(rate => rate < 1);
export const FRESHNESS_HELP = {
  period: `直近${FRESHNESS_DAYS}日`,
  firstReduced: fullVisits + 1,
  intro: `今日を含む${FRESHNESS_DAYS}日間で、同じ人や場所を訪れると${fullVisits + 1}回目から基本EXPが減ります。`,
  steps: FRESHNESS.slice(fullVisits - 1).map((rate, i) => {
    const count = fullVisits + i;
    const label = i === 0 ? `1〜${count}回` : `${count}回${count === FRESHNESS.length ? "〜" : ""}`;
    return { label, percent: Math.round(rate * 100) };
  }),
  reset: `別の場所に寄っても回数は残ります。${FRESHNESS_DAYS}日前の分は数えません。`,
  other: "好感度や回復量、初めて読む話のボーナスは減りません。",
  slot: "体力を使うと、スロットでEXPが増えることもあります。",
};

// 旧セーブの章累計には日付が無い。通いの発見には残し、新鮮さは日付のある行動から数え始める。
function recentVisits(log, day, daysAhead = 0) {
  if (!Array.isArray(log?.recent)) return [];
  return log.recent.filter(v => typeof v?.key === "string" && Number.isInteger(v.day) && v.day > 0
    && v.day <= day && day + daysAhead - v.day < FRESHNESS_DAYS);
}

function visitPreview(key, log, recent) {
  const count = recent.filter(v => v.key === key).length;
  const chapterCount = Math.floor(num(log?.counts?.[key]));
  const base = key === "rojiura_cinema" || key === "ch2_aquarium" ? 35 : EXP.action;
  return { count, rate: freshness(count + 1), chapterCount, base };
}

export function nextFreshness(key, s = state, daysAhead = 0) {
  const log = s?.growth?.fresh?.chapter === s?.chapter ? s?.growth?.fresh : null;
  return visitPreview(key, log, recentVisits(log, s?.day, daysAhead));
}

/** 今回は寄らず、同じ章でそのまま日を進めた場合の、次の行動が満額になるまでの日数。 */
export function daysUntilFullExp(key, s = state) {
  for (let days = 0; days < FRESHNESS_DAYS; days++) {
    if (nextFreshness(key, s, days).rate === 1) return days;
  }
  return FRESHNESS_DAYS;
}

// Lv.10までは導入時の間隔を維持。行動の幅が広がるLv.30までは必要量を増やし、
// その後は上昇を緩める。周回で章倍率が戻っても次の1レベルを遠くしすぎない。
const oldCost = level => 200 + 5 * level;
const levelCost = level => level <= 10 ? oldCost(level) : level <= 30 ? 250 + 15 * (level - 10) : 550 + 2 * (level - 30);
const thresholds = [0, 0];
for (let level = 1; level < MAX_LEVEL; level++) thresholds.push(thresholds[level] + levelCost(level));
const oldTotal = level => 200 * (level - 1) + 5 * (level - 1) * level / 2;
export const expToNext = level => levelSystem() ? levelCost(level) : oldCost(level);
export const totalExpFor = level => levelSystem() ? thresholds[Math.min(level, MAX_LEVEL)] : oldTotal(level);
export function levelForExp(xp) {
  let level = 1;
  while (level < MAX_LEVEL && totalExpFor(level + 1) <= xp) level++;
  return level;
}

// ---------------------------------------------------------------- 状態

export const HIDANE_KEYS = ["any", ...BOARD_KEYS];

// 盤のマスID（データから。規則の growth-board.js とは循環させない）
const BOARD_IDS = BOARD_NODE_IDS;
const VALID_IDS = new Set([...Object.values(BOARD_IDS).flat(), ...LESSONS.map((l) => l.id)]);
/** 盤の火種で灯すマスが全部灯っているか（受け取りの上限とは別。#1801 引継ぎ B4） */
const boardAllLit = (g) => Object.values(BOARD_IDS).every((ids) => ids.every((id) => g.nodes.includes(id)));

export function newGrowth() {
  return {
    ...(levelSystem() ? { levelVersion: 1 } : {}),
    level: 1,
    xp: 0,                 // 累計経験値（スロット分は演出の停止・揃いで入る）
    settledXp: 0,          // 最後に寝た時点の累計（ゲージの濃い金）
    hidane: Object.fromEntries(HIDANE_KEYS.map((k) => [k, 0])), // 未使用の火種（万能と系統限定）
    colorIssued: Object.fromEntries(BOARD_KEYS.map((k) => [k, 0])),
    earned: 0,             // これまでに受け取った火種の総数
    starterAccounted: false, // 初回の火種を earned に計上済みか（旧SAVEの一度だけの補正）
    milestones: [],        // 2つ目を渡した節目のレベル（重複防止）
    fresh: { chapter: 1, counts: {} }, // counts＝章累計。行動確定後に recent＝集計期間内の { key, day } を残す
    firsts: { people: [], places: [] }, // 周回内の「はじめて」
    discoveries: { recipes: [], golden: [] }, // 自由行動で精算した配合の発見（周回ごと）
    read: [],              // 自分で選んだ固有場面の完読報酬（開始台本ID、周回ごと）
    chapterLog: {},        // 章 -> X1で関わった人・場所（X11）
    tournamentXp: {},      // 章 -> 大会の参加・最高順位・決戦準備（再挑戦で戻さない）
    cleared: [],           // X10/X11を精算した章（周回ごと）
    memory: { lastMix: null, crafts: {} }, // 配合と一台の成績。能力と一緒に周回へ持ち越す
    // 寝るまでの分の覚え（xp・learned＝鍵 -> 経験値）。レベルと火種はその場で入るので、演出には使わない（SBD122）。gifts は前の保存の形のために残す
    today: newDay(),
    seen: { fullLevelUp: false },      // フル演出を一度見たか（初回の判定）
    nodes: [],             // 盤で灯したマスID（確定済みだけ。紋は数えない。取った授業も入る）
    paid: {},              // マスID -> 払った火種 { any: n, body: n, … }（組み直しで同じ種類に戻す）
    ringsOpen: 1,          // 開いている章の範囲（周回で引き継ぐ）
    gifted: {},            // この周回で♥5になり色つきの火種を受け取った人（周回で空に戻す）
    giftedAll: {},         // 全周回を通じて♥5の色つきの火種を受け取った人（周回でも引き継ぐ）
    litSince: {},          // 前の節目から盤ごとに灯した火種（節目の色を決める。1.5）
    target: null,          // 目標のマス（2026-12-13 の改修で廃止。保存互換のため常に null）
    learned: [],           // 身についた人のマス（SBD163 から灯したその場で入る。旧セーブの相談前の授業も ensureGrowth でそろえる）
    partyLast: [],         // 前回招いた人。周回しても連続で同じ人を呼ばない。
    rewards: {},           // 受け取った遊びのご褒美（斧投げ・TRPG・DJ の水準、くじのラストワン賞）
    seenRing: 1,           // 盤で「新しい道が開いた」を見せた章の範囲（章が進んで初めて開いた時の演出）
    boardVersion: BOARD_VERSION, // 盤の型の版（v2→v3 で灯し方を返す）
    respec: null,            // 実際の章／周回の変更後、最初の日常だけの組み直し機会
    chapterStart: null,      // その章で最初に読んだ時の盤（章末の「この章で伸びたもの」の淡い面。SBD97）
    chapterNotice: null,     // 章はじめの盤の知らせを出した章 { key: 周回:章, ring }（growth-chapter-notice.js。C10）
  };
}

const newDay = () => ({ xp: 0, learned: {}, gifts: [] });
const num = (v, min = 0) => Number.isFinite(v) && v >= min ? v : min;
const strings = (list) => [...new Set((Array.isArray(list) ? list : []).filter((v) => typeof v === "string" && v))];

/**
 * 前の版の盤で灯したマスを外し、払った火種を同じ種類で返す（払いの記録が無い分は万能で1つ）。
 * 習得した授業（と相談待ちの授業）は火種いらずなので残す。2026-10-30 v3 の盤（SBD53）。
 */
function refundOldBoard(g) {
  const lessonIds = new Set(LESSONS.map((l) => l.id));
  const kept = [];
  for (const id of strings(g.nodes)) {
    if (lessonIds.has(id)) { kept.push(id); continue; }
    const pay = g.paid[id];
    if (pay && typeof pay === "object") {
      for (const [k, n] of Object.entries(pay)) if (HIDANE_KEYS.includes(k)) g.hidane[k] += Math.floor(num(n));
    } else g.hidane.any += 1;
    delete g.paid[id];
  }
  g.nodes = kept;
  g.target = null;
  g.boardVersion = BOARD_VERSION;
}

// 旧盤から一度だけ移す。配分済み・未配分で差をつけず、当時のLvと次のLvまでの進捗を保つ。
// 先取りした技・人物の技・装備を残し、旧盤の通常マスと残高は持ち込まない。
function migrateLevelProgress(g, s) {
  migratePersonLessons(s);
  const xp = num(g.xp);
  let level = 1;
  while (level < MAX_LEVEL && oldTotal(level + 1) <= xp) level++;
  const fraction = (xp - oldTotal(level)) / oldCost(level);
  g.level = level;
  g.xp = g.settledXp = thresholds[level] + (level === MAX_LEVEL ? 0 : Math.floor(levelCost(level) * fraction + 1e-8));
  g.nodes = migratedSkills([...strings(g.nodes), ...strings(g.learned)]);
  g.legacySkills = [...g.nodes];
  if (Array.isArray(g.chapterStart?.nodes)) g.chapterStart.nodes = migratedSkills(g.chapterStart.nodes);
  g.hidane = {};
  g.earned = 0;
  g.paid = {};
  g.colorIssued = {};
  g.litSince = {};
  g.respec = null;
  g.chapterNotice = null;
  g.boardVersion = BOARD_VERSION;
  g.levelVersion = 1;
}

/** 有効なときだけ呼ぶ。壊れた値は既定値に戻し、累計と精算済みの順を保つ。 */
export function ensureGrowth(s = state) {
  if (!s) return null;
  const fresh = newGrowth();
  const g = s.growth && typeof s.growth === "object" && !Array.isArray(s.growth) ? s.growth : (s.growth = fresh);
  if (levelSystem() && !g.levelVersion) migrateLevelProgress(g, s);
  g.xp = Math.min(num(g.xp), totalExpFor(MAX_LEVEL));
  g.level = Math.min(levelForExp(g.xp), Math.max(1, Math.floor(num(g.level, 1))));
  g.settledXp = Math.min(g.xp, Math.max(num(g.settledXp), totalExpFor(g.level)));
  if (levelSystem()) {
    // 残高は旧セーブ形式を読むコード用の空値。レベル制では発行・消費しない。
    g.hidane = fresh.hidane;
    g.colorIssued = fresh.colorIssued;
    g.earned = 0;
  } else {
    // 第1版の試作の色（技・感・根・魅・察）が残っていれば万能に寄せる
    const oldColors = ["technique", "guts", "charm", "insight"].reduce((n, k) => n + Math.floor(num(g.hidane?.[k])), 0);
    g.hidane = Object.fromEntries(HIDANE_KEYS.map((k) => [k, Math.floor(num(g.hidane?.[k]))]));
    g.hidane.any += oldColors;
    // 旧セーブでは支払済みと手持ちの色を合算。所持・支払済みの火種はそのまま使える。
    g.colorIssued = Object.fromEntries(BOARD_KEYS.map((k) => {
      const count = g.colorIssued?.[k];
      const issued = Number.isFinite(count) && count >= 0 ? Math.floor(count)
        : g.hidane[k] + Object.values(g.paid || {}).reduce((n, pay) => n + Math.floor(num(pay?.[k])), 0);
      return [k, issued];
    }));
    g.earned = Math.floor(num(g.earned));
  }
  g.milestones = (Array.isArray(g.milestones) ? g.milestones : []).filter(isMilestone);
  if (!g.fresh || typeof g.fresh !== "object" || Array.isArray(g.fresh)) g.fresh = fresh.fresh;
  if (!g.fresh.counts || typeof g.fresh.counts !== "object" || Array.isArray(g.fresh.counts)) g.fresh.counts = {};
  g.firsts = { people: strings(g.firsts?.people), places: strings(g.firsts?.places) };
  g.discoveries = { recipes: strings(g.discoveries?.recipes), golden: strings(g.discoveries?.golden) };
  g.read = strings(g.read);
  for (const key of ["chapterLog", "tournamentXp"]) {
    if (!g[key] || typeof g[key] !== "object" || Array.isArray(g[key])) g[key] = {};
  }
  g.cleared = [...new Set((Array.isArray(g.cleared) ? g.cleared : []).filter(c => Number.isInteger(c) && c >= 1 && c <= 5))];
  if (!g.today || typeof g.today !== "object") g.today = fresh.today;
  g.today.xp = num(g.today.xp);
  if (!g.today.learned || typeof g.today.learned !== "object") g.today.learned = {};
  if (!Array.isArray(g.today.gifts)) g.today.gifts = [];
  g.today = { xp: g.today.xp, learned: g.today.learned, gifts: g.today.gifts };
  g.seen = { fullLevelUp: g.seen?.fullLevelUp === true };
  if (!g.paid || typeof g.paid !== "object" || Array.isArray(g.paid)) g.paid = {};
  migratePersonLessons(s);
  if (levelSystem()) {
    g.nodes = migratedSkills(strings(g.nodes));
    g.paid = {};
    if (g.legacySkills) g.legacySkills = migratedSkills(strings(g.legacySkills));
  } else {
    if (g.boardVersion !== BOARD_VERSION) refundOldBoard(g);
    // 無くなったマス（極み。SBD162）を灯していた旧セーブは、払った火種をそのまま返す
    for (const id of strings(g.nodes)) {
      if (VALID_IDS.has(id)) continue;
      for (const [k, n] of Object.entries(g.paid[id] && typeof g.paid[id] === "object" ? g.paid[id] : {})) if (HIDANE_KEYS.includes(k)) g.hidane[k] += Math.floor(num(n));
      delete g.paid[id];
    }
    g.nodes = strings(g.nodes).filter((id) => VALID_IDS.has(id));
    // 色の火は色のマスにだけ使う（SBD169）。灯していない色のマスより多い分は、前のセーブでも火種に替える
    foldSpareColor(g);
  }
  // 章末の比較に使う開始時点の習得技とレベル。
  const chapterNow = Math.max(1, Math.floor(num(s.chapter, 1)));
  if (!g.chapterStart || typeof g.chapterStart !== "object" || g.chapterStart.chapter !== chapterNow || !Array.isArray(g.chapterStart.nodes)) {
    g.chapterStart = { chapter: chapterNow, nodes: [...g.nodes], level: g.level };
  }
  g.ringsOpen = Math.min(5, Math.max(1, Math.floor(num(g.ringsOpen, 1))));
  if (!g.gifted || typeof g.gifted !== "object" || Array.isArray(g.gifted)) g.gifted = {};
  if (!g.giftedAll || typeof g.giftedAll !== "object" || Array.isArray(g.giftedAll)) g.giftedAll = {};
  for (const [id, given] of Object.entries(g.gifted)) if (given) g.giftedAll[id] = true;
  g.litSince = Object.fromEntries(BOARD_KEYS.map((k) => [k, Math.floor(num(g.litSince?.[k]))]));
  g.target = null; // 目標システムは廃止（2026-12-13）。旧セーブの目標も無効扱いにする
  if (!g.rewards || typeof g.rewards !== "object" || Array.isArray(g.rewards)) g.rewards = {};
  g.learned = strings(g.learned).filter((id) => g.nodes.includes(id));
  g.partyLast = strings(g.partyLast);
  g.seenRing = Math.min(5, Math.max(1, Math.floor(num(g.seenRing, 1))));
  syncSkills(g, s);
  if (levelSystem()) g.respec = null;
  else syncRespecOpportunity(g, s);
  return g;
}

function syncSkills(g, s) {
  if (levelSystem()) syncLevelSkills(g, s, affinityLevelIn);
  syncLessonFlags(g, s);
}

/**
 * 授業と今のゲームのフラグをそろえる（4.5・2.6）。
 * 旧セーブで習得済みのフラグがあれば、道が届いていなくてもその授業を灯す。灯した授業はフラグを立てる（周回で消えても戻す）。
 */
function syncLessonFlags(g, s) {
  if (!s.flags || typeof s.flags !== "object") return;
  for (const lesson of LESSONS) {
    const unlocks = lesson.unlocks || [];
    // 旧セーブで習得済み（今のゲームのフラグがある）なら、灯して習得した状態にする
    if (unlocks.some((f) => s.flags[f] === true)) {
      if (!g.nodes.includes(lesson.id)) { g.nodes.push(lesson.id); g.paid[lesson.id] = {}; }
      if (!g.learned.includes(lesson.id)) g.learned.push(lesson.id);
    }
    // 人のマスは灯したその場で身につく（相談は無い。SBD163）。前の版で灯して相談を待っていたものも身につける
    if (g.nodes.includes(lesson.id) && !g.learned.includes(lesson.id)) g.learned.push(lesson.id);
    // 習得した授業はフラグを立てる（周回で消えても戻す）
    if (g.learned.includes(lesson.id)) for (const f of unlocks) s.flags[f] = true;
    // 習得で渡される機材（M-W9「博士の試作HMD」）は、習得済みの旧セーブ・周回の引き継ぎでも所持へ戻す
    if (g.learned.includes(lesson.id)) grantLessonEquipment(lesson, s);
  }
}

/** 授業の習得で渡される機材を所持へ入れる（二重には入れない）。 */
export function grantLessonEquipment(lesson, s) {
  if (!lesson || !Array.isArray(s?.owned)) return;
  for (const id of lesson.grants || []) if (!s.owned.includes(id)) s.owned.push(id);
}

// 点灯だけを持ち越した授業は、今の周で好感度を上げ直してから相談する。
// 点灯・支払・習得済みの記録は変更しない。好感度条件のないスミさんの授業は従来どおり。
const lessonHeartReady = (lesson, s) => !(s.cycle > 1) || !lesson.need
  || (s.lovers || []).includes(lesson.who)
  || (s.affinity?.[lesson.who] || 0) >= AFFINITY_RANK_PTS[lesson.need];

function clonePlain(value) {
  if (Array.isArray(value)) return value.map(clonePlain);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = clonePlain(v);
    return out;
  }
  return value;
}

/**
 * 表示だけの読み口（ステータス・HUD・メニュー）。成長データがまだ無ければ作らず、切り離した空のものを返す。
 * 成長データがある場合も複製を通して正規化し、画面を開いただけでセーブの中身を変えない（SBD97）。
 */
export function growthView(s = state) {
  if (!s?.growth || typeof s.growth !== "object" || Array.isArray(s.growth)) return newGrowth();
  return ensureGrowth({
    ...s,
    growth: clonePlain(s.growth),
    flags: s.flags && typeof s.flags === "object" && !Array.isArray(s.flags) ? { ...s.flags } : s.flags,
    owned: Array.isArray(s.owned) ? [...s.owned] : s.owned,
  });
}

/** 灯していて、今の周でも相談できる未習得の授業（その人の分）。場面のある授業だけ */
export function readyLessons(who, s = state) {
  if (!growthEnabled() || !s || !s.growth) return []; // 成長データが無ければ灯した授業も無い（読むだけで作らない）
  const g = ensureGrowth(s);
  return LESSONS.filter((l) => l.who === who && l.scene && g.nodes.includes(l.id) && !g.learned.includes(l.id)
    && lessonHeartReady(l, s));
}
// 人のマスは灯したら身についている（SBD163）。灯した記録（nodes）も見る
export const lessonLearned = (id, s = state) => !!(s?.growth?.learned?.includes(id) || LESSONS.some((l) => l.id === id) && s?.growth?.nodes?.includes(id));

/** 相談を終えて習得する（今のゲームのフラグも立てる） */
export function learnLesson(id, s = state) {
  const lesson = LESSONS.find((l) => l.id === id);
  if (!lesson || !s) return false;
  const g = ensureGrowth(s);
  if (!g.nodes.includes(id) || g.learned.includes(id) || !lessonHeartReady(lesson, s)) return false;
  g.learned.push(id);
  for (const f of lesson.unlocks || []) s.flags[f] = true;
  grantLessonEquipment(lesson, s);
  return true;
}

/** 同じセーブの授業を最後まで読んだ時だけ習得・保存する。中断やロード後の古い完了通知は捨てる。 */
export function completeLesson(student, id, result) {
  const lesson = LESSONS.find((l) => l.id === id);
  if (student !== state || !lesson?.scene || !growthEnabled() || result?.cancelled
    || result?.id !== lesson.scene || !result.visited?.includes(lesson.scene)
    || !learnLesson(id)) return false;
  save();
  return true;
}

/**
 * その人に会った時の相談（2.6・SBD50）: 相談できる授業があれば、はじめが相談して話を聞く場面を見て習得する。
 * 場面を最後まで読んだ時だけ習得（途中でやめたら、また次に会った時）。戻り値=習得した授業
 */
export async function consultLessons(who, { only = null, bg, signal } = {}) {
  const owner = state;
  if (!only) await shareCatSouvenir(who, { bg, signal });
  if (owner !== state || signal?.aborted) return [];
  const lessons = readyLessons(who).filter((l) => !only || l.id === only);
  if (!lessons.length || signal?.aborted) return [];
  const { play } = await import("../vn/engine.js");
  const { gainCard } = await import("./ui.js");
  const done = [];
  for (const lesson of lessons) {
    if (owner !== state || signal?.aborted || !readyLessons(who).some(l => l.id === lesson.id)) break;
    const result = await play(lesson.scene, { ...(bg ? { bg } : {}), signal });
    if (signal?.aborted || !completeLesson(owner, lesson.id, result)) break;
    done.push(lesson);
    gainCard({ kind: "info", badge: "授", top: "TRAINING", main: lesson.name, sub: lesson.text });
  }
  if (done.length) emit("hud");
  return done;
}


/** 盤で灯した火種を数える（節目の色。growth-board.js の決定から呼ぶ） */
export function noteLit(g, board, cost) {
  if (BOARD_KEYS.includes(board)) g.litSince[board] = (g.litSince[board] || 0) + (cost || 0);
}

/**
 * 火種を渡す基本処理。色上限のあるご褒美は giveSet を使う。
 * 戻り値: 実際に渡した { kind, n }（盤が全部埋まっていれば n=0）
 */
export function giveColored(g, board, n = COLORED_GIFT) {
  if (levelSystem()) return { kind: board, n: 0 };
  const give = Math.max(0, Math.min(n, BOARD_TOTAL - g.earned));
  // 色の火は色のマスにだけ使う（SBD169）。灯していない色のマスより多くは渡さず、火種で渡す
  const kind = board === "any" || colorRoom(g) >= give ? board : "any";
  g.hidane[kind] += give;
  g.earned += give;
  return { kind, n: give };
}

/** 色のマスの数より多い色の火は火種に替える（色の火は色のマスにだけ使う。SBD169） */
export const foldFullBoards = (g) => { foldSpareColor(g); };

export const hidaneTotal = (g = state?.growth) => g && !levelSystem() ? HIDANE_KEYS.reduce((n, k) => n + (g.hidane?.[k] || 0), 0) : 0;
/** まだレベルにしていない分（経験値が入ったその場で上げるので、ふだんは0。古いセーブを読んだ直後だけ残る） */
export const pendingLevels = (g = state?.growth) => g ? levelForExp(g.xp) - g.level : 0;

// ---------------------------------------------------------------- 通知チップ（1行動につき1枚・REPORT R7）

const MERGE_MS = 700;
let chip = null;
let chipTimer = null;
let holdDepth = 0;

function addToChip(amount, tag, source) {
  if (chip?.owner !== state) chip = { owner: state, total: 0, tags: [] };
  chip.total += amount;
  if (source === "lover") chip.publicReward = true;
  if (tag && !chip.tags.includes(tag)) chip.tags.push(tag);
  clearTimeout(chipTimer);
  if (!holdDepth) chipTimer = setTimeout(flushChip, MERGE_MS);
}
function flushChip() {
  clearTimeout(chipTimer);
  const c = chip;
  chip = null;
  if (!c || c.owner !== state || !(c.total > 0)) return;
  emit("exp-gain", { total: c.total, tags: c.tags, ...(c.publicReward ? { publicReward: true } : {}) });
}
/** 自由行動の間は、行動中に入った分（好感度の段など）を行動の確定まで1枚にまとめる。 */
export function holdExpChip() {
  holdDepth++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holdDepth = Math.max(0, holdDepth - 1);
    if (!holdDepth && chip) flushChip();
  };
}

// ---------------------------------------------------------------- 経験値の入口

// 地図での予告と確定時の加算は、同じ倍率を使い、項目ごとに最後に一度だけ丸める。
function scaledExp(s, base, { key, first, chapterScaled }) {
  const firstBonus = first && growthSkill(s, "K04") ? 1 + SKILL_TUNING.first : 1;
  const chapterMultiplier = chapterScaled ? 1 : CHAPTER_MULT[s.chapter] || 1;
  // スロットの専用報酬には「勘」だけが効く。
  const perks = growthPerks(s);
  const perkBonus = 1 + ((key === "pakki_slot" ? perks?.luck : perks?.exp) || 0) / 100;
  return Math.round(base * chapterMultiplier * firstBonus * perkBonus);
}

// 加算と記録だけ行う。ミニゲームの初回報酬は行動EXPと分ける。
function creditExp(g, value, key) {
  const amount = Math.min(totalExpFor(MAX_LEVEL) - g.xp, value);
  if (!(amount > 0)) return 0;
  g.xp += amount;
  g.today.xp += amount;
  if (key) g.today.learned[key] = (g.today.learned[key] || 0) + amount;
  return amount;
}

/**
 * 行動経験値の入口（4.1 の gainExp）。章倍率を掛けて累計に足す。
 * レベルとスキルはその場で反映する（SBD108・SBD122。その場で短い演出を出す）。戻り値=入った量。
 */
export function gainExp(base, { key = null, tag = null, silent = false, source = null, first = false, committedSlot = false, chapterScaled = false } = {}) {
  // 旧5能力との比較でも、恋人イベントの経験値は記録する。
  // スロットは抽選時の成長モードで精算する。
  const settle = committedSlot || growthEnabled();
  if ((!settle && source !== "lover") || !state || !(base > 0)) return 0;
  const g = ensureGrowth();
  const amount = creditExp(g, scaledExp(state, base, { key, first, chapterScaled }), key);
  if (!amount) return 0;
  if (key !== "pakki_slot") recordActionExp(amount);
  if (!silent) addToChip(amount, tag, source); // silent: 呼び出し側が自分の通知で見せる（スロットの結果カード）
  // 恋人EXPの先行保存だけの時は、次の通常起動で精算する。
  if (settle) applyLevels(g);
  emit("hud");
  return amount;
}

// 行動内容に左右されない上乗せ。必要EXPが急に伸びるLv.11〜30だけ刻みを細かくする。
// 配列の順はチェリー・ベル・REG・BIG（専用役も同額）・フリーズ。
const SLOT_AWARDS = [
  [ 1, 10, 15,  90, 130, 200],
  [11, 12, 19, 100, 145, 220],
  [21, 15, 23, 110, 160, 240],
  [31, 18, 27, 120, 175, 265],
  [61, 20, 30, 130, 190, 285],
];
export function slotExpForLevel(role, level) {
  const [, cherry, bell, reg, big, freeze] = SLOT_AWARDS.findLast(([min]) => level >= min) || SLOT_AWARDS[0];
  return { cherry, bell, reg, big, rare: big, freeze }[role] || 0;
}

// 旧セーブ専用。行動EXPのある保留は当時の倍率、ない保留は当時の固定報酬＋章補正。
export const SLOT_EXP = { cherry: 10, bell: 15, reg: 90, big: 130, rare: 130, freeze: 200 };
const SLOT_EXP_MULTIPLIERS = { cherry: 1.25, bell: 1.5, reg: 2, big: 3, rare: 3, freeze: 4 };
/** スロットの当たり1回ぶんの経験値を入れる。戻り値は上限を反映した実増加。 */
export function awardSlotExp(role, { committed = false, actionXp, slotXp } = {}) {
  const chapterScaled = Number.isFinite(slotXp) || Number.isFinite(actionXp);
  const base = Number.isFinite(slotXp) ? slotXp
    : chapterScaled ? actionXp * ((SLOT_EXP_MULTIPLIERS[role] ?? 1) - 1) : SLOT_EXP[role];
  return gainExp(base, { key: "pakki_slot", silent: true, committedSlot: committed, chapterScaled });
}

// 基本分を先に精算するため、Lv上限に近い場合は初回分の予告でも先に差し引く。
function actionBase(s, target, visit, actionTime = null) {
  const perSlot = target.bond ? EXP.action * BOND_INVITE_MULT : visit.base * visit.rate;
  const slots = target.shiftSlots === 2 ? 2 : 1;
  let base = perSlot * slots;
  // 第5章の決戦前。同じ枠の再通知には付けず、予告ではまだ枠を消費しない。
  const at = actionTime || s;
  const beforeMatch = actionTime ? at.chapterFive && !at.matchDay : s.flags?._ch5 && !s.flags._ch5.matchDay;
  if (s.chapter === 5 && at.chapter === 5 && at.phase === "daily" && beforeMatch
      && Number.isInteger(at.day) && Number.isInteger(at.slot) && [0, 1].includes(at.slot)) {
    const day = `${at.cycle || 1}:${at.day}`;
    const ledger = s.growth?.practiceDay;
    const used = ledger?.day === day && Array.isArray(ledger.slots) ? [...ledger.slots] : [];
    for (let slot = at.slot; slot < Math.min(2, at.slot + slots); slot++) {
      if (used.includes(slot)) continue;
      used.push(slot);
      base += perSlot * (CH5_PRACTICE_MULT - 1);
    }
    if (base > perSlot * slots) return { base, practiceDay: { day, slots: used } };
  }
  return { base };
}

// 周回内の初対面・初訪問。複数人の行動も、同じ人は一度だけ。
function firstVisitRewards(target, firsts) {
  const rewards = [];
  const people = strings([target.person, ...strings(target.people)]);
  for (const id of people) {
    if (!Array.isArray(firsts?.people) || !firsts.people.includes(id)) rewards.push({ group: "people", id, base: EXP.firstPerson });
  }
  if (target.place && (!Array.isArray(firsts?.places) || !firsts.places.includes(target.place))) {
    rewards.push({ group: "places", id: target.place, base: EXP.firstPlace });
  }
  return rewards;
}

/** 初回分のみを予告。保存・通知・盤の初期化は行わない。 */
export function firstVisitExp(target, s = state) {
  if (!s || !target || !growthEnabled()) return 0;
  const rewards = firstVisitRewards(target, s.growth?.firsts);
  if (!rewards.length) return 0;
  const key = target.key || target.person || target.place;
  const { base } = actionBase(s, target, nextFreshness(key, s));
  const room = totalExpFor(MAX_LEVEL) - num(s.growth?.xp) - scaledExp(s, base, { key });
  if (room <= 0) return 0;
  return Math.min(room, rewards.reduce((sum, reward) => sum + scaledExp(s, reward.base, { key, first: true }), 0));
}

/**
 * コマを使った自由行動1回の経験値（X1〜X3）。
 * @param target.key 新鮮さの鍵（相手のキャラID、スポットID、行動の種類）
 * @param target.person はじめての相手（X2）／ target.place はじめての場所・遊び（X3）
 * @param target.shiftSlots 店番で使った枠数。2コマ勤務は基本の行動経験値だけを2枠ぶん数える。
 * @param target.bond 絆の深い相手からの誘い（LM11）。新鮮さで減らさず BOND_INVITE_MULT 倍。鍵の回数にも数えない
 */
export function awardActionExp(target, actionTime = null, scenes = []) {
  if (!growthEnabled() || !state) return 0;
  const g = ensureGrowth();
  closeRespecOpportunity(g); // expの鍵が無い行動でも、実際に確定した最初の自由行動で閉じる。
  if (!target?.key) return 0;
  if (g.fresh.chapter !== state.chapter) g.fresh = { chapter: state.chapter, counts: {} };
  // TRPG・移動など自分で時間を進める行動も、開始時の枠で数える。2コマ勤務も訪問は1回。
  const day = actionTime?.day ?? state.day;
  const recent = recentVisits(g.fresh, day);
  const visit = visitPreview(target.key, g.fresh, recent);
  if (!target.bond) {
    g.fresh.counts[target.key] = visit.chapterCount + 1;
    recent.push({ key: target.key, day });
    g.fresh.recent = recent;
  }
  let log = g.chapterLog[state.chapter];
  if (!log || typeof log !== "object" || Array.isArray(log)) log = g.chapterLog[state.chapter] = { people: [], places: [] };
  log.people = strings(log.people); log.places = strings(log.places);
  const collection = target.person ? log.people : log.places, id = target.person || target.place || target.key;
  if (!collection.includes(id)) collection.push(id);
  const { base, practiceDay } = actionBase(state, target, visit, actionTime);
  if (practiceDay) g.practiceDay = practiceDay;
  let got = gainExp(base, { key: target.key, tag: target.bond ? "絆" : visit.rate < 1 ? "なじみ" : practiceDay ? "日々の学び" : null });
  // 同じ行き先で新しい話を最後まで読んだ時だけ。複数の場面があっても1行動につき1回。
  if (!target.bond && visit.chapterCount > 0 && [...scenes].some(id => isGrowthScene(id) && !g.read.includes(id))) {
    got += gainExp(EXP.revisitScene, { key: target.key, tag: "通いの発見" });
  }
  // 一つの行動で複数人と話した場合もX1は一回。X2と章の交流記録は実際に話した各人へ。
  for (const person of strings(target.people)) {
    if (!log.people.includes(person)) log.people.push(person);
  }
  for (const reward of firstVisitRewards(target, g.firsts)) {
    g.firsts[reward.group].push(reward.id);
    got += gainExp(reward.base, { key: target.key, tag: "はじめて", first: true });
  }
  return got;
}

/** X6/X7。配合画面を閉じただけでは渡さず、paidAction の確定から呼ぶ。周回ごとに各レシピ1回。 */
export function awardRecipeExp(id, { discovered = false, golden = false } = {}) {
  if (!growthEnabled() || !state || typeof id !== "string" || !id) return 0;
  const g = ensureGrowth();
  let got = 0;
  for (const [kind, eligible, base] of [["recipes", discovered, EXP.recipe], ["golden", golden, EXP.golden]]) {
    if (!eligible || g.discoveries[kind].includes(id)) continue;
    g.discoveries[kind].push(id);
    got += gainExp(base, { key: `recipe:${id}`, tag: kind === "recipes" ? "新レシピ" : "黄金比" });
  }
  return got;
}

const isGrowthScene = id => typeof id === "string" && !!id && !/^(?:lover_|ch5_noor_lover_)/.test(id)
  && id !== "hiyori_feelings_spoken";

/** X5/X5s。専用の恋人報酬は lover-rewards.js が扱い、同じ完読を二重に数えない。 */
export function awardSceneExp(id) {
  if (!growthEnabled() || !state || !isGrowthScene(id)) return 0;
  const g = ensureGrowth();
  if (g.read.includes(id)) return 0;
  g.read.push(id);
  return gainExp(EXP.scene, { key: `scene:${id}`, tag: "会話", first: true });
}

const TOURNAMENT_ENTRY_EXP = 100;
const CHAPTER_CLEAR_EXP = 600;

function tournamentEntry(g, chapter) {
  const entry = g.tournamentXp[chapter];
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) g.tournamentXp[chapter] = {};
  return g.tournamentXp[chapter];
}

/** 第5章の入場確定時に出場分と章クリアの基本分を先渡しし、決戦準備分を加える。順位・交流の広さは後で精算。 */
export function awardFinalPreparationExp() {
  if (!levelGrowth() || state?.chapter !== 5 || state.phase !== "tournament" || state.flags?._ch5?.part !== "match") return 0;
  const g = ensureGrowth();
  if (g.cleared.includes(5)) return 0;
  const entry = tournamentEntry(g, 5);
  if (entry.entered || entry.prepared || entry.rankBase) return 0;
  entry.entered = true;
  entry.prepared = true;
  return gainExp(TOURNAMENT_ENTRY_EXP + CHAPTER_CLEAR_EXP + 400, { key: "final_preparation", tag: "決戦準備" });
}

/** 大会参加は一度、順位の報酬は最高記録との差分だけ。 */
export function awardTournamentExp(rank, craft) {
  if (!growthEnabled() || !state || !Number.isInteger(rank) || rank < 1) return 0;
  const g = ensureGrowth(), chapter = state.chapter;
  const entry = tournamentEntry(g, chapter);
  let got = 0;
  if (entry.entered !== true) {
    entry.entered = true;
    got += gainExp(TOURNAMENT_ENTRY_EXP, { key: "tournament", tag: "大会出場" });
  }
  const base = [200, 120, 80][rank - 1] || 40;
  const previous = [40, 80, 120, 200].includes(entry.rankBase) ? entry.rankBase : 0;
  if (base > previous) {
    entry.rankBase = base;
    got += gainExp(base - previous, { key: "tournament", tag: `${rank}位` });
  }
  if (levelSystem()) return got;
  if (entry.gifted !== true && !craft?.failed && craft?.pullDone && craft?.careHistory?.length === careRounds(craft)) {
    const stages = [
      ...craft.careHistory.map(care => ["body", care?.score]),
      ["sense", craft.heat?.score], ["sense", craft.steam?.score],
      ["wisdom", craft.holes?.skipped ? null : craft.holes?.score], ["wisdom", craft.stats?.craftQuality],
    ].filter(([, score]) => Number.isFinite(score));
    if (stages.length) {
      const top = Math.max(...stages.map(([, score]) => score));
      const colors = [...new Set(stages.filter(([, score]) => score === top).map(([color]) => color))];
      const color = colors.reduce((best, key) => boardFill(g, key) < boardFill(g, best) ? key : best);
      entry.gifted = true;
      const parts = giveFlexibleColor(g, color, COLORED_GIFT);
      if (parts.length) announceGift({ label: "大会の学び", parts });
    }
  }
  // 優勝のご褒美（SBD110）: その章で初めて1位になった時に火種。再挑戦で優勝しても一度だけ
  if (rank === 1 && entry.winGift !== true) {
    entry.winGift = true;
    const bonus = giveColored(g, "any", WIN_HIDANE);
    if (bonus.n > 0) announceGift({ label: "大会で優勝", parts: [bonus] });
  }
  return got;
}

/** X10/X11。物語が章を閉じる同期的な確定地点で呼ぶ。初回だけ内訳を経験値チップへ渡す。 */
export function awardChapterClearExp() {
  if (!growthEnabled() || !state) return 0;
  const g = ensureGrowth(), chapter = state.chapter;
  if (g.cleared.includes(chapter)) return 0;
  g.cleared.push(chapter);
  const log = g.chapterLog[chapter] || {}, people = strings(log.people).length, places = strings(log.places).length;
  // 周回の上乗せは第1〜4章の初クリアだけ。決戦に入場済みの旧セーブでは先渡しがないので従来通り全額。
  const cycleBonus = levelSystem() && state.cycle > 1 && chapter < 5 ? 150 : 0;
  const prepaid = chapter === 5 && g.tournamentXp[5]?.prepared === true;
  return gainExp(prepaid ? 0 : CHAPTER_CLEAR_EXP + cycleBonus, { key: "chapter_clear", tag: "章クリア" })
    + gainExp(people * 25 + places * 15, { key: "chapter_breadth", tag: `広さ ${people}人・${places}種類` });
}

/** 好感度・恋人の絆の段が上がった（X4）。段ごとに +30。♥5になった人からは、その人の色の火種（2.7） */
export function awardAffinityStepExp(id, steps) {
  if (!(steps > 0)) return 0;
  const got = gainExp(EXP.affinityStep * steps, { key: id, tag: "仲が深まった" });
  giftAtMaxHeart(id);
  return got;
}

/** ♥5になった人から、その人のタイプの色の火1つと火種1つ（1.5・2.7・SBD109）。全周回を通じて1人1回。戻り値=渡した内訳 */
export function giftAtMaxHeart(id) {
  if (levelSystem()) return null;
  const color = CHAR_TYPE[id];
  if (!growthEnabled() || !state || !color || affinityLevel(id) < 5) return null;
  const g = ensureGrowth();
  if (g.gifted[id] || g.giftedAll[id]) return null;
  g.gifted[id] = true;
  g.giftedAll[id] = true;
  const parts = giveSet(g, { [color]: KEY_GIFT.color, any: KEY_GIFT.any });
  if (parts.length) announceGift({ who: id, parts });
  return parts;
}

/**
 * アワードの報酬の火種（core/award-rewards.js・#4619）。set は { any, body, sense, wisdom } の数。
 * 色は配布上限まで、超えた分は火種（ほかのご褒美と同じ giveSet）。戻り値=渡した内訳。盤が無効なら何も渡さない。
 */
export function giveRewardFire(set, label) {
  if (levelSystem() || !growthEnabled() || !state) return [];
  const g = ensureGrowth();
  const parts = giveSet(g, set);
  if (parts.length) announceGift({ label, parts });
  return parts;
}

/** ご褒美の火種が届いたことを、その場の短い演出で知らせる（火種そのものは渡し済み。操作は止めない） */
function announceGift(gift) {
  emit("hud");
  emit("hidane-gift", { who: gift.who || null, label: gift.label || "", parts: gift.parts.map((part) => ({ ...part })) });
}

/** 色は配布上限まで。超過した分も火種として受け取れる。 */
function giveSet(g, set) {
  const parts = [];
  const add = ({ kind, n }) => {
    if (n <= 0) return;
    const same = parts.find((p) => p.kind === kind);
    if (same) same.n += n; else parts.push({ kind, n });
  };
  for (const [kind, n] of Object.entries(set)) {
    const color = kind !== "any" ? Math.min(n, Math.max(0, COLOR_LIMIT - g.colorIssued[kind]), colorRoom(g)) : 0;
    if (color > 0) {
      const gift = giveColored(g, kind, color);
      g.colorIssued[kind] += gift.n;
      add(gift);
    }
    if (n > color) add(giveColored(g, "any", n - color));
  }
  return parts;
}

/** 色を選べる報酬は、希望色の枠が埋まったら配布の少ない色へ回す。 */
function giveFlexibleColor(g, preferred, n) {
  const colors = [preferred, ...BOARD_KEYS.filter((k) => k !== preferred)
    .sort((a, b) => g.colorIssued[a] - g.colorIssued[b])];
  const gift = {};
  let room = colorRoom(g);
  for (const kind of colors) {
    const count = Math.max(0, Math.min(n, COLOR_LIMIT - g.colorIssued[kind], room));
    if (!count) continue;
    gift[kind] = count;
    n -= count; room -= count;
    if (!n) break;
  }
  return giveSet(g, { ...gift, any: n });
}

/** てつこの、なかよしの満タン（肉球5つ。minigames/tetsuko-model.js の JOY_MAX と同じ値。依存を増やさないため写す。テストで照合） */
export const TETSUKO_AFFECTION_FULL = 100;
const RANK_ORDER = ["D", "C", "B", "A", "S"];
// 斧投げのランクの境目（minigames/axe-challenges.js の RANKS と同じ。依存を増やさないため写す。テストで照合）
export const AXE_RANKS = [["S", 0.8], ["A", 0.62], ["B", 0.45], ["C", 0.25], ["D", 0]];
const rankOf = (total, max) => AXE_RANKS.find(([, min]) => (max > 0 ? total / max : 0) >= min)[0];
const atLeast = (rank, need) => RANK_ORDER.indexOf(rank) >= RANK_ORDER.indexOf(need);
/** 斧投げの自己ベストのランク（どのルールでも一番良いもの）。3投練習は数えない（練習は段の外・#4195 M-35） */
function bestAxeRank(s) {
  let best = null;
  for (const [mode, record] of Object.entries(s.flags?._axe_bar_records || {})) {
    if (mode === "practice") continue;
    const b = record?.best;
    if (!b || !(b.maximum > 0)) continue;
    const rank = rankOf(b.total, b.maximum);
    if (!best || atLeast(rank, best)) best = rank;
  }
  return best;
}
function playRewardMet(reward, s) {
  if (reward.master) return masteryRecord(s, reward.game).done;
  if (reward.tier) return tierCleared(s, reward.game, reward.tier);
  // affection: true は満タン（肉球5つ）、数値はその値（肉球3つ＝60）
  if (reward.game === "tetsuko" && reward.affection)
    return Number(s.flags?._tetsuko_time?.affection) >= (reward.affection === true ? TETSUKO_AFFECTION_FULL : reward.affection);
  if (reward.game === "axe") { const rank = bestAxeRank(s); return !!rank && atLeast(rank, reward.rank); }
  if (reward.game === "trpg" && reward.scenario) return !!s.trpg?.cleared?.[reward.scenario];
  if (reward.game === "trpg") {
    const cleared = Object.values(s.trpg?.cleared || {});
    if (reward.stars) return cleared.some((c) => (c?.stars || 0) >= reward.stars);
    return cleared.length >= reward.clears;
  }
  if (reward.game === "dj") { const rank = s.dj?.bestRank; return typeof rank === "string" && atLeast(rank, reward.rank); }
  if (reward.game === "camel") { const plays = s.flags?._ch4_camel?.plays; return Number.isInteger(plays) && plays >= (reward.clears || 1); }
  if (reward.game === "desert") { const rank = s.desert?.bestRank; return typeof rank === "string" && atLeast(rank, reward.rank); }
  return false;
}

// 通常くじは各店のB賞で一度だけ。ラストワン賞の記録（kuji:）とは別に、周回をまたいで保持する。
export function firstBOffer(grade) {
  if (!grade?.id || grade.limited || !state || !growthEnabled()) return null;
  const key = `kujiB:${grade.id}`;
  const g = state.growth;
  const xp = (g?.level ?? 1) < MAX_LEVEL ? (levelSystem() ? 40 : 20) : 0;
  const fire = !levelSystem() && (g?.earned ?? 0) < BOARD_TOTAL ? 1 : 0;
  return { key, received: !!g?.rewards?.[key], xp, fire };
}

/** 抽選の札で実際の獲得量をまとめて知らせる。箱の進行と同じタイミングで保存する。 */
export function claimFirstB(grade) {
  const offer = firstBOffer(grade);
  if (!offer || offer.received || (!offer.xp && !offer.fire)) return null;
  const g = ensureGrowth();
  g.rewards[offer.key] = true;
  const fire = giveColored(g, "any", offer.fire).n;
  const xp = gainExp(offer.xp, { key: "kuji_b", chapterScaled: true, silent: true });
  if (!xp && fire) emit("hud");
  return xp || fire ? { xp, fire } : null;
}

/**
 * 遊びの初回報酬と、くじのラストワン賞の火種を受け取る。レベル制では遊びの分だけ経験値にする。
 * 旧盤は parts に火種、レベル制は xp に上限までの実際の獲得量を返す。
 */
export function claimPlayRewards(g, s = state) {
  syncPlayMastery(s);
  syncPlayTiers(s);
  const out = [];
  for (const reward of PLAY_REWARDS) {
    if (g.rewards[reward.id] || !playRewardMet(reward, s)) continue;
    g.rewards[reward.id] = true;
    if (levelSystem()) {
      // 最後の本と肉球5つは上級と同額。序盤の遊びも精算開始時のLvで評価する。
      const final = reward.tier === "hard" || reward.scenario || reward.affection === true;
      const base = final ? 120 : reward.master ? 90 : 60;
      // Lv.1から1レベルごとに基本値の1.25%を加算（Lv.41で1.5倍）。章倍率は掛けず、補正後に丸める。
      const leveled = base + base * (g.level - 1) / 80;
      const xp = creditExp(g, scaledExp(s, leveled, { chapterScaled: true }), "minigame");
      if (xp) out.push({ label: reward.label, xp, parts: [] });
    } else {
      out.push({ label: reward.label, parts: giveSet(g, reward.gift) });
    }
  }
  for (const [grade, box] of Object.entries(s.kuji || {})) {
    // 第5章の限定台くじ（KJ05）は引き切っても火種を付けない。運とお金で盤を伸ばさない（#2455）
    if (KUJI_LIMITED_GRADES.includes(grade)) continue;
    if (!box || !Array.isArray(box.order) || box.drawn < box.order.length || box.emptyDay == null) continue;
    // 旧セーブでどれかの箱から受け取っていれば、全周回で受け取り済み。
    if (Object.keys(g.rewards).some(key => key.startsWith("kuji:"))) break;
    const key = `kuji:${grade}:${s.chapter}:${box.emptyDay}`;
    if (levelSystem()) {
      g.rewards[key] = true;
      const xp = creditExp(g, scaledExp(s, 60, { chapterScaled: true }), "kuji_last");
      if (xp) out.push({ label: "くじのラストワン賞", grade, xp, parts: [] });
      break;
    }
    const low = BOARD_KEYS.reduce((best, k) => g.colorIssued[k] < g.colorIssued[best] ? k : best, BOARD_KEYS[0]);
    const parts = giveFlexibleColor(g, low, KUJI_LAST_ONE_GIFT);
    g.rewards[key] = true;
    out.push({ label: "くじのラストワン賞", grade, parts });
    break;
  }
  return out;
}

// ---------------------------------------------------------------- その場のレベルアップ（SBD122。前は「寝る時の精算」6.3）

/** 盤の伸び（灯した能力のマスの割合）。規則の growth-board.js と同じ数え方を、循環させずに持つ（段は SBD63 でなくした） */
function boardFill(g, board) {
  const prefix = BOARD_PREFIX[board];
  const n = g.nodes.filter((id) => id.startsWith(prefix) && /^\D\d+$/.test(id)).length;
  return Math.min(STAT_SQUARES[board], n) / STAT_SQUARES[board];
}

/** 節目の色: 前の節目から一番火種を灯した盤。同数なら伸びの少ない盤（1.5） */
export function milestoneSystem(g = ensureGrowth()) {
  return BOARD_KEYS.reduce((best, k) => {
    const a = g.litSince[k] || 0, b = g.litSince[best] || 0;
    return a > b || (a === b && boardFill(g, k) < boardFill(g, best)) ? k : best;
  }, BOARD_KEYS[0]);
}

/** 達成報酬を含めた経験値で、飛び級も一括精算する。短い通知だけを出し、進行は止めない。 */
function applyLevels(g, s = state) {
  const bonuses = levelSystem() ? claimPlayRewards(g, s) : null;
  const from = g.level;
  let to = levelForExp(g.xp);
  const parts = [];
  const note = (kind, n) => { const same = parts.find((p) => p.kind === kind); if (same) same.n += n; else parts.push({ kind, n }); };
  let milestone = false;
  for (let level = from + 1; level <= to; level++) {
    if (levelSystem() && g.legacySkills?.length && g.legacySkills.includes(skillIdAt(level)) && level < MAX_LEVEL) {
      // 先取りした技の重複報酬も同じレベル判定の中で精算する。再ロード時は通過済み。
      creditExp(g, REVIEW_EXP, "review");
      to = levelForExp(g.xp);
    }
    if (!levelSystem()) {
      const n = Math.min(hidaneForLevel(level), BOARD_TOTAL - g.earned);
      if (n > 0) { g.hidane.any += n; g.earned += n; note("any", n); }
    }
    if (isMilestone(level) && !g.milestones.includes(level)) {
      g.milestones.push(level);
      milestone = true;
      if (levelSystem()) continue;
      for (const { kind, n } of giveFlexibleColor(g, milestoneSystem(g), KEY_GIFT.color)) note(kind, n);
      g.litSince = Object.fromEntries(BOARD_KEYS.map((k) => [k, 0]));
      const white = giveColored(g, "any", KEY_GIFT.any);
      if (white.n > 0) note("any", white.n);
    }
  }
  const claimed = bonuses ?? claimPlayRewards(g, s).filter((x) => x.parts.length);
  if (!levelSystem()) foldFullBoards(g);
  g.level = to;
  g.settledXp = g.xp;
  // EXPが一度に複数レベル分入っても、その場で全ての効果・解放フラグを反映する。
  if (levelSystem() && to > from) syncSkills(g, s);
  if (to > from || claimed.length) emit("hud");
  // capped: 盤の全部のぶんを受け取り終えていて、火種が増えないレベルアップ（SBD105。理由を黙らせない）
  if (to > from) emit("level-up", { from, to, parts: parts.map((part) => ({ ...part })), milestone, capped: !parts.length && g.earned >= BOARD_TOTAL, boardFull: boardAllLit(g) });
  const games = bonuses?.filter(b => !b.grade);
  if (games?.length) {
    const xp = games.reduce((total, bonus) => total + bonus.xp, 0);
    const name = games.length === 1 ? games[0].label : `ミニゲームで${games.length}件達成`;
    emit("vertical-reward", { kind: "minigame", name, xp, text: games.map(b => b.label).join("、") });
  }
  if (!bonuses) for (const gift of claimed) announceGift(gift);
  return { from, to, parts, milestone, claimed };
}

/**
 * たまっている分をいま精算する（寝る前・章の区切り・前の保存を読んだ直後・遊びのご褒美の受け取り）。
 * ふだんは経験値が届いたその場で済んでいるので、何も起きない（from＝to）。
 * 戻り値={ from, to, parts, milestone, claimed, boardFull }（盤が無効なら null）
 */
export function settleGrowth() {
  if (!growthEnabled() || !state) return null;
  const g = ensureGrowth();
  // 無料LIME・物語（強制イベント）で♥5になった場合も、未受領の♥5の贈り物をここで回収する。EXPは付けない。
  // gifted / giftedAll で管理し、周回をまたいでも同じ相手の♥5の贈り物は二重に渡さない。
  if (!levelSystem()) for (const id of Object.keys(CHAR_TYPE)) giftAtMaxHeart(id);
  return { ...applyLevels(g), boardFull: boardAllLit(g) };
}

/**
 * 寝る直前の区切り。寝る前のレベルアップ演出は無い（SBD108）。レベルと火種は経験値が届いたその場で入っている（SBD122）。
 * ここでは、前の保存に残っていた分と遊びのご褒美・くじの火種を拾い、今日の覚えを空にして保存する。
 * evePlace（大会前夜）があれば、火種が残っている時だけ内省の場面で盤を開く（2.8・#1690）。
 * 戻り値=settleGrowth の結果（この時に上がった分。ふつうは from＝to）
 */
export async function presentNight({ evePlace = null } = {}) {
  if (!growthEnabled()) return null;
  const owner = state;
  // 進行と一緒に先に保存する。内省の途中のLOADでも火種を失わず、別ownerを触らない。
  const result = settleGrowth();
  ensureGrowth().today = newDay();
  save();
  if (!levelSystem() && evePlace && state === owner) {
    const { eveReflection } = await import("../daily/reflection.js");
    if (state === owner) await eveReflection(evePlace);
  }
  return state === owner ? result : null;
}

/** 地元の観音堂の入口。DAY3の案内と、自由行動での参拝に使う。 */
export async function reflectAtSpot(spotId, options) {
  if (spotId !== "kannon" || !growthEnabled() || !state) return false;
  const owner = state;
  const { visitKannondo } = await import("../daily/reflection.js");
  return state === owner && visitKannondo(options);
}

/**
 * 盤の画面を開き、閉じるまで待つ。大会の当日は開かない。
 * 内省の場所と地図のメニューから灯せる。場所の指定がない時は閲覧のみ。
 */
export async function openGrowthBoard({ place = null, board = null, onExit = null } = {}) {
  if (levelSystem() || !growthEnabled() || !state || state.phase === "tournament") return null;
  const owner = state;
  const { openBoard } = await import("../daily/growth-board-screen.js");
  if (state !== owner || !growthEnabled()) return null;
  return openBoard({ place, board, onExit });
}

// ---------------------------------------------------------------- ゲージ（6.1a）

/** 今のレベルの区間での割合。settled=濃い金（精算済み）、now=薄い金（今日の分まで）。 */
export function gaugeAt(level, settledXp, xp) {
  if (level >= MAX_LEVEL) return { level, settled: 1, now: 1, left: 0, pending: 0, overflow: 0, max: true, nextMilestone: false };
  const base = totalExpFor(level), need = expToNext(level), next = base + need;
  const ratio = (v) => Math.min(1, Math.max(0, (v - base) / need));
  return {
    level, settled: ratio(settledXp), now: ratio(xp),
    left: Math.max(0, next - xp),
    pending: levelForExp(xp) - level,
    overflow: Math.max(0, xp - next),
    max: false,
    nextMilestone: !levelSystem() && MILESTONE_LEVELS.includes(level + 1),
  };
}
export function gaugeInfo(g = state?.growth) {
  if (!g) return null;
  return gaugeAt(g.level, g.settledXp, g.xp);
}

// 自由行動の確定（paidAction）と好感度の段から呼ばれる入口を登録する。
setExpHooks({ enabled: growthEnabled, levelGrowth, hold: holdExpChip, action: awardActionExp, recipe: awardRecipeExp, scene: awardSceneExp, affinity: awardAffinityStepExp, perks: growthPerks, bodyStamina: bodyStaminaBonuses,
  maxHeart: () => { if (levelSystem() && growthEnabled()) ensureGrowth(); },
  skill: growthSkill,
  committed: s => { if (!levelSystem() && s.growth?.respec) { syncRespecOpportunity(s.growth, s); closeRespecOpportunity(s.growth); } },
  sleepMultiplier: s => (growthSkill(s, "K03") ? 1 + SKILL_TUNING.sleep : 1)
    * (growthLesson(s, "M-S3") && s.flags?._home_lavender_sleep === `${s.chapter || 1}:${s.day}` ? 1 + LESSON_TUNING.lavenderSleep : 1) });
masteryHooks.multiplier = s => (1 + (growthPerks(s)?.tongue || 0) / 100)
  * (growthSkill(s, "K09") ? 1 + SKILL_TUNING.mastery : 1);
masteryHooks.blend = s => levelGrowth() ? { note: growthSkill(s, "K24"), inherit: growthSkill(s, "K09") } : null;

// ロード直後、HUDや次の行動より先に習得済みの技をそろえる。
function restoreLevelProgress(owner) {
  if (!levelGrowth() || !owner) return;
  // 新規開始では最初の獲得まで記録を作らない。旧保存は交流だけが残っている場合も復元する。
  if (owner.growth || owner.lovers?.length ||
      Object.values(owner.affinity || {}).some(pts => pts >= AFFINITY_RANK_PTS[5])) ensureGrowth(owner);
}
on("state-replaced", () => restoreLevelProgress(state));
on("prepare-save", owner => {
  // 日常保存では成長記録のない場合だけ補い、獲得途中の経験値や技に触れない。
  if (owner !== state || !owner.growth) restoreLevelProgress(owner);
});

// 確定した遊びの認定をその場で精算。上限後も称号は通知し、架空の+1は出さない。
on("play-mastery", ({ state: owner, game, newly }) => {
  if (owner !== state) return;
  settleGrowth();
  // 斧投げは店の参加券の下に、段の解放と一緒に認定・進捗を残す。
  if (game === "axe") return;
  emit("notice", { text: newly ? `認定：${PLAY_MASTERY[game].title}` : masteryLine(owner, game) });
});

// ラクダの初完走・TRPGの最終本など、認定の進み具合が変わらない結果も確定時に拾う。
on("play-result", ({ state: owner }) => {
  if (levelSystem() && owner === state) settleGrowth();
});

// てつこの、なかよしが火種の節目（肉球3つ・5つ）に届いた（#3779。tetsuko-time.js の確定が、節目ごとに一度だけ知らせる）。その場で精算する。
on("tetsuko-hearts", ({ state: owner }) => {
  if (owner !== state) return;
  settleGrowth();
});

// ミニゲームの段を初めてクリアした（#3779）。上級なら火種をその場で精算する。下の段の一言は各ゲームの結果の画面が出す。
on("play-tier", ({ state: owner, game, newlyHard }) => {
  if (owner !== state || !newlyHard) return;
  settleGrowth();
  emit("notice", { text: `${TIER_GAMES[game]?.title || ""} ${TIER_LABEL.hard}クリア` });
});
