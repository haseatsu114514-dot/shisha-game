// 心得の盤の規則（SPEC 第2版 2.2〜2.6・3.1・1.9）。データは core/growth-board-data.js、画面は daily/growth-board-screen.js。
// GROWTH_BOARDの裏。通常マスの効果はgrowth-effects.jsが読み、旧statsは保存互換用に保持する。
import { state } from "./state.js";
import { affinityLevel } from "./stats.js";
import { ensureGrowth, HIDANE_KEYS, noteLit, BOARD_TOTAL } from "./growth.js";
import {
  BOARD_KEYS, BOARD_JA, BOARD_PREFIX, STAT_SQUARES, BOARD_SHAPES,
  SKILLS, LESSONS, SQUARE_PERKS, PERK_TIERS, GATE_TIER, FEATURES, NOTABLES, OVERLAPS,
} from "./growth-board-data.js";

export * from "./growth-board-data.js";

import { HUB, LAYOUTS, NODES, NODE_BY_ID, BOARD_TOTAL_COST, boardNodes, isCoreStat } from "./growth-board-layout.js";
import { perkMultiplier, boardPerks } from "./growth-effects.js";
export { HUB, LAYOUTS, NODES, NODE_BY_ID, BOARD_TOTAL_COST, boardNodes };

const fmtNum = (v) => String(Math.round(v * 10) / 10);
/** 普通のマスの恩恵（SBD59・SBD62）。能力のマスでなければ null。強さは帯の倍率（近く×2・中ほど×2.5・台座の先×3） */
export function perkOf(node) {
  if (node?.kind !== "stat" && !(node?.kind === "gate" && node.perk)) return null;
  const def = SQUARE_PERKS[node.board];
  const perk = def.perks[node.perk] || def.base;
  // 色の台座は台座の能力（SBD89）
  const tier = node.kind === "gate" ? GATE_TIER : PERK_TIERS[node.band] || PERK_TIERS[1];
  const notable = node.notable ? NOTABLES[node.notable] : null;
  const mult = perkMultiplier(node);
  const fill = (text) => text.replace(/\{([\d.]+)\}/g, (_, v) => fmtNum(Number(v) * mult));
  // short: 縦の盤の札に出す一行（注のかっこを外した形。無い恩恵は text と同じ。SBD166）
  return { ...perk, tier: node.kind === "gate" ? "gate" : node.band, tierName: tier.name, notable, text: fill(perk.text), short: fill(perk.short || perk.text) };
}

// 盤の言葉は少なく（2026-12-04 オーナー「台座とか極みとかはいらない」「授業って言葉も使わず」SBD163）:
// 関門は「色のマス」、人のマス（旧 授業）はスキルとして呼ぶ。
export const nodeLabel = (node) => node.kind === "stat"
  ? `${BOARD_JA[node.board]}のマス` : node.kind === "gate" ? `${BOARD_JA[node.board]}の色のマス` : `スキル「${node.name}」`;

// ---------------------------------------------------------------- 規則（2.3）

/**
 * 物語の進み（第N章で第N輪。周回の引き継ぎは growth.ringsOpen）。
 * 2026-12-04 オーナー「好きに育成できるように章でのロックは外したり」（SBD159）: 盤のマス（能力のマス・色のマス・スキル）は
 * 章で閉じない。道と火種さえあれば第1章からどこでも灯せる。これを読むのは授業だけ（その人に会う章まで中身を伏せる。lessonKnown）。
 */
export function ringsOpen(s = state) {
  return Math.min(5, Math.max(1, Number(s?.chapter) || 1, Number(s?.growth?.ringsOpen) || 1));
}

/** 灯した能力のマスの数。追加マスの K20 は恩恵には加える。 */
export const statTotal = board => STAT_SQUARES[board];
export const statCount = (board, unlocked) => boardNodes(board).filter(n => isCoreStat(n) && unlocked.has(n.id)).length;
/** 盤の伸び（SBD63「段の概念は無くす。盤の伸びをステータスグラフに」）: 灯した能力のマスの割合 0〜1 */
export const statRatio = (board, unlocked) => statCount(board, unlocked) / statTotal(board);

/** 恩恵ごとの合計（盤の右のパネルの横棒）。[{ key, glyph, name, text（数字なしの説明文）, sum, max }]。合計は sum/max をゲージで見せる */
export function perkTotals(board, unlocked) {
  const def = SQUARE_PERKS[board], nodes = boardNodes(board);
  const total = boardPerks(nodes.filter(n => unlocked.has(n.id)).map(n => n.id));
  const maximum = boardPerks(nodes.map(n => n.id));
  return Object.entries(def.perks).map(([key, perk]) => ({ key, glyph: perk.glyph, name: perk.name,
    text: perk.text, sum: total[key], max: maximum[key] }));
}

