// 寝る前の一服。会話を送る操作とは独立して、最初の一口を一度だけ描く。
// 時間を進めるのは絵が見えている間だけ。葉や熟練度は動かさない。
import { playSe, preloadBubbling, startBubbling } from "../../core/audio.js";
import { smokeAllowed } from "../../core/smoke.js";
import { state } from "../../core/state.js";
import { equippedSkin } from "../../core/tool-skins.js";
import { el } from "../../core/util.js";
import { servedArt } from "../../craft/served-art.js";
import { forwardBreath, loadBreath } from "./home-smoke.js";

const LIFT_MS = 840, DRAW_MS = 3000;

export function createHomeBreath(picture) {
  const tip = el("img.vth-mouthpiece", { alt: "", draggable: "false" });
  const view = el("div.vth-pov", { dataset: { test: "vt-home-breath" }, "aria-hidden": "true" }, [tip]);
  view.style.setProperty("--vth-lift", `${LIFT_MS}ms`);
  view.style.setProperty("--vth-pull", `${DRAW_MS}ms`);
  let ready, plume, stopWater, last = null, elapsed = 0;

  function preload() {
    preloadBubbling();
    const skin = equippedSkin(state, "mouthpiece");
    const src = skin?.home || servedArt("home_mouthpiece");
    if (tip.getAttribute("src") !== src) {
      if (skin) tip.dataset.mouthpieceSkin = skin.id;
      else delete tip.dataset.mouthpieceSkin;
      tip.onerror = skin ? () => {
        tip.onerror = null;
        delete tip.dataset.mouthpieceSkin;
        tip.src = servedArt("home_mouthpiece");
      } : null;
      tip.src = src;
      void tip.decode().catch(() => {});
    }
    if (smokeAllowed() && !document.body.classList.contains("reduce-shake")) ready ??= loadBreath();
    else ready = null;
  }

  function pause() {
    last = null;
    view.toggleAttribute("data-paused", true);
    stopWater?.({ tail: false });
    stopWater = null;
    plume?.pause();
  }

  function clear() {
    pause();
    plume?.destroy();
    ready = plume = null;
    view.remove();
    view.removeAttribute("data-drawing");
    delete view.dataset.phase;
    elapsed = 0;
  }

  function sync(now, visible) {
    if (!visible) { pause(); return; }
    if (!view.dataset.phase) {
      preload();
      view.classList.toggle("still", !ready);
      view.dataset.phase = "inhale";
      playSe("coalPlace");
    }
    if (!view.isConnected) picture.querySelector(".vt-actors")?.after(view);
    if (last == null) {
      view.removeAttribute("data-paused");
      plume?.resume();
    } else if (view.isConnected) {
      // 定期確認の後に、少し古い時刻の描画フレームが届くことがある。
      now = Math.max(now, last);
      elapsed += now - last;
    }
    last = now;
    if (view.dataset.phase !== "inhale") return;
    // 画面切り替えの描画待ちを吸う時間に含めず、口元に届いてから水を引く。
    if (!view.hasAttribute("data-drawing")) {
      if (elapsed < LIFT_MS || tip.getAnimations().some(a => a.animationName === "vth-lift" && a.playState === "running")) return;
      view.toggleAttribute("data-drawing", true);
      elapsed = 0;
    }
    if (elapsed < DRAW_MS) {
      // 顔のそばで水を引く一口。曲を少しずつ引いて、吐くときに戻す。
      stopWater ??= startBubbling({ gain: 2.5, duck: .3 });
      return;
    }
    stopWater?.();
    stopWater = null;
    view.removeAttribute("data-drawing");
    view.dataset.phase = "exhale";
    if (ready) plume = forwardBreath(view, ready);
    ready = null;
  }

  return { preload, sync, pause, clear, get active() { return !!view.dataset.phase; } };
}
