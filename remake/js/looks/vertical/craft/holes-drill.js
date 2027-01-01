import { setData, setText } from "../../../core/dom-write.js";
import { isInterrupted, watchGameVisibility } from "../../../core/rotate-guard.js";
import { el } from "../../../core/util.js";
import { judgeTiming, needleSweep, pressDepth, pressLimit, sweepDuration } from "../../../craft/holes_logic.js";

// 選んだ配置・作業時間・採点には触らず、同じ判定で位置と長さを一つずつ試す。
export function createHolePractice(hold, needleArt) {
  const slow = 1.6;
  const targets = 12;
  const dialog = el("dialog.sv-hole-drill", { "aria-label": "穴あけの練習" });
  const instruction = el("p.sv-drill-task");
  const timing = el("div.sv-drill-track", { "aria-hidden": "true" }, [
    el("span.sv-drill-target"), el("span.sv-drill-needle"),
  ]);
  const depth = el("div.sv-drill-depth", { "aria-hidden": "true", hidden: true }, [
    el("span.sv-drill-fill"),
  ]);
  const cue = el("b.sv-drill-cue");
  depth.append(cue);
  const feedback = el("p.sv-drill-feedback", { role: "status" });
  const pressLabel = el("span");
  const press = el("button.sv-drill-press", { type: "button" }, [
    el("span.sv-drill-tool", { html: needleArt }), pressLabel,
  ]);
  const close = el("button.sv-drill-close", { type: "button", onclick: () => dialog.close() }, "配置に戻る");
  dialog.append(
    el("header", [el("h2", "穴あけの練習"), el("small", "採点なし・本番よりゆっくり")]),
    instruction, timing, depth, feedback, el("footer", [close, press]),
  );
  for (const type of ["keydown", "keyup"]) dialog.addEventListener(type, event => event.stopPropagation());
  let stage = "timing", begun = 0, pressed = null, frame = 0, stopWatching, opener;
  const sweep = now => needleSweep((now - begun) / 1000, targets, slow, sweepDuration(slow, 0));

  function show(next) {
    stage = next;
    setData(dialog, "stage", next);
    begun = performance.now();
    timing.hidden = next !== "timing";
    depth.hidden = next !== "length";
    press.hidden = next === "done";
    setText(pressLabel, "刺す");
    setText(instruction, next === "timing" ? "① 輪と◆が重なったら「刺す」を押す"
      : next === "length" ? "② 「刺す」を押したまま ゲージに「今離す」が出たらすぐ離す" : "練習完了");
  }

  function paint(now) {
    if (!dialog.open || !dialog.isConnected) return;
    if (stage === "timing") {
      const fraction = sweep(now).offset / (Math.PI / targets);
      timing.style.setProperty("--pos", `${50 + 44 * fraction}%`);
    } else if (stage === "length" && pressed !== null) {
      const elapsed = (now - pressed) / 1000;
      const size = pressDepth(elapsed, slow);
      const gold = size === "small";
      depth.style.setProperty("--progress", Math.min(1, elapsed / pressLimit(slow)));
      setData(dialog, "pressZone", size === "shallow" ? "under" : gold ? "gold" : "over");
      setText(cue, gold ? "今離す" : size === "shallow" ? "そのまま" : "押しすぎ");
      setText(pressLabel, cue.textContent);
    }
    if (stage !== "done") frame = requestAnimationFrame(paint);
  }

  const pressHold = hold(press, () => {
    if (!dialog.open || isInterrupted() || stage === "done") return null;
    setText(feedback, ""); // 新しい合図と前回の「長すぎます」などを同時に見せない。
    if (stage === "timing") {
      const { errMs } = sweep(performance.now());
      const hit = judgeTiming(errMs) !== "MISS";
      return () => {
        if (!dialog.open) return;
        if (hit) {
          setText(feedback, "輪とひし形が重なりました");
          show("length");
        } else setText(feedback, errMs < 0 ? "少し早いです。輪が重なるまで待ちましょう" : "少し遅いです。次の通過を待ちましょう");
      };
    }
    pressed = performance.now();
    return () => {
      const size = pressDepth((performance.now() - pressed) / 1000, slow);
      pressed = null;
      if (!dialog.open) return;
      if (size === "small") {
        setText(feedback, "大きさぴったり！ 本番も「今離す」で離しましょう");
        show("done");
        close.focus({ preventScroll: true });
      } else {
        setText(feedback, size === "shallow" ? "穴が小さいです 「今離す」まで押しましょう" : "穴が大きいです 「今離す」が出たらすぐ離しましょう");
        delete dialog.dataset.pressZone;
        depth.style.removeProperty("--progress");
        setText(pressLabel, "刺す");
        setText(cue, "");
      }
    };
  });
  dialog.addEventListener("close", () => {
    cancelAnimationFrame(frame);
    stopWatching?.();
    pressHold.end();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  });

  return {
    dialog,
    open(button) {
      if (dialog.open || isInterrupted()) return;
      opener = button;
      delete dialog.dataset.pressZone;
      depth.style.removeProperty("--progress");
      setText(cue, "");
      setText(feedback, "");
      show("timing");
      dialog.showModal();
      press.focus({ preventScroll: true });
      stopWatching = watchGameVisibility(() => { if (dialog.open && isInterrupted()) dialog.close(); });
      frame = requestAnimationFrame(paint);
    },
    close() { if (dialog.open) dialog.close(); },
  };
}
