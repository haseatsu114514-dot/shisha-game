// 対戦中にいつでも開ける審査員データ。機材選びと作業中で同じ札（judges.js）を開く。
// 作業中に開くと、閉じるまで作業台と時計を止める。
import { el } from "../core/util.js";
import { openJudgeSheet, tasteMarks } from "./judges.js";

/** 作業台と時計を止める。戻り値を呼ぶと、止める前の状態へ戻す。 */
function pauseBench(bench) {
  const panel = bench.querySelector(".bench-panel");
  const { helpPaused, versusPaused } = bench.dataset, { inert } = panel;
  const put = (key, value) => {
    if (value === undefined) delete bench.dataset[key];
    else bench.dataset[key] = value;
  };
  const changed = () => bench.dispatchEvent(new Event("versuspausechange"));
  put("helpPaused", "true");
  put("versusPaused", "true");
  changed();
  panel.inert = true;
  document.activeElement?.blur?.();
  window.dispatchEvent(new Event("blur")); // 押したままの操作を離す
  return () => {
    panel.inert = inert;
    put("helpPaused", helpPaused);
    put("versusPaused", versusPaused);
    changed();
  };
}

// 作業中のボタンを一度押した審査員の顔ぶれ。同じ相手への再挑戦では、もう動かさない。
const seen = new Set();
const CARD = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><circle cx="8.4" cy="10" r="2.3"/><path d="M4.9 16.4a3.6 3.6 0 0 1 7 0M15 9.6h3.6M15 13.6h3.6"/></svg>';

export function createJudgeData(rival, { sound, onPause } = {}) {
  const faces = rival.judges.map(guest => guest.id).join();
  let sheet = null;

  async function show(event) {
    if (sheet) return;
    const trigger = event.currentTarget, keyboard = event.detail === 0;
    const bench = document.querySelector("#screen > .bench:not(.done)");
    const resume = bench && pauseBench(bench);
    onPause?.(true);
    sound?.("cursor");
    sheet = openJudgeSheet(rival, { working: !!bench });
    await sheet.closed;
    sheet = null;
    sound?.("confirm");
    resume?.();
    onPause?.(false);
    // 指で開いた時はボタンに残さない。続けて押した決定で、また開かないように。
    if (keyboard && trigger.isConnected) trigger.focus({ preventScroll: true });
    else document.activeElement?.blur?.();
  }

  // 作業中の上段の右端に置く丸いボタン（opponent.js）。相手の名札に見えないよう、顔と一言から離して置く。
  // 押すまでは時々プルッと動いて気づかせる（data-new）。動くのは中の絵だけで、押せる範囲は動かさない。
  // 押した指は作業台の操作へ渡さない。
  const tastes = tasteMarks(rival.judges);
  const button = el("button.vs-judges", {
    "aria-description": Array.from(tastes.children, item => item.title).join("、"),
    type: "button", "aria-label": "審査員を見る（一時停止）", "aria-haspopup": "dialog", dataset: { test: "vs-judges", ...(!seen.has(faces) && { new: "" }) },
    onpointerdown: event => event.stopPropagation(),
    onclick: event => {
      event.stopPropagation();
      // 3・2・1 は止められないので、数え終わるまで待ってもらう。
      if (button.closest(".vtc")?.querySelector(":scope > .vtc-count:not([hidden])")) return;
      seen.add(faces);
      delete button.dataset.new;
      show(event);
    },
  }, [el("span.vs-judges-face", { html: CARD }, [el("b", "審査員")]), tastes]);

  return {
    button, show,
    // 棚・内訳のどちらで選んでも、その葉に付く印を全て指す。人気度の値は変えない。
    markTastes(families) {
      for (const mark of tastes.children) mark.toggleAttribute("data-selected", families.includes(mark.dataset.taste));
    },
    dispose() {
      sheet?.close();
      button.remove();
    },
  };
}
