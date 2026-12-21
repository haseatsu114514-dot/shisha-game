// 大会の生放送レイヤー（旧版 #24/#20/#26・N4）。本番（tournament）のときだけ出る。
// ・ニコ動風コメント: 工程の出来に観客が反応して右から左へ流れる
//   汎用プールは工程に合う系統だけを混ぜる（蒸らし=nicoCalm / 他の工程=nicoTech / 共通=nico）。
//   色は白が基本で、赤文字はたまに出るだけ（多色着色はしない）。
//   perfect・great では赤文字・大文字の特別コメント（nicoSpecial）が1本、中央に止まる。
// ・ライバルバトル（一台勝負）には配信もコメントも付けない。
// ・出来栄えは観客の反応とココタンの実況で伝える
// ・MC の前振りは固定の人物欄へ。流れるコメントは工程の結果確認中だけ出す
// 文面は remake/data/broadcast.json。
import { el, pick, rand } from "../core/util.js";
import { DB } from "../core/data.js";
import { state } from "../core/state.js";
import { layers } from "../core/ui.js";
import { tickerSay, benchRoot } from "./session.js";

// 行は10本。ニコ動のように画面の上半分を埋めるほど流す（VCP18）。
const ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const STOP_ROW = 4;
// 通常画面と縦画面では行の高さが異なる。lh 非対応の環境では縦画面の行高を使う。
const LINE_HEIGHT = globalThis.CSS?.supports?.("top", "1lh") ? "1lh" : "1.1em";
let generation = 0;
const timers = new Set();
// 一台の間だけ抽選履歴を保持。表示の消去では忘れず、セーブには書き込まない。
const recentComments = new WeakMap();
function pickFresh(cs, pool, count) {
  const recent = recentComments.get(cs) || [];
  const available = [...new Set(pool)];
  const chosen = [];
  while (chosen.length < count && available.length) {
    let candidates = available.filter(text => !recent.includes(text));
    if (!candidates.length) {
      const oldest = Math.min(...available.map(text => recent.lastIndexOf(text)));
      candidates = available.filter(text => recent.lastIndexOf(text) === oldest);
    }
    const text = pick(candidates);
    chosen.push(text);
    available.splice(available.indexOf(text), 1);
    recent.push(text);
  }
  recentComments.set(cs, recent.slice(-64)); // 1回の結果で10本流すので、5回ぶん覚える（VCP18）
  return chosen;
}

// ライバルバトルは練習セッション（rehearsal）だが、将来大会モードで呼ばれる経路が
// できても配信を出さないよう、practiceKind でも明示的に止める。
const live = (cs) => cs?.mode === "tournament" && cs?.practiceKind !== "rival_battle";

/** 流れるコメントの帯を、作業台の上に用意する（作業台が作り直されても付け直す） */
function ensure(cs) {
  const b = benchRoot(cs);
  if (!b) return null;
  let lane = b.querySelector(".bc-lane");
  if (!lane) b.append((lane = el("div.bc-lane", { "aria-hidden": "true" })));
  return { lane };
}

// 赤文字コメントの出現率。通常コメントは白が基本で、赤は「たまに出る」程度に留める
// （中央に止まる特別コメント nicoSpecial とは別枠）。
const RED_RATE = 0.05;

/** コメントを1本流す（右→左）。stop=true は赤文字・大文字で中央まで来て止まる特別コメント */
export function comment(cs, text, { cls = "", row = null, tone = "", big = false, stop = false, reserveStop = false } = {}) {
  if (!live(cs)) return;
  const b = ensure(cs);
  if (!b) return;
  const occupied = new Set([...b.lane.children].map(node => Number(node.dataset.row)));
  if (reserveStop) occupied.add(STOP_ROW); // 550ms 後の停止文字が最下段へ押し出されないようにする
  const free = ROWS.filter(r => !occupied.has(r));
  if (!free.length) return;
  const preferred = stop ? STOP_ROW : row == null ? null : row % ROWS.length;
  const r = free.includes(preferred) ? preferred : pick(free);
  // 停止文字だけ高さを2行分に。小さい縦画面でも最下段の大文字は帯の内側に収める。
  const y = stop || reserveStop
    ? 0.5 + (r > STOP_ROW ? r + 1 : r) * 100 / (ROWS.length + 1)
    : 2 + r * 9.6;
  const top = `min(${y + rand(-0.25, 0.25)}%, 100% - ${LINE_HEIGHT} - 2px)`;
  const dur = stop ? 3.8 : 4; // 文字の先頭が右端に入ってから末尾が左端を抜けるまで（秒）。stop は中央で止まって消えるまでの秒数。
  const classes = ["nico", cls, tone, big ? "big" : "", stop ? "special" : ""].filter(Boolean).join(".");
  const c = el(`div.${classes}`, { text, dataset: { row: r }, style: { top, animationDuration: `${dur}s` } });
  b.lane.append(c);
  c.addEventListener("animationend", () => c.remove(), { once: true });
  defer(cs, () => c.remove(), dur * 1000 + 250);
}

function defer(cs, fn, delay) {
  const owner = benchRoot(cs), token = generation;
  if (!owner) return;
  const timer = setTimeout(() => {
    timers.delete(timer);
    if (token === generation && benchRoot(cs) === owner) fn();
  }, delay);
  timers.add(timer);
}

