// 対戦中にいつでも開ける審査員データ。機材選びと作業中で同じ1枚を使い回す。
// 中身は対戦前に見るものと同じ、本編の審査員データ（craft/judge-guide.js）。作業中に開くと、閉じるまで作業台と時計を止める。
import { lineQuiet } from "../core/loading-prefetch.js";
import { el } from "../core/util.js";
import { versusJudgeGuide } from "../craft/judge-guide.js";
import { judgePanel } from "./introduction.js";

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
  const guide = versusJudgeGuide(judgePanel(rival));
  const faces = rival.judges.map(guest => guest.id).join();
  let open = false, gone = false;
  // 機材を選んでいる間に読んでおき、作業中は押したらすぐ出す。
  lineQuiet().then(() => { if (!gone) guide.prepare(); });

  async function show(event) {
    if (open) return;
    open = true;
    const trigger = event.currentTarget, keyboard = event.detail === 0;
    const bench = document.querySelector("#screen > .bench:not(.done)");
    const resume = bench && pauseBench(bench);
    onPause?.(true);
    sound?.("cursor");
    await guide.open({ working: !!bench });
    sound?.("confirm");
    resume?.();
    onPause?.(false);
    open = false;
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
    button, show,
    dispose() {
      gone = true;
      guide.dispose();
      button.remove();
    },
  };
}
