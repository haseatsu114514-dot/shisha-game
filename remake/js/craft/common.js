// ミニゲーム共通の部品（評価ランク・結果カード・自動操作・キー入力）。
import { el, sleep, clamp } from "../core/util.js";
import { SE } from "../core/audio.js";
import { tier01 } from "../core/stats.js";
import { craftTest, presentBenchResult } from "./session.js";
import { craftCondition } from "../core/condition.js";
import { state } from "../core/state.js";
import { growthPerks } from "../core/growth-effects.js";
import { renewalCraft } from "../core/craft-version.js";
import { assistEffect } from "./retry-assist-level.js";

// #2533 オーナー承認「ランクは仮置きでそのポイントでいい」。仮置きの閾値で、調整可能。
// D〜S の境目は従来どおり（gradeOf と同じ）。SS・SSS は表示だけの上の段で、完成品の点の現実的な上限（約86）でも
// ほぼ完璧な一台なら SSS に届くよう 93・96 に置く（以前の 95・98 は、全工程満点でも総合が約97で届かなかった・CRN12）。
export const CRAFT_RANK_THRESHOLDS = Object.freeze([0, 50, 65, 80, 90, 93, 96]);
/** 桜井版の境目。標準ボウルでもほぼ満点なら SSS へ届く。 */
export const CLASSIC_CRAFT_RANK_THRESHOLDS = Object.freeze([0, 50, 65, 80, 90, 95, 97]);
/** この一台のランクの境目（シーシャ作りの版で変わるのは表示だけの上の段 SS・SSS だけ） */
export const craftRankThresholds = (cs) => renewalCraft(cs) ? CRAFT_RANK_THRESHOLDS : CLASSIC_CRAFT_RANK_THRESHOLDS;
export const gradeOf = (s) => (s >= CRAFT_RANK_THRESHOLDS[4] ? "S" : s >= CRAFT_RANK_THRESHOLDS[3] ? "A" : s >= CRAFT_RANK_THRESHOLDS[2] ? "B" : s >= CRAFT_RANK_THRESHOLDS[1] ? "C" : "D");
export const autoSkill = () => craftTest.auto; // "good" | "bad" | null

/** 吸いすぎ・熱すぎで溜まった疲れ（TH29）。針が速く、成功帯が狭くなる。3回分で頭打ち。 */
export const strainSlow = (cs) => 0.9 ** Math.min(3, cs?.strain || 0);
export const strainWindow = (cs) => 0.88 ** Math.min(3, cs?.strain || 0);

/** 腕前（★）に、その一台を作り始めたときの体力コンディションと、途中で溜まった疲れを重ねる。 */
export const skill = {
  slow: (cs) => (1 + 0.18 * tier01("technique") + (growthPerks(state)?.gauge || 0) / 100)
    * craftCondition(cs).slow * strainSlow(cs) * assistEffect(cs).slow,
  window: (cs, kind = "heat") => (1 + 0.45 * tier01("sense") + (growthPerks(state)?.[kind] || 0) / 100)
    * craftCondition(cs).window * strainWindow(cs) * assistEffect(cs).window,
  clarity: (cs) => clamp(tier01("insight") + craftCondition(cs).focus - 1, 0, 1),
};

