// 大会の中継グラフィック（第1章〜第3章共通）。
// 審査員ごとに色を決め、票の帯・持ち点の粒・凡例を同じ色でそろえる。
import { judgeDeductionReason } from "./feedback.js";
import { el } from "../core/util.js";
import { displayName } from "../core/data.js";
import { state } from "../core/state.js";
import { autoSkill } from "./common.js";

/** 審査員ごとの色と短い呼び名 */
export const JUDGE_LOOK = {
  samechan: { short: "サメちゃん", color: "#aabfff" },
  uezono: { short: "上園", color: "#ff8db4" },
  emil: { short: "エミル", color: "#8fb2ff" },
  dr_charcoal: { short: "博士", color: "#5fe2cf" },
  sensu: { short: "千須", color: "#f6c95e" },
};
export const JUDGE_BUDGET = 10;
export const VOTE_SCALE = 20; // 帯の全幅＝20点（2人分の満票）
export const voteScale = judges => judges.length >= 4 ? 30 : VOTE_SCALE;
const look = (judge) => JUDGE_LOOK[judge] || { short: displayName(judge, state), color: "#c9bcd8" };
/** table[judge][contestant] の合計 */
export const givenBy = (table, judge) => Object.values(table[judge] || {}).reduce((a, b) => a + b, 0);

/**
 * 審査員ごとに色分けした票の帯。どの審査員の点で伸びたかが一目で分かる。
 * @param judges 審査員idの並び（帯の左から）
 * @param upto   先頭から何人分を伸ばすか（残りは0幅で置き、あとで伸ばせる）
 */
export function voteStack(table, contestant, cls, judges, upto = judges.length) {
  const scale = voteScale(judges);
  return el(`i.${cls}.vote-stack`, { "aria-hidden": "true", style: { "--vote-tick": `${100 / scale}%` } }, judges.map((judge, k) => el("b", {
    dataset: { judge },
    style: { width: `${k < upto ? (table[judge]?.[contestant] || 0) / scale * 100 : 0}%`, "--c": look(judge).color },
  })));
}

/** 基礎票のメダルの縁の色（審査員の色と重ならない薄い藤色）。 */
export const BALLOT_BASE_COLOR = "#cfc4e6";

/** 票のメダル1枚（縦画面の投票の中継と集計の板）。color は縁の色（審査員の色）。 */
export const ballotCoin = (color, cls = "") => el(`i.ballot-coin${cls}`, { style: { "--c": color } });

/**
 * メダルの列の長さの基準（満点で列の端に届く枚数）。序盤は短く、出そろうほど伸び、首位が最後に端まで届く。
 * 投票の中継と、その後の集計の板・順位表（縦画面）で同じ値を使う。
 */
export const coinScale = (totals, judgeCount, budget = JUDGE_BUDGET) =>
  Math.max(Math.ceil((judgeCount * budget) / 2), ...totals, 1);

/**
 * 集計の板・順位表（縦画面）の得点の列。基礎票と審査員ごとのメダルを、投票の中継と同じ順・同じ色で並べる。
 * 票の帯（.vote-stack）の中に置き、縦画面の CSS だけが帯の代わりに見せる。
 */
export function coinPile(table, contestant, judges, base = {}) {
  const pile = el("span.ballot-pile", { "aria-hidden": "true" });
  for (let n = 0; n < (base[contestant] || 0); n++) pile.append(ballotCoin(BALLOT_BASE_COLOR));
  for (const judge of judges) {
    for (let n = 0; n < (table[judge]?.[contestant] || 0); n++) pile.append(ballotCoin(look(judge).color));
  }
  return pile;
}

/** 審査員の札の「投入 N ／ 残り M」。票が入る演出（tournament-show.js）でも同じ文を使う。 */
export const judgeLeftText = (used, waiting = false) =>
  waiting ? `${JUDGE_BUDGET}点を保留中` : used >= JUDGE_BUDGET ? `全${JUDGE_BUDGET}点 投入済み` : `投入 ${used} ／ 残り ${JUDGE_BUDGET - used}`;

/** 審査員の持ち点（10点を10粒で）。投入済みは点灯、held の審査員は保留中として鍵を付ける。 */
export function judgePanel(table, judges, { held = [], name = (j) => displayName(j, state), face = null, cls = "", craft = null, extra = null } = {}) {
  return el(`div.judge-panel${cls}`, { dataset: { test: "judge-panel" } }, judges.map((judge) => {
    const used = givenBy(table, judge), waiting = held.includes(judge);
    return el(`div.judge-chip${waiting ? ".held" : ""}`, { dataset: { judge, spent: String(used) }, style: { "--c": look(judge).color } }, [
      face ? face(judge) : null,
      el("span.judge-name", { text: name(judge) }),
      el("i.judge-pips", { "aria-hidden": "true" }, Array.from({ length: JUDGE_BUDGET }, (_, k) => el(k < used ? "b.on" : "b"))),
      el("small.judge-left", { text: judgeLeftText(used, waiting) }),
      craft ? el("small.judge-deduction", { text: judgeDeductionReason(craft, judge).text, dataset: { judge } }) : null,
      ...(extra ? extra(judge) : []),
    ]);
  }));
}

/** 凡例（色＝審査員） */
export const judgeLegend = (judges, name = judge => look(judge).short) => el("div.judge-legend", { "aria-hidden": "true" }, judges.map((judge) =>
  el("span", { style: { "--c": look(judge).color } }, [el("i"), name(judge)])));

/** 数字を from→to へ数え上げる（自動進行中・動きを減らす設定では即座に）。 */
export function countUp(node, from, to, ms, format = String) {
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (autoSkill() || reduced || ms <= 0 || from === to) { node.textContent = format(to); return; }
  const start = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - start) / ms), eased = 1 - (1 - k) ** 3;
    node.textContent = format(Math.round(from + (to - from) * eased));
    if (k < 1 && node.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** 結果カード共通の「今回よかったこと／次に変える一つ」（第2章以降、#1909）。行が無ければ出さない。 */
export function craftReviewBlock(lines, test = "craft-review") {
  if (!lines?.length) return null;
  return el("div.ch2-contest-reason.craft-review", { dataset: { test } }, [
    el("b.ch2-contest-reason-tag", { text: "振り返り" }), ...lines.map(text => el("p", { text })),
  ]);
}

/** 最終結果では、速報の解説を開いて読めるようにする。 */
export function voteReasonBlock(lines, test, final) {
  if (!lines?.length) return null;
  return el(final ? "details.ch2-contest-reason" : "div.ch2-contest-reason", { dataset: { test } }, [
    final ? el("summary", { text: "最後の投票の解説" }) : el("b.ch2-contest-reason-tag", { text: "解説" }),
    ...lines.map(text => el("p", { text })),
  ]);
}
