// 対戦中にいつでも開ける審査員データ。機材選びと作業中で同じ札（judges.js）を開く。
// 作業中に開くと、閉じるまで作業台と時計を止める。
import { el } from "../core/util.js";
import { openJudgeSheet } from "./judges.js";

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
const CARD = '<svg viewBox="0 0 20 16" shape-rendering="crispEdges" aria-hidden="true"><path d="M1 0h18v1h-18zM0 1h20v1h-20zM0 2h2v12h-2zM18 2h2v12h-2zM5 4h2v1h-2zM4 5h4v2h-4zM11 5h5v2h-5zM5 7h2v1h-2zM4 9h4v1h-4zM11 9h5v2h-5zM3 10h6v2h-6zM0 14h20v1h-20zM1 15h18v1h-18z"/></svg>'; // 20×16粒

export function createJudgeData(rival, { sound, onPause, maker, beginner } = {}) {
  const faces = rival.judges.map(guest => guest.id).join();
  let sheet = null;

  async function show(event) {
    if (sheet) return;
    const trigger = event.currentTarget, keyboard = event.detail === 0;
    const bench = document.querySelector("#screen > .bench:not(.done)");
    const resume = bench && pauseBench(bench);
    onPause?.(true);
    sound?.("cursor");
    // 棚で絞った行だけに印を置く。人気順や作り手の得意な味で選ばない。
    const genre = trigger.closest('.vtc[data-step="mix"]')?.querySelector('.vtc-genres [aria-pressed="true"]')?.dataset.genre;
    sheet = openJudgeSheet(rival, { working: !!bench, maker: maker?.(), genre, beginner });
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
  const button = el("button.vs-judges", {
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
  }, [el("span.vs-judges-face", { html: CARD }, [el("b", "審査員")])]);

  return {
    button, show, onPause,
    dispose() {
      sheet?.close();
      button.remove();
    },
  };
}