/** 工程の結果カード。自動操作中は少し待って勝手に閉じる */
export function resultCard(panel, { title, lines = [], summary = [], advice = "", report = null, button = "次へ", holdUntilExit = false }) {
  const { evaluation, hasAudience, precision } = presentBenchResult(panel, title, advice);
  if (precision) summary = [...summary, precision];
  // 結果を読むとき、直前の判定文字を重ねない。
  if (!panel.directCraft) panel.querySelectorAll(".stamp").forEach(stamp => stamp.remove());
  return new Promise(resolve => {
    let card, btn;
    const result = panel.craftResult = {
      title, button, precision, report, lines, summary, mark: hasAudience ? null : evaluation, disabled: false,
      confirm() {
        if (result.disabled || btn?.disabled || panel.craftResult !== result) return;
        result.disabled = true;
        if (btn) btn.disabled = true;
        SE.select();
        // 遷移先を待つ大会の敗北では、カードを消して元の操作を見せ直さない。
        if (holdUntilExit) {
          if (card) card.inert = true;
        } else {
          delete panel.craftResult;
          if (card) {
            card.classList.remove("show");
            card.classList.add("done");
            setTimeout(() => card.remove(), 300);
          }
        }
        panel.onCraftResult?.();
        resolve();
      },
    };
    panel.onCraftResult?.();
    if (!panel.directCraft) {
      btn = el("button.btn.primary.rc-next", {
        dataset: { test: "step-next" }, onclick: result.confirm,
      }, [el("span.btn-label", { text: button })]);
      card = el(`div.result-card.compact${summary.length ? ".with-summary" : ""}`, [
        summary.length ? el("div.rc-summary", { dataset: { test: "step-summary" } }, summary.map((text) => el("p", { text }))) : null,
        !hasAudience ? el(`b.rc-evaluation.${evaluation.tone}`, { text: evaluation.mark, "aria-label": evaluation.label }) : null,
        el("div.rc-title", { text: title }),
        report && el("dl.rc-report", { hidden: true, dataset: { score: report.score, note: report.note || "", status: report.status || "", precision: precision || "" } },
          report.items.map(([label, value, note]) => el("div", [el("dt", { text: label }), el("dd", { text: value }),
            note ? el("small", { text: note }) : null]))),
        el("details.rc-details", [el("summary", { text: "詳しく見る", dataset: { test: "step-details" } }), el("ul.rc-lines", lines.filter(Boolean).map((t) => el("li", typeof t === "string" ? { text: t } : [t])))]),
        btn,
      ]);
      panel.append(card);
      requestAnimationFrame(() => card.classList.add("show"));
    }
    SE.stamp();
    if (autoSkill()) sleep(120).then(() => btn ? btn.click() : result.confirm());
  });
}

/** キー入力（Space / Enter など）をミニゲームの間だけ拾う */
export function keys(map, { actionSpace = false } = {}) {
  const h = (e) => {
    if (globalThis.document?.querySelector(".bench-guide[open], .bench[data-help-paused=true]")) return;
    // 説明・体調を開く操作を、ミニゲームのSpace/Enterに流さない。
    if (e.target?.closest?.(".bench-condition")) return;
    if ((e.key === " " || e.key === "Enter") && e.target?.closest?.(".bench-guide, .timer-button, .craft-warmup-start")) return;
    // 蒸らしはSpaceをリフレッシュに予約する。Enterはフォーカス中のボタンを操作する。
    if ((e.key === "Enter" || (e.key === " " && !actionSpace)) && e.target?.closest?.(".dodge-action")) return;
    // 操作ボタンにフォーカスがある間は、ブラウザのボタン起動に任せる。
    if ((e.key === "Enter" || e.key === " ") && e.target?.closest?.(".pull-btns button, .vtc-pull-actions button, .hr-row button, .care-coals button, .vtc-care-controls button")) return;
    const fn = map[e.key] || map[e.code];
    if (fn) { e.preventDefault(); fn(e); }
  };
  window.addEventListener("keydown", h);
  return () => window.removeEventListener("keydown", h);
}

/** 表示名だけを統一する。内部の判定種別・点数・成功幅はそのまま使う。 */
export function timingLabel(kind, fallback = "") {
  if (kind === "perfect" || kind === "just") return "EXCELLENT";
  if (kind === "great" || kind === "good") return "GOOD";
  if (kind === "bad" || kind === "miss") return "MISS";
  return fallback;
}

/** 画面内の座標で判定スタンプを出す（パネル基準） */
export function popStamp(host, text, kind = "", x = "50%", y = "40%", { timing = true } = {}) {
  if (host.directCraft) return;
  const s = el(`div.stamp${kind ? "." + kind : ""}`, { text: timing ? timingLabel(kind, text) : text, style: { left: x, top: y } });
  host.append(s);
  setTimeout(() => s.remove(), 1100);
}