/** ✦のマスで開いた「できること」（その盤の分。灯したかどうかつき） */
export const featuresOf = (board, unlocked) => boardNodes(board).filter((n) => n.feature)
  .map((n) => ({ ...FEATURES[n.feature], key: n.feature, node: n.id, on: unlocked.has(n.id) }));

/**
 * 灯しても上積みが無い時の一文（#1801 U2・OVERLAPS）。node と同じ効果のマスが灯してあれば返す。無ければ null。
 * 灯した後の node 自身には出さない。g は確定した盤、unlocked は灯した＋組み直しの下書き（replay の結果）。
 */
export function overlapNote(node, g, unlocked) {
  if (!node || g.nodes.includes(node.id)) return null;
  const label = (key) => FEATURES[key] ? `✦「${FEATURES[key].name}」` : `「${NODE_BY_ID[key]?.name || key}」`;
  for (const o of OVERLAPS) {
    if (o.node !== node.id && o.node !== node.feature) continue;
    const by = NODES.filter((n) => n.id === o.by || n.feature === o.by);
    const have = by.some((n) => g.nodes.includes(n.id) || unlocked.has(n.id)) ? "習得済み" : null;
    if (!have) continue;
    return o.only ? `${o.only}では、${have}の${label(o.by)}と同じ効果。重ねても増えない`
      : `同じ効果の${label(o.by)}を${have}。重ねても増えない`;
  }
  return null;
}

/** その盤の能力のマスが全部灯っているか */
export const statsFilled = (board, unlocked) => boardNodes(board).every((n) => !isCoreStat(n) || unlocked.has(n.id));

/** 線でつながった隣が灯っている（か、紋の隣） */
function lessonReconnected(id, unlocked) {
  const seen = new Set(), queue = [id];
  while (queue.length) {
    const next = queue.shift();
    if (next === HUB) return true;
    if (seen.has(next) || !unlocked.has(next)) continue;
    seen.add(next);
    queue.push(...(NODE_BY_ID[next]?.links || []));
  }
  return false;
}
export const connected = (node, unlocked) => node.links.some(id =>
  id === HUB || unlocked.has(id) && (NODE_BY_ID[id]?.kind !== "lesson" || lessonReconnected(id, unlocked)));

/** 授業の相手に会っているか（スミさんは最初から） */
export function hasMet(who, s = state) {
  if (who === "sumi") return true;
  return !!(s?.met?.[who] || s?.flags?.[`_met_${who}`] || (s?.affinity?.[who] || 0) > 0 || (s?.story?.[who] || 0) > 0);
}
const heartOf = (who, s) => s === state ? affinityLevel(who) : 0;

/**
 * 授業の中身（誰の・何の授業か）が分かっているか（2026-10-30 オーナー「まだ辿り着いてない章のキャラの授業は隠しておきたい。
 * ただ先の内容も何があるかは見える。名前は？？？とか内容も伏せる」SBD67）。
 * 授業のマスはいつも盤に出る。分かるのは、その人に会っていて、授業の章まで物語が進んだ時（シェイクは正体が明かされてから）。
 * 一度灯したものは分かったまま。分からない間は「？」の札で、名前・顔・中身を伏せ、灯せない。
 */
export function lessonKnown(node, g, s = state) {
  const lesson = node.kind === "lesson" ? node : node.trail ? NODE_BY_ID[node.trail] : null;
  if (!lesson) return true;
  if (g?.nodes?.includes(node.id) || g?.nodes?.includes(lesson.id)) return true;
  if (lesson.clearReward) return chapterFiveCleared(s);
  if (lesson.revealFlag && !s?.flags?.[lesson.revealFlag]) return false;
  return hasMet(lesson.who, s) && lesson.ring <= ringsOpen(s);
}
/** 盤に出すか: 授業も含めて全部出す（中身を伏せるのは lessonKnown）。前の名前のまま残す */
export const lessonShown = () => true;

/** ライバルとの1対1バトルに勝ったか（勝負の本体が state.flags._battle_wins に書く。#5239 系） */
export const battleWon = (who, s = state) => !!who && s?.flags?._battle_wins?.[who] === true;
/** ライバルの人のマスか（解放は好感度でなく1対1の勝利。2026-12-13 オーナー決定） */
export const isRivalLesson = (node) => node?.kind === "lesson" && node.rival === true;

/** 旧版で太陽に勝って既に錠を開けた保存だけは、改めて♥5を求めない。記録・好感度は書き換えない。 */
export const lessonHeartNeed = (node, s = state) => node.id === "M-B6" && battleWon(node.who, s) ? 0 : node.need;

