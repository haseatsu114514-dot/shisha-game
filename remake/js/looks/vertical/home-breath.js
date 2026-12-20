// 寝る前の一服。会話を送る操作とは独立して、最初の一口を一度だけ描く。
// 時間を進めるのは絵が見えている間だけ。葉や熟練度は動かさない。
import { smokeAllowed } from "../../core/smoke.js";
import { el } from "../../core/util.js";
import { servedArt } from "../../craft/served-art.js";
import { forwardBreath, loadBreath } from "./home-smoke.js";

export function createHomeBreath(picture) {
  const tip = el("img.vth-mouthpiece", { alt: "", draggable: "false" });
  const view = el("div.vth-pov", { dataset: { test: "vt-home-breath" }, "aria-hidden": "true" }, [tip]);
  let ready, plume, last = null, elapsed = 0;

  function preload() {
    if (!tip.src) tip.src = servedArt("home_mouthpiece");
    if (smokeAllowed() && !document.body.classList.contains("reduce-shake")) ready ??= loadBreath();
    else ready = null;
  }

  function pause() {
    last = null;
    view.toggleAttribute("data-paused", true);
    plume?.pause();
  }

  function clear() {
    plume?.destroy();
    ready = plume = null;
    view.remove();
    delete view.dataset.phase;
    last = null;
    elapsed = 0;
  }

  function sync(now, visible) {
    if (!visible) { pause(); return; }
    if (!view.dataset.phase) {
      preload();
      view.classList.toggle("still", !ready);
      view.dataset.phase = "inhale";
    }
    if (!view.isConnected) picture.querySelector(".vt-actors")?.after(view);
    if (last == null) {
      view.removeAttribute("data-paused");
      plume?.resume();
    } else if (view.isConnected) elapsed += Math.max(0, now - last);
    last = now;
    const still = view.classList.contains("still");
    if (view.dataset.phase === "inhale" && elapsed >= (still ? 600 : 1580)) {
      view.dataset.phase = "exhale";
      if (!still) plume = forwardBreath(view, ready);
      ready = null;
    }
  }

  return { preload, sync, pause, clear, get active() { return !!view.dataset.phase; } };
}
