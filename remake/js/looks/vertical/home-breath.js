// 寝る前の一服。会話を送る操作とは独立して、最初の一口を一度だけ描く。
// 時間を進めるのは絵が見えている間だけ。葉や熟練度は動かさない。
import { mouthBreath, smokeAllowed, smokeLayer } from "../../core/smoke.js";
import { el } from "../../core/util.js";

// 絵の唇に合わせた原点（.vth-breath）。細い流れが顔を離れてから房になり、窓へ昇る。
function exhale(layer) {
  const [base] = mouthBreath("up", { x: .22, y: .66 });
  const puff = { ...base, delay: .09, lean: true };
  layer.breathe([
    { ...puff, angle: .02, dur: 1.65, size: .014, rate: 46, life: .58, swell: .12,
      speed: .46, spread: .11, buoy: .05, alpha: .94 },
    { ...puff, angle: -.06, dur: 1.65, size: .041, rate: 29, life: 2.55, swell: .98,
      speed: .59, spread: .24, drag: 1.36, buoy: .22, hold: .48, alpha: .83 },
    { ...puff, angle: -.17, dur: 1.18, size: .066, rate: 12, life: 3.3, swell: 1.55,
      speed: .7, spread: .38, turb: .14, buoy: .36, hold: .56, alpha: .4 },
  ]);
}

export function createHomeBreath(picture) {
  const breath = el("div.vth-breath");
  const actor = el("div.vth-hajime", { dataset: { test: "vt-home-breath" }, "aria-hidden": "true" }, [breath]);
  let poses, layer, last = null, elapsed = 0, reduced = false;

  // 葉を選ぶ間に、吸い口をくわえた絵と離した絵の両方を読んでおく。
  function preload() {
    if (poses) return;
    poses = ["craft-pull-hajime", "craft-pull-hajime-exhale"].map(file => {
      const src = new URL(`previews/portrait-stage/img/${file}.webp`, document.baseURI).href;
      const img = el("img", { src, alt: "", draggable: "false" });
      // 窓の青と手元の暖色が、人物の輪郭からはみ出さないようにする。
      actor.insertBefore(el("div.vth-pose", { style: { "--pose": `url("${src}")` } }, [img]), breath);
      return img;
    });
  }

  function pause() {
    last = null;
    actor.toggleAttribute("data-paused", true);
  }

  function clear() {
    layer?.destroy();
    layer = null;
    actor.remove();
    delete actor.dataset.phase;
    last = null;
    elapsed = 0;
  }

  function sync(now, visible) {
    if (!visible) { pause(); return; }
    preload();
    if (!actor.dataset.phase) {
      reduced = !smokeAllowed() || document.body.classList.contains("reduce-shake");
      actor.classList.toggle("still", reduced);
      actor.dataset.phase = "inhale";
    }
    if (!actor.isConnected) picture.querySelector(".vt-actors")?.after(actor);
    actor.removeAttribute("data-paused");
    if (last != null && actor.isConnected) elapsed += Math.max(0, now - last);
    last = now;
    // 読み込みが遅い時は、吸い口を離した絵が出るまで煙を出さない。
    if (actor.dataset.phase === "inhale" && elapsed >= (reduced ? 600 : 1580) && poses[1].complete) {
      if (!poses[1].naturalWidth) {
        actor.classList.add("still");
        return;
      }
      actor.dataset.phase = "exhale";
      if (!reduced) {
        layer = smokeLayer(breath, { zIndex: 1, gridScale: .75 });
        exhale(layer);
      }
    }
  }

  return { preload, sync, pause, clear, get active() { return !!actor.dataset.phase; } };
}