// 周回開始は真エンド到達後だけ。周回で面識・章の記録が消えてもクリア報酬は選べる。
const chapterFiveCleared = s => s?.flags?._ch5_cleared === true || s?.growth?.cleared?.includes(5) || s?.cycle > 1;

/** 授業の錠。開いていれば null、閉じていれば足りないものの内訳 */
export function lessonLock(node, unlocked, s = state) {
  if (node.kind !== "lesson") return null;
  if (node.clearReward) return chapterFiveCleared(s) ? null : { clearReward: true };
  if (isRivalLesson(node)) return battleWon(node.who, s) ? null : { battle: true, met: hasMet(node.who, s) };
  const need = lessonHeartNeed(node, s);
  const heart = need ? heartOf(node.who, s) : 0;
  const lack = { heart: !!need && heart < need, met: hasMet(node.who, s) };
  return lack.heart ? { ...lack, heartNow: heart } : null;
}

/**
 * 払い方（1.9。2026-12-11 オーナー「2も適応」SBD169）。払えなければ null。
 * - 白い火種は、ふつうのマス（能力のマス・スキル・人のマス）だけに使う。
 * - 色の火は、ひし形の色のマスだけに使う。その盤の色を先に、無ければほかの色でもよい（色が行き違っても詰まらない）。
 *   受け取りが上限に届いてもう色が来ない時（ctx.capped）だけ、白い火種1つでも色のマスを灯せる（総量は増やさない）。
 * 色の火は、まだ灯していない色のマスの数より多くは持たない（core/growth-color.js）ので、余って使えなくなることはない。
 */
/** このマスに今使える火の数（ふつうのマスは白い火種、色のマスはいちばん多い色の火） */
export function spendableHidane(node, hidane, ctx = {}) {
  if (!node.cost) return 0;
  if (node.kind !== "gate") return hidane.any || 0;
  return Math.max(...BOARD_KEYS.map((b) => hidane[b] || 0), ctx.capped ? hidane.any || 0 : 0);
}

export function paymentFor(node, hidane, ctx = {}) {
  if (!node.cost) return {};
  if (spendableHidane(node, hidane, ctx) < node.cost) return null;
  if (node.kind !== "gate") return { any: node.cost };
  const color = [node.board, ...BOARD_KEYS.filter((b) => b !== node.board)].find((b) => (hidane[b] || 0) >= node.cost);
  if (color) return { [color]: node.cost };
  return ctx.capped && (hidane.any || 0) >= node.cost ? { any: node.cost } : null;
}
/** 払い方の前提: 受け取りが上限に届いたか（届いた後だけ、白い火種でも色のマスを灯せる） */
export function payContext(g) {
  return { capped: (g.earned || 0) >= BOARD_TOTAL };
}
const spend = (hidane, pay) => { for (const [k, n] of Object.entries(pay)) hidane[k] -= n; };

/** そのマスが今の積み方で取れるか（火種は見ない。章では閉じない。SBD159） */
function reachable(node, unlocked, s, g) {
  return lessonKnown(node, g, s) && !lessonLock(node, unlocked, s) && connected(node, unlocked);
}

/**
 * 灯すマスの並びを順に積む（灯す前の確かめ・組み直しの下書き）。払えない・つながらない・錠が閉じたマスは外す。
 * 戻り値: { pending: [ids], unlocked: Set（灯した＋並び）, hidane: 残り, pays: id -> 払い方 }
 */
export function replay(g, pendingIds, s = state) {
  const unlocked = new Set(g.nodes);
  const hidane = Object.fromEntries(HIDANE_KEYS.map((k) => [k, g.hidane[k] || 0]));
  const kept = [], pays = {};
  let rest = pendingIds.filter((id) => NODE_BY_ID[id] && !unlocked.has(id));
  // 並びの順に関係なく、つながった順に積む（途中を外すと先が外れる）
  for (let progress = true; progress && rest.length;) {
    progress = false;
    for (const id of rest) {
      const node = NODE_BY_ID[id];
      if (!reachable(node, unlocked, s, g)) continue;
      const pay = paymentFor(node, hidane, payContext(g));
      if (!pay) continue;
      spend(hidane, pay);
      unlocked.add(id);
      kept.push(id);
      pays[id] = pay;
      progress = true;
    }
    rest = rest.filter((id) => !unlocked.has(id));
  }
  return { pending: kept, unlocked, hidane, pays, ctx: payContext(g) };
}

/**
 * マスの状態（6.2）: unlocked | pending（組み直しの下書きで灯したマス）| available | short | far（まだつながっていない）
 * | sealed（授業の錠。会っていない・その章まで来ていない・♥が足りない）。章で閉じる「locked」は SBD159 で無くした。
 */
