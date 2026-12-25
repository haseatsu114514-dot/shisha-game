// 対戦中にいつでも開ける審査員データ。機材選びと作業中で同じ1枚を使い回す。
// 中身は対戦前に見るものと同じ、本編の審査員データ（craft/judge-guide.js）。作業中に開くと、閉じるまで作業台と時計を止める。
import { lineQuiet } from "../core/loading-prefetch.js";
import { el } from "../core/util.js";
import { versusJudgeGuide } from "../craft/judge-guide.js";
import { judgePanel } from "./introduction.js";

const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true">'
  + '<circle cx="12" cy="7.5" r="3"/><path d="M6.5 19.5a5.5 5.5 0 0 1 11 0"/>'
  + '<circle cx="5.2" cy="10" r="2.2"/><path d="M1.8 19.5a3.7 3.7 0 0 1 4.8-3.4"/>'
  + '<circle cx="18.8" cy="10" r="2.2"/><path d="M22.2 19.5a3.7 3.7 0 0 0-4.8-3.4"/>'
  + '</svg>';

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

export function createJudgeData(rival, { sound, onPause } = {}) {
  const guide = versusJudgeGuide(judgePanel(rival));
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

  // 作業中の上段の左端に置く小さいボタン（opponent.js）。押した指は作業台の操作へ渡さない。
  const button = el("button.vs-judges", {
    type: "button", "aria-label": "審査員データを見る（一時停止）", "aria-haspopup": "dialog", dataset: { test: "vs-judges" },
    onpointerdown: event => event.stopPropagation(),
    onclick: event => {
      event.stopPropagation();
      // 3・2・1 は止められないので、数え終わるまで待ってもらう。
      if (!button.closest(".vtc")?.querySelector(":scope > .vtc-count:not([hidden])")) show(event);
    },
  }, [el("span.vs-judges-icon", { html: ICON }), el("b", "審査員")]);

  return {
    button, show,
    dispose() {
      gone = true;
      guide.dispose();
      button.remove();
    },
  };
}