/** 章別の文面節（broadcast.json の chapter1〜5）。無い章は null */
const chapterSection = (cs) => DB.broadcast?.[`chapter${cs?.chapter}`] || null;

/** 反応プールは共通分へ章別の追加分をマージする（章の空気だけ少し変える）。
 *  工程が分かる場合は、その工程に合う系統も混ぜる: 蒸らし（待つ工程）は nicoCalm、
 *  それ以外の手作業の工程は nicoTech。工程が分からない呼び出し（burst/judge）では
 *  系統を混ぜず、全工程共通の歓声だけに絞る（状態と矛盾するコメントを出さない）。 */
const familyOf = (step) => (step === "steam" ? "nicoCalm" : "nicoTech");
const nicoPool = (cs, kind, step = null) => {
  const pool = [
    ...(DB.broadcast?.nico?.[kind] || []),
    ...(chapterSection(cs)?.nico?.[kind] || []),
  ];
  if (step) {
    const fam = familyOf(step);
    pool.push(...(DB.broadcast?.[fam]?.[kind] || []), ...(chapterSection(cs)?.[fam]?.[kind] || []));
  }
  return pool;
};

/** 同じ種類のコメントを n 本、少しずつずらして流す */
export function burst(cs, kind, n = null) {
  const pool = kind === "rival"
    ? chapterSection(cs)?.rivalComments || DB.broadcast?.nico?.rival || []
    : nicoPool(cs, kind);
  if (!live(cs) || !pool.length) return;
  n = n ?? (kind === "perfect" ? 6 : 3);
  const cls = ["perfect", "miss", "rival"].includes(kind) ? kind : "";
  pickFresh(cs, pool, n).forEach((text, i) => defer(cs, () => comment(cs, text, { cls }), i * 420));
}

/** 点数（0〜100）→ 観客の反応の段階 */
export const judgeOf = (score) => (score >= 88 ? "perfect" : score >= 74 ? "great" : score >= 55 ? "good" : "miss");

/** 工程の出来を、観客のコメント・ココタンの実況へまとめて反映 */
export function judge(cs, result) {
  if (!live(cs)) return;
  burst(cs, result === "great" ? "perfect" : result);
  const lines = DB.broadcast?.ticker?.[result === "great" ? "perfect" : result];
  if (lines?.length) tickerSay(`ココタン「${pick(lines)}」`);
}

/** 工程の頭では固定のMC欄だけを更新。観客コメントは完了時に出す。 */
export function block(cs, step) {
  if (!live(cs)) return;
  clearComments();
  const bc = DB.broadcast || {};
  const plan = cs.chapter === 4 && step === "mix" ? { sakura: "桜", peach: "桃", tea: "茶" }[state.flags?._ch4_strategy] : null;
  if (plan) tickerSay(`ココタン「出発前に選んだ${plan}の方針で、配合に入ったァ！」`);
  else if (bc.mc?.[step]) tickerSay(`ココタン「${bc.mc[step]}」`);
}

/** 結果を確認している間だけ、その工程の出来への反応を流す。 */
export function completed(cs, step, score) {
  if (!live(cs)) return;
  clearComments();
  const kind = judgeOf(score);
  const genericKind = kind === "great" ? "perfect" : kind;
  const cls = genericKind;
  const shared = DB.broadcast?.completion?.[step]?.[kind] || [];
  const local = chapterSection(cs)?.completion?.[step]?.[kind] || [];
  const generic = nicoPool(cs, genericKind, step);
  // 先頭2本は工程への反応。残り8本のうち、特別コメントがあれば1本はそのために空ける。
  // 章別の一言があれば1本はそこから選び、章ごとの客席の空気を出す。
  // 以前の「【炭焼き】…」のような機械的な工程ラベルは付けない（コメント自体が工程に触れている）。
  const specific = local.length && shared.length
    ? [...pickFresh(cs, local, 1), ...pickFresh(cs, shared, 1)]
    : pickFresh(cs, [...shared, ...local], 2);
  const specials = DB.broadcast?.nicoSpecial || [];
  const headline = specials.length && (kind === "perfect" || (kind === "great" && rand(0, 1) < 0.5))
    ? pickFresh(cs, specials, 1)[0] : null;
  const lines = [...specific, ...pickFresh(cs, generic, headline ? 7 : 8)];
  let delay = 0;
  lines.forEach((text, i) => {
    // 色は白が基本。赤文字はごく低確率で混ぜ、大文字もたまに出す（miss の色は従来どおり固定）。
    const opts = { cls, reserveStop: !!headline };
    if (genericKind !== "miss") {
      if (rand(0, 1) < RED_RATE) opts.tone = "red";
      if (rand(0, 1) < 0.08) opts.big = true;
    }
    if (i === 0) comment(cs, text, opts);
    else {
      delay += rand(120, 300);
      defer(cs, () => comment(cs, text, opts), delay);
    }
  });
  if (headline) defer(cs, () => comment(cs, headline, { stop: true }), 550);
}

/** 結果発表の前に、流れているコメントを片付ける */
export function clearComments() {
  generation++;
  for (const timer of timers) clearTimeout(timer);
  timers.clear();
  layers.screen.querySelectorAll(".bc-lane").forEach((l) => l.replaceChildren());
}