export function nodeStatus(node, g, view, s = state) {
  if (g.nodes.includes(node.id)) return "unlocked";
  if (view.pending.includes(node.id)) return "pending";
  if (lessonLock(node, view.unlocked, s) || !lessonKnown(node, g, s)) return "sealed";
  if (!connected(node, view.unlocked)) return "far";
  return paymentFor(node, view.hidane, view.ctx) ? "available" : "short";
}

/**
 * マスを灯す（2026-12-11 オーナー「仮置きと決定はなくす」SBD168）。灯したその場で確定し、払った種類を記録する
 * （組み直しで同じ種類に戻すため）。つながらない・払えない・錠が閉じたマスは飛ばす。戻り値＝灯したマス。
 * 組み直しの下書き（growth-respec.js）は、組み直しを決めた時にここで灯し直す。
 */
export function lightNodes(ids, s = state) {
  const g = ensureGrowth(s);
  const view = replay(g, ids, s);
  for (const id of view.pending) {
    const node = NODE_BY_ID[id];
    g.nodes.push(id);
    g.paid[id] = view.pays[id];
    spend(g.hidane, view.pays[id]);
    noteLit(g, node.board, node.cost);
  }
  // 人のマスは灯したその場で身につく（相談は無い。SBD163）。習得とフラグ・機材は ensureGrowth の授業のそろえで入る
  if (view.pending.some((id) => NODE_BY_ID[id]?.kind === "lesson")) ensureGrowth(s);
  return view.pending.map((id) => NODE_BY_ID[id]);
}
/** 前の名前（組み直しの確定・古い検査が呼ぶ）。lightNodes と同じ */
export const commitPending = lightNodes;

// ---------------------------------------------------------------- 経路（近くのスキルの索引と、選んだマスへの道の表示に使う）

/** そのマスまでの一番安い道（灯した所は0、未解放はその火種）。錠は見ない。戻り値 { cost, path: 未解放のID（紋に近い順） } */
export function pathTo(id, unlocked) {
  const goal = NODE_BY_ID[id];
  if (!goal) return { cost: 0, path: [] };
  return pathsFrom(goal.board, unlocked)(id);
}

/**
 * 盤の全マスへの費用をまとめて引く（盤の「近くのスキル」の一覧用。1回の探索で全マス分。SBD104）。
 * 戻り値は id → { cost, path }。
 */
export const boardRoutes = (board, unlocked) => pathsFrom(board, unlocked);

/** 紋から盤全体への最短経路。探索結果はこの灯した集合でだけ使う。 */
function pathsFrom(board, unlocked) {
  const nodes = boardNodes(board);
  const dist = { [HUB]: 0 }, prev = {}, done = new Set(), queue = [HUB];
  const linksOf = (u) => u === HUB ? nodes.filter((n) => n.links.includes(HUB)).map((n) => n.id) : NODE_BY_ID[u].links;
  while (queue.length) {
    queue.sort((a, b) => dist[a] - dist[b]);
    const u = queue.shift();
    if (done.has(u)) continue;
    done.add(u);
    for (const v of linksOf(u)) {
      if (v === HUB) continue;
      const w = unlocked.has(v) ? 0 : NODE_BY_ID[v].cost;
      if (dist[u] + w < (dist[v] ?? Infinity)) { dist[v] = dist[u] + w; prev[v] = u; queue.push(v); }
    }
  }
  return (id) => {
    const path = [];
    for (let c = id; c && c !== HUB; c = prev[c]) if (!unlocked.has(c)) path.unshift(c);
    return { cost: dist[id] ?? 0, path };
  };
}

// ---------------------------------------------------------------- 集計

/** 章の範囲ごとの火種（灯した分／全部） */
export function ringFill(g, ring) {
  let got = 0, total = 0;
  for (const node of NODES) if (node.ring === ring) { total += node.cost; if (g.nodes.includes(node.id)) got += node.cost; }
  return { got, total };
}

/**
 * 今の盤でできることがあるか（内省に入れる・未使用の印の条件。REPORT R6）。
 * 火種で灯せるマスに加えて、火種いらずの授業が受けられる時も true（2026-10-30 オーナー
 * 「火種が隣接してる授業は章的に開放されてたら無料で受けられる」。#1801 引継ぎ A）。
 */
export function hasUsableHidane(g, s = state) {
  const view = replay(g, [], s);
  return NODES.some((node) => nodeStatus(node, g, view, s) === "available");
}

/** その盤で今取れるマスの数（札の印） */
export function availableCount(board, g, view, s = state) {
  return boardNodes(board).filter((n) => nodeStatus(n, g, view, s) === "available").length;
}
